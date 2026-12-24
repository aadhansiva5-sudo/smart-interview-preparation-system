const express = require('express');
const { dbAsync } = require('../db');
const { requireAuth } = require('../middleware/auth');
const { requirePremium } = require('../middleware/subscription');
const { getUserSubscriptionStatus } = require('../services/subscriptionService');
const { updateSkillProfileFromAttempt } = require('../services/adaptiveEngineService');
const { generateCodingFeedback } = require('../services/explainableFeedbackService');
const { invalidateIntelligenceCache } = require('../services/placementIntelligenceService');
const { processVerifiedActivityReward } = require('../services/gamificationService');
const {
  normalizeLanguage,
  executeCodeIsolated,
  getSandboxCapabilities
} = require('../services/codingExecutionService');
const {
  generateCodingMentorFeedback,
  generateProgressiveCodingHint
} = require('../services/codingMentorService');

const router = express.Router();

function getDailyChallengeId(questions) {
  if (!Array.isArray(questions) || questions.length === 0) return null;
  const now = new Date();
  const daySeed = now.getUTCFullYear() * 10000 + (now.getUTCMonth() + 1) * 100 + now.getUTCDate();
  return questions[daySeed % questions.length].id;
}

function parseCasesSafe(rawJson, isHidden = false) {
  try {
    const parsed = JSON.parse(rawJson || '[]');
    if (!Array.isArray(parsed)) return [];
    return parsed.map(c => ({ ...c, isHidden }));
  } catch {
    return [];
  }
}

function extractPythonFnName(starterCode) {
  const m = String(starterCode || '').match(/def\s+([a-zA-Z_][a-zA-Z0-9_]*)\s*\(/);
  return m ? m[1] : null;
}

/**
 * GET /api/coding/questions
 * Returns list of coding questions with user attempt status, bookmark state, daily challenge flag, and supported languages.
 */
router.get('/questions', requireAuth, async (req, res) => {
  try {
    const userId = req.session.userId;
    const [questions, attempts, bookmarks] = await Promise.all([
      dbAsync.all(
        'SELECT id, title, description, difficulty, category, example_input, example_output, test_cases, hidden_test_cases, created_at FROM coding_questions ORDER BY id ASC'
      ),
      dbAsync.all(
        'SELECT question_id, status FROM coding_attempts WHERE user_id = ? ORDER BY id DESC',
        [userId]
      ),
      dbAsync.all(
        'SELECT question_id FROM coding_bookmarks WHERE user_id = ?',
        [userId]
      ).catch(() => [])
    ]);

    const statusMap = {};
    attempts.forEach(att => {
      if (!statusMap[att.question_id] || att.status === 'Accepted') {
        statusMap[att.question_id] = att.status;
      }
    });
    const bmSet = new Set(bookmarks.map(b => b.question_id));
    const dailyId = getDailyChallengeId(questions);

    const enrichedQuestions = questions.map(q => ({
      id: q.id,
      title: q.title,
      description: q.description,
      difficulty: q.difficulty,
      category: q.category,
      example_input: q.example_input,
      example_output: q.example_output,
      created_at: q.created_at,
      userStatus: statusMap[q.id] || 'Unattempted',
      isBookmarked: bmSet.has(q.id),
      isDailyChallenge: q.id === dailyId,
      sampleCount: parseCasesSafe(q.test_cases, false).length,
      hiddenCount: parseCasesSafe(q.hidden_test_cases, true).length
    }));

    return res.json({
      success: true,
      dailyChallengeId: dailyId,
      capabilities: getSandboxCapabilities(),
      questions: enrichedQuestions
    });
  } catch (error) {
    console.error('Fetch Coding Questions Error:', error);
    return res.status(500).json({ success: false, error: 'Failed to fetch coding questions.' });
  }
});

/**
 * GET /api/coding/analytics
 * Real student coding progress metrics across difficulties, languages, and bookmarks.
 */
router.get('/analytics', requireAuth, async (req, res) => {
  try {
    const userId = req.session.userId;
    const [questions, attempts, bmRow] = await Promise.all([
      dbAsync.all('SELECT id, difficulty FROM coding_questions ORDER BY id ASC'),
      dbAsync.all(
        'SELECT question_id, status, language, runtime_ms, created_at FROM coding_attempts WHERE user_id = ? ORDER BY id DESC',
        [userId]
      ),
      dbAsync.get('SELECT COUNT(*) as count FROM coding_bookmarks WHERE user_id = ?', [userId]).catch(() => ({ count: 0 }))
    ]);

    const diffById = new Map(questions.map(q => [q.id, q.difficulty || 'Easy']));
    const solvedIds = new Set();
    const solvedByDiff = { Easy: 0, Medium: 0, Hard: 0 };

    attempts.forEach(a => {
      if (a.status === 'Accepted' && !solvedIds.has(a.question_id)) {
        solvedIds.add(a.question_id);
        const d = diffById.get(a.question_id) || 'Easy';
        if (solvedByDiff[d] !== undefined) solvedByDiff[d] += 1;
      }
    });

    const timed = attempts.filter(a => Number.isFinite(Number(a.runtime_ms)) && Number(a.runtime_ms) > 0);
    const avgRuntimeMs = timed.length > 0
      ? Math.round((timed.reduce((s, a) => s + Number(a.runtime_ms), 0) / timed.length) * 10) / 10
      : null;

    return res.json({
      success: true,
      data: {
        totalProblems: questions.length,
        solvedCount: solvedIds.size,
        totalSubmissions: attempts.length,
        solvedByDifficulty: solvedByDiff,
        bookmarkCount: bmRow?.count || 0,
        avgRuntimeMs,
        dailyChallengeId: getDailyChallengeId(questions),
        capabilities: getSandboxCapabilities()
      }
    });
  } catch (error) {
    console.error('Coding Analytics Error:', error);
    return res.status(500).json({ success: false, error: 'Failed to load coding analytics.' });
  }
});

/**
 * GET /api/coding/history
 */
router.get('/history', requireAuth, async (req, res) => {
  try {
    const userId = req.session.userId;
    const attempts = await dbAsync.all(
      `SELECT ca.id, ca.question_id, ca.status, ca.language, ca.mode, ca.runtime_ms, ca.memory_kb, ca.passed_cases, ca.total_cases, ca.created_at,
              cq.title, cq.category, cq.difficulty
       FROM coding_attempts ca
       LEFT JOIN coding_questions cq ON ca.question_id = cq.id
       WHERE ca.user_id = ?
       ORDER BY ca.created_at DESC
       LIMIT 15`,
      [userId]
    );
    return res.json({ success: true, attempts });
  } catch (error) {
    console.error('Fetch Coding History Error:', error);
    return res.status(500).json({ success: false, error: 'Failed to retrieve coding history.' });
  }
});

/**
 * GET /api/coding/questions/:id
 * Returns question details, starter codes for Python/Java/C++, and sample test cases (never exposes hidden test cases).
 */
router.get('/questions/:id', requireAuth, async (req, res) => {
  try {
    const userId = req.session.userId;
    const questionId = req.params.id;
    const question = await dbAsync.get('SELECT * FROM coding_questions WHERE id = ?', [questionId]);
    if (!question) {
      return res.status(404).json({ success: false, error: 'Coding question not found.' });
    }

    const [bm, allIds] = await Promise.all([
      dbAsync.get('SELECT id FROM coding_bookmarks WHERE user_id = ? AND question_id = ?', [userId, question.id]).catch(() => null),
      dbAsync.all('SELECT id FROM coding_questions ORDER BY id ASC')
    ]);

    const sampleCases = parseCasesSafe(question.test_cases, false);
    const hiddenCases = parseCasesSafe(question.hidden_test_cases, true);
    const dailyId = getDailyChallengeId(allIds);

    return res.json({
      success: true,
      question: {
        id: question.id,
        title: question.title,
        description: question.description,
        difficulty: question.difficulty,
        category: question.category,
        example_input: question.example_input,
        example_output: question.example_output,
        starter_code: question.starter_code,
        starter_codes: {
          python: question.starter_code,
          java: question.starter_code_java || 'public class Solution {\n  public static String solve(String input) {\n    return "";\n  }\n}',
          cpp: question.starter_code_cpp || '#include <string>\nusing namespace std;\nstring solve(string input) {\n  return "";\n}'
        },
        test_cases: sampleCases,
        hiddenTestCount: hiddenCases.length,
        isBookmarked: Boolean(bm),
        isDailyChallenge: question.id === dailyId
      }
    });
  } catch (error) {
    console.error('Get Coding Question Detail Error:', error);
    return res.status(500).json({ success: false, error: 'Failed to retrieve question details.' });
  }
});

/**
 * POST /api/coding/run
 * Executes submitted code against SAMPLE test cases inside isolated execution sandbox without logging a final submission.
 */
router.post('/run', requireAuth, async (req, res) => {
  try {
    const { questionId, submittedCode, language } = req.body || {};
    if (!questionId || !submittedCode || typeof submittedCode !== 'string' || !submittedCode.trim()) {
      return res.status(400).json({ success: false, error: 'Question ID and code are required.' });
    }
    if (submittedCode.length > 20000) {
      return res.status(400).json({ success: false, error: 'Code exceeds 20KB limit.' });
    }

    const question = await dbAsync.get('SELECT * FROM coding_questions WHERE id = ?', [questionId]);
    if (!question) {
      return res.status(404).json({ success: false, error: 'Question not found.' });
    }

    const sampleCases = parseCasesSafe(question.test_cases, false);
    const normLang = normalizeLanguage(language);
    const functionName = extractPythonFnName(question.starter_code);

    const evaluation = await executeCodeIsolated({
      language: normLang,
      submittedCode,
      functionName,
      testCases: sampleCases,
      hideHiddenInputs: false
    });

    if (evaluation.sandboxUnavailable) {
      return res.status(503).json({
        success: false,
        sandboxUnavailable: true,
        error: evaluation.log
      });
    }

    const userId = req.session.userId;
    const subStatus = await getUserSubscriptionStatus(userId);
    const mentorFeedback = subStatus.isPremium
      ? await generateCodingMentorFeedback({
          question,
          language: normLang,
          submittedCode,
          evaluation
        })
      : null;

    return res.json({
      success: true,
      data: {
        isSampleRun: true,
        language: normLang,
        questionId: question.id,
        status: evaluation.status,
        overallPassed: evaluation.overallPassed,
        runtimeMs: evaluation.runtimeMs ?? null,
        memoryKb: evaluation.memoryKb ?? null,
        testResults: evaluation.testResults || [],
        executionLog: evaluation.log,
        mentorFeedback,
        mentorLocked: !subStatus.isPremium
      }
    });
  } catch (error) {
    console.error('Run Code Error:', error);
    return res.status(500).json({ success: false, error: 'Failed to run sample test cases.' });
  }
});

/**
 * POST /api/coding/submit
 * Evaluates submitted solution (Python / Java / C++) against SAMPLE + HIDDEN test cases inside isolated execution,
 * saves submission + metrics, updates skill profile & Knowledge Tracing, and returns AI Coding Mentor analysis.
 */
router.post('/submit', requireAuth, async (req, res) => {
  try {
    const userId = req.session.userId;
    const { questionId, submittedCode, language, mode } = req.body || {};

    if (!questionId || !submittedCode || typeof submittedCode !== 'string' || !submittedCode.trim()) {
      return res.status(400).json({ success: false, error: 'Question ID and submitted code are required.' });
    }
    if (submittedCode.length > 20000) {
      return res.status(400).json({ success: false, error: 'Code exceeds 20KB limit.' });
    }

    const question = await dbAsync.get('SELECT * FROM coding_questions WHERE id = ?', [questionId]);
    if (!question) {
      return res.status(404).json({ success: false, error: 'Question not found.' });
    }

    const sampleCases = parseCasesSafe(question.test_cases, false);
    const hiddenCases = parseCasesSafe(question.hidden_test_cases, true);
    const allCases = [...sampleCases, ...hiddenCases];

    const normLang = normalizeLanguage(language);
    const normMode = ['practice', 'timed', 'interview', 'daily'].includes(mode) ? mode : 'practice';
    const functionName = extractPythonFnName(question.starter_code);

    const evaluation = await executeCodeIsolated({
      language: normLang,
      submittedCode,
      functionName,
      testCases: allCases,
      hideHiddenInputs: true
    });

    if (evaluation.sandboxUnavailable) {
      return res.status(503).json({
        success: false,
        sandboxUnavailable: true,
        error: evaluation.log
      });
    }

    // Check prior acceptance BEFORE saving current attempt so repeated Accepted submissions never inflate topics_mastered
    const priorAccepted = await dbAsync.get(
      `SELECT id FROM coding_attempts WHERE user_id = ? AND question_id = ? AND status = 'Accepted' LIMIT 1`,
      [userId, questionId]
    );

    const passedCount = (evaluation.testResults || []).filter(t => t.passed).length;
    const totalTests = (evaluation.testResults || []).length > 0 ? evaluation.testResults.length : allCases.length;

    const attemptResult = await dbAsync.run(
      `INSERT INTO coding_attempts (user_id, question_id, submitted_code, status, language, mode, runtime_ms, memory_kb, passed_cases, total_cases)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        userId,
        questionId,
        submittedCode,
        evaluation.status,
        normLang,
        normMode,
        evaluation.runtimeMs ?? null,
        evaluation.memoryKb ?? null,
        passedCount,
        totalTests
      ]
    );

    // Update student_stats accurately: topics_mastered increments only on first Accepted for this problem
    const stats = await dbAsync.get('SELECT * FROM student_stats WHERE user_id = ?', [userId]);
    if (stats) {
      const newHours = Math.round(((stats.practice_hours || 0) + (evaluation.status === 'Accepted' ? 0.5 : 0.1)) * 10) / 10;
      const shouldIncrementTopic = evaluation.status === 'Accepted' && !priorAccepted;
      const newTopics = shouldIncrementTopic ? (stats.topics_mastered || 0) + 1 : (stats.topics_mastered || 0);
      await dbAsync.run(
        'UPDATE student_stats SET practice_hours = ?, topics_mastered = ?, last_practice_date = CURRENT_TIMESTAMP WHERE user_id = ?',
        [newHours, newTopics, userId]
      );
    }

    // Sync Unified Student Skill Profile + Knowledge Tracing (factoring difficulty + pass ratio)
    const codingCategory = question.category || 'Algorithms';
    const rawRatioPct = totalTests > 0 ? Math.round((passedCount / totalTests) * 100) : 0;
    const scorePct = evaluation.status === 'Accepted' ? 100 : rawRatioPct;
    updateSkillProfileFromAttempt(userId, codingCategory, scorePct, 'coding').catch(e => console.error('Skill profile sync error:', e));
    invalidateIntelligenceCache(userId).catch(() => { });

    const subStatus = await getUserSubscriptionStatus(userId);
    const [explainableFeedback, mentorFeedback, gamification] = await Promise.all([
      generateCodingFeedback(submittedCode, evaluation, question),
      subStatus.isPremium
        ? generateCodingMentorFeedback({ question, language: normLang, submittedCode, evaluation })
        : Promise.resolve(null),
      processVerifiedActivityReward(userId, {
        module: 'coding',
        refId: parseInt(questionId, 10),
        isValid: evaluation.status === 'Accepted',
        scorePct: 100
      }).catch(() => null)
    ]);

    return res.json({
      success: true,
      data: {
        attemptId: attemptResult.id,
        questionId: parseInt(questionId, 10),
        language: normLang,
        mode: normMode,
        status: evaluation.status,
        overallPassed: evaluation.overallPassed,
        runtimeMs: evaluation.runtimeMs ?? null,
        memoryKb: evaluation.memoryKb ?? null,
        passedCases: passedCount,
        totalCases: totalTests,
        testResults: evaluation.testResults || [],
        executionLog: evaluation.log,
        explainableFeedback,
        mentorFeedback,
        mentorLocked: !subStatus.isPremium,
        gamification
      }
    });
  } catch (error) {
    console.error('Submit Code Error:', error);
    return res.status(500).json({ success: false, error: 'Internal server error evaluating submission.' });
  }
});

/**
 * POST /api/coding/mentor
 * Interactive AI Coding Mentor review for current editor code & error diagnosis.
 */
router.post('/mentor', requireAuth, requirePremium('Premium AI Coding Mentor'), async (req, res) => {
  try {
    const { questionId, submittedCode, language, status, compilerError, log } = req.body || {};
    if (!questionId) {
      return res.status(400).json({ success: false, error: 'Question ID is required.' });
    }
    const question = await dbAsync.get('SELECT * FROM coding_questions WHERE id = ?', [questionId]);
    if (!question) {
      return res.status(404).json({ success: false, error: 'Question not found.' });
    }

    const mentorFeedback = await generateCodingMentorFeedback({
      question,
      language: normalizeLanguage(language),
      submittedCode: String(submittedCode || ''),
      evaluation: { status: status || 'Draft Review', compilerError, log, testResults: [] }
    });

    return res.json({ success: true, data: mentorFeedback });
  } catch (error) {
    console.error('Coding Mentor Error:', error);
    return res.status(500).json({ success: false, error: 'Failed to generate AI coding mentor review.' });
  }
});

/**
 * POST /api/coding/hint
 * Progressive 3-level AI hints without revealing full solution code.
 */
router.post('/hint', requireAuth, async (req, res) => {
  try {
    const { questionId, userCode, hintLevel, language } = req.body || {};
    if (!questionId) {
      return res.status(400).json({ success: false, error: 'Question ID is required.' });
    }
    const question = await dbAsync.get('SELECT * FROM coding_questions WHERE id = ?', [questionId]);
    if (!question) {
      return res.status(404).json({ success: false, error: 'Question not found.' });
    }

    const level = parseInt(hintLevel, 10) || 1;
    const hintData = await generateProgressiveCodingHint({
      question,
      userCode: userCode || '',
      language: normalizeLanguage(language),
      hintLevel: level
    });

    return res.json({ success: true, data: hintData });
  } catch (error) {
    console.error('Coding Hint Error:', error);
    return res.status(500).json({ success: false, error: 'Failed to generate coding hint.' });
  }
});

/**
 * GET / POST /api/coding/bookmarks
 */
router.get('/bookmarks', requireAuth, async (req, res) => {
  try {
    const rows = await dbAsync.all(
      `SELECT cb.question_id, cb.created_at, cq.title, cq.difficulty, cq.category
       FROM coding_bookmarks cb
       JOIN coding_questions cq ON cb.question_id = cq.id
       WHERE cb.user_id = ?
       ORDER BY cb.created_at DESC`,
      [req.session.userId]
    );
    return res.json({ success: true, bookmarks: rows });
  } catch (error) {
    return res.status(500).json({ success: false, error: 'Failed to load coding bookmarks.' });
  }
});

router.post('/bookmarks/toggle', requireAuth, async (req, res) => {
  try {
    const userId = req.session.userId;
    const questionId = parseInt(req.body?.questionId, 10);
    if (!questionId) return res.status(400).json({ success: false, error: 'Invalid questionId.' });

    const q = await dbAsync.get('SELECT id FROM coding_questions WHERE id = ?', [questionId]);
    if (!q) return res.status(404).json({ success: false, error: 'Question not found.' });

    const existing = await dbAsync.get(
      'SELECT id FROM coding_bookmarks WHERE user_id = ? AND question_id = ?',
      [userId, questionId]
    );
    let bookmarked = false;
    if (existing) {
      await dbAsync.run('DELETE FROM coding_bookmarks WHERE id = ? AND user_id = ?', [existing.id, userId]);
    } else {
      await dbAsync.run('INSERT INTO coding_bookmarks (user_id, question_id) VALUES (?, ?)', [userId, questionId]);
      bookmarked = true;
    }
    return res.json({ success: true, bookmarked, questionId });
  } catch (error) {
    return res.status(500).json({ success: false, error: 'Failed to toggle coding bookmark.' });
  }
});

/**
 * GET /api/coding/attempts/:questionId
 */
router.get('/attempts/:questionId', requireAuth, async (req, res) => {
  try {
    const userId = req.session.userId;
    const questionId = req.params.questionId;

    const attempts = await dbAsync.all(
      `SELECT id, submitted_code, status, language, mode, runtime_ms, memory_kb, passed_cases, total_cases, created_at
       FROM coding_attempts WHERE user_id = ? AND question_id = ? ORDER BY created_at DESC LIMIT 8`,
      [userId, questionId]
    );

    return res.json({ success: true, attempts });
  } catch (error) {
    console.error('Get Attempts Error:', error);
    return res.status(500).json({ success: false, error: 'Failed to retrieve past attempts.' });
  }
});

module.exports = router;
