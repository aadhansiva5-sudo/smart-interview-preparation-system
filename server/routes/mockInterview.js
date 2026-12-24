const express = require('express');
const crypto = require('crypto');
const { dbAsync } = require('../db');
const { requireAuth } = require('../middleware/auth');
const { getUserSubscriptionStatus, PREMIUM_PRICE_INR } = require('../services/subscriptionService');
const { generateResumeAwareQuestions } = require('../services/resumeAwareInterviewService');
const { enrichMockAnswerEvaluation } = require('../services/explainableFeedbackService');
const { updateSkillProfileFromAttempt } = require('../services/adaptiveEngineService');
const { COMPLETED_MOCK_SQL } = require('../services/readinessService');
const { evaluateMockAnswerWithAI } = require('../services/mockInterviewVoiceService');
const { invalidateIntelligenceCache } = require('../services/placementIntelligenceService');
const { processVerifiedActivityReward } = require('../services/gamificationService');

const router = express.Router();

async function assertMockInterviewAccessAndSession(userId, { sessionId, bodyDifficulty = '' } = {}) {
  const cleanSessionId = String(sessionId || '').trim();
  if (!cleanSessionId) {
    return {
      ok: false,
      statusCode: 403,
      body: {
        success: false,
        error: 'Valid server-issued Mock Interview session is required. Please start a new interview session.'
      }
    };
  }

  const sessRow = await dbAsync.get(
    'SELECT * FROM mock_interview_sessions WHERE session_id = ?',
    [cleanSessionId]
  );
  if (!sessRow) {
    return {
      ok: false,
      statusCode: 403,
      body: {
        success: false,
        error: 'Invalid or unrecognized Mock Interview session token.'
      }
    };
  }
  if (Number(sessRow.user_id) !== Number(userId)) {
    return {
      ok: false,
      statusCode: 403,
      body: {
        success: false,
        error: 'Unauthorized access to Mock Interview session.'
      }
    };
  }
  if (Number(sessRow.is_completed) === 1) {
    return {
      ok: false,
      statusCode: 409,
      body: {
        success: false,
        error: 'This Mock Interview session has already been completed.'
      }
    };
  }

  const subStatus = await getUserSubscriptionStatus(userId);
  if (!subStatus.isPremium) {
    if (
      sessRow.requested_difficulty === 'Hard' ||
      sessRow.effective_difficulty === 'Hard' ||
      String(bodyDifficulty || '') === 'Hard'
    ) {
      return {
        ok: false,
        statusCode: 403,
        body: {
          success: false,
          premiumRequired: true,
          upgradeUrl: '/premium',
          planRequired: 'Premium',
          priceInr: PREMIUM_PRICE_INR,
          currentPlan: subStatus.planName,
          subscriptionStatus: subStatus.status,
          error: `Advanced Hard AI Mock Interviews require PrepSmart Premium (₹${PREMIUM_PRICE_INR}/month). Upgrade to PrepSmart Premium to unlock.`
        }
      };
    }

    const recentCountRow = await dbAsync.get(
      `SELECT COUNT(*) AS cnt
       FROM mock_interviews
       WHERE user_id = ? AND (${COMPLETED_MOCK_SQL})
         AND datetime(created_at) >= datetime('now', '-30 days')`,
      [userId]
    );
    if (Number(recentCountRow?.cnt || 0) >= 5) {
      return {
        ok: false,
        statusCode: 403,
        body: {
          success: false,
          premiumRequired: true,
          upgradeUrl: '/premium',
          planRequired: 'Premium',
          priceInr: PREMIUM_PRICE_INR,
          currentPlan: subStatus.planName,
          subscriptionStatus: subStatus.status,
          error: `Free plan allows up to 5 completed AI Mock Interviews every 30 days. Upgrade to PrepSmart Premium (₹${PREMIUM_PRICE_INR}/month) for unlimited interviews.`
        }
      };
    }
  }

  return { ok: true, subStatus, session: sessRow };
}

// Question Bank Repository per Target Role & Interview Type
const QUESTION_BANK = {
  Technical: {
    'Full Stack Developer': [
      "Can you explain the difference between client-side rendering (CSR) and server-side rendering (SSR), and when would you choose one over the other?",
      "How do you design a secure RESTful API authentication system using JSON Web Tokens (JWT) or session cookies?",
      "Explain the event loop in Node.js and how non-blocking asynchronous I/O operates under the hood.",
      "How do database indexes improve query execution speed, and what are the trade-offs of over-indexing a database?",
      "Describe how you handle state management and data caching in a modern web application."
    ],
    'Frontend Engineer': [
      "Explain the CSS Box Model, CSS Flexbox vs Grid, and how browser rendering optimization works.",
      "What are Closures and Event Delegation in JavaScript, and how do they impact performance?",
      "How do Virtual DOM diffing algorithms work in modern frontend frameworks like React or Vue?",
      "What strategies do you use for web performance optimization (Lighthouse, code splitting, lazy loading)?",
      "Explain how CORS (Cross-Origin Resource Sharing) works and how to resolve origin blocking errors."
    ],
    'Backend Engineer': [
      "How do you design database schemas to prevent deadlocks and ensure ACID compliance during high concurrency?",
      "Compare SQL relational databases (e.g., PostgreSQL, SQLite) vs NoSQL document stores (e.g., MongoDB).",
      "Explain the architectural differences between Microservices and Monolithic architectures.",
      "How do message queues (e.g., RabbitMQ, Kafka) help build decoupled, scalable distributed systems?",
      "Describe rate limiting algorithms (e.g., Token Bucket, Sliding Window) used in API gateway protection."
    ],
    'Data Scientist': [
      "Explain the difference between Overfitting and Underfitting in Machine Learning models, and how to prevent them.",
      "Compare Random Forests vs Gradient Boosting decision tree algorithms.",
      "How do precision, recall, F1-score, and ROC-AUC metrics differ in model evaluation?",
      "What steps do you take for feature engineering, data imputation, and handling missing data?",
      "Describe how gradient descent optimization algorithms adjust weights in neural networks."
    ],
    'DevOps & Cloud Engineer': [
      "Explain CI/CD pipeline automation and how Docker containerization differs from Virtual Machines.",
      "How does Kubernetes orchestrate container deployment, autoscaling, and self-healing?",
      "What is Infrastructure as Code (IaC) using Terraform, and why is state file management critical?",
      "Describe strategies for zero-downtime deployment (Blue/Green vs Canary deployments).",
      "How do you set up monitoring, log aggregation, and alerting using Prometheus and Grafana?"
    ],
    'Product Manager': [
      "How do you prioritize product backlog items using frameworks like RICE or MoSCoW?",
      "Describe a scenario where key stakeholders disagreed on product roadmap priorities. How did you align them?",
      "What metrics (KPIs) would you track to measure the success of a new user onboarding feature?",
      "How do you conduct customer discovery interviews and translate feedback into actionable requirements?",
      "Explain how you conduct A/B testing and analyze statistical significance before launching a feature."
    ]
  },
  HR: {
    General: [
      "Tell me about yourself, your background, and why you are interested in this target role.",
      "Describe a challenging technical project or conflict you faced in a team. How did you handle it?",
      "What is your greatest professional strength and one area you actively work to improve?",
      "Where do you see your career path evolving over the next 3 to 5 years?",
      "Why do you want to join our organization, and what unique value do you bring?"
    ]
  }
};

/**
 * POST /api/mock-interview/start
 * Generates tailored questions without inserting a zero-score placeholder row in SQLite.
 * Completed sessions are persisted only in POST /api/mock-interview/finish.
 */
router.post('/start', requireAuth, async (req, res) => {
  try {
    const userId = req.session.userId;
    const { targetRole, interviewType, difficulty } = req.body;

    const role = targetRole || 'Full Stack Developer';
    const type = interviewType || 'Technical';
    const diffInput = difficulty || 'Adaptive';

    // Free plan includes limited mock interview practice (up to 5 completed sessions/30d); Advanced Hard mode or unlimited requires Premium
    const subStatus = await getUserSubscriptionStatus(userId);
    if (!subStatus.isPremium) {
      if (diffInput === 'Hard') {
        return res.status(403).json({
          success: false,
          premiumRequired: true,
          upgradeUrl: '/premium',
          priceInr: PREMIUM_PRICE_INR,
          error: `Advanced Hard AI Mock Interviews require PrepSmart Premium (₹${PREMIUM_PRICE_INR}/month).`
        });
      }
      const recentCountRow = await dbAsync.get(
        `SELECT COUNT(*) AS cnt
         FROM mock_interviews
         WHERE user_id = ? AND (${COMPLETED_MOCK_SQL})
           AND datetime(created_at) >= datetime('now', '-30 days')`,
        [userId]
      );
      if (Number(recentCountRow?.cnt || 0) >= 5) {
        return res.status(403).json({
          success: false,
          premiumRequired: true,
          upgradeUrl: '/premium',
          priceInr: PREMIUM_PRICE_INR,
          error: `Free plan allows up to 5 completed AI Mock Interviews every 30 days. Upgrade to Premium (₹${PREMIUM_PRICE_INR}/month) for unlimited interviews.`
        });
      }
    }

    // Generate personalized, non-repetitive resume-aware questions
    const { questions: selectedQuestions, effectiveDifficulty } = await generateResumeAwareQuestions(
      userId,
      role,
      type,
      diffInput,
      QUESTION_BANK
    );

    const safeEffectiveDifficulty = !subStatus.isPremium && effectiveDifficulty === 'Hard'
      ? 'Medium'
      : effectiveDifficulty;
    const sessionToken = crypto.randomUUID();

    await dbAsync.run(
      `INSERT INTO mock_interview_sessions
         (session_id, user_id, target_role, interview_type, requested_difficulty, effective_difficulty, is_completed)
       VALUES (?, ?, ?, ?, ?, ?, 0)`,
      [sessionToken, userId, role, type, diffInput, safeEffectiveDifficulty]
    );

    return res.json({
      success: true,
      sessionId: sessionToken,
      data: {
        sessionId: sessionToken,
        targetRole: role,
        interviewType: type,
        difficulty: safeEffectiveDifficulty,
        questions: selectedQuestions
      }
    });
  } catch (error) {
    console.error('Start Mock Interview Error:', error);
    return res.status(500).json({ success: false, error: 'Failed to start interview session.' });
  }
});

// GET /api/mock-interview/questions fallback support (no DB placeholder write)
router.get('/questions', requireAuth, async (req, res) => {
  try {
    const userId = req.session.userId;
    const { targetRole, interviewType, difficulty } = req.query;

    const role = targetRole || 'Full Stack Developer';
    const type = interviewType || 'Technical';
    const diffInput = difficulty || 'Adaptive';

    // Free plan includes limited mock interview practice (up to 5 completed sessions/30d); Advanced Hard mode or unlimited requires Premium
    const subStatus = await getUserSubscriptionStatus(userId);
    if (!subStatus.isPremium) {
      if (diffInput === 'Hard') {
        return res.status(403).json({
          success: false,
          premiumRequired: true,
          upgradeUrl: '/premium',
          priceInr: PREMIUM_PRICE_INR,
          error: `Advanced Hard AI Mock Interviews require PrepSmart Premium (₹${PREMIUM_PRICE_INR}/month).`
        });
      }
      const recentCountRow = await dbAsync.get(
        `SELECT COUNT(*) AS cnt
         FROM mock_interviews
         WHERE user_id = ? AND (${COMPLETED_MOCK_SQL})
           AND datetime(created_at) >= datetime('now', '-30 days')`,
        [userId]
      );
      if (Number(recentCountRow?.cnt || 0) >= 5) {
        return res.status(403).json({
          success: false,
          premiumRequired: true,
          upgradeUrl: '/premium',
          priceInr: PREMIUM_PRICE_INR,
          error: `Free plan allows up to 5 completed AI Mock Interviews every 30 days. Upgrade to Premium (₹${PREMIUM_PRICE_INR}/month) for unlimited interviews.`
        });
      }
    }

    const { questions: selectedQuestions, effectiveDifficulty } = await generateResumeAwareQuestions(
      userId,
      role,
      type,
      diffInput,
      QUESTION_BANK
    );

    const safeEffectiveDifficulty = !subStatus.isPremium && effectiveDifficulty === 'Hard'
      ? 'Medium'
      : effectiveDifficulty;
    const sessionToken = crypto.randomUUID();

    await dbAsync.run(
      `INSERT INTO mock_interview_sessions
         (session_id, user_id, target_role, interview_type, requested_difficulty, effective_difficulty, is_completed)
       VALUES (?, ?, ?, ?, ?, ?, 0)`,
      [sessionToken, userId, role, type, diffInput, safeEffectiveDifficulty]
    );

    return res.json({
      success: true,
      sessionId: sessionToken,
      data: {
        sessionId: sessionToken,
        targetRole: role,
        interviewType: type,
        difficulty: safeEffectiveDifficulty,
        questions: selectedQuestions
      }
    });
  } catch (error) {
    console.error('Start Mock Interview Questions Error:', error);
    return res.status(500).json({ success: false, error: 'Failed to generate interview questions.' });
  }
});


/**
 * POST /api/mock-interview/evaluate-answer
 * Evaluates individual student answer across 5 criteria (Relevance, Technical Correctness,
 * Concept Understanding, Communication, Completeness) and optionally returns a smart follow-up question.
 */
router.post('/evaluate-answer', requireAuth, async (req, res) => {
  try {
    const userId = req.session.userId;
    const {
      sessionId,
      targetRole,
      interviewType,
      difficulty,
      questionText,
      studentAnswer,
      askedQuestions = [],
      requestFollowUp = false
    } = req.body || {};

    const access = await assertMockInterviewAccessAndSession(userId, {
      sessionId,
      bodyDifficulty: difficulty
    });
    if (!access.ok) {
      return res.status(access.statusCode).json(access.body);
    }

    if (!questionText || typeof questionText !== 'string' || !questionText.trim()) {
      return res.status(400).json({ success: false, error: 'Question text is required.' });
    }
    if (!studentAnswer || typeof studentAnswer !== 'string' || !studentAnswer.trim()) {
      return res.status(400).json({ success: false, error: 'Please speak or type a non-empty answer before submitting.' });
    }

    const { evaluation, followUp } = await evaluateMockAnswerWithAI({
      targetRole: access.session.target_role || targetRole || 'Full Stack Developer',
      interviewType: access.session.interview_type || interviewType || 'Technical',
      difficulty: access.session.effective_difficulty || 'Medium',
      questionText: questionText.trim(),
      studentAnswer: studentAnswer.trim(),
      askedQuestions: Array.isArray(askedQuestions) ? askedQuestions : [],
      requestFollowUp: Boolean(requestFollowUp)
    });

    const enriched = enrichMockAnswerEvaluation(evaluation, questionText, studentAnswer.trim());
    enriched.evaluationSource = evaluation.evaluationSource || 'fallback';
    enriched.score = evaluation.score; // 0..10 sum of rubric category_scores
    enriched.scoreOutOf10 = evaluation.scoreOutOf10 ?? evaluation.score;
    enriched.score100 = evaluation.score100 ?? Math.min(100, Math.round(evaluation.score * 10));
    enriched.category_scores = evaluation.category_scores;
    enriched.strengths = Array.isArray(evaluation.strengths) ? evaluation.strengths : [];
    enriched.improvements = Array.isArray(evaluation.improvements) ? evaluation.improvements : [];
    enriched.improved_sample_answer = evaluation.improved_sample_answer || evaluation.suggestedAnswer || '';
    enriched.suggestedAnswer = enriched.improved_sample_answer;

    return res.json({
      success: true,
      evaluation: enriched,
      followUp: followUp || null
    });
  } catch (error) {
    console.error('Evaluate Answer Error:', error);
    return res.status(500).json({ success: false, error: 'Failed to evaluate answer.' });
  }
});

/**
 * POST /api/mock-interview/finish
 * Calculates final report scores, strengths, weaknesses, suggestions, recommended topics, and saves attempt in SQLite
 */
router.post('/finish', requireAuth, async (req, res) => {
  try {
    const userId = req.session.userId;
    const {
      targetRole,
      interviewType,
      difficulty,
      questions,
      answers,
      evaluations,
      interviewMode = 'text',
      durationSec = 0,
      audioConsent = false,
      transcript = []
    } = req.body;

    const access = await assertMockInterviewAccessAndSession(userId, {
      sessionId: req.body?.sessionId,
      bodyDifficulty: difficulty
    });
    if (!access.ok) {
      return res.status(access.statusCode).json(access.body);
    }

    if (!Array.isArray(questions) || questions.length === 0 || !Array.isArray(answers) || !Array.isArray(evaluations)) {
      return res.status(400).json({ success: false, error: 'Invalid interview completion payload.' });
    }

    // Privacy guard: reject raw audio payloads when explicit consent was not granted
    const safeMode = interviewMode === 'voice' ? 'voice' : 'text';
    const safeConsent = audioConsent === true ? 1 : 0;
    const safeDuration = Math.max(0, Math.round(Number(durationSec) || 0));
    const safeTranscript = Array.isArray(transcript)
      ? transcript.slice(0, 60).map(t => ({
          role: String(t?.role || 'interviewer').slice(0, 30),
          text: String(t?.text || '').slice(0, 4000),
          isFollowUp: Boolean(t?.isFollowUp)
        }))
      : [];

    let answeredCount = 0;
    let skippedCount = 0;
    let usedGemini = false;

    const normalizedEvaluations = questions.map((_, idx) => {
      const ans = String(answers[idx] || '').trim();
      const ev = evaluations[idx];
      if (!ans || !ev || typeof ev !== 'object') {
        skippedCount++;
        return {
          score: 0,
          scoreOutOf10: 0,
          score100: 0,
          category_scores: { technicalCorrectness: 0, relevance: 0, clarity: 0, completeness: 0 },
          strengths: [],
          improvements: ['Provide a spoken or written answer to be evaluated on this question.'],
          relevance: 0,
          accuracy: 0,
          technicalCorrectness: 0,
          conceptUnderstanding: 0,
          communication: 0,
          completeness: 0,
          skipped: true,
          evaluationSource: 'fallback',
          feedback: 'Question was skipped (no response submitted).',
          improved_sample_answer: '',
          suggestedAnswer: ''
        };
      }
      answeredCount++;
      if (ev.evaluationSource === 'gemini') usedGemini = true;
      const cs = ev.category_scores && typeof ev.category_scores === 'object' ? ev.category_scores : null;
      const hasTenScale = Boolean(cs || ev.scoreOutOf10 !== undefined || ev.score100 !== undefined);
      const score10 = cs
        ? Math.max(0, Math.min(10, Math.round(
            Number(cs.technicalCorrectness || 0) +
            Number(cs.relevance || 0) +
            Number(cs.clarity || 0) +
            Number(cs.completeness || 0)
          )))
        : (hasTenScale
            ? Math.max(0, Math.min(10, Math.round(Number(ev.scoreOutOf10 ?? ev.score ?? 0))))
            : Math.max(0, Math.min(10, Math.round(Number(ev.score || 0) / 10))));
      const boundedScore = hasTenScale
        ? (Number.isFinite(Number(ev.score100)) ? Math.max(0, Math.min(100, Math.round(Number(ev.score100)))) : score10 * 10)
        : (Number.isFinite(Number(ev.score)) ? Math.max(0, Math.min(100, Math.round(Number(ev.score)))) : 0);

      const acc = cs
        ? Math.round((Math.max(0, Math.min(4, Number(cs.technicalCorrectness || 0))) / 4) * 100)
        : (Number.isFinite(Number(ev.accuracy ?? ev.technicalCorrectness))
            ? Math.max(0, Math.min(100, Math.round(Number(ev.accuracy ?? ev.technicalCorrectness))))
            : boundedScore);
      const concept = Number.isFinite(Number(ev.conceptUnderstanding))
        ? Math.max(0, Math.min(100, Math.round(Number(ev.conceptUnderstanding))))
        : acc;
      const rel = cs
        ? Math.max(0, Math.min(2, Number(cs.relevance || 0))) * 50
        : (Number.isFinite(Number(ev.relevance))
            ? Math.max(0, Math.min(100, Math.round(Number(ev.relevance))))
            : boundedScore);
      const comm = cs
        ? Math.max(0, Math.min(2, Number(cs.clarity || 0))) * 50
        : (Number.isFinite(Number(ev.communication))
            ? Math.max(0, Math.min(100, Math.round(Number(ev.communication))))
            : boundedScore);
      const comp = cs
        ? Math.max(0, Math.min(2, Number(cs.completeness || 0))) * 50
        : (Number.isFinite(Number(ev.completeness))
            ? Math.max(0, Math.min(100, Math.round(Number(ev.completeness))))
            : boundedScore);
      return {
        ...ev,
        score: boundedScore,
        scoreOutOf10: score10,
        score100: boundedScore,
        accuracy: acc,
        technicalCorrectness: acc,
        conceptUnderstanding: concept,
        relevance: rel,
        communication: comm,
        completeness: comp,
        skipped: false,
        evaluationSource: ev.evaluationSource || 'fallback'
      };
    });

    if (answeredCount === 0) {
      return res.status(400).json({ success: false, error: 'Please answer and evaluate at least one question before finishing.' });
    }

    const scores = normalizedEvaluations.map(e => e.score);
    const sumScores = scores.reduce((a, b) => a + b, 0);
    const finalScore = Math.round(sumScores / Math.max(1, questions.length));
    const avgDim = (key) => Math.round(
      normalizedEvaluations.reduce((s, e) => s + Number(e[key] || 0), 0) / Math.max(1, questions.length)
    );
    const dimensionAverages = {
      technicalCorrectness: avgDim('technicalCorrectness'),
      relevance: avgDim('relevance'),
      conceptUnderstanding: avgDim('conceptUnderstanding'),
      completeness: avgDim('completeness'),
      communication: avgDim('communication')
    };
    const evaluationSource = usedGemini ? 'gemini' : 'fallback';

    // Generate Strengths, Weaknesses, Suggestions, & Recommended Topics
    const strengths = [];
    const weaknesses = [];
    const suggestions = [];
    const recommendedTopics = [];

    if (finalScore >= 80) {
      strengths.push("Excellent technical clarity and well-structured answer explanations.");
      strengths.push("Demonstrated strong domain knowledge and practical problem-solving capability.");
      suggestions.push("Focus on system architecture scaling details for senior-level interviews.");
      recommendedTopics.push("Advanced System Architecture", "Low-Level Performance Tuning");
    } else if (finalScore >= 60) {
      strengths.push("Solid understanding of core software concepts and functional requirements.");
      weaknesses.push("Some answers lacked detailed real-world architectural examples.");
      suggestions.push("Incorporate real-life project examples and edge-case handling in responses.");
      recommendedTopics.push("Design Patterns", "Database Indexing & Caching", "REST API Security");
    } else {
      strengths.push("Good effort attempting questions across core technical areas.");
      weaknesses.push("Answers were brief, missing depth, or questions were skipped.");
      suggestions.push("Use the STAR technique (Situation, Task, Action, Result) for structured responses.");
      recommendedTopics.push("Data Structures & Algorithms", "Core Language Fundamentals", "Web Architecture Basics");
    }

    if (skippedCount > 0) {
      weaknesses.push(`${skippedCount} question(s) were skipped and scored 0.`);
    }

    const role = access.session.target_role || targetRole || 'Full Stack Developer';
    const type = access.session.interview_type || interviewType || 'Technical';
    const diff = access.session.effective_difficulty || 'Medium';

    // Persist completed interview ONLY on /finish (never store abandoned 0% placeholders on /start)
    const numericSessionId = Number.isInteger(Number(req.body.sessionId)) && Number(req.body.sessionId) > 0
      ? Number(req.body.sessionId)
      : null;

    let attemptResult = null;
    if (numericSessionId) {
      const updateRes = await dbAsync.run(
        `UPDATE mock_interviews SET
           target_role = ?,
           interview_type = ?,
           difficulty = ?,
           questions = ?,
           answers = ?,
           scores = ?,
           feedback = ?,
           final_score = ?,
           strengths = ?,
           weaknesses = ?,
           suggestions = ?,
           recommended_topics = ?,
           interview_mode = ?,
           duration_sec = ?,
           audio_consent = ?,
           transcript_json = ?,
           concept_scores_json = ?
         WHERE id = ? AND user_id = ?`,
        [
          role,
          type,
          diff,
          JSON.stringify(questions),
          JSON.stringify(answers),
          JSON.stringify(scores),
          JSON.stringify(normalizedEvaluations),
          finalScore,
          JSON.stringify(strengths),
          JSON.stringify(weaknesses),
          JSON.stringify(suggestions),
          JSON.stringify(recommendedTopics),
          safeMode,
          safeDuration,
          safeConsent,
          JSON.stringify(safeTranscript),
          JSON.stringify(dimensionAverages),
          numericSessionId,
          userId
        ]
      );
      if (updateRes.changes > 0) {
        attemptResult = { id: numericSessionId };
      }
    }

    if (!attemptResult) {
      attemptResult = await dbAsync.run(
        `INSERT INTO mock_interviews (user_id, target_role, interview_type, difficulty, questions, answers, scores, feedback, final_score, strengths, weaknesses, suggestions, recommended_topics, interview_mode, duration_sec, audio_consent, transcript_json, concept_scores_json)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          userId,
          role,
          type,
          diff,
          JSON.stringify(questions),
          JSON.stringify(answers),
          JSON.stringify(scores),
          JSON.stringify(normalizedEvaluations),
          finalScore,
          JSON.stringify(strengths),
          JSON.stringify(weaknesses),
          JSON.stringify(suggestions),
          JSON.stringify(recommendedTopics),
          safeMode,
          safeDuration,
          safeConsent,
          JSON.stringify(safeTranscript),
          JSON.stringify(dimensionAverages)
        ]
      );
    }

    // Mark verified server session as completed so it cannot be replayed after expiry or limit reached
    await dbAsync.run(
      'UPDATE mock_interview_sessions SET is_completed = 1, completed_at = CURRENT_TIMESTAMP WHERE session_id = ? AND user_id = ?',
      [access.session.session_id, userId]
    );

    // Update user stats in student_stats
    const userStats = await dbAsync.get('SELECT * FROM student_stats WHERE user_id = ?', [userId]);
    if (userStats) {
      const newHours = Math.round(((userStats.practice_hours || 0) + 0.8) * 10) / 10;
      const newInterviews = (userStats.interviews_completed || 0) + 1;
      await dbAsync.run(
        'UPDATE student_stats SET practice_hours = ?, interviews_completed = ?, last_practice_date = CURRENT_TIMESTAMP WHERE user_id = ?',
        [newHours, newInterviews, userId]
      );
    }

    // Sync completed mock interview with student skill profile and Knowledge Tracing
    updateSkillProfileFromAttempt(userId, role, finalScore, 'mock').catch(e => console.error('Mock skill profile sync error:', e));
    invalidateIntelligenceCache(userId).catch(() => {});

    const gamification = await processVerifiedActivityReward(userId, {
      module: 'mock',
      refId: attemptResult.id,
      isValid: answeredCount >= 1 && finalScore > 0,
      scorePct: finalScore
    }).catch(() => null);

    return res.json({
      success: true,
      data: {
        attemptId: attemptResult.id,
        targetRole: role,
        interviewType: type,
        difficulty: diff,
        interviewMode: safeMode,
        durationSec: safeDuration,
        audioConsent: Boolean(safeConsent),
        finalScore,
        dimensionAverages,
        answeredCount,
        skippedCount,
        evaluationSource,
        scores,
        evaluations: normalizedEvaluations,
        strengths,
        weaknesses,
        suggestions,
        recommendedTopics,
        gamification
      }
    });

  } catch (error) {
    console.error('Finish Mock Interview Error:', error);
    return res.status(500).json({ success: false, error: 'Failed to complete mock interview session.' });
  }
});

/**
 * GET /api/mock-interview/history
 * Fetches user's past mock interview reports
 */
router.get('/history', requireAuth, async (req, res) => {
  try {
    const userId = req.session.userId;
    const interviews = await dbAsync.all(
      `SELECT id, target_role, interview_type, difficulty, interview_mode, duration_sec, final_score, created_at
       FROM mock_interviews
       WHERE user_id = ? AND ${COMPLETED_MOCK_SQL}
       ORDER BY created_at DESC LIMIT 12`,
      [userId]
    );

    return res.json({
      success: true,
      interviews
    });
  } catch (error) {
    console.error('Fetch Mock History Error:', error);
    return res.status(500).json({ success: false, error: 'Failed to retrieve mock interview history.' });
  }
});

// GET /api/mock-interview/history/:id - Owner-only full transcript & evaluation detail
router.get('/history/:id', requireAuth, async (req, res) => {
  try {
    const userId = req.session.userId;
    const row = await dbAsync.get(
      `SELECT * FROM mock_interviews WHERE id = ? AND user_id = ? AND ${COMPLETED_MOCK_SQL}`,
      [req.params.id, userId]
    );
    if (!row) {
      return res.status(404).json({ success: false, error: 'Mock interview record not found.' });
    }
    const safeJson = (s, fb) => { try { return JSON.parse(s || ''); } catch { return fb; } };
    const questions = safeJson(row.questions, []);
    const answers = safeJson(row.answers, []);
    const scores = safeJson(row.scores, []);
    const evaluations = safeJson(row.feedback, []);
    const strengths = safeJson(row.strengths, []);
    const weaknesses = safeJson(row.weaknesses, []);
    const suggestions = safeJson(row.suggestions, []);
    const recommendedTopics = safeJson(row.recommended_topics, []);
    const dimensionAverages = safeJson(row.concept_scores_json, {});
    const transcript = safeJson(row.transcript_json, []);

    return res.json({
      success: true,
      data: {
        attemptId: row.id,
        targetRole: row.target_role,
        interviewType: row.interview_type,
        difficulty: row.difficulty,
        interviewMode: row.interview_mode || 'text',
        durationSec: row.duration_sec || 0,
        finalScore: row.final_score,
        questions,
        answers,
        scores,
        evaluations,
        strengths,
        weaknesses,
        suggestions,
        recommendedTopics,
        dimensionAverages,
        transcript,
        evaluationSource: evaluations.some(e => e?.evaluationSource === 'gemini') ? 'gemini' : 'fallback',
        createdAt: row.created_at
      }
    });
  } catch (error) {
    console.error('Fetch Mock Detail Error:', error);
    return res.status(500).json({ success: false, error: 'Failed to load interview report.' });
  }
});

module.exports = router;
