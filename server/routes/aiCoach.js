const express = require('express');
const { requireAuth } = require('../middleware/auth');
const {
  analyzeStudentPerformance,
  getCoachRecommendations,
  getOrCreateDailyStudyPlan,
  updateStudyPlanTaskStatus,
  handleCoachChat,
  getChatHistory,
  clearChatHistory
} = require('../services/aiCoachService');

const router = express.Router();

// Enforce authenticated + OTP-verified session on every AI Coach endpoint
router.use(requireAuth);

// Simple per-user rate limiter for AI chat calls
const chatRateMap = new Map();
function isChatRateLimited(userId) {
  const now = Date.now();
  const windowMs = 5 * 60 * 1000;
  const maxMsgs = 30;
  const entry = chatRateMap.get(userId);
  if (!entry || now > entry.resetAt) {
    chatRateMap.set(userId, { count: 1, resetAt: now + windowMs });
    return false;
  }
  entry.count += 1;
  return entry.count > maxMsgs;
}

/**
 * GET /api/ai-coach/overview
 * Returns full real-data performance analysis, recommendations, today's study plan, and chat history.
 */
router.get('/overview', async (req, res) => {
  try {
    const userId = req.session.userId;
    const minutes = parseInt(req.query.minutes, 10) || 60;

    const analysis = await analyzeStudentPerformance(userId);
    const [recommendations, studyPlan, chatHistory] = await Promise.all([
      getCoachRecommendations(userId, analysis),
      getOrCreateDailyStudyPlan(userId, minutes, false),
      getChatHistory(userId, 40)
    ]);

    return res.json({
      success: true,
      data: {
        analysis,
        recommendations,
        studyPlan,
        chatHistory
      }
    });
  } catch (error) {
    console.error('AI Coach Overview Error:', error);
    return res.status(500).json({ success: false, error: 'Failed to load AI Coach overview.' });
  }
});

/**
 * POST /api/ai-coach/chat
 * Processes a coaching or concept-explanation message and persists history in SQLite.
 */
router.post('/chat', async (req, res) => {
  try {
    const userId = req.session.userId;
    if (isChatRateLimited(userId)) {
      return res.status(429).json({
        success: false,
        error: 'Too many AI Coach messages in a short window. Please wait a few minutes.'
      });
    }

    const { message, mode, availableMinutes, pageContext } = req.body || {};
    if (!message || typeof message !== 'string' || message.trim().length === 0) {
      return res.status(400).json({ success: false, error: 'Please enter a question or prompt.' });
    }
    if (message.length > 2000) {
      return res.status(400).json({ success: false, error: 'Message exceeds 2000 character limit.' });
    }

    const clampStr = (v, max = 140) => (typeof v === 'string' ? v.replace(/[\r\n]+/g, ' ').trim().slice(0, max) : '');
    const safePageContext = pageContext && typeof pageContext === 'object'
      ? {
          activeView: clampStr(pageContext.activeView, 40),
          codingProblemTitle: clampStr(pageContext.codingProblemTitle, 100),
          codingLanguage: clampStr(pageContext.codingLanguage, 20),
          codingLastStatus: clampStr(pageContext.codingLastStatus, 40),
          codingErrorSummary: clampStr(pageContext.codingErrorSummary, 350),
          aptitudeCategory: clampStr(pageContext.aptitudeCategory, 60),
          resumeTargetRole: clampStr(pageContext.resumeTargetRole, 80)
        }
      : null;

    const safeMode = ['auto', 'coach', 'explain'].includes(mode) ? mode : 'auto';
    const data = await handleCoachChat(userId, message.trim(), safeMode, availableMinutes, safePageContext);

    return res.json({
      success: true,
      data
    });
  } catch (error) {
    console.error('AI Coach Chat Error:', error);
    return res.status(500).json({ success: false, error: 'Failed to process AI Coach message.' });
  }
});

/**
 * DELETE /api/ai-coach/chat
 * Clears the authenticated student's AI Coach conversation history.
 */
router.delete('/chat', async (req, res) => {
  try {
    const userId = req.session.userId;
    await clearChatHistory(userId);
    return res.json({ success: true, message: 'Chat history cleared.' });
  } catch (error) {
    console.error('Clear AI Coach Chat Error:', error);
    return res.status(500).json({ success: false, error: 'Failed to clear chat history.' });
  }
});

/**
 * GET /api/ai-coach/recommendations
 * Returns actionable personalized recommendations derived from real student history.
 */
router.get('/recommendations', async (req, res) => {
  try {
    const userId = req.session.userId;
    const recommendations = await getCoachRecommendations(userId);
    return res.json({
      success: true,
      recommendations
    });
  } catch (error) {
    console.error('AI Coach Recommendations Error:', error);
    return res.status(500).json({ success: false, error: 'Failed to generate recommendations.' });
  }
});

/**
 * GET /api/ai-coach/study-plan
 * Returns or generates today's daily study plan tailored to role, experience, and available time.
 */
router.get('/study-plan', async (req, res) => {
  try {
    const userId = req.session.userId;
    const minutes = parseInt(req.query.minutes, 10) || 60;
    const regenerate = req.query.regenerate === 'true';

    const studyPlan = await getOrCreateDailyStudyPlan(userId, minutes, regenerate);
    return res.json({
      success: true,
      data: studyPlan
    });
  } catch (error) {
    console.error('AI Coach Study Plan Error:', error);
    return res.status(500).json({ success: false, error: 'Failed to load daily study plan.' });
  }
});

/**
 * POST /api/ai-coach/study-plan/complete
 * Updates a daily study plan task (start, complete, skip, reopen, reschedule) owned by req.session.userId.
 */
router.post('/study-plan/complete', async (req, res) => {
  try {
    const userId = req.session.userId;
    const { taskId, action, rescheduleDate } = req.body || {};

    const parsedTaskId = parseInt(taskId, 10);
    if (!parsedTaskId || Number.isNaN(parsedTaskId)) {
      return res.status(400).json({ success: false, error: 'Valid taskId is required.' });
    }

    const safeAction = action || 'complete';
    const result = await updateStudyPlanTaskStatus(userId, parsedTaskId, safeAction, rescheduleDate);

    if (result.notFound) {
      return res.status(404).json({ success: false, error: 'Study plan task not found.' });
    }
    if (result.invalidDate) {
      return res.status(400).json({ success: false, error: 'Valid rescheduleDate (YYYY-MM-DD) is required.' });
    }
    if (result.invalidAction) {
      return res.status(400).json({ success: false, error: 'Invalid study plan task action.' });
    }

    return res.json({
      success: true,
      data: result
    });
  } catch (error) {
    console.error('AI Coach Study Plan Update Error:', error);
    return res.status(500).json({ success: false, error: 'Failed to update study plan task.' });
  }
});

module.exports = router;
