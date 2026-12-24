const express = require('express');
const { requireAuth } = require('../middleware/auth');
const { getGamificationOverview, getWeeklyLeaderboard } = require('../services/gamificationService');

const router = express.Router();

// Enforce authenticated + OTP-verified sessions on all Gamification endpoints.
// Note: There are intentionally NO client-writable XP, streak, badge, or leaderboard endpoints.
router.use(requireAuth);

// GET /api/gamification/overview - Student XP, level, streaks, weekly challenges, achievements, leaderboard
router.get('/overview', async (req, res) => {
  try {
    const userId = req.session.userId;
    const data = await getGamificationOverview(userId);
    return res.json({ success: true, data });
  } catch (err) {
    console.error('Gamification Overview Error:', err);
    return res.status(500).json({ success: false, error: 'Failed to load gamification profile.' });
  }
});

// GET /api/gamification/leaderboard - Privacy-safe weekly XP rankings
router.get('/leaderboard', async (req, res) => {
  try {
    const userId = req.session.userId;
    const leaderboard = await getWeeklyLeaderboard(userId, 20);
    return res.json({ success: true, leaderboard });
  } catch (err) {
    console.error('Leaderboard Error:', err);
    return res.status(500).json({ success: false, error: 'Failed to load leaderboard.' });
  }
});

// Explicitly block any tampering attempt on XP / leaderboard via HTTP
router.all(['/xp', '/add-xp', '/leaderboard', '/badges'], (req, res, next) => {
  if (req.method === 'GET') return next();
  return res.status(403).json({
    success: false,
    error: 'Forbidden: XP points, badges, and leaderboard rankings are server-verified and cannot be modified directly.'
  });
});

module.exports = router;
