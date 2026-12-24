const { getUserSubscriptionStatus, PREMIUM_PRICE_INR } = require('../services/subscriptionService');

/**
 * Middleware enforcing an active server-verified Premium subscription.
 * Never trusts frontend flags; checks DB + expiry timestamps on every call.
 */
function requirePremium(featureLabel = 'This Premium feature') {
  return async (req, res, next) => {
    try {
      const userId = req.session && req.session.userId;
      if (!userId) {
        return res.status(401).json({ success: false, error: 'Authentication required.' });
      }

      const subscription = await getUserSubscriptionStatus(userId);
      req.subscription = subscription;

      if (!subscription.isPremium) {
        return res.status(403).json({
          success: false,
          premiumRequired: true,
          upgradeUrl: '/premium',
          planRequired: 'Premium',
          priceInr: PREMIUM_PRICE_INR,
          currentPlan: subscription.planName,
          subscriptionStatus: subscription.status,
          error: `${featureLabel} requires PrepSmart Premium (₹${PREMIUM_PRICE_INR}/month). Upgrade to PrepSmart Premium to unlock.`
        });
      }

      return next();
    } catch (err) {
      console.error('Subscription access check failed:', err);
      return res.status(500).json({ success: false, error: 'Failed to verify subscription access.' });
    }
  };
}

module.exports = {
  requirePremium
};
