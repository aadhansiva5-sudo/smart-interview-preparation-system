const express = require('express');
const { requireAuth } = require('../middleware/auth');
const { dbAsync } = require('../db');
const {
  SUBSCRIPTION_PLANS,
  getRazorpayTestConfig,
  getDemoFallbackStatus,
  getUserSubscriptionStatus,
  getUserSubscriptionHistory,
  createRazorpayTestOrder,
  verifyRazorpayTestPayment,
  recordRazorpayFailureOrCancel,
  processRazorpayWebhook,
  createDemoFallbackOrder,
  verifyDemoFallbackPayment,
  recordDemoFallbackFailureOrCancel
} = require('../services/subscriptionService');

const router = express.Router();

const FORBIDDEN_SECRET_FIELDS = ['cardNumber', 'card_number', 'cvv', 'cvc', 'upiPin', 'upi_pin', 'pin', 'password', 'bankPassword'];

function hasForbiddenSensitiveFields(body) {
  if (!body || typeof body !== 'object') return false;
  return FORBIDDEN_SECRET_FIELDS.some((key) => Object.prototype.hasOwnProperty.call(body, key) && body[key]);
}

/**
 * GET /api/subscription/plans
 * Public plan catalog + Razorpay TEST MODE readiness metadata (never exposes secrets).
 */
router.get('/plans', (req, res) => {
  const cfg = getRazorpayTestConfig();
  const demo = getDemoFallbackStatus();
  return res.json({
    success: true,
    testMode: true,
    razorpayConfigured: cfg.configured,
    demoFallbackEnabled: demo.active,
    activeProvider: cfg.configured ? 'razorpay_test' : (demo.active ? 'demo_hmac_fallback' : 'blocked'),
    modeLabel: cfg.configured ? 'RAZORPAY TEST MODE' : 'SIMULATED / TEST ONLY',
    liveBlocked: cfg.liveBlocked,
    currency: 'INR',
    plans: SUBSCRIPTION_PLANS
  });
});

/**
 * GET /api/subscription/status
 */
router.get('/status', requireAuth, async (req, res) => {
  try {
    const cfg = getRazorpayTestConfig();
    const demo = getDemoFallbackStatus();
    const subscription = await getUserSubscriptionStatus(req.session.userId);
    return res.json({
      success: true,
      testMode: true,
      razorpayConfigured: cfg.configured,
      demoFallbackEnabled: demo.active,
      activeProvider: cfg.configured ? 'razorpay_test' : (demo.active ? 'demo_hmac_fallback' : 'blocked'),
      modeLabel: cfg.configured ? 'RAZORPAY TEST MODE' : 'SIMULATED / TEST ONLY',
      subscription
    });
  } catch (err) {
    console.error('Subscription status error:', err);
    return res.status(500).json({ success: false, error: 'Failed to retrieve subscription status.' });
  }
});

/**
 * GET /api/subscription/history
 * Returns historical Demo records + Razorpay Test Mode transactions cleanly.
 */
router.get('/history', requireAuth, async (req, res) => {
  try {
    const history = await getUserSubscriptionHistory(req.session.userId, req.query.limit || 20);
    return res.json({
      success: true,
      testMode: true,
      history
    });
  } catch (err) {
    console.error('Subscription history error:', err);
    return res.status(500).json({ success: false, error: 'Failed to retrieve payment history.' });
  }
});

/**
 * POST /api/subscription/razorpay/create-order
 * Creates an official ₹49 (4900 paise) Razorpay Test Mode order via backend SDK.
 */
router.post('/razorpay/create-order', requireAuth, async (req, res) => {
  try {
    if (hasForbiddenSensitiveFields(req.body)) {
      return res.status(400).json({
        success: false,
        error: 'Security check: Card numbers, CVVs, or UPI PINs must never be submitted to PrepSmart.'
      });
    }

    const userRow = await dbAsync.get('SELECT name, email FROM users WHERE id = ?', [req.session.userId]);
    const out = await createRazorpayTestOrder(req.session.userId, userRow || {});
    return res.status(out.statusCode || 200).json({
      success: Boolean(out.success),
      testMode: true,
      razorpayConfigured: Boolean(out.razorpayConfigured),
      keyId: out.keyId || undefined,
      order: out.order || undefined,
      error: out.error || undefined
    });
  } catch (err) {
    console.error('Razorpay Create Order Error:', err);
    return res.status(500).json({ success: false, error: 'Failed to create Razorpay Test order.' });
  }
});

/**
 * POST /api/subscription/razorpay/verify
 * Verifies official Razorpay HMAC-SHA256 payment signature on backend before activating Premium.
 */
router.post('/razorpay/verify', requireAuth, async (req, res) => {
  try {
    if (hasForbiddenSensitiveFields(req.body)) {
      return res.status(400).json({
        success: false,
        error: 'Security check: Sensitive card or PIN credentials are not accepted.'
      });
    }

    const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body || {};
    const out = await verifyRazorpayTestPayment(req.session.userId, {
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature
    });

    return res.status(out.statusCode || 200).json({
      success: Boolean(out.success),
      testMode: true,
      verified: Boolean(out.verified),
      alreadyProcessed: Boolean(out.alreadyProcessed),
      idempotent: Boolean(out.idempotent),
      message: out.message || undefined,
      error: out.error || undefined,
      transaction: out.transaction || null,
      subscription: out.subscription || null
    });
  } catch (err) {
    console.error('Razorpay Verify Error:', err);
    return res.status(500).json({ success: false, error: 'Failed to verify Razorpay payment signature.' });
  }
});

/**
 * POST /api/subscription/razorpay/failure
 * Records payment failure or user cancellation cleanly without activating Premium.
 */
router.post('/razorpay/failure', requireAuth, async (req, res) => {
  try {
    const { orderId, razorpay_order_id, paymentId, razorpay_payment_id, status, reason } = req.body || {};
    const out = await recordRazorpayFailureOrCancel(req.session.userId, {
      orderId: orderId || razorpay_order_id,
      paymentId: paymentId || razorpay_payment_id,
      status: status === 'cancelled' ? 'cancelled' : 'failed',
      reason
    });
    return res.status(out.statusCode || 200).json(out);
  } catch (err) {
    console.error('Razorpay Failure Log Error:', err);
    return res.status(500).json({ success: false, error: 'Failed to record payment status.' });
  }
});

/**
 * POST /api/subscription/razorpay/webhook
 * Server-to-server Razorpay webhook listener with HMAC-SHA256 verification and event idempotency.
 */
router.post('/razorpay/webhook', async (req, res) => {
  try {
    const signature = req.header('x-razorpay-signature') || '';
    const eventIdHeader = req.header('x-razorpay-event-id') || '';
    const rawBody = req.rawBody || JSON.stringify(req.body || {});
    const out = await processRazorpayWebhook({
      rawBody,
      signature,
      eventIdHeader,
      payload: req.body || {}
    });
    return res.status(out.statusCode || 200).json(out);
  } catch (err) {
    console.error('Razorpay Webhook Error:', err);
    return res.status(500).json({ success: false, error: 'Webhook processing error.' });
  }
});

/**
 * Server-signed HMAC Demo Payment Fallback endpoints (SIMULATED / TEST ONLY).
 * Enabled ONLY when Razorpay Test Mode keys are not configured and never active in Live Mode.
 */
router.post('/demo/create-order', requireAuth, async (req, res) => {
  try {
    if (hasForbiddenSensitiveFields(req.body)) {
      return res.status(400).json({
        success: false,
        error: 'Security check: Card numbers, CVVs, or UPI PINs must never be submitted.'
      });
    }
    const out = await createDemoFallbackOrder(req.session.userId);
    return res.status(out.statusCode || 200).json(out);
  } catch (err) {
    console.error('Demo Fallback Create Order Error:', err);
    return res.status(500).json({ success: false, error: 'Failed to create server demo order.' });
  }
});

router.post('/demo/verify', requireAuth, async (req, res) => {
  try {
    if (hasForbiddenSensitiveFields(req.body)) {
      return res.status(400).json({
        success: false,
        error: 'Security check: Sensitive card or PIN credentials are not accepted.'
      });
    }
    const { demo_order_id, demo_payment_id, demo_signature, orderId, paymentId, signature } = req.body || {};
    const out = await verifyDemoFallbackPayment(req.session.userId, {
      demo_order_id: demo_order_id || orderId,
      demo_payment_id: demo_payment_id || paymentId,
      demo_signature: demo_signature || signature
    });
    return res.status(out.statusCode || 200).json(out);
  } catch (err) {
    console.error('Demo Fallback Verify Error:', err);
    return res.status(500).json({ success: false, error: 'Failed to verify demo payment signature.' });
  }
});

router.post('/demo/failure', requireAuth, async (req, res) => {
  try {
    const { orderId, demo_order_id, paymentId, demo_payment_id, status, reason } = req.body || {};
    const out = await recordDemoFallbackFailureOrCancel(req.session.userId, {
      orderId: orderId || demo_order_id,
      paymentId: paymentId || demo_payment_id,
      status: status === 'cancelled' ? 'cancelled' : 'failed',
      reason
    });
    return res.status(out.statusCode || 200).json(out);
  } catch (err) {
    console.error('Demo Fallback Failure Log Error:', err);
    return res.status(500).json({ success: false, error: 'Failed to record demo payment failure/cancellation.' });
  }
});

module.exports = router;
