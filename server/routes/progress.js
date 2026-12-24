const express = require('express');
const { dbAsync } = require('../db');
const { requireAuth } = require('../middleware/auth');
const { getStudentSkillProfile } = require('../services/skillProfileService');
const { generatePersonalizedRecommendations } = require('../services/recommendationEngineService');
const { getKnowledgeTracingOverview } = require('../services/knowledgeTracingService');
const { computeStudentModuleSummary } = require('../services/readinessService');
const { getGamificationOverview } = require('../services/gamificationService');

const router = express.Router();

/**
 * GET /api/progress/summary
 * Analyzes student performance across Aptitude, Coding, Technical, AI Mock, and Resume modules.
 * Calculates readiness percentage, strong/weak areas, top recommendation, and saves to SQLite.
 */
router.get('/summary', requireAuth, async (req, res) => {
  try {
    const userId = req.session.userId;

    const {
      aptitudeScore,
      codingScore,
      techScore,
      mockScore,
      resumeScore,
      modules,
      overallScore,
      readinessStatus
    } = await computeStudentModuleSummary(userId);

    // Identify Strong & Weak Areas
    const strongAreas = [];
    const weakAreas = [];

    modules.forEach(m => {
      if (m.score !== null) {
        if (m.score >= 70) {
          strongAreas.push(`${m.name} (${m.score}%)`);
        } else {
          weakAreas.push(`${m.name} (${m.score}%)`);
        }
      } else {
        weakAreas.push(`${m.name} (Not Attempted)`);
      }
    });

    // Identify Weakest Area Needing Immediate Attention
    let weakestModule = null;
    let lowestScore = 101;

    // Prioritize attempted modules with lowest scores, or unattempted modules
    const unattempted = modules.filter(m => m.score === null);
    const attempted = modules.filter(m => m.score !== null);

    if (attempted.length > 0) {
      attempted.forEach(m => {
        if (m.score < lowestScore) {
          lowestScore = m.score;
          weakestModule = m;
        }
      });
    }

    if (!weakestModule && unattempted.length > 0) {
      weakestModule = unattempted[0];
    }

    const weakestAreaName = weakestModule ? weakestModule.name : 'General Prep';

    // Generate Personalized Recommendations (with fallback to standard recommendation generator if disabled)
    let recommendations = [];
    let nextBestActivity = null;

    const personalizedData = await generatePersonalizedRecommendations(userId);
    if (personalizedData && Array.isArray(personalizedData.recommendations) && personalizedData.recommendations.length > 0) {
      recommendations = personalizedData.recommendations;
      nextBestActivity = personalizedData.nextBestActivity;
    } else {
      // Standard Fallback Recommendation Logic
      if (aptitudeScore === null || aptitudeScore < 50) {
        recommendations.push({
          id: 'rec-aptitude',
          moduleKey: 'aptitude',
          title: 'Strengthen Quantitative & Logical Aptitude',
          description: aptitudeScore === null
            ? 'You haven\'t attempted any Aptitude Quizzes yet. Take an initial diagnostic quiz.'
            : `Your average Aptitude score is ${aptitudeScore}%. Practice speed and logical reasoning problems.`,
          actionText: 'Practice Aptitude',
          targetView: 'aptitude',
          priority: 'High'
        });
      }

      if (codingScore === null || codingScore < 50) {
        recommendations.push({
          id: 'rec-coding',
          moduleKey: 'coding',
          title: 'Master Algorithm & Data Structure Problems',
          description: codingScore === null
            ? 'No coding submissions recorded. Solve beginner Array & String challenges.'
            : `Your coding accuracy is ${codingScore}%. Work on problem-solving patterns in Python or JavaScript.`,
          actionText: 'Solve Coding Problem',
          targetView: 'coding',
          priority: 'High'
        });
      }

      if (techScore === null || techScore < 50) {
        recommendations.push({
          id: 'rec-technical',
          moduleKey: 'technical',
          title: 'Revise Core Technical Fundamentals',
          description: techScore === null
            ? 'Attempt a Technical Interview Quiz to benchmark your domain knowledge.'
            : `Technical Interview score is ${techScore}%. Focus on Web Architecture, Database Indexing & REST APIs.`,
          actionText: 'Take Technical Quiz',
          targetView: 'technical',
          priority: 'Medium'
        });
      }

      if (mockScore === null || mockScore < 50) {
        recommendations.push({
          id: 'rec-mock',
          moduleKey: 'mock',
          title: 'Simulate Live AI Mock Interviews',
          description: mockScore === null
            ? 'Practice answering realistic interview questions with real-time AI scoring.'
            : `Mock Interview score is ${mockScore}%. Practice structured explanations using the STAR technique.`,
          actionText: 'Launch Mock Interview',
          targetView: 'mock',
          priority: 'High'
        });
      }

      if (resumeScore === null || resumeScore < 50) {
        recommendations.push({
          id: 'rec-resume',
          moduleKey: 'resume',
          title: 'Optimize Resume for Target Role Match',
          description: resumeScore === null
            ? 'Upload your resume (PDF/DOCX) to analyze skill coverage against target job role.'
            : `Resume score is ${resumeScore}%. Align keywords and add missing technical competencies.`,
          actionText: 'Analyze Resume',
          targetView: 'resume',
          priority: 'Medium'
        });
      }

      if (recommendations.length === 0) {
        recommendations.push({
          id: 'rec-advanced',
          moduleKey: 'mock',
          title: 'Challenge Yourself with Hard Mock Interviews',
          description: 'Great performance across all areas! Take a Hard-difficulty Technical AI Mock Interview to maintain readiness.',
          actionText: 'Start Hard Interview',
          targetView: 'mock',
          priority: 'Low'
        });
      }
    }

    if (!nextBestActivity && recommendations.length > 0) {
      const top = recommendations[0];
      nextBestActivity = {
        title: top.title,
        description: top.description,
        reason: top.reason || top.description,
        actionText: top.actionText,
        targetView: top.targetView,
        priority: top.priority,
        recommendedDifficulty: top.recommendedDifficulty || 'Medium'
      };
    }

    const topRecommendation = recommendations[0] ? recommendations[0].title : 'General Practice';

    // Save/Update Recommendation record in SQLite
    await dbAsync.run(
      `INSERT INTO progress_recommendations (user_id, overall_score, weakest_area, top_recommendation, recommendations_json, updated_at)
       VALUES (?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
       ON CONFLICT(user_id) DO UPDATE SET
         overall_score = excluded.overall_score,
         weakest_area = excluded.weakest_area,
         top_recommendation = excluded.top_recommendation,
         recommendations_json = excluded.recommendations_json,
         updated_at = CURRENT_TIMESTAMP`,
      [userId, overallScore, weakestAreaName, topRecommendation, JSON.stringify(recommendations)]
    );

    // Update student_stats readiness_score
    await dbAsync.run(
      `UPDATE student_stats SET readiness_score = ? WHERE user_id = ?`,
      [overallScore, userId]
    );

    // Fetch unified skill profile & gamification summary
    const [skillProfile, gamification] = await Promise.all([
      getStudentSkillProfile(userId),
      getGamificationOverview(userId).catch(() => null)
    ]);

    return res.json({
      success: true,
      data: {
        overallScore,
        readinessStatus,
        weakestArea: weakestAreaName,
        topRecommendation,
        nextBestActivity,
        modules,
        strongAreas,
        weakAreas,
        recommendations,
        skillProfile,
        gamification
      }
    });

  } catch (error) {
    console.error('Progress Summary API Error:', error);
    return res.status(500).json({ success: false, error: 'Failed to generate progress summary.' });
  }
});

/**
 * GET /api/progress/skills
 * Returns student's unified skill profile matrix
 */
router.get('/skills', requireAuth, async (req, res) => {
  try {
    const userId = req.session.userId;
    const profile = await getStudentSkillProfile(userId);

    return res.json({
      success: true,
      profile
    });
  } catch (error) {
    console.error('Fetch Student Skill Profile Error:', error);
    return res.status(500).json({ success: false, error: 'Failed to retrieve skill profile matrix.' });
  }
});

/**
 * GET /api/progress/knowledge-tracing
 * Returns student's BKT/ERWMA Knowledge Tracing mastery estimates, trends, and evidence breakdown
 */
router.get('/knowledge-tracing', requireAuth, async (req, res) => {
  try {
    const userId = req.session.userId;
    const overview = await getKnowledgeTracingOverview(userId);

    return res.json({
      success: true,
      ...overview
    });
  } catch (error) {
    console.error('Knowledge Tracing API Error:', error);
    return res.status(500).json({ success: false, error: 'Failed to retrieve knowledge tracing analytics.' });
  }
});

module.exports = router;
