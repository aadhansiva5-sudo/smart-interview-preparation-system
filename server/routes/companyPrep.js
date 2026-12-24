const express = require('express');
const { requireAuth } = require('../middleware/auth');
const { requirePremium } = require('../middleware/subscription');
const {
  listCompanies,
  listCompaniesWithMeta,
  getCompanyProfile,
  toggleBookmark,
  generateCustomPrepPath,
  togglePrepTask,
  startCompanyMockTest,
  submitCompanyMockTest
} = require('../services/companyPrepService');
const { invalidateIntelligenceCache } = require('../services/placementIntelligenceService');
const { processVerifiedActivityReward } = require('../services/gamificationService');

const router = express.Router();

// Protect every Company Preparation API endpoint behind authenticated + OTP-verified sessions
router.use(requireAuth);

// GET /api/companies - Searchable, multi-filter, smart-matched, paginated company directory
router.get('/', async (req, res) => {
  try {
    const userId = req.session.userId;
    const {
      q = '',
      industry = '',
      category = '',
      role = '',
      location = '',
      experience = '',
      skill = '',
      workMode = '',
      bookmarked = '',
      page = null,
      limit = null
    } = req.query;
    const bookmarkedOnly = bookmarked === '1' || bookmarked === 'true';

    const out = await listCompaniesWithMeta(userId, {
      q,
      industry,
      category,
      role,
      location,
      experience,
      skill,
      workMode,
      bookmarkedOnly,
      page,
      limit
    });
    return res.json({
      success: true,
      companies: out.companies,
      totalCount: out.totalCount,
      page: out.page,
      totalPages: out.totalPages,
      recommendedJobs: out.recommendedJobs,
      studentProfile: out.studentProfile,
      facets: out.facets
    });
  } catch (err) {
    console.error('Error listing companies:', err);
    return res.status(500).json({ success: false, error: 'Failed to load company directory.' });
  }
});

// GET /api/companies/bookmarks - Convenience endpoint returning saved bookmark company list
router.get('/bookmarks', async (req, res) => {
  try {
    const userId = req.session.userId;
    const companies = await listCompanies(userId, { bookmarkedOnly: true });
    return res.json({ success: true, bookmarks: companies });
  } catch (err) {
    console.error('Error fetching company bookmarks:', err);
    return res.status(500).json({ success: false, error: 'Failed to load company bookmarks.' });
  }
});

// POST /api/companies/mock/:sessionUid/submit - Submit and grade timed company pattern assessment (active Premium required)
router.post('/mock/:sessionUid/submit', requirePremium('Company-Specific Mock Test'), async (req, res) => {
  try {
    const userId = req.session.userId;
    const { sessionUid } = req.params;
    const { answers = {}, timeSpentSec = 0 } = req.body || {};

    const result = await submitCompanyMockTest(userId, sessionUid, { answers, timeSpentSec });
    if (!result) {
      return res.status(404).json({ success: false, error: 'Mock assessment session not found or unauthorized.' });
    }
    if (result.alreadySubmitted) {
      return res.status(400).json({ success: false, error: 'This mock assessment has already been submitted.' });
    }
    invalidateIntelligenceCache(userId).catch(() => {});
    const gamification = await processVerifiedActivityReward(userId, {
      module: 'company_mock',
      refId: result.attemptId || sessionUid,
      isValid: Number(result.correctAnswers || 0) >= 1,
      scorePct: result.scorePercentage || 0
    }).catch(() => null);

    return res.json({ success: true, data: { ...result, gamification } });
  } catch (err) {
    console.error('Error submitting company mock test:', err);
    return res.status(500).json({ success: false, error: 'Failed to submit company mock assessment.' });
  }
});

// PATCH /api/companies/roadmap/:planId/task - Check/uncheck completed preparation roadmap topics (active Premium required)
router.patch('/roadmap/:planId/task', requirePremium('Personalized Company Preparation Roadmap'), async (req, res) => {
  try {
    const userId = req.session.userId;
    const planId = Number(req.params.planId);
    const { taskId, completed } = req.body || {};

    if (!planId || Number.isNaN(planId) || !taskId) {
      return res.status(400).json({ success: false, error: 'Valid planId and taskId are required.' });
    }

    const out = await togglePrepTask(userId, planId, String(taskId), Boolean(completed));
    if (!out) {
      return res.status(404).json({ success: false, error: 'Preparation roadmap not found or unauthorized.' });
    }
    if (out.invalidTask) {
      return res.status(400).json({ success: false, error: 'Invalid roadmap task identifier.' });
    }
    invalidateIntelligenceCache(userId).catch(() => {});
    return res.json({ success: true, data: out });
  } catch (err) {
    console.error('Error updating roadmap task:', err);
    return res.status(500).json({ success: false, error: 'Failed to update preparation task status.' });
  }
});

// GET /api/companies/:slugOrId - Full profile, role comparison, skill match, and tracker
router.get('/:slugOrId', async (req, res) => {
  try {
    const userId = req.session.userId;
    const { slugOrId } = req.params;
    const role = req.query.role ? String(req.query.role) : '';

    const profile = await getCompanyProfile(userId, slugOrId, role);
    if (!profile) {
      return res.status(404).json({ success: false, error: 'Company profile not found.' });
    }
    return res.json({ success: true, data: profile });
  } catch (err) {
    console.error('Error loading company profile:', err);
    return res.status(500).json({ success: false, error: 'Failed to load company profile.' });
  }
});

// POST /api/companies/:slugOrId/bookmark - Save/unsave favorite company
router.post('/:slugOrId/bookmark', async (req, res) => {
  try {
    const userId = req.session.userId;
    const { slugOrId } = req.params;

    const result = await toggleBookmark(userId, slugOrId);
    if (!result) {
      return res.status(404).json({ success: false, error: 'Company not found.' });
    }
    return res.json({ success: true, data: result });
  } catch (err) {
    console.error('Error toggling company bookmark:', err);
    return res.status(500).json({ success: false, error: 'Failed to update bookmark.' });
  }
});

// POST /api/companies/:slugOrId/roadmap - Generate personalized preparation roadmap for company + role
router.post('/:slugOrId/roadmap', requirePremium('Personalized Company Preparation Roadmap'), async (req, res) => {
  try {
    const userId = req.session.userId;
    const { slugOrId } = req.params;
    const roleName = String(req.body?.roleName || '');

    const result = await generateCustomPrepPath(userId, slugOrId, roleName);
    if (!result) {
      return res.status(404).json({ success: false, error: 'Company not found.' });
    }
    invalidateIntelligenceCache(userId).catch(() => {});
    return res.json({ success: true, data: result });
  } catch (err) {
    console.error('Error generating company roadmap:', err);
    return res.status(500).json({ success: false, error: 'Failed to generate company preparation roadmap.' });
  }
});

// POST /api/companies/:slugOrId/mock/start - Start pattern mock test (questions without answer keys)
router.post('/:slugOrId/mock/start', requirePremium('Company-Specific Mock Test'), async (req, res) => {
  try {
    const userId = req.session.userId;
    const { slugOrId } = req.params;
    const roleName = String(req.body?.roleName || '');

    const session = await startCompanyMockTest(userId, slugOrId, roleName);
    if (!session) {
      return res.status(404).json({ success: false, error: 'Company not found.' });
    }
    return res.json({ success: true, data: session });
  } catch (err) {
    console.error('Error starting company mock test:', err);
    return res.status(500).json({ success: false, error: 'Failed to start company mock assessment.' });
  }
});

module.exports = router;
