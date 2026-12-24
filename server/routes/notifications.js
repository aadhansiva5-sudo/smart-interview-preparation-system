const express = require('express');
const { requireAuth } = require('../middleware/auth');
const {
  ensureNotificationPreferences,
  updateNotificationPreferences,
  computeDailyProgressReport,
  evaluateAndDispatchDueNotification,
  listUserNotifications,
  markNotificationRead,
  markAllNotificationsRead
} = require('../services/dailyNotificationService');

const router = express.Router();

// Protect every notification endpoint behind authenticated OTP-verified sessions
router.use(requireAuth);

function getPushCapabilityStatus() {
  const hasVapid = Boolean(process.env.VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY);
  return {
    inAppNotificationCenter: true,
    browserForegroundAlerts: true,
    backgroundWebPushConfigured: hasVapid,
    setupRequirement: hasVapid
      ? 'VAPID keys configured.'
      : 'Background closed-tab Web Push requires the web-push package, VAPID_PUBLIC_KEY / VAPID_PRIVATE_KEY environment variables, and stored PushSubscription endpoints. In-app Notification Center and foreground browser notifications (when permitted) are active.'
  };
}

// GET /api/notifications - Real daily report, persisted notifications, unread count & due check
router.get('/', async (req, res) => {
  try {
    const userId = req.session.userId;
    const dueResult = await evaluateAndDispatchDueNotification(userId);
    const [preferences, listRes, dailyReport] = await Promise.all([
      ensureNotificationPreferences(userId),
      listUserNotifications(userId, 20),
      computeDailyProgressReport(userId)
    ]);

    return res.json({
      success: true,
      data: {
        notifications: listRes.notifications,
        unreadCount: listRes.unreadCount,
        dailyReport,
        preferences,
        dispatchedNow: dueResult.dispatchedNow,
        newlyDispatched: dueResult.notification,
        pushCapability: getPushCapabilityStatus()
      }
    });
  } catch (err) {
    console.error('Get Notifications Error:', err);
    return res.status(500).json({ success: false, error: 'Failed to load daily progress notifications.' });
  }
});

// GET /api/notifications/preferences - Fetch user notification preferences
router.get('/preferences', async (req, res) => {
  try {
    const preferences = await ensureNotificationPreferences(req.session.userId);
    return res.json({
      success: true,
      preferences,
      pushCapability: getPushCapabilityStatus()
    });
  } catch (err) {
    console.error('Get Notification Preferences Error:', err);
    return res.status(500).json({ success: false, error: 'Failed to load notification preferences.' });
  }
});

// PUT /api/notifications/preferences - Save daily reminder time, timezone, goal & toggles
router.put('/preferences', async (req, res) => {
  try {
    const out = await updateNotificationPreferences(req.session.userId, req.body || {});
    if (out.error) {
      return res.status(400).json({ success: false, error: out.error });
    }
    const dailyReport = await computeDailyProgressReport(req.session.userId);
    return res.json({
      success: true,
      preferences: out.preferences,
      dailyReport,
      message: 'Notification preferences saved.'
    });
  } catch (err) {
    console.error('Update Notification Preferences Error:', err);
    return res.status(500).json({ success: false, error: 'Failed to save notification preferences.' });
  }
});

// POST /api/notifications/evaluate - Trigger scheduled reminder check (or manual today summary)
router.post('/evaluate', async (req, res) => {
  try {
    const userId = req.session.userId;
    const bypassTimeCheck = Boolean(req.body && req.body.deliverNow === true);
    const out = await evaluateAndDispatchDueNotification(userId, { bypassTimeCheck });
    const listRes = await listUserNotifications(userId, 20);

    return res.json({
      success: true,
      data: {
        dispatchedNow: out.dispatchedNow,
        skippedReason: out.skippedReason || null,
        notification: out.notification,
        notifications: listRes.notifications,
        unreadCount: listRes.unreadCount
      }
    });
  } catch (err) {
    console.error('Evaluate Daily Notification Error:', err);
    return res.status(500).json({ success: false, error: 'Failed to evaluate daily reminder.' });
  }
});

// POST /api/notifications/read-all - Mark all unread notifications read
router.post('/read-all', async (req, res) => {
  try {
    const updated = await markAllNotificationsRead(req.session.userId);
    return res.json({ success: true, markedRead: updated });
  } catch (err) {
    console.error('Mark All Read Error:', err);
    return res.status(500).json({ success: false, error: 'Failed to mark notifications read.' });
  }
});

// POST /api/notifications/:id/read - Mark single notification read (owner-checked)
router.post('/:id/read', async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!id || Number.isNaN(id)) {
      return res.status(400).json({ success: false, error: 'Invalid notification ID.' });
    }
    const ok = await markNotificationRead(req.session.userId, id);
    if (!ok) {
      return res.status(404).json({ success: false, error: 'Notification not found.' });
    }
    return res.json({ success: true });
  } catch (err) {
    console.error('Mark Notification Read Error:', err);
    return res.status(500).json({ success: false, error: 'Failed to update notification status.' });
  }
});

module.exports = router;
