const crypto = require('crypto');
const Razorpay = require('razorpay');
const {
  validatePaymentVerification,
  validateWebhookSignature
} = require('razorpay/dist/utils/razorpay-utils');
const { dbAsync } = require('../db');

const PREMIUM_PRICE_INR = 49;
const PREMIUM_PRICE_PAISE = PREMIUM_PRICE_INR * 100; // 4900 paise
const PREMIUM_DURATION_DAYS = 30;
const RUNTIME_DEMO_FALLBACK_SEED = crypto.randomBytes(32).toString('hex');

function getDemoFallbackHmacKey() {
  const base =
    String(process.env.DEMO_PAYMENT_SECRET || '').trim() ||
    String(process.env.SESSION_SECRET || '').trim() ||
    RUNTIME_DEMO_FALLBACK_SEED;
  return crypto.createHmac('sha256', base).update('prepsmart-demo-hmac-fallback-v1').digest('hex');
}

function computeDemoPaymentSignature({ userId, orderId, paymentId, amountPaise = PREMIUM_PRICE_PAISE, currency = 'INR' }) {
  const payload = `${userId}|${orderId}|${paymentId}|${amountPaise}|${currency}|SIMULATED_DEMO`;
  return crypto.createHmac('sha256', getDemoFallbackHmacKey()).update(payload).digest('hex');
}

function isSafeHexMatch(expectedHex, providedHex) {
  if (!expectedHex || !providedHex || typeof providedHex !== 'string') return false;
  if (expectedHex.length !== providedHex.length) return false;
  try {
    return crypto.timingSafeEqual(Buffer.from(expectedHex, 'hex'), Buffer.from(providedHex, 'hex'));
  } catch {
    return false;
  }
}

const SUBSCRIPTION_PLANS = [
  {
    id: 'free',
    name: 'Free',
    priceInr: 0,
    priceLabel: '₹0',
    billingCycle: 'Forever free',
    badge: 'Core Access',
    description: 'Essential placement preparation tools included for every student.',
    features: [
      'Basic Dashboard',
      'Basic Aptitude Practice',
      'Basic Coding Practice',
      'Basic Technical Questions',
      'Basic Progress Tracking',
      'Limited Mock Interview Practice',
      'Basic Resume Analysis'
    ]
  },
  {
    id: 'premium',
    name: 'Premium',
    priceInr: PREMIUM_PRICE_INR,
    priceLabel: '₹49',
    billingCycle: 'per month',
    durationDays: PREMIUM_DURATION_DAYS,
    badge: 'Most Popular',
    description: 'Full AI evaluation, deep resume matching, company prep & custom roadmaps.',
    features: [
      'Advanced AI Mock Interviews',
      'Detailed AI Resume Analysis & JD Matching',
      'Company-Specific Interview Questions & Mocks',
      'Advanced AI Performance Reports',
      'Personalized Preparation Roadmap',
      'Premium Coding Mentor & Complexity Review',
      'Advanced AI Aptitude Question Generator',
      'Detailed Performance Feedback'
    ]
  }
];

function toSqliteUtc(date) {
  return date.toISOString().slice(0, 19).replace('T', ' ');
}

function getRazorpayTestConfig() {
  const keyId = String(process.env.RAZORPAY_KEY_ID || '').trim();
  const keySecret = String(process.env.RAZORPAY_KEY_SECRET || '').trim();
  const webhookSecret = String(process.env.RAZORPAY_WEBHOOK_SECRET || '').trim();

  if (keyId.startsWith('rzp_live_')) {
    return {
      configured: false,
      liveBlocked: true,
      testModeOnly: true,
      keyId: '',
      keySecret: '',
      webhookSecret: '',
      error: 'Live Razorpay keys are blocked. This environment supports TEST MODE ONLY (rzp_test_...).'
    };
  }

  const isTestKey = keyId.startsWith('rzp_test_');
  const configured = isTestKey && Boolean(keySecret);
  let error = null;
  if (!keyId || !keySecret) {
    error = 'Razorpay Test Mode API keys are not configured on the server (set RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in .env).';
  } else if (!isTestKey) {
    error = 'Invalid Razorpay Key ID format. Only TEST MODE keys starting with rzp_test_ are permitted.';
  }

  return {
    configured,
    liveBlocked: false,
    testModeOnly: true,
    keyId,
    keySecret,
    webhookSecret,
    error
  };
}

function createRazorpaySdkInstance(cfg) {
  if (typeof global.__PREPSMART_TEST_RAZORPAY_FACTORY__ === 'function') {
    return global.__PREPSMART_TEST_RAZORPAY_FACTORY__(cfg);
  }
  return new Razorpay({
    key_id: cfg.keyId,
    key_secret: cfg.keySecret
  });
}

function classifyPaymentType(row) {
  const mode = String(row?.payment_mode || '').toUpperCase();
  const provider = String(row?.payment_provider || '').toLowerCase();

  let paymentTypeCode = 'DEMO';
  let paymentTypeLabel = 'SIMULATED DEMO (No Real Charge)';

  if (mode === 'LIVE' || provider === 'razorpay_live') {
    paymentTypeCode = 'REAL';
    paymentTypeLabel = 'REAL PAYMENT';
  } else if (mode === 'TEST' || provider === 'razorpay_test') {
    paymentTypeCode = 'TEST';
    paymentTypeLabel = 'RAZORPAY TEST (No Real Charge)';
  }

  let displayPaymentStatus = 'PENDING';
  if (row?.subscription_status === 'cancelled') {
    displayPaymentStatus = 'CANCELLED';
  } else if (row?.payment_status === 'success') {
    displayPaymentStatus = 'PAID';
  } else if (row?.payment_status === 'failed') {
    displayPaymentStatus = 'FAILED';
  }

  return { paymentTypeCode, paymentTypeLabel, displayPaymentStatus };
}

function sanitizeSubscriptionRecord(row) {
  if (!row) return null;
  const { paymentTypeCode, paymentTypeLabel, displayPaymentStatus } = classifyPaymentType(row);
  return {
    id: row.id,
    userId: row.user_id,
    planName: row.plan_name,
    subscriptionStatus: row.subscription_status,
    paymentStatus: row.payment_status,
    displayPaymentStatus,
    amountInr: Number(row.amount_inr || 0),
    amountPaise: Number(row.amount_paise || Number(row.amount_inr || 0) * 100),
    currency: row.currency || 'INR',
    paymentMode: row.payment_mode || 'DEMO',
    paymentProvider: row.payment_provider || 'demo_hmac_fallback',
    paymentTypeCode,
    paymentTypeLabel,
    orderReference: row.order_reference,
    razorpayOrderId: row.razorpay_order_id || null,
    razorpayPaymentId: row.razorpay_payment_id || null,
    transactionReference: row.transaction_reference || row.razorpay_payment_id || null,
    webhookVerified: Boolean(row.webhook_verified),
    failureReason: row.failure_reason || null,
    startDate: row.start_date || null,
    expiryDate: row.expiry_date || null,
    createdAt: row.created_at || null
  };
}

/**
 * Automatically transitions active rows whose expiry_date has passed into 'expired'.
 */
async function syncExpiredSubscriptions(userId = null) {
  if (userId) {
    await dbAsync.run(
      `UPDATE subscriptions
       SET subscription_status = 'expired',
           updated_at = CURRENT_TIMESTAMP
       WHERE user_id = ?
         AND subscription_status = 'active'
         AND expiry_date IS NOT NULL
         AND datetime(expiry_date) <= datetime('now')`,
      [userId]
    );
  } else {
    await dbAsync.run(
      `UPDATE subscriptions
       SET subscription_status = 'expired',
           updated_at = CURRENT_TIMESTAMP
       WHERE subscription_status = 'active'
         AND expiry_date IS NOT NULL
         AND datetime(expiry_date) <= datetime('now')`
    );
  }
}

/**
 * Returns authoritative server-side subscription state (works seamlessly across both historical DEMO records and TEST Razorpay records).
 */
async function getUserSubscriptionStatus(userId) {
  if (!userId) {
    return {
      isPremium: false,
      planName: 'Free',
      status: 'free',
      priceInr: 0,
      paymentMode: 'TEST',
      startDate: null,
      expiryDate: null,
      daysRemaining: 0,
      transactionReference: null,
      lastSubscription: null
    };
  }

  await syncExpiredSubscriptions(userId);

  const activeRow = await dbAsync.get(
    `SELECT *
     FROM subscriptions
     WHERE user_id = ?
       AND plan_name = 'Premium'
       AND subscription_status = 'active'
       AND payment_status = 'success'
       AND expiry_date IS NOT NULL
       AND datetime(expiry_date) > datetime('now')
     ORDER BY datetime(expiry_date) DESC, id DESC
     LIMIT 1`,
    [userId]
  );

  if (activeRow) {
    const firstActiveRow = await dbAsync.get(
      `SELECT MIN(start_date) AS earliest_start
       FROM subscriptions
       WHERE user_id = ?
         AND plan_name = 'Premium'
         AND subscription_status = 'active'
         AND payment_status = 'success'
         AND expiry_date IS NOT NULL
         AND datetime(expiry_date) > datetime('now')`,
      [userId]
    );
    const expiryMs = new Date(String(activeRow.expiry_date).replace(' ', 'T') + 'Z').getTime();
    const diffMs = Math.max(0, expiryMs - Date.now());
    const daysRemaining = Math.max(1, Math.ceil(diffMs / (24 * 60 * 60 * 1000)));
    return {
      isPremium: true,
      planName: 'Premium',
      status: 'active',
      priceInr: Number(activeRow.amount_inr || PREMIUM_PRICE_INR),
      paymentMode: activeRow.payment_mode || 'TEST',
      subscriptionId: activeRow.id,
      startDate: firstActiveRow?.earliest_start || activeRow.start_date,
      expiryDate: activeRow.expiry_date,
      daysRemaining,
      transactionReference: activeRow.transaction_reference || activeRow.razorpay_payment_id,
      orderReference: activeRow.razorpay_order_id || activeRow.order_reference,
      lastSubscription: sanitizeSubscriptionRecord(activeRow)
    };
  }

  const latestRow = await dbAsync.get(
    `SELECT *
     FROM subscriptions
     WHERE user_id = ?
     ORDER BY created_at DESC, id DESC
     LIMIT 1`,
    [userId]
  );
  const cfg = getRazorpayTestConfig();

  return {
    isPremium: false,
    planName: 'Free',
    status: latestRow && latestRow.subscription_status === 'expired' ? 'expired' : 'free',
    priceInr: 0,
    paymentMode: latestRow?.payment_mode || (cfg.configured ? 'TEST' : 'DEMO'),
    subscriptionId: null,
    startDate: null,
    expiryDate: latestRow && latestRow.subscription_status === 'expired' ? latestRow.expiry_date : null,
    daysRemaining: 0,
    transactionReference: null,
    orderReference: null,
    lastSubscription: sanitizeSubscriptionRecord(latestRow)
  };
}

async function getUserSubscriptionHistory(userId, limit = 20) {
  await syncExpiredSubscriptions(userId);
  const safeLimit = Math.min(Math.max(Number(limit) || 20, 1), 50);
  const rows = await dbAsync.all(
    `SELECT *
     FROM subscriptions
     WHERE user_id = ?
     ORDER BY datetime(created_at) DESC, id DESC
     LIMIT ?`,
    [userId, safeLimit]
  );
  return rows.map(sanitizeSubscriptionRecord);
}

/**
 * Creates a server-side Razorpay Test Mode order for ₹49 (4900 paise) / 30 days.
 * Never trusts client-supplied prices or durations.
 */
async function createRazorpayTestOrder(userId, userInfo = {}) {
  const cfg = getRazorpayTestConfig();
  if (cfg.liveBlocked) {
    return { statusCode: 400, success: false, razorpayConfigured: false, error: cfg.error };
  }
  if (!cfg.configured) {
    return { statusCode: 503, success: false, razorpayConfigured: false, error: cfg.error };
  }

  const currentStatus = await getUserSubscriptionStatus(userId);
  const receipt = `ps_prem_${userId}_${Date.now()}`.slice(0, 40);

  let rzpOrder;
  try {
    const rzp = createRazorpaySdkInstance(cfg);
    rzpOrder = await rzp.orders.create({
      amount: PREMIUM_PRICE_PAISE,
      currency: 'INR',
      receipt,
      notes: {
        userId: String(userId),
        planName: 'Premium',
        durationDays: String(PREMIUM_DURATION_DAYS),
        mode: 'TEST'
      }
    });
  } catch (err) {
    const msg = err?.error?.description || err?.message || 'Failed to initialize Razorpay Test Mode order.';
    console.error('Razorpay orders.create error:', msg);
    return { statusCode: 502, success: false, razorpayConfigured: true, error: msg };
  }

  if (!rzpOrder || !rzpOrder.id || Number(rzpOrder.amount) !== PREMIUM_PRICE_PAISE) {
    return { statusCode: 502, success: false, razorpayConfigured: true, error: 'Unexpected order payload returned by Razorpay.' };
  }

  await dbAsync.run(
    `INSERT INTO subscriptions (
       user_id, plan_name, subscription_status, payment_status,
       amount_inr, amount_paise, currency, payment_mode, payment_provider,
       order_reference, razorpay_order_id
     ) VALUES (?, 'Premium', 'pending', 'pending', ?, ?, 'INR', 'TEST', 'razorpay_test', ?, ?)`,
    [userId, PREMIUM_PRICE_INR, PREMIUM_PRICE_PAISE, rzpOrder.id, rzpOrder.id]
  );

  return {
    statusCode: 200,
    success: true,
    testMode: true,
    razorpayConfigured: true,
    keyId: cfg.keyId,
    order: {
      orderId: rzpOrder.id,
      amount: PREMIUM_PRICE_PAISE,
      amountInr: PREMIUM_PRICE_INR,
      currency: 'INR',
      durationDays: PREMIUM_DURATION_DAYS,
      receipt: rzpOrder.receipt || receipt,
      alreadyActive: Boolean(currentStatus.isPremium),
      currentExpiryDate: currentStatus.expiryDate || null,
      prefill: {
        name: userInfo.name || '',
        email: userInfo.email || ''
      }
    }
  };
}

/**
 * Shared atomic 30-day activation helper for a pending Razorpay order.
 * Prevents duplicate activation across simultaneous checkout callback & webhook calls.
 */
async function activatePendingRazorpayRow(orderRow, { paymentId, signature = null, viaWebhook = false, isDemoFallback = false }) {
  const userId = orderRow.user_id;
  const existingStatus = await getUserSubscriptionStatus(userId);
  const now = new Date();
  let startDateObj = now;
  if (existingStatus.isPremium && existingStatus.expiryDate) {
    const prevExp = new Date(String(existingStatus.expiryDate).replace(' ', 'T') + 'Z');
    if (prevExp.getTime() > now.getTime()) {
      startDateObj = prevExp;
    }
  }
  const expiryDateObj = new Date(startDateObj.getTime() + PREMIUM_DURATION_DAYS * 24 * 60 * 60 * 1000);

  const upd = await dbAsync.run(
    `UPDATE subscriptions
     SET subscription_status = 'active',
         payment_status = 'success',
         razorpay_payment_id = CASE WHEN ? = 1 THEN razorpay_payment_id ELSE ? END,
         razorpay_signature = COALESCE(?, razorpay_signature),
         transaction_reference = ?,
         webhook_verified = CASE WHEN ? = 1 THEN 1 ELSE webhook_verified END,
         failure_reason = NULL,
         start_date = ?,
         expiry_date = ?,
         updated_at = CURRENT_TIMESTAMP
     WHERE id = ? AND user_id = ? AND payment_status = 'pending'`,
    [
      isDemoFallback ? 1 : 0,
      paymentId,
      signature,
      paymentId,
      viaWebhook ? 1 : 0,
      toSqliteUtc(startDateObj),
      toSqliteUtc(expiryDateObj),
      orderRow.id,
      userId
    ]
  );

  return Boolean(upd && upd.changes > 0);
}

/**
 * Verifies Razorpay Standard Checkout payment signature using Razorpay's official HMAC-SHA256 verification.
 * Never activates Premium if signature fails or order was already processed with a different payment.
 */
async function verifyRazorpayTestPayment(userId, { razorpay_order_id, razorpay_payment_id, razorpay_signature }) {
  const cfg = getRazorpayTestConfig();
  if (cfg.liveBlocked) {
    return { statusCode: 400, success: false, error: cfg.error };
  }
  if (!cfg.configured) {
    return { statusCode: 503, success: false, error: cfg.error };
  }

  const orderId = String(razorpay_order_id || '').trim();
  const paymentId = String(razorpay_payment_id || '').trim();
  const signature = String(razorpay_signature || '').trim();

  if (!orderId || !paymentId || !signature) {
    return { statusCode: 400, success: false, error: 'Missing required Razorpay verification fields (order ID, payment ID, signature).' };
  }

  const orderRow = await dbAsync.get(
    'SELECT * FROM subscriptions WHERE razorpay_order_id = ? OR order_reference = ?',
    [orderId, orderId]
  );
  if (!orderRow) {
    return { statusCode: 404, success: false, error: 'Razorpay subscription order not found.' };
  }
  if (Number(orderRow.user_id) !== Number(userId)) {
    return { statusCode: 403, success: false, error: 'Unauthorized access to this Razorpay order.' };
  }

  // Idempotency / duplicate callback handling
  if (orderRow.payment_status === 'success' && orderRow.subscription_status === 'active') {
    if (orderRow.razorpay_payment_id === paymentId) {
      const subscription = await getUserSubscriptionStatus(userId);
      return {
        statusCode: 200,
        success: true,
        alreadyProcessed: true,
        idempotent: true,
        message: 'Payment already verified. Your 30-day Premium subscription is active.',
        transaction: sanitizeSubscriptionRecord(orderRow),
        subscription
      };
    }
    return {
      statusCode: 409,
      success: false,
      alreadyProcessed: true,
      error: 'This order has already been completed with another payment ID.'
    };
  }

  // Verify official HMAC-SHA256 payment signature
  let signatureValid = false;
  try {
    signatureValid = Boolean(
      validatePaymentVerification(
        { order_id: orderId, payment_id: paymentId },
        signature,
        cfg.keySecret
      )
    );
  } catch {
    signatureValid = false;
  }

  if (!signatureValid) {
    if (orderRow.payment_status === 'pending') {
      await dbAsync.run(
        `UPDATE subscriptions
         SET subscription_status = 'failed',
             payment_status = 'failed',
             failure_reason = 'Invalid Razorpay payment signature verification failed',
             updated_at = CURRENT_TIMESTAMP
         WHERE id = ? AND user_id = ? AND payment_status = 'pending'`,
        [orderRow.id, userId]
      );
    }
    const subscription = await getUserSubscriptionStatus(userId);
    return {
      statusCode: 400,
      success: false,
      verified: false,
      error: 'Payment signature verification failed. Premium was not activated.',
      subscription
    };
  }

  // Reject if same payment ID is already bound to another row
  const existingPayRow = await dbAsync.get(
    'SELECT id FROM subscriptions WHERE razorpay_payment_id = ? AND id != ?',
    [paymentId, orderRow.id]
  );
  if (existingPayRow) {
    return {
      statusCode: 409,
      success: false,
      alreadyProcessed: true,
      error: 'Duplicate Razorpay payment ID rejected.'
    };
  }

  // If order had already failed previously before callback
  if (orderRow.payment_status !== 'pending') {
    return {
      statusCode: 409,
      success: false,
      alreadyProcessed: true,
      error: `Order is already in ${orderRow.payment_status} state and cannot be activated.`
    };
  }

  const activated = await activatePendingRazorpayRow(orderRow, {
    paymentId,
    signature,
    viaWebhook: false
  });
  if (!activated) {
    const refreshed = await dbAsync.get('SELECT * FROM subscriptions WHERE id = ?', [orderRow.id]);
    if (refreshed && refreshed.payment_status === 'success' && refreshed.razorpay_payment_id === paymentId) {
      const subscription = await getUserSubscriptionStatus(userId);
      return {
        statusCode: 200,
        success: true,
        alreadyProcessed: true,
        idempotent: true,
        message: 'Payment already verified.',
        transaction: sanitizeSubscriptionRecord(refreshed),
        subscription
      };
    }
    return { statusCode: 409, success: false, error: 'Duplicate payment activation blocked.' };
  }

  const subscription = await getUserSubscriptionStatus(userId);
  const updatedRow = await dbAsync.get('SELECT * FROM subscriptions WHERE id = ?', [orderRow.id]);
  return {
    statusCode: 200,
    success: true,
    verified: true,
    testMode: true,
    message: 'TEST MODE: Razorpay payment verified! PrepSmart Premium (₹49/month) activated for 30 days.',
    transaction: sanitizeSubscriptionRecord(updatedRow),
    subscription
  };
}

/**
 * Records payment failure or modal dismissal/cancellation for a pending Razorpay order.
 * Never alters already verified/active orders and never activates Premium.
 */
async function recordRazorpayFailureOrCancel(userId, { orderId, paymentId = null, status = 'failed', reason = '' }) {
  const cleanOrderId = String(orderId || '').trim();
  const cleanStatus = status === 'cancelled' ? 'cancelled' : 'failed';
  if (!cleanOrderId) {
    return { statusCode: 400, success: false, error: 'Valid Razorpay order ID is required.' };
  }

  const orderRow = await dbAsync.get(
    'SELECT * FROM subscriptions WHERE razorpay_order_id = ? OR order_reference = ?',
    [cleanOrderId, cleanOrderId]
  );
  if (!orderRow) {
    return { statusCode: 404, success: false, error: 'Subscription order not found.' };
  }
  if (Number(orderRow.user_id) !== Number(userId)) {
    return { statusCode: 403, success: false, error: 'Unauthorized access to subscription order.' };
  }

  // Never downgrade an already verified/active subscription
  if (orderRow.payment_status === 'success' && orderRow.subscription_status === 'active') {
    const subscription = await getUserSubscriptionStatus(userId);
    return {
      statusCode: 200,
      success: true,
      alreadyActive: true,
      subscription
    };
  }

  const cleanPaymentId = paymentId ? String(paymentId).trim() : null;
  const safeReason = String(
    reason || (cleanStatus === 'cancelled' ? 'Checkout dismissed/cancelled by user (TEST MODE)' : 'Razorpay payment failed (TEST MODE)')
  ).slice(0, 200);

  await dbAsync.run(
    `UPDATE subscriptions
     SET subscription_status = ?,
         payment_status = 'failed',
         razorpay_payment_id = COALESCE(?, razorpay_payment_id),
         transaction_reference = COALESCE(?, transaction_reference),
         failure_reason = ?,
         updated_at = CURRENT_TIMESTAMP
     WHERE id = ? AND user_id = ? AND payment_status = 'pending'`,
    [cleanStatus, cleanPaymentId, cleanPaymentId, safeReason, orderRow.id, userId]
  );

  const updatedRow = await dbAsync.get('SELECT * FROM subscriptions WHERE id = ?', [orderRow.id]);
  const subscription = await getUserSubscriptionStatus(userId);
  return {
    statusCode: 200,
    success: true,
    recordedStatus: cleanStatus,
    transaction: sanitizeSubscriptionRecord(updatedRow),
    subscription
  };
}

/**
 * Verifies Razorpay webhook HMAC-SHA256 signature and processes events idempotently.
 */
async function processRazorpayWebhook({ rawBody, signature, eventIdHeader, payload }) {
  const cfg = getRazorpayTestConfig();
  if (cfg.liveBlocked) {
    return { statusCode: 400, success: false, error: cfg.error };
  }
  const webhookSecret = cfg.webhookSecret;
  if (!webhookSecret) {
    return {
      statusCode: 503,
      success: false,
      error: 'RAZORPAY_WEBHOOK_SECRET is not configured on the server.'
    };
  }
  if (!signature || !rawBody) {
    return { statusCode: 400, success: false, error: 'Missing Razorpay webhook signature or payload.' };
  }

  let validSig = false;
  try {
    validSig = Boolean(validateWebhookSignature(rawBody, String(signature), webhookSecret));
  } catch {
    validSig = false;
  }
  if (!validSig) {
    return { statusCode: 400, success: false, error: 'Invalid Razorpay webhook signature.' };
  }

  const eventType = String(payload?.event || 'unknown');
  const paymentEntity = payload?.payload?.payment?.entity || {};
  const orderEntity = payload?.payload?.order?.entity || {};
  const orderId = String(paymentEntity.order_id || orderEntity.id || '').trim();
  const paymentId = String(paymentEntity.id || '').trim();

  const eventKey = String(eventIdHeader || '').trim() || `evt_${eventType}_${orderId}_${paymentId}`;

  // Atomic idempotency check via UNIQUE(event_id)
  try {
    await dbAsync.run(
      `INSERT INTO razorpay_webhook_events (event_id, event_type, razorpay_order_id, razorpay_payment_id, status)
       VALUES (?, ?, ?, ?, 'processing')`,
      [eventKey, eventType, orderId || null, paymentId || null]
    );
  } catch (err) {
    if (String(err?.message || '').includes('UNIQUE')) {
      return {
        statusCode: 200,
        success: true,
        duplicate: true,
        message: 'Duplicate webhook event ignored cleanly (idempotent).'
      };
    }
    throw err;
  }

  if (!orderId) {
    await dbAsync.run(`UPDATE razorpay_webhook_events SET status = 'ignored_no_order' WHERE event_id = ?`, [eventKey]);
    return { statusCode: 200, success: true, ignored: true };
  }

  const orderRow = await dbAsync.get(
    'SELECT * FROM subscriptions WHERE razorpay_order_id = ? OR order_reference = ?',
    [orderId, orderId]
  );
  if (!orderRow) {
    await dbAsync.run(`UPDATE razorpay_webhook_events SET status = 'order_not_found' WHERE event_id = ?`, [eventKey]);
    return { statusCode: 200, success: true, ignored: true, reason: 'Order not found locally.' };
  }

  if (eventType === 'payment.captured' || eventType === 'order.paid') {
    const paidAmount = Number(paymentEntity.amount || orderEntity.amount || 0);
    const paidCurrency = String(paymentEntity.currency || orderEntity.currency || 'INR').toUpperCase();
    if (paidAmount !== PREMIUM_PRICE_PAISE || paidCurrency !== 'INR') {
      await dbAsync.run(`UPDATE razorpay_webhook_events SET status = 'amount_mismatch' WHERE event_id = ?`, [eventKey]);
      return { statusCode: 400, success: false, error: 'Payment amount/currency mismatch.' };
    }

    if (orderRow.payment_status === 'success' && orderRow.razorpay_payment_id === paymentId) {
      await dbAsync.run('UPDATE subscriptions SET webhook_verified = 1, updated_at = CURRENT_TIMESTAMP WHERE id = ?', [orderRow.id]);
      await dbAsync.run(`UPDATE razorpay_webhook_events SET status = 'already_active' WHERE event_id = ?`, [eventKey]);
      return { statusCode: 200, success: true, duplicate: true, message: 'Already activated via checkout callback; marked webhook verified.' };
    }

    if (orderRow.payment_status === 'pending' && paymentId) {
      await activatePendingRazorpayRow(orderRow, { paymentId, signature: null, viaWebhook: true });
      await dbAsync.run(`UPDATE razorpay_webhook_events SET status = 'activated' WHERE event_id = ?`, [eventKey]);
      return { statusCode: 200, success: true, activated: true };
    }

    await dbAsync.run(`UPDATE razorpay_webhook_events SET status = 'skipped_state' WHERE event_id = ?`, [eventKey]);
    return { statusCode: 200, success: true, ignored: true };
  }

  if (eventType === 'payment.failed') {
    const reason = String(paymentEntity.error_description || paymentEntity.error_reason || 'Webhook payment.failed').slice(0, 200);
    if (orderRow.payment_status === 'pending') {
      await dbAsync.run(
        `UPDATE subscriptions
         SET subscription_status = 'failed',
             payment_status = 'failed',
             razorpay_payment_id = COALESCE(?, razorpay_payment_id),
             transaction_reference = COALESCE(?, transaction_reference),
             failure_reason = ?,
             webhook_verified = 1,
             updated_at = CURRENT_TIMESTAMP
         WHERE id = ? AND payment_status = 'pending'`,
        [paymentId || null, paymentId || null, reason, orderRow.id]
      );
    }
    await dbAsync.run(`UPDATE razorpay_webhook_events SET status = 'failed_recorded' WHERE event_id = ?`, [eventKey]);
    return { statusCode: 200, success: true, paymentFailedRecorded: true };
  }

  await dbAsync.run(`UPDATE razorpay_webhook_events SET status = 'ignored_event' WHERE event_id = ?`, [eventKey]);
  return { statusCode: 200, success: true, ignored: true };
}

/**
 * Admin metrics & combined Demo + Razorpay Test subscription ledger.
 */
async function getAdminSubscriptionMetrics(limit = 50) {
  await syncExpiredSubscriptions();

  const summary = await dbAsync.get(`
    SELECT
      COUNT(DISTINCT CASE
        WHEN plan_name = 'Premium'
         AND subscription_status = 'active'
         AND payment_status = 'success'
         AND datetime(expiry_date) > datetime('now')
        THEN user_id END
      ) AS totalPremiumUsers,
      COUNT(CASE
        WHEN plan_name = 'Premium'
         AND subscription_status = 'active'
         AND payment_status = 'success'
         AND datetime(expiry_date) > datetime('now')
        THEN 1 END
      ) AS activeSubscriptions,
      COUNT(CASE
        WHEN subscription_status = 'expired'
        THEN 1 END
      ) AS expiredSubscriptions,
      COUNT(CASE
        WHEN subscription_status = 'cancelled'
        THEN 1 END
      ) AS cancelledPayments,
      COUNT(CASE
        WHEN payment_status = 'failed'
         AND COALESCE(subscription_status, '') != 'cancelled'
        THEN 1 END
      ) AS failedPayments,
      COUNT(CASE
        WHEN payment_status = 'success'
         AND UPPER(COALESCE(payment_mode, '')) = 'DEMO'
        THEN 1 END
      ) AS demoSuccessCount,
      COALESCE(SUM(CASE
        WHEN payment_status = 'success'
         AND UPPER(COALESCE(payment_mode, '')) = 'DEMO'
        THEN amount_inr ELSE 0 END
      ), 0) AS demoTotalInr,
      COUNT(CASE
        WHEN payment_status = 'success'
         AND UPPER(COALESCE(payment_mode, '')) = 'TEST'
        THEN 1 END
      ) AS testSuccessCount,
      COALESCE(SUM(CASE
        WHEN payment_status = 'success'
         AND UPPER(COALESCE(payment_mode, '')) = 'TEST'
        THEN amount_inr ELSE 0 END
      ), 0) AS testTotalInr,
      COUNT(CASE
        WHEN payment_status = 'success'
         AND UPPER(COALESCE(payment_mode, '')) = 'LIVE'
        THEN 1 END
      ) AS realSuccessCount,
      COALESCE(SUM(CASE
        WHEN payment_status = 'success'
         AND UPPER(COALESCE(payment_mode, '')) = 'LIVE'
        THEN amount_inr ELSE 0 END
      ), 0) AS realTotalInr
    FROM subscriptions
  `);

  const safeLimit = Math.min(Math.max(Number(limit) || 50, 1), 100);
  const rows = await dbAsync.all(
    `SELECT s.*, u.name AS user_name, u.email AS user_email
     FROM subscriptions s
     JOIN users u ON u.id = s.user_id
     ORDER BY datetime(s.created_at) DESC, s.id DESC
     LIMIT ?`,
    [safeLimit]
  );

  return {
    summary: {
      totalPremiumUsers: Number(summary?.totalPremiumUsers || 0),
      activeSubscriptions: Number(summary?.activeSubscriptions || 0),
      expiredSubscriptions: Number(summary?.expiredSubscriptions || 0),
      cancelledPayments: Number(summary?.cancelledPayments || 0),
      failedPayments: Number(summary?.failedPayments || 0),
      demoSuccessCount: Number(summary?.demoSuccessCount || 0),
      demoTotalInr: Number(summary?.demoTotalInr || 0),
      testSuccessCount: Number(summary?.testSuccessCount || 0),
      testTotalInr: Number(summary?.testTotalInr || 0),
      realSuccessCount: Number(summary?.realSuccessCount || 0),
      realTotalInr: Number(summary?.realTotalInr || 0)
    },
    records: rows.map((r) => ({
      ...sanitizeSubscriptionRecord(r),
      userName: r.user_name,
      userEmail: r.user_email
    }))
  };
}

/**
 * Returns whether server-signed Demo Payment fallback is allowed (ONLY when no live key & no valid rzp_test_ keys).
 */
function getDemoFallbackStatus() {
  const cfg = getRazorpayTestConfig();
  if (cfg.liveBlocked) {
    return { active: false, statusCode: 400, error: cfg.error };
  }
  if (cfg.configured) {
    return {
      active: false,
      statusCode: 409,
      error: 'Razorpay Test Mode keys are configured; use Razorpay Test Checkout instead of Demo fallback.'
    };
  }
  return { active: true, statusCode: 200, modeLabel: 'SIMULATED / TEST ONLY' };
}

/**
 * Step 1 (Demo Fallback - SIMULATED / TEST ONLY):
 * Creates a pending ₹49 Demo order and returns a server-signed HMAC challenge token.
 */
async function createDemoFallbackOrder(userId) {
  const gate = getDemoFallbackStatus();
  if (!gate.active) {
    return { statusCode: gate.statusCode, success: false, demoFallback: false, error: gate.error };
  }

  const currentStatus = await getUserSubscriptionStatus(userId);
  const orderId = `DEMO_ORD_${crypto.randomBytes(6).toString('hex').toUpperCase()}`;
  const paymentId = `DEMO_PAY_${crypto.randomBytes(6).toString('hex').toUpperCase()}`;
  const signature = computeDemoPaymentSignature({
    userId,
    orderId,
    paymentId,
    amountPaise: PREMIUM_PRICE_PAISE,
    currency: 'INR'
  });

  await dbAsync.run(
    `INSERT INTO subscriptions (
       user_id, plan_name, subscription_status, payment_status,
       amount_inr, amount_paise, currency, payment_mode, payment_provider, order_reference
     ) VALUES (?, 'Premium', 'pending', 'pending', ?, ?, 'INR', 'DEMO', 'demo_hmac_fallback', ?)`,
    [userId, PREMIUM_PRICE_INR, PREMIUM_PRICE_PAISE, orderId]
  );

  return {
    statusCode: 200,
    success: true,
    testMode: true,
    demoFallback: true,
    modeLabel: 'SIMULATED / TEST ONLY',
    order: {
      orderId,
      paymentId,
      signature,
      amount: PREMIUM_PRICE_PAISE,
      amountInr: PREMIUM_PRICE_INR,
      currency: 'INR',
      durationDays: PREMIUM_DURATION_DAYS,
      alreadyActive: Boolean(currentStatus.isPremium),
      currentExpiryDate: currentStatus.expiryDate || null
    }
  };
}

/**
 * Step 2 (Demo Fallback - SIMULATED / TEST ONLY):
 * Verifies server-issued HMAC signature, prevents duplicate/replay attacks, and activates 30-day Premium atomically.
 */
async function verifyDemoFallbackPayment(userId, { demo_order_id, demo_payment_id, demo_signature }) {
  const gate = getDemoFallbackStatus();
  if (!gate.active) {
    return { statusCode: gate.statusCode, success: false, error: gate.error };
  }

  const orderId = String(demo_order_id || '').trim();
  const paymentId = String(demo_payment_id || '').trim();
  const providedSig = String(demo_signature || '').trim();

  if (!orderId || !paymentId || !providedSig) {
    return {
      statusCode: 400,
      success: false,
      error: 'Missing required demo verification fields (demo_order_id, demo_payment_id, demo_signature).'
    };
  }

  const orderRow = await dbAsync.get(
    'SELECT * FROM subscriptions WHERE order_reference = ?',
    [orderId]
  );
  if (!orderRow) {
    return { statusCode: 404, success: false, error: 'Demo subscription order not found.' };
  }
  if (Number(orderRow.user_id) !== Number(userId)) {
    return { statusCode: 403, success: false, error: 'Unauthorized access to demo subscription order.' };
  }
  if (orderRow.payment_provider !== 'demo_hmac_fallback') {
    return { statusCode: 400, success: false, error: 'Order provider mismatch for demo verification.' };
  }

  // Prevent replay / duplicate payment activation
  if (orderRow.payment_status !== 'pending' || orderRow.subscription_status !== 'pending') {
    return {
      statusCode: 409,
      success: false,
      alreadyProcessed: true,
      replayBlocked: true,
      error: 'Duplicate demo payment or replay attempt blocked.'
    };
  }

  const expectedSig = computeDemoPaymentSignature({
    userId,
    orderId,
    paymentId,
    amountPaise: Number(orderRow.amount_paise || PREMIUM_PRICE_PAISE),
    currency: orderRow.currency || 'INR'
  });

  if (!isSafeHexMatch(expectedSig, providedSig)) {
    await dbAsync.run(
      `UPDATE subscriptions
       SET subscription_status = 'failed',
           payment_status = 'failed',
           failure_reason = 'Invalid demo payment HMAC signature verification failed',
           updated_at = CURRENT_TIMESTAMP
       WHERE id = ? AND user_id = ? AND payment_status = 'pending'`,
      [orderRow.id, userId]
    );
    const subscription = await getUserSubscriptionStatus(userId);
    return {
      statusCode: 400,
      success: false,
      verified: false,
      error: 'Demo payment signature verification failed. Premium was not activated.',
      subscription
    };
  }

  const dupTxnRow = await dbAsync.get(
    'SELECT id FROM subscriptions WHERE transaction_reference = ? AND id != ?',
    [paymentId, orderRow.id]
  );
  if (dupTxnRow) {
    return {
      statusCode: 409,
      success: false,
      alreadyProcessed: true,
      replayBlocked: true,
      error: 'Duplicate demo payment ID rejected.'
    };
  }

  const activated = await activatePendingRazorpayRow(orderRow, {
    paymentId,
    signature: providedSig,
    viaWebhook: false,
    isDemoFallback: true
  });
  if (!activated) {
    return {
      statusCode: 409,
      success: false,
      alreadyProcessed: true,
      replayBlocked: true,
      error: 'Concurrent duplicate demo payment activation blocked.'
    };
  }

  const subscription = await getUserSubscriptionStatus(userId);
  const updatedRow = await dbAsync.get('SELECT * FROM subscriptions WHERE id = ?', [orderRow.id]);
  return {
    statusCode: 200,
    success: true,
    verified: true,
    simulated: true,
    modeLabel: 'SIMULATED / TEST ONLY',
    message: 'SIMULATED / TEST ONLY: Demo payment verified! PrepSmart Premium (₹49/month) activated for 30 days.',
    transaction: sanitizeSubscriptionRecord(updatedRow),
    subscription
  };
}

/**
 * Records Failed or Cancelled outcome for a pending Demo fallback order.
 * Never activates Premium and never downgrades an already active row.
 */
async function recordDemoFallbackFailureOrCancel(userId, { orderId, paymentId = null, status = 'failed', reason = '' }) {
  const gate = getDemoFallbackStatus();
  if (!gate.active) {
    return { statusCode: gate.statusCode, success: false, error: gate.error };
  }

  const cleanOrderId = String(orderId || '').trim();
  const cleanStatus = status === 'cancelled' ? 'cancelled' : 'failed';
  if (!cleanOrderId) {
    return { statusCode: 400, success: false, error: 'Valid demo order ID is required.' };
  }

  const orderRow = await dbAsync.get(
    'SELECT * FROM subscriptions WHERE order_reference = ?',
    [cleanOrderId]
  );
  if (!orderRow) {
    return { statusCode: 404, success: false, error: 'Demo subscription order not found.' };
  }
  if (Number(orderRow.user_id) !== Number(userId)) {
    return { statusCode: 403, success: false, error: 'Unauthorized access to demo subscription order.' };
  }
  if (orderRow.payment_status !== 'pending' || orderRow.subscription_status !== 'pending') {
    const subscription = await getUserSubscriptionStatus(userId);
    return {
      statusCode: 409,
      success: false,
      alreadyProcessed: true,
      error: `Order is already finalized (${orderRow.subscription_status}).`,
      subscription
    };
  }

  const cleanPaymentId = paymentId ? String(paymentId).trim() : null;
  const safeReason = String(
    reason || (cleanStatus === 'cancelled' ? 'SIMULATED / TEST ONLY: Checkout cancelled by user' : 'SIMULATED / TEST ONLY: Demo payment failed')
  ).slice(0, 200);

  await dbAsync.run(
    `UPDATE subscriptions
     SET subscription_status = ?,
         payment_status = 'failed',
         transaction_reference = COALESCE(?, transaction_reference),
         failure_reason = ?,
         updated_at = CURRENT_TIMESTAMP
     WHERE id = ? AND user_id = ? AND payment_status = 'pending'`,
    [cleanStatus, cleanPaymentId, safeReason, orderRow.id, userId]
  );

  const updatedRow = await dbAsync.get('SELECT * FROM subscriptions WHERE id = ?', [orderRow.id]);
  const subscription = await getUserSubscriptionStatus(userId);
  return {
    statusCode: 200,
    success: true,
    simulated: true,
    modeLabel: 'SIMULATED / TEST ONLY',
    recordedStatus: cleanStatus,
    transaction: sanitizeSubscriptionRecord(updatedRow),
    subscription
  };
}

module.exports = {
  PREMIUM_PRICE_INR,
  PREMIUM_PRICE_PAISE,
  PREMIUM_DURATION_DAYS,
  SUBSCRIPTION_PLANS,
  getRazorpayTestConfig,
  getDemoFallbackStatus,
  syncExpiredSubscriptions,
  getUserSubscriptionStatus,
  getUserSubscriptionHistory,
  createRazorpayTestOrder,
  verifyRazorpayTestPayment,
  recordRazorpayFailureOrCancel,
  processRazorpayWebhook,
  createDemoFallbackOrder,
  verifyDemoFallbackPayment,
  recordDemoFallbackFailureOrCancel,
  getAdminSubscriptionMetrics
};
