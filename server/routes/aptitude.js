const express = require('express');
const { dbAsync } = require('../db');
const { requireAuth } = require('../middleware/auth');
const { requirePremium } = require('../middleware/subscription');
const {
  getRecommendedDifficulty,
  pickAdaptiveQuestions,
  updateSkillProfileFromAttempt,
  analyzeAptitudeAdaptiveRecommendation,
  stepLiveAdaptiveDifficulty
} = require('../services/adaptiveEngineService');
const { generateAptitudeFeedback } = require('../services/explainableFeedbackService');
const { invalidateIntelligenceCache } = require('../services/placementIntelligenceService');
const { processVerifiedActivityReward } = require('../services/gamificationService');
const {
  VALID_CATEGORIES,
  generateAptitudeQuestions,
  explainAptitudeQuestion
} = require('../services/aptitudeAiService');

const router = express.Router();

const SANITIZED_COLS = 'id, question, option_a, option_b, option_c, option_d, category, difficulty, topic, source';

/**
 * GET /api/aptitude/questions
 * Fetches test questions filtered by category and difficulty (supports adaptive mode).
 */
router.get('/questions', requireAuth, async (req, res) => {
  try {
    const userId = req.session.userId;
    const { category, difficulty, limit } = req.query;

    const isAdaptive = !difficulty || difficulty.toLowerCase() === 'adaptive' || difficulty === 'Adaptive Difficulty';
    let targetDifficulty = 'Medium';

    if (isAdaptive) {
      targetDifficulty = await getRecommendedDifficulty(userId, category, 'aptitude');
    } else if (['Easy', 'Medium', 'Hard'].includes(difficulty)) {
      targetDifficulty = difficulty;
    }

    let sql = `SELECT ${SANITIZED_COLS} FROM questions`;
    const params = [];
    const conditions = [];

    if (category && category !== 'All' && category !== 'All Categories') {
      conditions.push('category = ?');
      params.push(category);
    } else {
      conditions.push("category IN ('Quantitative Aptitude', 'Logical Reasoning', 'Verbal Ability', 'Data Interpretation')");
    }

    if (!isAdaptive && difficulty && difficulty !== 'All' && difficulty !== 'All Difficulties') {
      conditions.push('difficulty = ?');
      params.push(difficulty);
    }

    if (conditions.length > 0) {
      sql += ' WHERE ' + conditions.join(' AND ');
    }

    const questionLimit = Math.min(25, Math.max(1, parseInt(limit, 10) || 10));
    const rawQuestions = await dbAsync.all(sql, params);

    let questions = rawQuestions;
    if (isAdaptive) {
      questions = pickAdaptiveQuestions(rawQuestions, targetDifficulty, questionLimit);
    } else {
      questions = rawQuestions.sort(() => Math.random() - 0.5).slice(0, questionLimit);
    }

    return res.json({
      success: true,
      count: questions.length,
      adaptedDifficulty: targetDifficulty,
      questions
    });
  } catch (error) {
    console.error('Fetch Aptitude Questions Error:', error);
    return res.status(500).json({ success: false, error: 'Failed to retrieve aptitude questions.' });
  }
});

/**
 * POST /api/aptitude/adaptive-step
 * Analyzes live correctness + response time during an Adaptive session and recommends
 * difficulty + optional unseen next question without exposing the previous question's answer.
 */
router.post('/adaptive-step', requireAuth, async (req, res) => {
  try {
    const { questionId, selectedOption, responseTimeSec, currentDifficulty, category, excludeIds } = req.body || {};
    const qId = parseInt(questionId, 10);
    if (!qId) {
      return res.status(400).json({ success: false, error: 'Invalid questionId.' });
    }

    const qRow = await dbAsync.get('SELECT id, correct_answer, difficulty, category FROM questions WHERE id = ?', [qId]);
    if (!qRow) {
      return res.status(404).json({ success: false, error: 'Question not found.' });
    }

    const normSel = typeof selectedOption === 'string' ? selectedOption.trim().toLowerCase() : '';
    const isCorrect = normSel && normSel === String(qRow.correct_answer || '').toLowerCase();
    const baseDiff = ['Easy', 'Medium', 'Hard'].includes(currentDifficulty) ? currentDifficulty : (qRow.difficulty || 'Medium');
    const step = stepLiveAdaptiveDifficulty({
      currentDifficulty: baseDiff,
      isCorrect,
      responseTimeSec: Number(responseTimeSec) || 0
    });

    const excluded = Array.isArray(excludeIds)
      ? excludeIds.map(x => parseInt(x, 10)).filter(n => Number.isFinite(n))
      : [];
    if (!excluded.includes(qId)) excluded.push(qId);

    const conditions = ['difficulty = ?'];
    const params = [step.nextDifficulty];

    if (category && category !== 'All' && category !== 'All Categories') {
      conditions.push('category = ?');
      params.push(category);
    } else {
      conditions.push("category IN ('Quantitative Aptitude', 'Logical Reasoning', 'Verbal Ability', 'Data Interpretation')");
    }

    if (excluded.length > 0) {
      conditions.push(`id NOT IN (${excluded.map(() => '?').join(',')})`);
      params.push(...excluded);
    }

    const candidates = await dbAsync.all(
      `SELECT ${SANITIZED_COLS} FROM questions WHERE ${conditions.join(' AND ')}`,
      params
    );
    const nextQuestion = candidates.length > 0
      ? candidates[Math.floor(Math.random() * candidates.length)]
      : null;

    return res.json({
      success: true,
      data: {
        previousDifficulty: step.previousDifficulty,
        recommendedDifficulty: step.nextDifficulty,
        signal: step.signal,
        nextQuestion
      }
    });
  } catch (error) {
    console.error('Adaptive Step Error:', error);
    return res.status(500).json({ success: false, error: 'Failed to calculate adaptive step.' });
  }
});

/**
 * POST /api/aptitude/submit
 * Submits test answers, evaluates score against DB, logs mistakes into Mistake Notebook,
 * updates Skill Profile / Knowledge Tracing, and returns full analytics + recommendations.
 */
router.post('/submit', requireAuth, async (req, res) => {
  try {
    const userId = req.session.userId;
    const {
      category,
      difficulty,
      answers,
      questionIds: submittedQuestionIds,
      questionTimes,
      totalTimeSec,
      mode
    } = req.body;

    const answersMap = (answers && typeof answers === 'object' && !Array.isArray(answers)) ? answers : {};
    if (!answers && !Array.isArray(submittedQuestionIds)) {
      return res.status(400).json({ success: false, error: 'Invalid answers format.' });
    }

    const idOrder = [];
    const seenIds = new Set();
    if (Array.isArray(submittedQuestionIds)) {
      submittedQuestionIds.forEach(rawId => {
        const parsed = parseInt(rawId, 10);
        if (!Number.isNaN(parsed) && !seenIds.has(parsed)) {
          seenIds.add(parsed);
          idOrder.push(parsed);
        }
      });
    }
    Object.keys(answersMap).forEach(rawId => {
      const parsed = parseInt(rawId, 10);
      if (!Number.isNaN(parsed) && !seenIds.has(parsed)) {
        seenIds.add(parsed);
        idOrder.push(parsed);
      }
    });

    if (idOrder.length === 0) {
      return res.status(400).json({ success: false, error: 'No valid questions submitted.' });
    }

    const placeholders = idOrder.map(() => '?').join(',');
    const fetchedQuestions = await dbAsync.all(
      `SELECT * FROM questions WHERE id IN (${placeholders})`,
      idOrder
    );

    if (fetchedQuestions.length === 0) {
      return res.status(400).json({ success: false, error: 'No matching aptitude questions found.' });
    }

    const byId = new Map(fetchedQuestions.map(q => [q.id, q]));
    const dbQuestions = idOrder.map(id => byId.get(id)).filter(Boolean);

    const validOptions = new Set(['option_a', 'option_b', 'option_c', 'option_d']);
    const qTimesMap = (questionTimes && typeof questionTimes === 'object') ? questionTimes : {};
    let correctCount = 0;
    let wrongCount = 0;
    const questionResults = [];

    dbQuestions.forEach(q => {
      const rawSelected = answersMap[q.id] ?? answersMap[String(q.id)];
      const normSelected = typeof rawSelected === 'string' ? rawSelected.trim().toLowerCase() : '';
      const userSelected = validOptions.has(normSelected) ? normSelected : null;

      let isCorrect = false;
      if (userSelected && userSelected === String(q.correct_answer || '').toLowerCase()) {
        isCorrect = true;
      }

      if (isCorrect) {
        correctCount++;
      } else {
        wrongCount++;
      }

      const timeSpentSec = Math.max(0, Math.round(Number(qTimesMap[q.id] ?? qTimesMap[String(q.id)] ?? 0) || 0));

      questionResults.push({
        questionId: q.id,
        question: q.question,
        option_a: q.option_a,
        option_b: q.option_b,
        option_c: q.option_c,
        option_d: q.option_d,
        selectedOption: userSelected,
        correctAnswer: q.correct_answer,
        isCorrect,
        explanation: q.explanation,
        category: q.category,
        topic: q.topic || q.category,
        difficulty: q.difficulty,
        timeSpentSec
      });
    });

    const totalQuestions = dbQuestions.length;
    const score = correctCount;
    const percentage = totalQuestions > 0 ? Math.round((correctCount / totalQuestions) * 100 * 10) / 10 : 0;

    const testCategory = category || 'All Categories';
    const testDifficulty = difficulty || 'Mixed';
    const testMode = ['standard', 'adaptive', 'mistake_retry', 'ai_generated'].includes(mode)
      ? mode
      : (String(testDifficulty).toLowerCase().includes('adaptive') ? 'adaptive' : 'standard');

    const explainableFeedback = generateAptitudeFeedback(questionResults, [], qTimesMap);
    const adaptiveAnalysis = analyzeAptitudeAdaptiveRecommendation({
      currentDifficulty: testDifficulty,
      questionResults,
      questionTimes: qTimesMap,
      totalTimeSec: Number(totalTimeSec) || 0
    });

    const topicBreakdown = explainableFeedback?.topicBreakdown || [];
    const weakestTopicObj = topicBreakdown[0] || null;
    const recommendedNextPractice = weakestTopicObj && weakestTopicObj.accuracy < 80
      ? {
          category: weakestTopicObj.category,
          topic: weakestTopicObj.topic,
          difficulty: adaptiveAnalysis.recommendedDifficulty,
          reason: `Focus on ${weakestTopicObj.topic} (${weakestTopicObj.accuracy}% accuracy) at ${adaptiveAnalysis.recommendedDifficulty} difficulty.`
        }
      : {
          category: testCategory,
          topic: weakestTopicObj?.topic || testCategory,
          difficulty: adaptiveAnalysis.recommendedDifficulty,
          reason: adaptiveAnalysis.adaptiveReason
        };

    // Persist attempt
    const attemptResult = await dbAsync.run(
      `INSERT INTO aptitude_attempts
        (user_id, category, difficulty, score, total_questions, correct_answers, wrong_answers, percentage, total_time_sec, avg_time_per_question, topic_breakdown_json, recommended_next_difficulty, mode)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        userId,
        testCategory,
        testDifficulty,
        score,
        totalQuestions,
        correctCount,
        wrongCount,
        percentage,
        adaptiveAnalysis.totalTimeSec,
        adaptiveAnalysis.avgTimeSec,
        JSON.stringify(topicBreakdown),
        adaptiveAnalysis.recommendedDifficulty,
        testMode
      ]
    );

    // Sync Mistake Notebook: save incorrect/unanswered questions; mark correct retries as resolved
    let mistakesSaved = 0;
    for (const qr of questionResults) {
      if (!qr.isCorrect) {
        mistakesSaved++;
        await dbAsync.run(
          `INSERT INTO aptitude_mistakes (user_id, question_id, last_selected_option, wrong_count, resolved, last_missed_at, last_practiced_at)
           VALUES (?, ?, ?, 1, 0, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
           ON CONFLICT(user_id, question_id) DO UPDATE SET
             last_selected_option = excluded.last_selected_option,
             wrong_count = aptitude_mistakes.wrong_count + 1,
             resolved = 0,
             last_missed_at = CURRENT_TIMESTAMP,
             last_practiced_at = CURRENT_TIMESTAMP`,
          [userId, qr.questionId, qr.selectedOption]
        );
      } else {
        await dbAsync.run(
          `UPDATE aptitude_mistakes
           SET resolved = 1, last_practiced_at = CURRENT_TIMESTAMP
           WHERE user_id = ? AND question_id = ?`,
          [userId, qr.questionId]
        );
      }
    }

    // Clear active session draft for this user after submission
    await dbAsync.run('DELETE FROM aptitude_session_drafts WHERE user_id = ?', [userId]).catch(() => {});

    // Update student_stats practice hours proportionally to real test duration (min 0.05h)
    const userStats = await dbAsync.get('SELECT * FROM student_stats WHERE user_id = ?', [userId]);
    if (userStats) {
      const addedHours = adaptiveAnalysis.totalTimeSec > 0
        ? Math.max(0.05, Math.round((adaptiveAnalysis.totalTimeSec / 3600) * 100) / 100)
        : 0.15;
      const newHours = Math.round((Number(userStats.practice_hours || 0) + addedHours) * 100) / 100;
      await dbAsync.run(
        'UPDATE student_stats SET practice_hours = ?, last_practice_date = CURRENT_TIMESTAMP WHERE user_id = ?',
        [newHours, userId]
      );
    }

    // Sync category scores to Unified Student Skill Profile + Knowledge Tracing
    const catBuckets = new Map();
    questionResults.forEach(qr => {
      const c = qr.category || testCategory;
      const b = catBuckets.get(c) || { total: 0, correct: 0 };
      b.total += 1;
      if (qr.isCorrect) b.correct += 1;
      catBuckets.set(c, b);
    });
    for (const [catName, b] of catBuckets.entries()) {
      const catPct = b.total > 0 ? Math.round((b.correct / b.total) * 100 * 10) / 10 : percentage;
      updateSkillProfileFromAttempt(userId, catName, catPct, 'aptitude').catch(e => console.error('Skill profile sync error:', e));
    }
    invalidateIntelligenceCache(userId).catch(() => {});

    const gamification = await processVerifiedActivityReward(userId, {
      module: 'aptitude',
      refId: attemptResult.id,
      isValid: totalQuestions >= 1 && correctCount >= 1,
      scorePct: percentage
    }).catch(() => null);

    return res.json({
      success: true,
      message: 'Test evaluated and attempt saved successfully.',
      data: {
        attemptId: attemptResult.id,
        category: testCategory,
        difficulty: testDifficulty,
        mode: testMode,
        score,
        totalQuestions,
        correctAnswers: correctCount,
        wrongAnswers: wrongCount,
        percentage,
        accuracy: percentage,
        totalTimeSec: adaptiveAnalysis.totalTimeSec,
        avgTimePerQuestion: adaptiveAnalysis.avgTimeSec,
        paceStatus: adaptiveAnalysis.paceStatus,
        topicBreakdown,
        adaptiveRecommendation: adaptiveAnalysis,
        recommendedNextPractice,
        mistakesSaved,
        questionResults,
        explainableFeedback,
        gamification
      }
    });
  } catch (error) {
    console.error('Aptitude Submit Error:', error);
    return res.status(500).json({ success: false, error: 'Failed to evaluate aptitude test submission.' });
  }
});

/**
 * GET /api/aptitude/history
 */
router.get('/history', requireAuth, async (req, res) => {
  try {
    const userId = req.session.userId;
    const attempts = await dbAsync.all(
      `SELECT id, category, difficulty, score, total_questions, correct_answers, wrong_answers, percentage,
              total_time_sec, avg_time_per_question, recommended_next_difficulty, mode, created_at
       FROM aptitude_attempts WHERE user_id = ? ORDER BY created_at DESC LIMIT 15`,
      [userId]
    );
    return res.json({ success: true, attempts });
  } catch (error) {
    console.error('Fetch Aptitude History Error:', error);
    return res.status(500).json({ success: false, error: 'Failed to retrieve aptitude history.' });
  }
});

/**
 * GET /api/aptitude/analytics
 * Real student aptitude analytics for the Aptitude overview & Profile integration.
 */
router.get('/analytics', requireAuth, async (req, res) => {
  try {
    const userId = req.session.userId;
    const [attempts, mistakeRow, bookmarkRow] = await Promise.all([
      dbAsync.all(
        `SELECT id, category, difficulty, score, total_questions, correct_answers, wrong_answers, percentage,
                total_time_sec, avg_time_per_question, topic_breakdown_json, recommended_next_difficulty, mode, created_at
         FROM aptitude_attempts WHERE user_id = ? ORDER BY created_at DESC`,
        [userId]
      ),
      dbAsync.get('SELECT COUNT(*) as unresolved, SUM(wrong_count) as total_misses FROM aptitude_mistakes WHERE user_id = ? AND resolved = 0', [userId]),
      dbAsync.get('SELECT COUNT(*) as count FROM aptitude_bookmarks WHERE user_id = ?', [userId])
    ]);

    const totalAttempts = attempts.length;
    const avgAccuracy = totalAttempts > 0
      ? Math.round((attempts.reduce((s, a) => s + Number(a.percentage || 0), 0) / totalAttempts) * 10) / 10
      : null;

    const timedAttempts = attempts.filter(a => Number(a.avg_time_per_question || 0) > 0);
    const avgTimePerQuestion = timedAttempts.length > 0
      ? Math.round((timedAttempts.reduce((s, a) => s + Number(a.avg_time_per_question || 0), 0) / timedAttempts.length) * 10) / 10
      : 0;

    // Topic breakdown aggregated from attempt topic_breakdown_json
    const topicAgg = new Map();
    attempts.forEach(a => {
      try {
        const list = JSON.parse(a.topic_breakdown_json || '[]');
        if (Array.isArray(list)) {
          list.forEach(item => {
            const key = `${item.category}::${item.topic}`;
            const cur = topicAgg.get(key) || { category: item.category, topic: item.topic, total: 0, correct: 0 };
            cur.total += Number(item.total || 0);
            cur.correct += Number(item.correct || 0);
            topicAgg.set(key, cur);
          });
        }
      } catch {}
    });

    const recommendedDiff = await getRecommendedDifficulty(userId, null, 'aptitude');
    const latestRecDiff = attempts[0]?.recommended_next_difficulty || recommendedDiff;

    return res.json({
      success: true,
      data: {
        totalAttempts,
        avgAccuracy,
        avgTimePerQuestion,
        unresolvedMistakes: mistakeRow?.unresolved || 0,
        bookmarkCount: bookmarkRow?.count || 0,
        recommendedDifficulty: latestRecDiff,
        topicPerformance: Array.from(topicAgg.values()).map(t => ({
          ...t,
          accuracy: t.total > 0 ? Math.round((t.correct / t.total) * 100) : 0
        })),
        recentAttempts: attempts.slice(0, 6)
      }
    });
  } catch (error) {
    console.error('Aptitude Analytics Error:', error);
    return res.status(500).json({ success: false, error: 'Failed to load aptitude analytics.' });
  }
});

/**
 * GET / PUT / DELETE /api/aptitude/draft
 * Auto-save active test progress per authenticated user.
 */
router.get('/draft', requireAuth, async (req, res) => {
  try {
    const userId = req.session.userId;
    const row = await dbAsync.get('SELECT * FROM aptitude_session_drafts WHERE user_id = ?', [userId]);
    if (!row) return res.json({ success: true, draft: null });

    let qIds = [];
    try { qIds = JSON.parse(row.question_ids_json || '[]'); } catch {}
    if (!Array.isArray(qIds) || qIds.length === 0) {
      return res.json({ success: true, draft: null });
    }

    const placeholders = qIds.map(() => '?').join(',');
    const fetched = await dbAsync.all(`SELECT ${SANITIZED_COLS} FROM questions WHERE id IN (${placeholders})`, qIds);
    const byId = new Map(fetched.map(q => [q.id, q]));
    const questions = qIds.map(id => byId.get(id)).filter(Boolean);

    if (questions.length === 0) return res.json({ success: true, draft: null });

    let answers = {};
    let markedReview = [];
    let questionTimes = {};
    try { answers = JSON.parse(row.answers_json || '{}'); } catch {}
    try { markedReview = JSON.parse(row.marked_review_json || '[]'); } catch {}
    try { questionTimes = JSON.parse(row.question_times_json || '{}'); } catch {}

    return res.json({
      success: true,
      draft: {
        category: row.category,
        difficulty: row.difficulty,
        mode: row.mode || 'standard',
        questions,
        answers,
        markedReview,
        questionTimes,
        currentIndex: row.current_index || 0,
        overallElapsedSec: row.overall_elapsed_sec || 0,
        updatedAt: row.updated_at
      }
    });
  } catch (error) {
    console.error('Get Draft Error:', error);
    return res.status(500).json({ success: false, error: 'Failed to load saved test draft.' });
  }
});

router.put('/draft', requireAuth, async (req, res) => {
  try {
    const userId = req.session.userId;
    const {
      category,
      difficulty,
      mode,
      questionIds,
      answers,
      markedReview,
      questionTimes,
      currentIndex,
      overallElapsedSec
    } = req.body || {};

    if (!Array.isArray(questionIds) || questionIds.length === 0) {
      return res.status(400).json({ success: false, error: 'questionIds required for draft auto-save.' });
    }

    await dbAsync.run(
      `INSERT INTO aptitude_session_drafts
        (user_id, category, difficulty, mode, question_ids_json, answers_json, marked_review_json, question_times_json, current_index, overall_elapsed_sec, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
       ON CONFLICT(user_id) DO UPDATE SET
        category = excluded.category,
        difficulty = excluded.difficulty,
        mode = excluded.mode,
        question_ids_json = excluded.question_ids_json,
        answers_json = excluded.answers_json,
        marked_review_json = excluded.marked_review_json,
        question_times_json = excluded.question_times_json,
        current_index = excluded.current_index,
        overall_elapsed_sec = excluded.overall_elapsed_sec,
        updated_at = CURRENT_TIMESTAMP`,
      [
        userId,
        String(category || 'All Categories'),
        String(difficulty || 'Adaptive'),
        String(mode || 'standard'),
        JSON.stringify(questionIds.map(n => parseInt(n, 10)).filter(Number.isFinite)),
        JSON.stringify(answers && typeof answers === 'object' ? answers : {}),
        JSON.stringify(Array.isArray(markedReview) ? markedReview : []),
        JSON.stringify(questionTimes && typeof questionTimes === 'object' ? questionTimes : {}),
        Math.max(0, parseInt(currentIndex, 10) || 0),
        Math.max(0, parseInt(overallElapsedSec, 10) || 0)
      ]
    );

    return res.json({ success: true, savedAt: new Date().toISOString() });
  } catch (error) {
    console.error('Save Draft Error:', error);
    return res.status(500).json({ success: false, error: 'Failed to save draft.' });
  }
});

router.delete('/draft', requireAuth, async (req, res) => {
  try {
    await dbAsync.run('DELETE FROM aptitude_session_drafts WHERE user_id = ?', [req.session.userId]);
    return res.json({ success: true });
  } catch (error) {
    return res.status(500).json({ success: false, error: 'Failed to clear draft.' });
  }
});

/**
 * GET / POST /api/aptitude/bookmarks
 */
router.get('/bookmarks', requireAuth, async (req, res) => {
  try {
    const userId = req.session.userId;
    const rows = await dbAsync.all(
      `SELECT b.id as bookmark_id, b.created_at as bookmarked_at,
              q.id as question_id, q.question, q.option_a, q.option_b, q.option_c, q.option_d,
              q.correct_answer, q.explanation, q.category, q.difficulty, q.topic
       FROM aptitude_bookmarks b
       JOIN questions q ON b.question_id = q.id
       WHERE b.user_id = ?
       ORDER BY b.created_at DESC`,
      [userId]
    );
    return res.json({ success: true, bookmarks: rows });
  } catch (error) {
    console.error('Bookmarks Get Error:', error);
    return res.status(500).json({ success: false, error: 'Failed to load bookmarks.' });
  }
});

router.post('/bookmarks/toggle', requireAuth, async (req, res) => {
  try {
    const userId = req.session.userId;
    const questionId = parseInt(req.body?.questionId, 10);
    if (!questionId) return res.status(400).json({ success: false, error: 'Invalid questionId.' });

    const qExists = await dbAsync.get('SELECT id FROM questions WHERE id = ?', [questionId]);
    if (!qExists) return res.status(404).json({ success: false, error: 'Question not found.' });

    const existing = await dbAsync.get(
      'SELECT id FROM aptitude_bookmarks WHERE user_id = ? AND question_id = ?',
      [userId, questionId]
    );

    let bookmarked = false;
    if (existing) {
      await dbAsync.run('DELETE FROM aptitude_bookmarks WHERE id = ? AND user_id = ?', [existing.id, userId]);
      bookmarked = false;
    } else {
      await dbAsync.run('INSERT INTO aptitude_bookmarks (user_id, question_id) VALUES (?, ?)', [userId, questionId]);
      bookmarked = true;
    }

    return res.json({ success: true, bookmarked, questionId });
  } catch (error) {
    console.error('Bookmark Toggle Error:', error);
    return res.status(500).json({ success: false, error: 'Failed to update bookmark.' });
  }
});

/**
 * GET /api/aptitude/mistakes & Mistake Retry Quiz & Resolve
 */
router.get('/mistakes', requireAuth, async (req, res) => {
  try {
    const userId = req.session.userId;
    const { category, includeResolved } = req.query;

    const conditions = ['m.user_id = ?'];
    const params = [userId];
    if (includeResolved !== 'true') conditions.push('m.resolved = 0');
    if (category && category !== 'All' && category !== 'All Categories') {
      conditions.push('q.category = ?');
      params.push(category);
    }

    const rows = await dbAsync.all(
      `SELECT m.id as mistake_id, m.last_selected_option, m.wrong_count, m.resolved, m.last_missed_at, m.last_practiced_at,
              q.id as question_id, q.question, q.option_a, q.option_b, q.option_c, q.option_d,
              q.correct_answer, q.explanation, q.category, q.difficulty, q.topic
       FROM aptitude_mistakes m
       JOIN questions q ON m.question_id = q.id
       WHERE ${conditions.join(' AND ')}
       ORDER BY m.resolved ASC, m.wrong_count DESC, m.last_missed_at DESC`,
      params
    );

    return res.json({ success: true, mistakes: rows });
  } catch (error) {
    console.error('Mistakes Get Error:', error);
    return res.status(500).json({ success: false, error: 'Failed to load mistake notebook.' });
  }
});

router.get('/mistakes/quiz', requireAuth, async (req, res) => {
  try {
    const userId = req.session.userId;
    const { category, limit } = req.query;
    const maxLimit = Math.min(20, Math.max(1, parseInt(limit, 10) || 10));

    const conditions = ['m.user_id = ?', 'm.resolved = 0'];
    const params = [userId];
    if (category && category !== 'All' && category !== 'All Categories') {
      conditions.push('q.category = ?');
      params.push(category);
    }

    const rows = await dbAsync.all(
      `SELECT q.id, q.question, q.option_a, q.option_b, q.option_c, q.option_d, q.category, q.difficulty, q.topic, q.source
       FROM aptitude_mistakes m
       JOIN questions q ON m.question_id = q.id
       WHERE ${conditions.join(' AND ')}
       ORDER BY m.wrong_count DESC, m.last_missed_at DESC
       LIMIT ?`,
      [...params, maxLimit]
    );

    return res.json({ success: true, count: rows.length, questions: rows });
  } catch (error) {
    console.error('Mistake Quiz Error:', error);
    return res.status(500).json({ success: false, error: 'Failed to build mistake retry quiz.' });
  }
});

router.post('/mistakes/resolve', requireAuth, async (req, res) => {
  try {
    const userId = req.session.userId;
    const questionId = parseInt(req.body?.questionId, 10);
    if (!questionId) return res.status(400).json({ success: false, error: 'Invalid questionId.' });

    const r = await dbAsync.run(
      'UPDATE aptitude_mistakes SET resolved = 1, last_practiced_at = CURRENT_TIMESTAMP WHERE user_id = ? AND question_id = ?',
      [userId, questionId]
    );
    if (r.changes === 0) return res.status(404).json({ success: false, error: 'Mistake entry not found.' });
    return res.json({ success: true });
  } catch (error) {
    return res.status(500).json({ success: false, error: 'Failed to mark mistake resolved.' });
  }
});

/**
 * POST /api/aptitude/generate
 * Generates new validated aptitude questions (Gemini or honest procedural fallback).
 */
router.post('/generate', requireAuth, requirePremium('Advanced AI Aptitude Question Generator'), async (req, res) => {
  try {
    const { category, difficulty, topic, count } = req.body || {};
    const cat = VALID_CATEGORIES.includes(category) ? category : 'Quantitative Aptitude';
    const diff = ['Easy', 'Medium', 'Hard'].includes(difficulty) ? difficulty : 'Medium';

    const generated = await generateAptitudeQuestions({
      category: cat,
      difficulty: diff,
      topic: topic || '',
      count: count || 3
    });

    return res.json({
      success: true,
      aiSource: generated.aiSource,
      fallbackReason: generated.fallbackReason,
      count: generated.questions.length,
      questions: generated.questions
    });
  } catch (error) {
    console.error('AI Question Generation Error:', error);
    return res.status(500).json({ success: false, error: 'Failed to generate aptitude questions.' });
  }
});

/**
 * POST /api/aptitude/explain
 * Explains a question's concept in simple beginner-friendly language via Gemini (or honest fallback).
 */
router.post('/explain', requireAuth, async (req, res) => {
  try {
    const { questionId, selectedOption } = req.body || {};
    const qId = parseInt(questionId, 10);
    if (!qId) return res.status(400).json({ success: false, error: 'Invalid questionId.' });

    const qRow = await dbAsync.get('SELECT * FROM questions WHERE id = ?', [qId]);
    if (!qRow) return res.status(404).json({ success: false, error: 'Question not found.' });

    const explanation = await explainAptitudeQuestion({ questionRow: qRow, selectedOption: selectedOption || null });
    return res.json({
      success: true,
      questionId: qId,
      ...explanation
    });
  } catch (error) {
    console.error('Explain Question Error:', error);
    return res.status(500).json({ success: false, error: 'Failed to generate question explanation.' });
  }
});

module.exports = router;
