import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  BadgeCheck,
  Calendar,
  Check,
  Clock,
  Crown,
  FlaskConical,
  History,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  X,
  XCircle
} from 'lucide-react';
import AppShell from '../components/AppShell';
import { apiCall } from '../services/api';

function formatDate(dateStr) {
  if (!dateStr) return '—';
  const normalized = String(dateStr).includes('T')
    ? String(dateStr)
    : `${String(dateStr).replace(' ', 'T')}Z`;
  const d = new Date(normalized);
  if (Number.isNaN(d.getTime())) return String(dateStr);
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

function loadRazorpayCheckoutScript() {
  if (window.Razorpay) return Promise.resolve(true);
  return new Promise((resolve) => {
    const existing = document.querySelector('script[data-razorpay-checkout="true"]');
    if (existing) {
      existing.addEventListener('load', () => resolve(Boolean(window.Razorpay)), { once: true });
      existing.addEventListener('error', () => resolve(false), { once: true });
      return;
    }
    const s = document.createElement('script');
    s.src = 'https://checkout.razorpay.com/v1/checkout.js';
    s.async = true;
    s.setAttribute('data-razorpay-checkout', 'true');
    s.onload = () => resolve(Boolean(window.Razorpay));
    s.onerror = () => resolve(false);
    document.head.appendChild(s);
  });
}

export default function SubscriptionPage() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [plans, setPlans] = useState([]);
  const [subscription, setSubscription] = useState(null);
  const [history, setHistory] = useState([]);
  const [notice, setNotice] = useState(null);
  const [checkoutBusy, setCheckoutBusy] = useState(false);

  const [paymentModeConfig, setPaymentModeConfig] = useState({
    razorpayConfigured: false,
    demoFallbackEnabled: true,
    activeProvider: 'demo_hmac_fallback',
    modeLabel: 'SIMULATED / TEST ONLY'
  });

  // Server-signed HMAC Demo Fallback Modal state
  const [demoModalOpen, setDemoModalOpen] = useState(false);
  const [demoOrderLoading, setDemoOrderLoading] = useState(false);
  const [demoOrder, setDemoOrder] = useState(null);
  const [demoOutcomeBusy, setDemoOutcomeBusy] = useState('');
  const [demoFeedback, setDemoFeedback] = useState(null);

  const loadSubscriptionData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [plansRes, statusRes, histRes] = await Promise.all([
        apiCall('/api/subscription/plans'),
        apiCall('/api/subscription/status'),
        apiCall('/api/subscription/history')
      ]);

      if (!plansRes.success || !statusRes.success) {
        setError(statusRes.error || plansRes.error || 'Failed to load subscription details.');
      } else {
        setPlans(plansRes.plans || []);
        setSubscription(statusRes.subscription || null);
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent('prepsmart:subscription-updated', {
            detail: { isPremium: Boolean(statusRes.subscription?.isPremium) }
          }));
        }
        setHistory(histRes.success ? histRes.history || [] : []);
        setPaymentModeConfig({
          razorpayConfigured: Boolean(statusRes.razorpayConfigured ?? plansRes.razorpayConfigured),
          demoFallbackEnabled: Boolean(statusRes.demoFallbackEnabled ?? plansRes.demoFallbackEnabled),
          activeProvider: statusRes.activeProvider || plansRes.activeProvider || 'demo_hmac_fallback',
          modeLabel: statusRes.modeLabel || plansRes.modeLabel || 'SIMULATED / TEST ONLY'
        });
      }
    } catch {
      setError('Unable to reach subscription service. Please try again.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSubscriptionData();
  }, [loadSubscriptionData]);

  const startRazorpayCheckout = async () => {
    const orderRes = await apiCall('/api/subscription/razorpay/create-order', 'POST', { planId: 'premium' });
    if (!orderRes.success || !orderRes.order?.orderId || !orderRes.keyId) {
      setNotice({
        type: 'error',
        text: orderRes.error || 'Unable to start Razorpay Test Checkout.'
      });
      return;
    }

    const loaded = await loadRazorpayCheckoutScript();
    if (!loaded || typeof window.Razorpay !== 'function') {
      setNotice({
        type: 'error',
        text: 'Unable to load Razorpay Checkout script. Check internet connectivity and retry.'
      });
      return;
    }

    let outcomeHandled = false;
    const orderData = orderRes.order;

    const rzp = new window.Razorpay({
      key: orderRes.keyId,
      amount: orderData.amount,
      currency: orderData.currency || 'INR',
      name: 'PrepSmart',
      description: 'PrepSmart Premium — 30 Days (TEST MODE)',
      order_id: orderData.orderId,
      prefill: orderData.prefill || {},
      notes: { mode: 'TEST', plan: 'Premium' },
      theme: { color: '#2563eb' },
      handler: async (paymentResp) => {
        outcomeHandled = true;
        setNotice({ type: 'success', text: 'Verifying Razorpay payment signature with server...' });
        const verifyRes = await apiCall('/api/subscription/razorpay/verify', 'POST', {
          razorpay_order_id: paymentResp?.razorpay_order_id || orderData.orderId,
          razorpay_payment_id: paymentResp?.razorpay_payment_id,
          razorpay_signature: paymentResp?.razorpay_signature
        });

        if (verifyRes.success && verifyRes.subscription?.isPremium) {
          setNotice({
            type: 'success',
            text:
              verifyRes.message ||
              `TEST MODE: PrepSmart Premium active until ${formatDate(verifyRes.subscription?.expiryDate)} (${verifyRes.transaction?.razorpayPaymentId || ''}).`
          });
        } else {
          setNotice({
            type: 'error',
            text: verifyRes.error || 'Payment verification failed on server. Premium was not activated.'
          });
        }
        await loadSubscriptionData();
      },
      modal: {
        ondismiss: async () => {
          if (outcomeHandled) return;
          outcomeHandled = true;
          await apiCall('/api/subscription/razorpay/failure', 'POST', {
            orderId: orderData.orderId,
            status: 'cancelled',
            reason: 'Checkout dismissed by user (TEST MODE)'
          });
          setNotice({
            type: 'error',
            text: 'Razorpay checkout cancelled. Your current plan remains unchanged.'
          });
          await loadSubscriptionData();
        }
      }
    });

    if (typeof rzp.on === 'function') {
      rzp.on('payment.failed', async (failResp) => {
        if (outcomeHandled) return;
        outcomeHandled = true;
        const errMeta = failResp?.error || {};
        await apiCall('/api/subscription/razorpay/failure', 'POST', {
          orderId: errMeta?.metadata?.order_id || orderData.orderId,
          paymentId: errMeta?.metadata?.payment_id || null,
          status: 'failed',
          reason: errMeta?.description || errMeta?.reason || 'Razorpay payment failed (TEST MODE)'
        });
        setNotice({
          type: 'error',
          text: errMeta?.description
            ? `Payment failed (${errMeta.description}). Your account remains unchanged.`
            : 'Razorpay payment failed. Your account remains unchanged.'
        });
        await loadSubscriptionData();
      });
    }

    rzp.open();
  };

  const openHmacDemoCheckout = async () => {
    setDemoFeedback(null);
    setDemoOrder(null);
    setDemoOutcomeBusy('');
    setDemoModalOpen(true);
    setDemoOrderLoading(true);

    const res = await apiCall('/api/subscription/demo/create-order', 'POST', { planId: 'premium' });
    setDemoOrderLoading(false);

    if (res.success && res.order?.orderId && res.order?.signature) {
      setDemoOrder(res.order);
    } else {
      setDemoFeedback({
        type: 'error',
        text: res.error || 'Could not initialize server-signed demo order.'
      });
    }
  };

  const handleDemoOutcome = async (outcome) => {
    if (!demoOrder?.orderId || demoOutcomeBusy) return;
    setDemoOutcomeBusy(outcome);
    setDemoFeedback(null);

    try {
      if (outcome === 'success') {
        const res = await apiCall('/api/subscription/demo/verify', 'POST', {
          demo_order_id: demoOrder.orderId,
          demo_payment_id: demoOrder.paymentId,
          demo_signature: demoOrder.signature
        });
        setDemoOrder(null);
        if (res.success && res.subscription?.isPremium) {
          const msg =
            res.message ||
            `SIMULATED / TEST ONLY: Demo payment verified! Active until ${formatDate(res.subscription?.expiryDate)}.`;
          setDemoFeedback({ type: 'success', text: msg });
          setNotice({ type: 'success', text: msg });
        } else {
          const errMsg = res.error || 'Demo signature verification failed. Premium was not activated.';
          setDemoFeedback({ type: 'error', text: errMsg });
          setNotice({ type: 'error', text: errMsg });
        }
        await loadSubscriptionData();
        return;
      }

      const statusType = outcome === 'cancelled' ? 'cancelled' : 'failed';
      const res = await apiCall('/api/subscription/demo/failure', 'POST', {
        orderId: demoOrder.orderId,
        paymentId: statusType === 'failed' ? demoOrder.paymentId : null,
        status: statusType,
        reason:
          statusType === 'cancelled'
            ? 'SIMULATED / TEST ONLY: Checkout cancelled by user'
            : 'SIMULATED / TEST ONLY: Simulated payment failure'
      });
      setDemoOrder(null);

      const msg =
        res.error ||
        (statusType === 'cancelled'
          ? 'SIMULATED / TEST ONLY: Demo checkout cancelled. Your current plan remains unchanged.'
          : 'SIMULATED / TEST ONLY: Demo payment failed. Your account remains on the Free plan.');
      setDemoFeedback({ type: 'error', text: msg });
      setNotice({ type: 'error', text: msg });
      if (statusType === 'cancelled') {
        setDemoModalOpen(false);
      }
      await loadSubscriptionData();
    } finally {
      setDemoOutcomeBusy('');
    }
  };

  const handleCloseDemoModal = async () => {
    if (demoOrder?.orderId && !demoOutcomeBusy) {
      await handleDemoOutcome('cancelled');
      return;
    }
    setDemoModalOpen(false);
  };

  const handleStartCheckout = async () => {
    if (checkoutBusy) return;
    setCheckoutBusy(true);
    setNotice(null);

    try {
      const statusRes = await apiCall('/api/subscription/status');
      if (!statusRes.success) {
        setNotice({ type: 'error', text: statusRes.error || 'Unable to verify payment configuration.' });
        return;
      }
      const nextCfg = {
        razorpayConfigured: Boolean(statusRes.razorpayConfigured),
        demoFallbackEnabled: Boolean(statusRes.demoFallbackEnabled),
        activeProvider: statusRes.activeProvider || 'demo_hmac_fallback',
        modeLabel: statusRes.modeLabel || 'SIMULATED / TEST ONLY'
      };
      setPaymentModeConfig(nextCfg);

      if (nextCfg.razorpayConfigured) {
        await startRazorpayCheckout();
        return;
      }
      if (nextCfg.demoFallbackEnabled) {
        await openHmacDemoCheckout();
        return;
      }
      setNotice({
        type: 'error',
        text: 'Payment checkout is currently unavailable (Live Mode is strictly disabled).'
      });
    } finally {
      setCheckoutBusy(false);
    }
  };

  const isPremium = Boolean(subscription?.isPremium);
  const statusBadgeClass = isPremium
    ? 'ps-sub-status-pill active'
    : subscription?.status === 'expired'
      ? 'ps-sub-status-pill expired'
      : 'ps-sub-status-pill free';

  const statusText = isPremium
    ? 'Premium Active'
    : subscription?.status === 'expired'
      ? 'Expired (Free Plan)'
      : 'Free Plan';

  const freePlan = plans.find((p) => p.id === 'free') || {
    name: 'Free',
    priceLabel: '₹0',
    billingCycle: 'Forever free',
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
  };

  const premiumPlan = plans.find((p) => p.id === 'premium') || {
    name: 'Premium',
    priceLabel: '₹49',
    billingCycle: 'per month',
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
  };

  return (
    <AppShell title="PrepSmart Premium">
      <div className="ps-sub-page" id="react-subscription-page">
        <div className="ps-sub-topbar">
          <button
            type="button"
            className="ps-btn ps-btn-outline ps-sub-back-btn"
            onClick={() => navigate('/dashboard')}
          >
            <ArrowLeft size={16} />
            <span>Back to Dashboard</span>
          </button>

          <span className={statusBadgeClass} id="react-sub-status-badge">
            <Crown size={14} />
            <span>{statusText}</span>
          </span>
        </div>

        <div className="ps-sub-demo-banner" role="note" id="react-sub-mode-banner">
          {paymentModeConfig.razorpayConfigured ? (
            <ShieldCheck size={18} className="ps-sub-demo-icon" />
          ) : (
            <FlaskConical size={18} className="ps-sub-demo-icon" />
          )}
          <div>
            {paymentModeConfig.razorpayConfigured ? (
              <>
                <strong>RAZORPAY TEST MODE</strong> — ₹49/month (30 days validity) via Razorpay Standard Checkout. Real
                money is never charged, renewal is manual only, and Live Mode is disabled.
              </>
            ) : (
              <>
                <strong>SIMULATED / TEST ONLY</strong> — ₹49/month (30 days validity) via server-signed HMAC Demo
                Checkout fallback because Razorpay Test keys are not configured. Manual renewal only; no real money is
                charged.
              </>
            )}
          </div>
        </div>

        {notice && (
          <div
            className={`ps-alert ${notice.type === 'success' ? 'ps-alert-success' : 'ps-alert-error'}`}
            role="status"
            id="react-sub-notice"
          >
            <span>{notice.text}</span>
          </div>
        )}

        {error && (
          <div className="ps-alert ps-alert-error" role="alert" style={{ justifyContent: 'space-between' }}>
            <span>{error}</span>
            <button type="button" className="ps-btn ps-btn-outline" onClick={loadSubscriptionData}>
              <RefreshCw size={14} />
              <span>Retry</span>
            </button>
          </div>
        )}

        {loading ? (
          <div className="ps-dash-stack">
            <div className="ps-card ps-skeleton-box" style={{ height: 120 }} />
            <div className="ps-sub-plans-grid">
              <div className="ps-card ps-skeleton-box" style={{ height: 320 }} />
              <div className="ps-card ps-skeleton-box" style={{ height: 320 }} />
            </div>
          </div>
        ) : (
          <>
            <section className="ps-card ps-sub-summary-card" aria-label="Current Subscription Status">
              <div className="ps-sub-summary-main">
                <div className="ps-sub-summary-icon">
                  <Crown size={22} />
                </div>
                <div>
                  <div className="ps-sub-summary-kicker">Current Subscription</div>
                  <h1 className="ps-sub-summary-title">
                    {isPremium ? 'PrepSmart Premium (₹49/month • 30 days validity)' : 'PrepSmart Free Plan (₹0)'}
                  </h1>
                  <p className="ps-sub-summary-sub">
                    {isPremium
                      ? `Active until ${formatDate(subscription.expiryDate)} (${subscription.daysRemaining} day${subscription.daysRemaining === 1 ? '' : 's'} remaining) • Manual renewal only (+30 days per verified ₹49 payment)`
                      : subscription?.status === 'expired'
                        ? `Previous Premium expired on ${formatDate(subscription.expiryDate)}. Core Free modules remain unlocked. Renew manually anytime for ₹49/month (30 days validity).`
                        : 'Core placement preparation modules are unlocked. Upgrade anytime for ₹49/month (30 days validity • manual renewal only).'}
                  </p>
                </div>
              </div>

              <div className="ps-sub-summary-meta">
                {isPremium && (
                  <>
                    <div className="ps-sub-meta-chip">
                      <Calendar size={14} />
                      <span>Started: {formatDate(subscription.startDate)}</span>
                    </div>
                    <div className="ps-sub-meta-chip">
                      <Clock size={14} />
                      <span>Expires: {formatDate(subscription.expiryDate)}</span>
                    </div>
                    {subscription.transactionReference && (
                      <div className="ps-sub-meta-chip">
                        <ShieldCheck size={14} />
                        <span>Ref: {subscription.transactionReference}</span>
                      </div>
                    )}
                  </>
                )}
                {!isPremium && (
                  <button
                    type="button"
                    className="ps-btn ps-btn-primary"
                    id="react-btn-subscribe-top"
                    disabled={checkoutBusy}
                    onClick={handleStartCheckout}
                  >
                    <Sparkles size={16} />
                    <span>{checkoutBusy ? 'Preparing Checkout...' : 'Subscribe Now – ₹49/month'}</span>
                  </button>
                )}
              </div>
            </section>

            <section className="ps-sub-plans-grid" aria-label="Subscription Plans Comparison">
              <article className={`ps-card ps-sub-plan-card ${!isPremium ? 'current' : ''}`}>
                <div className="ps-sub-plan-head">
                  <span className="ps-sub-plan-badge">Core Access</span>
                  {!isPremium && <span className="ps-sub-current-tag">Current Plan</span>}
                </div>
                <h2 className="ps-sub-plan-name">{freePlan.name} Plan</h2>
                <div className="ps-sub-plan-price">
                  <span className="ps-sub-price-amt">{freePlan.priceLabel}</span>
                  <span className="ps-sub-price-cycle">/ {freePlan.billingCycle}</span>
                </div>
                <p className="ps-sub-plan-desc">{freePlan.description}</p>

                <ul className="ps-sub-feature-list">
                  {(freePlan.features || []).map((feat) => (
                    <li key={feat}>
                      <Check size={15} className="ps-sub-check free" />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>

                <div className="ps-sub-plan-footer">
                  <button
                    type="button"
                    className="ps-btn ps-btn-outline"
                    style={{ width: '100%' }}
                    onClick={() => navigate('/dashboard')}
                  >
                    {isPremium ? 'Included in Your Account' : 'Continue with Free Plan'}
                  </button>
                </div>
              </article>

              <article className={`ps-card ps-sub-plan-card featured ${isPremium ? 'current' : ''}`}>
                <div className="ps-sub-plan-head">
                  <span className="ps-sub-plan-badge premium">Recommended</span>
                  {isPremium && <span className="ps-sub-current-tag active">Active</span>}
                </div>
                <h2 className="ps-sub-plan-name">{premiumPlan.name} Plan</h2>
                <div className="ps-sub-plan-price">
                  <span className="ps-sub-price-amt">{premiumPlan.priceLabel}</span>
                  <span className="ps-sub-price-cycle">/ month (30 days validity)</span>
                </div>
                <p className="ps-sub-plan-desc">{premiumPlan.description} Manual renewal only — no automatic charges.</p>

                <ul className="ps-sub-feature-list">
                  {(premiumPlan.features || []).map((feat) => (
                    <li key={feat}>
                      <Check size={15} className="ps-sub-check premium" />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>

                <div className="ps-sub-plan-footer">
                  <button
                    type="button"
                    id="react-btn-subscribe-now"
                    className="ps-btn ps-btn-primary"
                    style={{ width: '100%' }}
                    disabled={checkoutBusy}
                    onClick={handleStartCheckout}
                  >
                    <Crown size={16} />
                    <span>
                      {checkoutBusy
                        ? 'Preparing Checkout...'
                        : isPremium
                          ? `Extend +30 Days – ₹49 (${paymentModeConfig.razorpayConfigured ? 'Razorpay Test Mode' : 'Simulated Demo'})`
                          : 'Subscribe Now – ₹49/month'}
                    </span>
                  </button>
                </div>
              </article>
            </section>

            <section className="ps-card ps-sub-history-card" aria-label="Subscription Payment History">
              <div className="ps-panel-header">
                <div>
                  <h2 className="ps-panel-title" style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                    <History size={18} />
                    <span>Subscription &amp; Payment History</span>
                  </h2>
                  <p className="ps-panel-sub">Separated Demo, Razorpay Test, and Real payment records</p>
                </div>
              </div>

              {history.length === 0 ? (
                <p className="ps-empty-copy">No subscription transactions yet. Core Free features are always available.</p>
              ) : (
                <div className="ps-sub-history-list">
                  {history.map((item) => {
                    const typeLabel = item.paymentTypeLabel
                      || (item.paymentMode === 'LIVE'
                        ? 'REAL PAYMENT'
                        : item.paymentMode === 'TEST'
                          ? 'RAZORPAY TEST (No Real Charge)'
                          : 'SIMULATED DEMO (No Real Charge)');
                    const displayPay = item.displayPaymentStatus
                      || (item.subscriptionStatus === 'cancelled'
                        ? 'CANCELLED'
                        : item.paymentStatus === 'success'
                          ? 'PAID'
                          : item.paymentStatus === 'failed'
                            ? 'FAILED'
                            : 'PENDING');
                    const badgeClass = displayPay === 'CANCELLED' ? 'cancelled' : item.paymentStatus;
                    return (
                    <div key={item.id} className="ps-sub-history-item">
                      <div className="ps-sub-history-top">
                        <div>
                          <strong>{item.planName} Plan — ₹{item.amountInr}</strong>
                          <div className="ps-sub-history-ref">
                            Order: {item.razorpayOrderId || item.orderReference}
                            {(item.razorpayPaymentId || item.transactionReference)
                              ? ` • Payment: ${item.razorpayPaymentId || item.transactionReference}`
                              : ''}
                          </div>
                        </div>
                        <span className={`ps-sub-txn-badge ${badgeClass}`}>
                          {displayPay}
                        </span>
                      </div>
                      <div className="ps-sub-history-meta">
                        <span>Status: {item.subscriptionStatus}</span>
                        <span>Type: {typeLabel}</span>
                        <span>Created: {formatDate(item.createdAt)}</span>
                        {item.expiryDate && <span>Valid until: {formatDate(item.expiryDate)}</span>}
                      </div>
                    </div>
                    );
                  })}
                </div>
              )}
            </section>
          </>
        )}

        {/* SERVER-SIGNED HMAC DEMO CHECKOUT MODAL (SIMULATED / TEST ONLY) */}
        {demoModalOpen && (
          <div className="ps-sub-modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="demo-checkout-title">
            <div className="ps-card ps-sub-modal">
              <div className="ps-sub-modal-header">
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <span className="ps-sub-demo-pill">SIMULATED / TEST ONLY</span>
                  <h3 id="demo-checkout-title" style={{ margin: 0, fontSize: '1.05rem' }}>
                    PrepSmart Demo Checkout
                  </h3>
                </div>
                <button
                  type="button"
                  id="react-btn-demo-close"
                  className="ps-icon-btn"
                  aria-label="Cancel checkout"
                  onClick={handleCloseDemoModal}
                >
                  <X size={18} />
                </button>
              </div>

              <div className="ps-sub-modal-body">
                <div className="ps-sub-order-summary">
                  <div>
                    <div className="ps-sub-order-plan">PrepSmart Premium (30 Days)</div>
                    <div className="ps-sub-order-ref">
                      {demoOrder?.orderId ? `Order Ref: ${demoOrder.orderId}` : 'Creating server-signed demo order...'}
                    </div>
                  </div>
                  <div className="ps-sub-order-amt">₹49</div>
                </div>

                <div className="ps-sub-demo-warning">
                  <AlertTriangle size={16} />
                  <span>
                    <strong>SIMULATED / TEST ONLY:</strong> Server-signed HMAC demo fallback. No real money is charged;
                    never enter card numbers, CVVs, or UPI PINs.
                  </span>
                </div>

                {demoFeedback && (
                  <div
                    className={`ps-alert ${demoFeedback.type === 'success' ? 'ps-alert-success' : 'ps-alert-error'}`}
                    role="status"
                  >
                    {demoFeedback.type === 'success' ? <BadgeCheck size={17} /> : <XCircle size={17} />}
                    <span>{demoFeedback.text}</span>
                  </div>
                )}

                <div className="ps-sub-modal-actions">
                  {demoFeedback?.type === 'success' ? (
                    <button
                      type="button"
                      id="react-btn-demo-done"
                      className="ps-btn ps-btn-primary"
                      onClick={() => setDemoModalOpen(false)}
                    >
                      <Crown size={16} />
                      <span>Done — View Active Premium</span>
                    </button>
                  ) : demoFeedback?.type === 'error' ? (
                    <button
                      type="button"
                      id="react-btn-demo-retry"
                      className="ps-btn ps-btn-outline"
                      disabled={demoOrderLoading}
                      onClick={openHmacDemoCheckout}
                    >
                      <RefreshCw size={15} />
                      <span>Try Again (New Demo Order)</span>
                    </button>
                  ) : (
                    <>
                      <button
                        type="button"
                        id="react-btn-demo-success"
                        className="ps-btn ps-btn-primary"
                        disabled={demoOrderLoading || !demoOrder || Boolean(demoOutcomeBusy)}
                        onClick={() => handleDemoOutcome('success')}
                      >
                        {demoOutcomeBusy === 'success' ? 'Verifying Signature...' : 'Simulate Payment Success (₹49)'}
                      </button>
                      <button
                        type="button"
                        id="react-btn-demo-fail"
                        className="ps-btn ps-btn-outline ps-sub-fail-btn"
                        disabled={demoOrderLoading || !demoOrder || Boolean(demoOutcomeBusy)}
                        onClick={() => handleDemoOutcome('failed')}
                      >
                        {demoOutcomeBusy === 'failed' ? 'Recording Failure...' : 'Simulate Payment Failure'}
                      </button>
                      <button
                        type="button"
                        id="react-btn-demo-cancel"
                        className="ps-btn ps-btn-outline"
                        disabled={demoOrderLoading || !demoOrder || Boolean(demoOutcomeBusy)}
                        onClick={() => handleDemoOutcome('cancelled')}
                      >
                        {demoOutcomeBusy === 'cancelled' ? 'Cancelling...' : 'Cancel Checkout'}
                      </button>
                    </>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </AppShell>
  );
}
