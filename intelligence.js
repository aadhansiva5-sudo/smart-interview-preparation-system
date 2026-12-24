const express = require('express');
const { requireAuth } = require('../middleware/auth');
const {
  getUnifiedIntelligence,
  recordRecommendationAction,
  explainIntelligenceQuery
} = require('../services/placementIntelligenceService');

const router = express.Router();

// Every Placement Intelligence API strictly enforces authenticated + OTP-verified sessions
router.use(requireAuth);

// GET /api/intelligence/overview - Cached/live unified readiness, skill gaps, charts, roadmap & company comparison
router.get('/overview', async (req, res) => {
  try {
    const userId = req.session.userId;
    const companySlug = req.query.company ? String(req.query.company) : '';
    const roleName = req.query.role ? String(req.query.role) : '';
    const targetRole = req.query.targetRole ? String(req.query.targetRole) : '';
    const forceRefresh = req.query.refresh === '1' || req.query.refresh === 'true';

    const data = await getUnifiedIntelligence(userId, {
      companySlug,
      roleName,
      targetRoleOverride: targetRole,
      forceRefresh
    });
    return res.json({ success: true, data });
  } catch (err) {
    console.error('Intelligence Overview Error:', err);
    return res.status(500).json({ success: false, error: 'Failed to load AI Placement Intelligence overview.' });
  }
});

// POST /api/intelligence/recalculate - Recompute readiness with user-configured component weights
router.post('/recalculate', async (req, res) => {
  try {
    const userId = req.session.userId;
    const { weights, saveWeights = false, companySlug = '', roleName = '', targetRole = '' } = req.body || {};

    if (!weights || typeof weights !== 'object') {
      return res.status(400).json({ success: false, error: 'Weights object is required.' });
    }

    const data = await getUnifiedIntelligence(userId, {
      customWeights: weights,
      saveWeights: Boolean(saveWeights),
      companySlug,
      roleName,
      targetRoleOverride: targetRole,
      forceRefresh: true
    });
    return res.json({ success: true, data });
  } catch (err) {
    console.error('Intelligence Recalculate Error:', err);
    return res.status(500).json({ success: false, error: 'Failed to recalculate placement readiness.' });
  }
});

// GET /api/intelligence/company-compare/:slug - Compare readiness against a selected company & role
router.get('/company-compare/:slug', async (req, res) => {
  try {
    const userId = req.session.userId;
    const companySlug = String(req.params.slug || '');
    const roleName = req.query.role ? String(req.query.role) : '';

    const data = await getUnifiedIntelligence(userId, { companySlug, roleName });
    return res.json({
      success: true,
      data: {
        companyComparison: data.companyComparison,
        readiness: data.readiness
      }
    });
  } catch (err) {
    console.error('Intelligence Company Compare Error:', err);
    return res.status(500).json({ success: false, error: 'Failed to compare company readiness.' });
  }
});

// POST /api/intelligence/recommendation-action - Student dismisses, completes, or restores a recommendation
router.post('/recommendation-action', async (req, res) => {
  try {
    const userId = req.session.userId;
    const { recKey, action, title = '' } = req.body || {};
    if (!recKey || !['dismiss', 'complete', 'restore'].includes(action)) {
      return res.status(400).json({ success: false, error: 'Valid recKey and action (dismiss | complete | restore) are required.' });
    }
    const updated = await recordRecommendationAction(userId, { recKey, action, title });
    if (!updated) {
      return res.status(400).json({ success: false, error: 'Invalid recommendation key.' });
    }
    return res.json({ success: true, data: updated });
  } catch (err) {
    console.error('Intelligence Recommendation Action Error:', err);
    return res.status(500).json({ success: false, error: 'Failed to save recommendation action.' });
  }
});

// POST /api/intelligence/explain - Data-grounded AI Explanation Engine
router.post('/explain', async (req, res) => {
  try {
    const userId = req.session.userId;
    const { question, companySlug = '', roleName = '' } = req.body || {};

    if (!question || typeof question !== 'string' || !question.trim()) {
      return res.status(400).json({ success: false, error: 'Please provide a question to explain.' });
    }

    const explanation = await explainIntelligenceQuery(userId, question.trim(), {
      companySlug,
      roleName
    });
    return res.json({ success: true, data: explanation });
  } catch (err) {
    console.error('Intelligence Explain Error:', err);
    return res.status(500).json({ success: false, error: 'Failed to generate explanation.' });
  }
});

module.exports = router;
