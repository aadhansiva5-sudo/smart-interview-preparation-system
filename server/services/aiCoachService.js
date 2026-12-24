const https = require('https');
const { dbAsync } = require('../db');
const { getKnowledgeTracingOverview } = require('./knowledgeTracingService');
const { generatePersonalizedRecommendations } = require('./recommendationEngineService');
const { COMPLETED_MOCK_SQL } = require('./readinessService');
const { getStudentSkillProfile } = require('./skillProfileService');
const { getRecommendedDifficulty, scoreToDifficulty } = require('./adaptiveEngineService');
const { getCompanyCoachContext } = require('./companyPrepService');

const MODULE_VIEW_MAP = {
  aptitude: 'aptitude',
  coding: 'coding',
  technical: 'technical',
  mock: 'mock',
  resume: 'resume',
  companies: 'companies'
};

function todayDateStr() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function parseSqlDate(dtStr) {
  if (!dtStr) return null;
  const iso = dtStr.includes('T') ? dtStr : `${dtStr.replace(' ', 'T')}Z`;
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? null : d;
}

function safeJsonParse(raw, fallback = null) {
  if (!raw || typeof raw !== 'string') return fallback;
  try {
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

/**
 * Aggregates real student performance across all 7 data sources for the authenticated user.
 * Never fabricates scores when a student has no activity.
 */
async function analyzeStudentPerformance(userId) {
  const user = await dbAsync.get(
    'SELECT id, name, target_role, experience_level, created_at FROM users WHERE id = ?',
    [userId]
  );

  const [
    aptitudeAttempts,
    codingAttempts,
    technicalAttempts,
    mockInterviews,
    resumeAnalyses,
    skillProfile,
    ktOverview,
    aptitudeMistakes,
    companyPrepContext
  ] = await Promise.all([
    dbAsync.all(
      'SELECT id, category, difficulty, score, total_questions, correct_answers, wrong_answers, percentage, total_time_sec, avg_time_per_question, topic_breakdown_json, recommended_next_difficulty, created_at FROM aptitude_attempts WHERE user_id = ? ORDER BY created_at DESC',
      [userId]
    ),
    dbAsync.all(
      `SELECT ca.id, ca.question_id, ca.status, ca.language, ca.mode, ca.runtime_ms, ca.passed_cases, ca.total_cases, ca.created_at, cq.title as question_title, cq.category, cq.difficulty
       FROM coding_attempts ca
       LEFT JOIN coding_questions cq ON ca.question_id = cq.id
       WHERE ca.user_id = ?
       ORDER BY ca.created_at DESC`,
      [userId]
    ),
    dbAsync.all(
      'SELECT id, category, difficulty, score, total_questions, correct_answers, wrong_answers, percentage, created_at FROM technical_attempts WHERE user_id = ? ORDER BY created_at DESC',
      [userId]
    ),
    dbAsync.all(
      `SELECT id, target_role, interview_type, difficulty, scores, final_score, strengths, weaknesses, suggestions, recommended_topics, created_at FROM mock_interviews WHERE user_id = ? AND ${COMPLETED_MOCK_SQL} ORDER BY created_at DESC`,
      [userId]
    ),
    dbAsync.all(
      'SELECT id, filename, target_role, score, match_percentage, analysis_result, created_at FROM resume_analyses WHERE user_id = ? ORDER BY created_at DESC',
      [userId]
    ),
    getStudentSkillProfile(userId),
    getKnowledgeTracingOverview(userId),
    dbAsync.all(
      `SELECT m.question_id, m.wrong_count, q.category, q.topic, q.question
       FROM aptitude_mistakes m
       JOIN questions q ON m.question_id = q.id
       WHERE m.user_id = ? AND m.resolved = 0
       ORDER BY m.wrong_count DESC, m.last_missed_at DESC
       LIMIT 6`,
      [userId]
    ).catch(() => []),
    getCompanyCoachContext(userId).catch(() => ({ bookmarkedCount: 0, bookmarkedCompanies: [], activeTargets: [] }))
  ]);

  // 1. Module averages (consistent with /api/progress/summary)
  const aptAvg = aptitudeAttempts.length > 0
    ? Math.round(aptitudeAttempts.reduce((s, a) => s + Number(a.percentage || 0), 0) / aptitudeAttempts.length)
    : null;
  const codingAvg = codingAttempts.length > 0
    ? Math.round(codingAttempts.reduce((s, c) => s + (c.status === 'Accepted' ? 100 : 30), 0) / codingAttempts.length)
    : null;
  const techAvg = technicalAttempts.length > 0
    ? Math.round(technicalAttempts.reduce((s, t) => s + Number(t.percentage || 0), 0) / technicalAttempts.length)
    : null;
  const mockAvg = mockInterviews.length > 0
    ? Math.round(mockInterviews.reduce((s, m) => s + Number(m.final_score || 0), 0) / mockInterviews.length)
    : null;
  const latestResume = resumeAnalyses[0] || null;
  const resumeScore = latestResume ? Math.round(Number(latestResume.score || 0)) : null;

  const moduleBreakdown = [
    { key: 'aptitude', name: 'Aptitude Practice', score: aptAvg, count: aptitudeAttempts.length, targetView: 'aptitude' },
    { key: 'coding', name: 'Coding Practice', score: codingAvg, count: codingAttempts.length, targetView: 'coding' },
    { key: 'technical', name: 'Technical Interview', score: techAvg, count: technicalAttempts.length, targetView: 'technical' },
    { key: 'mock', name: 'AI Mock Interview', score: mockAvg, count: mockInterviews.length, targetView: 'mock' },
    { key: 'resume', name: 'Resume Analyzer', score: resumeScore, count: resumeAnalyses.length, targetView: 'resume' }
  ];

  const weights = { aptitude: 0.20, coding: 0.25, technical: 0.25, mock: 0.20, resume: 0.10 };
  let weightedSum = 0;
  let weightUsed = 0;
  moduleBreakdown.forEach(m => {
    if (m.score !== null) {
      weightedSum += m.score * weights[m.key];
      weightUsed += weights[m.key];
    }
  });
  const overallScore = weightUsed > 0 ? Math.round(weightedSum / weightUsed) : 0;
  const totalAttempts = aptitudeAttempts.length + codingAttempts.length + technicalAttempts.length + mockInterviews.length + resumeAnalyses.length;
  const hasActivity = totalAttempts > 0;

  let readinessStatus = 'Not Started';
  if (hasActivity) {
    if (overallScore >= 80) readinessStatus = 'Interview Ready';
    else if (overallScore >= 60) readinessStatus = 'On Track';
    else readinessStatus = 'Needs Improvement';
  }

  // 2. Category-level stats across Aptitude, Technical, Coding
  const categoryStats = new Map();
  const pushCatScore = (name, score, moduleKey) => {
    if (!name) return;
    const key = `${moduleKey}::${name}`;
    const entry = categoryStats.get(key) || { topic: name, moduleKey, scores: [], attempts: 0 };
    entry.scores.push(Number(score));
    entry.attempts += 1;
    categoryStats.set(key, entry);
  };

  aptitudeAttempts.forEach(a => pushCatScore(a.category, a.percentage, 'aptitude'));
  technicalAttempts.forEach(t => pushCatScore(t.category, t.percentage, 'technical'));
  codingAttempts.forEach(c => pushCatScore(c.category || 'Algorithms', c.status === 'Accepted' ? 100 : 30, 'coding'));

  const categorySummaries = Array.from(categoryStats.values()).map(item => ({
    topic: item.topic,
    moduleKey: item.moduleKey,
    avgScore: Math.round(item.scores.reduce((s, v) => s + v, 0) / item.scores.length),
    attempts: item.attempts
  }));

  // 3. Identify Improving, Declining, Strong, Weak, Repeated Mistakes, Revision Needed
  const ktMatrix = ktOverview?.data?.masteryMatrix || [];
  const improvingSkills = ktMatrix
    .filter(s => s.trendDirection === 'improving')
    .map(s => ({ skill: s.skillName, mastery: s.estimatedMastery, category: s.category }));
  const decliningSkills = ktMatrix
    .filter(s => s.trendDirection === 'declining')
    .map(s => ({ skill: s.skillName, mastery: s.estimatedMastery, category: s.category }));

  const strengthCandidates = [];
  const weaknessCandidates = [];

  categorySummaries.forEach(cs => {
    if (cs.avgScore >= 70) {
      strengthCandidates.push({
        topic: cs.topic,
        score: cs.avgScore,
        moduleKey: cs.moduleKey,
        detail: `${cs.avgScore}% average across ${cs.attempts} attempt(s)`
      });
    } else {
      weaknessCandidates.push({
        topic: cs.topic,
        score: cs.avgScore,
        moduleKey: cs.moduleKey,
        detail: `${cs.avgScore}% average across ${cs.attempts} attempt(s)`
      });
    }
  });

  ktMatrix.forEach(s => {
    if (s.estimatedMastery >= 75 && s.attemptCount >= 1) {
      strengthCandidates.push({
        topic: s.skillName,
        score: s.estimatedMastery,
        moduleKey: s.category === 'Aptitude' ? 'aptitude' : 'technical',
        detail: `${s.estimatedMastery}% estimated mastery (${s.trendDirection})`
      });
    } else if (s.estimatedMastery < 65 || s.trendDirection === 'declining') {
      weaknessCandidates.push({
        topic: s.skillName,
        score: s.estimatedMastery,
        moduleKey: s.category === 'Aptitude' ? 'aptitude' : 'technical',
        detail: `${s.estimatedMastery}% mastery (${s.trendDirection.replace('_', ' ')})`
      });
    }
  });

  // Include mock interview performance & resume skill gaps
  if (mockAvg !== null) {
    const latestMock = mockInterviews[0];
    if (mockAvg >= 70) {
      strengthCandidates.push({
        topic: `${latestMock.target_role} (${latestMock.interview_type} Mock)`,
        score: mockAvg,
        moduleKey: 'mock',
        detail: `${mockAvg}% average across ${mockInterviews.length} mock interview(s)`
      });
    } else {
      weaknessCandidates.push({
        topic: `${latestMock.target_role} (${latestMock.interview_type} Mock)`,
        score: mockAvg,
        moduleKey: 'mock',
        detail: `${mockAvg}% average across ${mockInterviews.length} mock interview(s)`
      });
    }
  }

  // Include resume detected/missing skills and ATS missing sections if available
  const latestResumeParsed = latestResume ? safeJsonParse(latestResume.analysis_result, {}) : null;
  if (latestResumeParsed && Array.isArray(latestResumeParsed.detectedSkills) && latestResumeParsed.detectedSkills.length > 0) {
    latestResumeParsed.detectedSkills.slice(0, 3).forEach(ds => {
      strengthCandidates.push({
        topic: ds,
        score: latestResume.score || 70,
        moduleKey: 'resume',
        detail: `Detected on resume for ${latestResume.target_role}`
      });
    });
  }
  if (latestResumeParsed && Array.isArray(latestResumeParsed.missingSkills)) {
    latestResumeParsed.missingSkills.slice(0, 3).forEach(ms => {
      weaknessCandidates.push({
        topic: ms,
        score: latestResume.match_percentage || 40,
        moduleKey: 'resume',
        detail: `Missing from resume for ${latestResume.target_role}`
      });
    });
  }

  // Deduplicate by topic name
  const dedupeByTopic = (arr, sortAsc = false) => {
    const seen = new Map();
    arr.forEach(item => {
      const k = item.topic.toLowerCase();
      if (!seen.has(k)) seen.set(k, item);
    });
    const list = Array.from(seen.values());
    list.sort((a, b) => (sortAsc ? a.score - b.score : b.score - a.score));
    return list;
  };

  const topStrengths = dedupeByTopic(strengthCandidates, false).slice(0, 3);
  const topWeaknesses = dedupeByTopic(weaknessCandidates, true).slice(0, 3);

  // Repeated mistakes: coding problems failed >= 2 times, or categories with >= 2 attempts < 60%
  const repeatedMistakes = [];
  const codingFailCounts = new Map();
  codingAttempts.forEach(c => {
    if (c.status !== 'Accepted') {
      const name = c.question_title || `Problem #${c.question_id}`;
      const rec = codingFailCounts.get(name) || { title: name, category: c.category || 'Algorithms', count: 0 };
      rec.count += 1;
      codingFailCounts.set(name, rec);
    }
  });
  codingFailCounts.forEach(rec => {
    if (rec.count >= 2) {
      repeatedMistakes.push({
        topic: rec.title,
        moduleKey: 'coding',
        detail: `${rec.count} unsuccessful submissions (${rec.category})`
      });
    }
  });
  categorySummaries.forEach(cs => {
    if (cs.attempts >= 2 && cs.avgScore < 60) {
      repeatedMistakes.push({
        topic: cs.topic,
        moduleKey: cs.moduleKey,
        detail: `Repeatedly below 60% (${cs.avgScore}% across ${cs.attempts} attempts)`
      });
    }
  });
  (aptitudeMistakes || []).slice(0, 3).forEach(m => {
    const label = m.topic && m.topic !== 'General' ? `${m.topic} (${m.category})` : m.category;
    repeatedMistakes.push({
      topic: label,
      moduleKey: 'aptitude',
      detail: `${m.wrong_count} unresolved mistake${m.wrong_count > 1 ? 's' : ''} in Aptitude Mistake Notebook`
    });
  });

  // Areas requiring revision, slow problem-solving areas, frequent mistake types, and interview weaknesses
  const areasRequiringRevision = [];
  const slowAreas = [];
  const interviewWeaknesses = [];

  aptitudeAttempts.forEach(a => {
    const avgSec = Number(a.avg_time_per_question || 0);
    if (avgSec >= 55) {
      slowAreas.push({
        topic: a.category || 'Aptitude',
        moduleKey: 'aptitude',
        avgTimeSec: Math.round(avgSec * 10) / 10,
        detail: `Averaged ${Math.round(avgSec)}s per question in ${a.category} (target ≤ 50s)`
      });
    }
    const tb = safeJsonParse(a.topic_breakdown_json, []);
    if (Array.isArray(tb)) {
      tb.forEach(item => {
        if (Number(item.avgTimeSec || 0) >= 55) {
          slowAreas.push({
            topic: item.topic || item.category,
            moduleKey: 'aptitude',
            avgTimeSec: Number(item.avgTimeSec),
            detail: `${item.avgTimeSec}s avg per question in ${item.topic} (${item.accuracy}% accuracy)`
          });
        }
      });
    }
  });

  decliningSkills.forEach(ds => {
    areasRequiringRevision.push({
      topic: ds.skill,
      reason: `Knowledge Tracing shows a declining trend (${ds.mastery}% mastery).`
    });
  });

  if (latestResumeParsed?.atsAnalysis?.missingInformation?.length > 0) {
    latestResumeParsed.atsAnalysis.missingInformation.slice(0, 2).forEach(info => {
      areasRequiringRevision.push({
        topic: `Resume ATS (${latestResume.target_role})`,
        reason: `Add missing resume detail: ${info}`
      });
    });
  }

  if (mockInterviews[0]) {
    const latestMock = mockInterviews[0];
    const mWeak = safeJsonParse(latestMock.weaknesses, []);
    if (Array.isArray(mWeak) && mWeak.length > 0) {
      mWeak.slice(0, 2).forEach(w => {
        interviewWeaknesses.push({ topic: `${latestMock.target_role} Mock Answer`, reason: String(w) });
        areasRequiringRevision.push({ topic: `${latestMock.target_role} Mock Feedback`, reason: String(w) });
      });
    }
    const evals = safeJsonParse(latestMock.scores, []);
    if (Array.isArray(evals) && evals.length > 0) {
      const dims = ['communication', 'accuracy', 'relevance', 'completeness'];
      dims.forEach(dim => {
        const vals = evals.map(e => Number(e?.[dim])).filter(v => Number.isFinite(v) && v >= 0);
        if (vals.length > 0) {
          const avgDim = Math.round(vals.reduce((s, v) => s + v, 0) / vals.length);
          if (avgDim < 65) {
            const label = dim.charAt(0).toUpperCase() + dim.slice(1);
            interviewWeaknesses.push({
              topic: `Interview ${label}`,
              reason: `${label} averaged ${avgDim}% in recent AI Mock Interview`
            });
          }
        }
      });
    }
  }

  // Adaptive learning difficulty recommendations per module grounded in real student data
  const [aptRecDiff, techRecDiff] = await Promise.all([
    getRecommendedDifficulty(userId, topWeaknesses[0]?.moduleKey === 'aptitude' ? topWeaknesses[0].topic : null, 'aptitude'),
    getRecommendedDifficulty(userId, topWeaknesses[0]?.moduleKey === 'technical' ? topWeaknesses[0].topic : null, 'technical')
  ]);
  const adaptiveLevels = {
    aptitude: aptitudeAttempts[0]?.recommended_next_difficulty || aptRecDiff,
    technical: techAvg !== null ? scoreToDifficulty(techAvg) : techRecDiff,
    coding: codingAvg !== null ? scoreToDifficulty(codingAvg) : await getRecommendedDifficulty(userId, 'Algorithms', 'coding'),
    mock: mockAvg !== null ? scoreToDifficulty(mockAvg) : 'Medium'
  };

  // Learning history from study plan tasks (completed, skipped, rescheduled/active)
  const learningHistoryRows = await dbAsync.all(
    `SELECT id, plan_date, title, topic, module_key, priority, estimated_minutes, status, updated_at
     FROM ai_study_plan_tasks
     WHERE user_id = ?
     ORDER BY updated_at DESC, id DESC
     LIMIT 15`,
    [userId]
  ).catch(() => []);

  // Weekly improvement trends (last 7 days)
  const weeklyTrends = [];
  const now = new Date();
  for (let i = 6; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    const label = d.toLocaleDateString(undefined, { weekday: 'short' });
    weeklyTrends.push({ date: key, label, attempts: 0, avgScore: null, _scores: [] });
  }

  const addTrendPoint = (dtStr, scoreVal) => {
    const d = parseSqlDate(dtStr);
    if (!d) return;
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    const bucket = weeklyTrends.find(b => b.date === key);
    if (bucket) {
      bucket.attempts += 1;
      if (typeof scoreVal === 'number' && !Number.isNaN(scoreVal)) {
        bucket._scores.push(scoreVal);
      }
    }
  };

  aptitudeAttempts.forEach(a => addTrendPoint(a.created_at, Number(a.percentage)));
  codingAttempts.forEach(c => addTrendPoint(c.created_at, c.status === 'Accepted' ? 100 : 30));
  technicalAttempts.forEach(t => addTrendPoint(t.created_at, Number(t.percentage)));
  mockInterviews.forEach(m => addTrendPoint(m.created_at, Number(m.final_score)));
  resumeAnalyses.forEach(r => addTrendPoint(r.created_at, Number(r.score)));

  weeklyTrends.forEach(b => {
    if (b._scores.length > 0) {
      b.avgScore = Math.round(b._scores.reduce((s, v) => s + v, 0) / b._scores.length);
    }
    delete b._scores;
  });

  // Recent completed activities (all 5 modules)
  const recentActivities = [
    ...aptitudeAttempts.slice(0, 5).map(a => ({
      moduleKey: 'aptitude',
      title: `Aptitude: ${a.category}`,
      detail: `${a.correct_answers}/${a.total_questions} correct (${a.difficulty})`,
      scoreLabel: `${Math.round(a.percentage)}%`,
      createdAt: a.created_at
    })),
    ...codingAttempts.slice(0, 5).map(c => ({
      moduleKey: 'coding',
      title: `Coding: ${c.question_title || 'Challenge'}`,
      detail: `${c.category || 'Algorithms'} • ${c.difficulty || 'Easy'}`,
      scoreLabel: c.status,
      createdAt: c.created_at
    })),
    ...technicalAttempts.slice(0, 5).map(t => ({
      moduleKey: 'technical',
      title: `Technical: ${t.category}`,
      detail: `${t.correct_answers}/${t.total_questions} correct (${t.difficulty})`,
      scoreLabel: `${Math.round(t.percentage)}%`,
      createdAt: t.created_at
    })),
    ...mockInterviews.slice(0, 5).map(m => ({
      moduleKey: 'mock',
      title: `AI Mock: ${m.target_role}`,
      detail: `${m.interview_type} (${m.difficulty})`,
      scoreLabel: `${m.final_score}/100`,
      createdAt: m.created_at
    })),
    ...resumeAnalyses.slice(0, 3).map(r => ({
      moduleKey: 'resume',
      title: `Resume: ${r.filename}`,
      detail: `${r.target_role} • ${r.match_percentage}% match`,
      scoreLabel: `${r.score}/100`,
      createdAt: r.created_at
    }))
  ]
    .sort((a, b) => (parseSqlDate(b.createdAt)?.getTime() || 0) - (parseSqlDate(a.createdAt)?.getTime() || 0))
    .slice(0, 8);

  return {
    user: {
      name: user?.name || 'Student',
      targetRole: user?.target_role || 'Full Stack Developer',
      experienceLevel: user?.experience_level || 'Entry Level'
    },
    hasActivity,
    totalAttempts,
    overallScore,
    readinessStatus,
    moduleBreakdown,
    topStrengths,
    topWeaknesses,
    repeatedMistakes,
    areasRequiringRevision,
    slowAreas: slowAreas.slice(0, 4),
    interviewWeaknesses: interviewWeaknesses.slice(0, 4),
    adaptiveLevels,
    learningHistory: learningHistoryRows.map(t => ({
      id: t.id,
      planDate: t.plan_date,
      title: t.title,
      topic: t.topic,
      moduleKey: t.module_key,
      priority: t.priority,
      estimatedMinutes: t.estimated_minutes,
      status: t.status,
      updatedAt: t.updated_at
    })),
    improvingSkills,
    decliningSkills,
    weeklyTrends,
    recentActivities,
    resumeSummary: latestResume
      ? {
          filename: latestResume.filename,
          targetRole: latestResume.target_role,
          score: Math.round(Number(latestResume.score || 0)),
          matchPercentage: Math.round(Number(latestResume.match_percentage || 0)),
          missingSkills: Array.isArray(latestResumeParsed?.missingSkills) ? latestResumeParsed.missingSkills.slice(0, 6) : [],
          detectedSkills: Array.isArray(latestResumeParsed?.detectedSkills) ? latestResumeParsed.detectedSkills.slice(0, 6) : []
        }
      : null,
    skillSummary: {
      totalSkills: skillProfile?.totalSkills || 0,
      verifiedCount: skillProfile?.verifiedCount || 0,
      avgProficiency: skillProfile?.avgProficiency || 0
    },
    latestResume: latestResume
      ? {
          filename: latestResume.filename,
          targetRole: latestResume.target_role,
          score: latestResume.score,
          matchPercentage: latestResume.match_percentage,
          missingSkills: latestResumeParsed?.missingSkills || [],
          partialSkills: (latestResumeParsed?.partialSkills || []).map(p => p.skill || p),
          detectedSkills: latestResumeParsed?.detectedSkills || [],
          missingInformation: latestResumeParsed?.atsAnalysis?.missingInformation || []
        }
      : null,
    companyPrep: companyPrepContext || { bookmarkedCount: 0, bookmarkedCompanies: [], activeTargets: [] }
  };
}

/**
 * Generates enriched, actionable recommendations reusing recommendationEngineService.
 */
async function getCoachRecommendations(userId, existingPerformance = null) {
  const perf = existingPerformance || (await analyzeStudentPerformance(userId));
  const engineOut = await generatePersonalizedRecommendations(userId);
  const rawRecs = engineOut?.recommendations || [];

  const timeByModule = {
    aptitude: 20,
    coding: 30,
    technical: 20,
    mock: 25,
    resume: 15
  };

  const activityByModule = {
    aptitude: 'Solve 10 timed questions focusing on accuracy and shortcuts',
    coding: 'Complete 2 targeted coding challenges in the Python Sandbox',
    technical: 'Take a 10-question technical stack quiz and review explanations',
    mock: 'Complete a 5-question AI Mock Interview using the STAR method',
    resume: 'Upload an updated PDF/DOCX resume to close target-role skill gaps'
  };

  const enriched = rawRecs.map((rec, idx) => {
    let reason = rec.reason || rec.description;
    // Highlight specific SQL/technical/improving+weakness insights when present in real data
    if (rec.moduleKey === 'technical' && perf.improvingSkills.length > 0 && perf.topWeaknesses.length > 0) {
      const imp = perf.improvingSkills[0].skill;
      const weak = perf.topWeaknesses[0].topic;
      if (imp.toLowerCase() !== weak.toLowerCase()) {
        reason = `Your ${imp} performance is improving, while ${weak} needs focused practice (${perf.topWeaknesses[0].detail}).`;
      }
    }

    return {
      id: rec.id || `coach-rec-${idx + 1}`,
      topicName: rec.category || rec.title,
      moduleKey: rec.moduleKey || 'aptitude',
      targetView: MODULE_VIEW_MAP[rec.moduleKey] || rec.targetView || 'aptitude',
      title: rec.title,
      reason,
      priority: rec.priority || 'Medium',
      estimatedMinutes: timeByModule[rec.moduleKey] || 20,
      suggestedActivity: activityByModule[rec.moduleKey] || rec.description,
      actionText: rec.actionText || 'Start Practice',
      recommendedDifficulty: rec.recommendedDifficulty || 'Medium'
    };
  });

  // Add slow problem-solving & interview answer weaknesses if detected
  if (perf.slowAreas && perf.slowAreas.length > 0) {
    const sa = perf.slowAreas[0];
    if (!enriched.some(r => r.topicName.toLowerCase() === sa.topic.toLowerCase())) {
      enriched.unshift({
        id: 'coach-rec-speed',
        topicName: sa.topic,
        moduleKey: 'aptitude',
        targetView: 'aptitude',
        title: `Improve Speed in ${sa.topic}`,
        reason: `${sa.detail}. Use timed 5-question drills with exam shortcuts to cut solving time.`,
        priority: 'High',
        estimatedMinutes: 15,
        suggestedActivity: `Practice 5–10 timed ${sa.topic} questions in Aptitude Practice`,
        actionText: 'Train Speed',
        recommendedDifficulty: perf.adaptiveLevels?.aptitude || 'Medium'
      });
    }
  }

  if (perf.interviewWeaknesses && perf.interviewWeaknesses.length > 0) {
    const iw = perf.interviewWeaknesses[0];
    if (!enriched.some(r => r.topicName.toLowerCase() === iw.topic.toLowerCase())) {
      enriched.push({
        id: 'coach-rec-interview',
        topicName: iw.topic,
        moduleKey: 'mock',
        targetView: 'mock',
        title: `Strengthen ${iw.topic}`,
        reason: iw.reason,
        priority: 'Medium',
        estimatedMinutes: 20,
        suggestedActivity: 'Complete an AI Mock Interview round applying the STAR method and concrete metrics',
        actionText: 'Practice Mock Round',
        recommendedDifficulty: perf.adaptiveLevels?.mock || 'Medium'
      });
    }
  }

  if (perf.latestResume && (perf.latestResume.missingSkills?.length > 0 || perf.latestResume.score < 70)) {
    const lr = perf.latestResume;
    if (!enriched.some(r => r.moduleKey === 'resume')) {
      enriched.push({
        id: 'coach-rec-resume-gap',
        topicName: lr.missingSkills[0] || `${lr.targetRole} Resume ATS`,
        moduleKey: 'resume',
        targetView: 'resume',
        title: lr.missingSkills.length > 0
          ? `Close Resume Skill Gap: ${lr.missingSkills.slice(0, 2).join(', ')}`
          : `Improve Resume ATS Score (${lr.score}/100)`,
        reason: lr.missingSkills.length > 0
          ? `Your resume (${lr.filename}) matched ${lr.matchPercentage}% for ${lr.targetRole}; add project proof or keywords for ${lr.missingSkills.slice(0, 3).join(', ')}.`
          : `Resume ATS scored ${lr.score}/100. Check the Resume Analyzer checklist for missing sections or quantified metrics.`,
        priority: lr.matchPercentage < 50 ? 'High' : 'Medium',
        estimatedMinutes: 20,
        suggestedActivity: 'Open Resume Analyzer, apply bullet rewrites, and re-match against your target Job Description',
        actionText: 'Open Resume Analyzer',
        recommendedDifficulty: 'Medium'
      });
    }
  }

  // Surface active Company Preparation roadmap skill gaps inside AI Coach recommendations
  if (perf.companyPrep?.activeTargets?.length > 0) {
    const tgt = perf.companyPrep.activeTargets[0];
    if (!enriched.some(r => r.moduleKey === 'companies')) {
      enriched.splice(Math.min(1, enriched.length), 0, {
        id: 'coach-rec-company-prep',
        topicName: tgt.companyName,
        moduleKey: 'companies',
        targetView: 'companies',
        title: `Advance ${tgt.companyName} (${tgt.roleName}) Prep`,
        reason: tgt.missingSkills.length > 0
          ? `Your skill match for ${tgt.companyName} (${tgt.roleName}) is ${tgt.skillMatchPercentage}%. Close missing requirements: ${tgt.missingSkills.slice(0, 3).join(', ')}.`
          : `Track ${tgt.completedTopicsCount}/${tgt.totalTopicsCount} roadmap topics & take a ${tgt.companyName} pattern mock test.`,
        priority: tgt.interviewReadiness < 60 ? 'High' : 'Medium',
        estimatedMinutes: 25,
        suggestedActivity: `Open Company Preparation for ${tgt.companyName} and continue your personalized roadmap`,
        actionText: 'Open Company Prep',
        recommendedDifficulty: 'Medium'
      });
    }
  }

  // Add explicit coding/aptitude repeated-mistake recommendation if relevant
  if (perf.repeatedMistakes.length > 0) {
    const rm = perf.repeatedMistakes[0];
    const alreadyHas = enriched.some(r => r.topicName.toLowerCase() === rm.topic.toLowerCase());
    if (!alreadyHas) {
      enriched.unshift({
        id: 'coach-rec-mistake',
        topicName: rm.topic,
        moduleKey: rm.moduleKey,
        targetView: MODULE_VIEW_MAP[rm.moduleKey] || 'coding',
        title: `Fix Repeated Errors in ${rm.topic}`,
        reason: `${rm.detail}. Reviewing edge cases and step-by-step explanations will resolve this bottleneck.`,
        priority: 'High',
        estimatedMinutes: 25,
        suggestedActivity: rm.moduleKey === 'aptitude'
          ? 'Open Mistake Notebook in Aptitude Practice and retry missed problems'
          : `Re-attempt ${rm.topic} using Level 1 & Level 2 progressive hints`,
        actionText: rm.moduleKey === 'aptitude' ? 'Open Mistake Notebook' : 'Review Problem',
        recommendedDifficulty: perf.adaptiveLevels?.[rm.moduleKey] || 'Medium'
      });
    }
  }

  let dismissedSet = new Set();
  const completedSet = new Set();
  try {
    const actions = await dbAsync.all(
      'SELECT rec_key, action_type FROM intelligence_recommendation_actions WHERE user_id = ?',
      [userId]
    );
    actions.forEach(a => {
      if (a.action_type === 'dismissed') dismissedSet.add(a.rec_key);
      else if (a.action_type === 'completed') completedSet.add(a.rec_key);
    });
  } catch {
    // Table may not exist during first boot
  }

  const normalizedRecs = enriched
    .map((r, i) => {
      const recKey = String(r.id || r.topicName || `rec-${i + 1}`).toLowerCase().replace(/[^a-z0-9_-]/g, '-');
      return { ...r, recKey, userStatus: completedSet.has(recKey) ? 'completed' : 'active' };
    })
    .filter(r => !dismissedSet.has(r.recKey));

  const finalRecs = normalizedRecs.slice(0, 6);

  // Persist recommendation snapshot to SQLite recommendation history (dedupe identical consecutive snapshots)
  try {
    const recJson = JSON.stringify(finalRecs.map(r => ({ title: r.title, topic: r.topicName, priority: r.priority, moduleKey: r.moduleKey })));
    const lastSaved = await dbAsync.get(
      'SELECT recommendations_json FROM ai_coach_recommendation_history WHERE user_id = ? ORDER BY id DESC LIMIT 1',
      [userId]
    );
    if (!lastSaved || lastSaved.recommendations_json !== recJson) {
      await dbAsync.run(
        `INSERT INTO ai_coach_recommendation_history (user_id, overall_score, recommendations_json, adaptive_levels_json)
         VALUES (?, ?, ?, ?)`,
        [userId, perf.overallScore || 0, recJson, JSON.stringify(perf.adaptiveLevels || {})]
      );
    }
  } catch (e) {
    console.error('Recommendation history save note:', e.message);
  }

  return finalRecs;
}

/**
 * Retrieves or generates a personalized daily study plan persisted in SQLite.
 */
async function getOrCreateDailyStudyPlan(userId, availableMinutes = 60, forceRegenerate = false) {
  const today = todayDateStr();
  const clampedMins = Math.min(180, Math.max(20, parseInt(availableMinutes, 10) || 60));

  if (forceRegenerate) {
    await dbAsync.run(
      `DELETE FROM ai_study_plan_tasks WHERE user_id = ? AND plan_date = ? AND status != 'completed'`,
      [userId, today]
    );
  }

  let tasks = await dbAsync.all(
    `SELECT * FROM ai_study_plan_tasks
     WHERE user_id = ? AND (plan_date = ? OR (status IN ('pending', 'in_progress') AND plan_date <= ?))
     ORDER BY CASE priority WHEN 'High' THEN 1 WHEN 'Medium' THEN 2 ELSE 3 END, id ASC`,
    [userId, today, today]
  );

  if (tasks.length === 0) {
    const perf = await analyzeStudentPerformance(userId);
    const recs = await getCoachRecommendations(userId, perf);
    const role = perf.user.targetRole;
    const exp = perf.user.experienceLevel;

    const candidates = [];
    recs.forEach(r => {
      candidates.push({
        title: r.title,
        topic: r.topicName,
        module_key: r.moduleKey,
        reason: r.reason,
        priority: r.priority,
        estimated_minutes: r.estimatedMinutes
      });
    });

    // Ensure a balanced multi-module plan tailored to role & available minutes
    const fallbackPool = [
      {
        title: `Aptitude Speed & Accuracy Set`,
        topic: 'Quantitative & Logical Reasoning',
        module_key: 'aptitude',
        reason: `Core screening preparation for ${role} (${exp}).`,
        priority: 'High',
        estimated_minutes: 20
      },
      {
        title: `Hands-on Coding Challenge`,
        topic: 'Algorithms & Strings',
        module_key: 'coding',
        reason: `Practical problem-solving required for ${role} technical rounds.`,
        priority: 'High',
        estimated_minutes: 25
      },
      {
        title: `Core CS & Stack Concepts Quiz`,
        topic: 'SQL, DBMS & OOP',
        module_key: 'technical',
        reason: `Reinforce foundational CS concepts frequently tested at ${exp}.`,
        priority: 'Medium',
        estimated_minutes: 15
      },
      {
        title: `Role-Tailored AI Mock Interview`,
        topic: role,
        module_key: 'mock',
        reason: `Practice structured technical & STAR communication.`,
        priority: 'Medium',
        estimated_minutes: 25
      }
    ];

    const seenModules = new Set(candidates.map(c => c.module_key));
    fallbackPool.forEach(fp => {
      if (!seenModules.has(fp.module_key)) {
        candidates.push(fp);
        seenModules.add(fp.module_key);
      }
    });

    // Fit tasks within availableMinutes (at least 2 tasks, up to 4 tasks)
    const selected = [];
    let usedMins = 0;
    for (const c of candidates) {
      if (selected.length >= 4) break;
      if (selected.length >= 2 && usedMins + c.estimated_minutes > clampedMins) continue;
      selected.push(c);
      usedMins += c.estimated_minutes;
    }

    for (const t of selected) {
      await dbAsync.run(
        `INSERT INTO ai_study_plan_tasks (user_id, plan_date, title, topic, module_key, reason, priority, estimated_minutes, status)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'pending')`,
        [userId, today, t.title, t.topic, t.module_key, t.reason, t.priority, t.estimated_minutes]
      );
    }

    tasks = await dbAsync.all(
      `SELECT * FROM ai_study_plan_tasks WHERE user_id = ? AND plan_date = ? ORDER BY id ASC`,
      [userId, today]
    );
  }

  return formatStudyPlanPayload(today, clampedMins, tasks);
}

function formatStudyPlanPayload(planDate, availableMinutes, tasks) {
  const total = tasks.length;
  const completed = tasks.filter(t => t.status === 'completed').length;
  const skipped = tasks.filter(t => t.status === 'skipped').length;
  const inProgress = tasks.filter(t => t.status === 'in_progress').length;
  const pending = tasks.filter(t => t.status === 'pending').length;
  const completionPct = total > 0 ? Math.round((completed / total) * 100) : 0;

  return {
    planDate,
    availableMinutes,
    summary: { total, completed, skipped, inProgress, pending, completionPct },
    tasks: tasks.map(t => ({
      id: t.id,
      planDate: t.plan_date,
      title: t.title,
      topic: t.topic,
      moduleKey: t.module_key,
      targetView: MODULE_VIEW_MAP[t.module_key] || 'dashboard',
      reason: t.reason,
      priority: t.priority,
      estimatedMinutes: t.estimated_minutes,
      status: t.status
    }))
  };
}

/**
 * Updates a task's status (start, complete, skip, reopen, reschedule) strictly owned by userId.
 */
async function updateStudyPlanTaskStatus(userId, taskId, action = 'complete', rescheduleDate = null) {
  const existing = await dbAsync.get(
    'SELECT * FROM ai_study_plan_tasks WHERE id = ? AND user_id = ?',
    [taskId, userId]
  );

  if (!existing) {
    return { notFound: true };
  }

  let newStatus = existing.status;
  let newDate = existing.plan_date;

  if (action === 'start') newStatus = 'in_progress';
  else if (action === 'complete') newStatus = 'completed';
  else if (action === 'skip') newStatus = 'skipped';
  else if (action === 'reopen') newStatus = 'pending';
  else if (action === 'reschedule') {
    if (!rescheduleDate || !/^\d{4}-\d{2}-\d{2}$/.test(rescheduleDate)) {
      return { invalidDate: true };
    }
    newDate = rescheduleDate;
    newStatus = 'pending';
  } else {
    return { invalidAction: true };
  }

  await dbAsync.run(
    `UPDATE ai_study_plan_tasks SET status = ?, plan_date = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ? AND user_id = ?`,
    [newStatus, newDate, taskId, userId]
  );

  const plan = await getOrCreateDailyStudyPlan(userId);
  const updatedTask = plan.tasks.find(t => t.id === Number(taskId)) || {
    id: existing.id,
    planDate: newDate,
    status: newStatus
  };

  return { updatedTask, plan };
}

async function getChatHistory(userId, limit = 40) {
  const rows = await dbAsync.all(
    `SELECT id, role, message, intent, structured_json, ai_source, created_at
     FROM ai_coach_messages
     WHERE user_id = ?
     ORDER BY id DESC LIMIT ?`,
    [userId, limit]
  );
  return rows.reverse().map(r => ({
    id: r.id,
    role: r.role,
    message: r.message,
    intent: r.intent,
    structured: safeJsonParse(r.structured_json, null),
    aiSource: r.ai_source || 'fallback',
    createdAt: r.created_at
  }));
}

async function clearChatHistory(userId) {
  await dbAsync.run('DELETE FROM ai_coach_messages WHERE user_id = ?', [userId]);
}

function detectIntent(message, requestedMode) {
  const lower = (message || '').toLowerCase();
  if (
    requestedMode === 'explain' ||
    /\b(explain|what is|how does|concept|beginner|difference between|tutorial)\b/.test(lower)
  ) {
    if (!/\b(weak topic|weakness|mistake|score|my performance)\b/.test(lower)) {
      return 'explain';
    }
  }
  if (/\b(study plan|schedule|today|daily plan)\b/.test(lower)) return 'study_plan';
  if (/\b(weak|strength|mistake|analy|performance|readiness|score|progress)\b/.test(lower)) return 'performance';
  if (/\b(aptitude|quant|logical|verbal|coding|technical|interview|placement)\b/.test(lower)) return 'recommendations';
  return 'general';
}

function extractExplanationConcept(message) {
  return String(message || '')
    .replace(/^(please\s+)?(can you\s+)?explain\s+(me\s+)?/i, '')
    .replace(/\b(in simple terms|in beginner[- ]friendly language|for beginners|concepts?)\b/gi, '')
    .trim() || 'Core Programming Concepts';
}

function validateExplanationPayload(obj) {
  if (!obj || typeof obj !== 'object') return null;
  const exp = obj.explanation || obj;
  if (
    typeof exp.concept !== 'string' ||
    typeof exp.simpleExplanation !== 'string' ||
    !Array.isArray(exp.stepByStepBreakdown) ||
    exp.stepByStepBreakdown.length === 0
  ) {
    return null;
  }
  return {
    reply: typeof obj.reply === 'string' && obj.reply.trim()
      ? obj.reply.trim()
      : `Here is a beginner-friendly breakdown of ${exp.concept}:`,
    mode: 'explanation',
    explanation: {
      concept: exp.concept,
      simpleExplanation: exp.simpleExplanation,
      practicalExample: typeof exp.practicalExample === 'string' ? exp.practicalExample : '',
      stepByStepBreakdown: exp.stepByStepBreakdown.slice(0, 6).map(String),
      relatedPractice: exp.relatedPractice && typeof exp.relatedPractice === 'object'
        ? {
            moduleKey: MODULE_VIEW_MAP[exp.relatedPractice.moduleKey] ? exp.relatedPractice.moduleKey : 'technical',
            label: String(exp.relatedPractice.label || 'Practice Related Questions'),
            prompt: String(exp.relatedPractice.prompt || 'Try answering a quiz question on this topic.')
          }
        : { moduleKey: 'technical', label: 'Take Technical Practice Quiz', prompt: 'Test your understanding with MCQs.' },
      followUpQuestions: Array.isArray(exp.followUpQuestions)
        ? exp.followUpQuestions.slice(0, 3).map(String)
        : []
    }
  };
}

function validateCoachPayload(obj) {
  if (!obj || typeof obj !== 'object') return null;
  if (typeof obj.reply !== 'string' || obj.reply.trim().length < 5) return null;

  const targetView = obj.suggestedAction?.targetView;
  const validAction = obj.suggestedAction && MODULE_VIEW_MAP[targetView]
    ? { label: String(obj.suggestedAction.label || 'Start Practice'), targetView: MODULE_VIEW_MAP[targetView] }
    : null;

  return {
    reply: obj.reply.trim(),
    mode: 'coach',
    suggestedAction: validAction,
    followUpQuestions: Array.isArray(obj.followUpQuestions)
      ? obj.followUpQuestions.slice(0, 3).map(String)
      : []
  };
}

/**
 * Calls Gemini REST API with strict timeout, HTTP status checks, and JSON extraction.
 */
function callGeminiJSON(promptText, timeoutMs = 6000) {
  return new Promise((resolve) => {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey || apiKey === 'your_gemini_api_key_here' || apiKey.startsWith('AIzaSy_demo')) {
      return resolve({ ok: false, reason: 'missing_api_key' });
    }

    const postData = JSON.stringify({
      contents: [{ parts: [{ text: promptText }] }],
      generationConfig: {
        temperature: 0.4,
        maxOutputTokens: 900
      }
    });

    const modelName = process.env.GEMINI_MODEL || 'gemini-2.0-flash';
    const options = {
      hostname: 'generativelanguage.googleapis.com',
      path: `/v1beta/models/${modelName}:generateContent?key=${apiKey}`,
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(postData)
      },
      timeout: timeoutMs
    };

    const req = https.request(options, (res) => {
      let data = '';
      res.on('data', chunk => { data += chunk; });
      res.on('end', () => {
        if (res.statusCode === 429) {
          return resolve({ ok: false, reason: 'rate_limit' });
        }
        if (res.statusCode && res.statusCode >= 400) {
          return resolve({ ok: false, reason: `http_${res.statusCode}` });
        }
        try {
          const parsed = JSON.parse(data);
          const rawText = parsed.candidates?.[0]?.content?.parts?.[0]?.text;
          if (!rawText) return resolve({ ok: false, reason: 'empty_response' });
          const clean = rawText.replace(/```json/gi, '').replace(/```/g, '').trim();
          const jsonMatch = clean.match(/\{[\s\S]*\}/);
          const obj = JSON.parse(jsonMatch ? jsonMatch[0] : clean);
          return resolve({ ok: true, data: obj });
        } catch {
          return resolve({ ok: false, reason: 'invalid_json' });
        }
      });
    });

    req.on('error', () => resolve({ ok: false, reason: 'network_error' }));
    req.on('timeout', () => {
      req.destroy();
      resolve({ ok: false, reason: 'timeout' });
    });

    req.write(postData);
    req.end();
  });
}

function buildDeterministicExplanationFallback(userMessage, perf) {
  const concept = extractExplanationConcept(userMessage);
  const lower = concept.toLowerCase();

  const kb = [
    {
      match: /python|generator|list|dict|gil|decorator/,
      concept: 'Python Core Concepts (Lists, Generators & Clean Functions)',
      simpleExplanation: 'Python emphasizes readable syntax and dynamic data structures. Lists store ordered mutable items, dictionaries map keys to values in O(1) average time, and generators produce values lazily using `yield` without loading everything into memory.',
      practicalExample: 'def even_numbers(limit):\n    for n in range(0, limit + 1, 2):\n        yield n\n\nprint(list(even_numbers(6)))  # [0, 2, 4, 6]',
      stepByStepBreakdown: [
        'Use lists `[ ]` when order matters and you need indexing; use sets `{ }` for O(1) membership checks and deduplication.',
        'Prefer `yield` in generator functions when processing large sequences so memory stays constant.',
        'Always write a clear `return` value in coding challenges instead of leaving `pass` or printing inside helper functions.'
      ],
      moduleKey: 'coding',
      label: 'Practice Python in Coding Sandbox',
      prompt: 'Try solving "Remove Duplicates from List" or "Fibonacci Series" in Python.',
      followUpQuestions: ['Explain Python generators vs lists', 'How do sets work in Python?', 'Give me a Python coding practice problem']
    },
    {
      match: /sql|join|index|dbms|acid|normal/,
      concept: 'SQL JOINs & Database Fundamentals',
      simpleExplanation: 'A SQL JOIN combines rows from two or more tables using a related column (such as a foreign key). INNER JOIN returns only matching rows, while LEFT JOIN keeps every row from the left table even when no match exists on the right.',
      practicalExample: 'SELECT u.name, a.percentage\nFROM users u\nLEFT JOIN aptitude_attempts a ON u.id = a.user_id;',
      stepByStepBreakdown: [
        'Identify the common key connecting both tables (e.g., `users.id = orders.user_id`).',
        'Choose `INNER JOIN` when you only want matched pairs, or `LEFT JOIN` when unmatched primary rows must remain.',
        'Filter individual rows with `WHERE` before grouping, and filter grouped aggregates with `HAVING`.'
      ],
      moduleKey: 'technical',
      label: 'Practice SQL & DBMS Questions',
      prompt: 'Take a 5-question SQL/DBMS quiz in Technical Interview.',
      followUpQuestions: ['Explain INNER JOIN vs LEFT JOIN', 'What is 3NF normalization?', 'Explain ACID properties with an example']
    },
    {
      match: /oop|polymorphism|inheritance|encapsulation|abstraction|solid/,
      concept: 'Object-Oriented Programming (OOP) Pillars',
      simpleExplanation: 'OOP organizes software into objects bundling data and behavior. The four pillars are Encapsulation (hiding internal state), Abstraction (exposing simple interfaces), Inheritance (reusing parent class behavior), and Polymorphism (one interface, many implementations).',
      practicalExample: 'class Shape { area() { return 0; } }\nclass Square extends Shape { constructor(s){ super(); this.s = s; } area(){ return this.s * this.s; } }',
      stepByStepBreakdown: [
        'Encapsulate sensitive fields behind getters/setters or methods so invalid state cannot be set directly.',
        'Use Abstraction to separate "what an object does" from "how it does it".',
        'Use Polymorphism (method overriding) so callers work with a base interface without `if/else` type chains.'
      ],
      moduleKey: 'technical',
      label: 'Practice OOP Interview Questions',
      prompt: 'Launch an OOP Technical Interview quiz.',
      followUpQuestions: ['Explain method overloading vs overriding', 'Explain SOLID principles simply', 'Give me an OOP interview question']
    },
    {
      match: /closure|javascript|async|promise|event loop|dom/,
      concept: 'JavaScript Closures & Asynchronous Execution',
      simpleExplanation: 'A closure is formed when an inner function remembers variables from its outer lexical scope even after the outer function has returned. Asynchronous callbacks and Promises allow non-blocking I/O via the JavaScript Event Loop.',
      practicalExample: 'function makeCounter() {\n  let count = 0;\n  return () => ++count;\n}\nconst next = makeCounter();\nnext(); // 1, next() -> 2',
      stepByStepBreakdown: [
        'An outer function creates local variables.',
        'An inner function references those variables and is returned or passed as a callback.',
        'JavaScript retains the referenced outer variables in memory as long as the inner function is reachable.'
      ],
      moduleKey: 'technical',
      label: 'Practice JavaScript Questions',
      prompt: 'Test your JavaScript knowledge in Technical Interview.',
      followUpQuestions: ['Explain Event Delegation', 'How does the Node.js event loop work?', 'Explain async/await vs Promises']
    },
    {
      match: /aptitude|percentage|profit|time|speed|syllogism|probability|ratio/,
      concept: 'Aptitude Problem-Solving Shortcuts',
      simpleExplanation: 'Placement aptitude tests measure speed and accuracy across Quantitative, Logical Reasoning, and Verbal Ability. Converting word problems into ratios, per-day rates, or clean equations prevents calculation mistakes under time pressure.',
      practicalExample: 'Speed = Distance / Time.\nTo convert m/s to km/h, multiply by 18/5.\nExample: 150m in 9s = (150/9) * (18/5) = 60 km/h.',
      stepByStepBreakdown: [
        'Read what unit or quantity the question asks for before calculating.',
        'For Work & Time, convert days into 1-day work fractions (`1/A + 1/B`).',
        'Eliminate impossible options first, then double-check boundary cases.'
      ],
      moduleKey: 'aptitude',
      label: 'Start Aptitude Practice',
      prompt: 'Take a 5-question Adaptive Aptitude test.',
      followUpQuestions: ['Give me aptitude practice', 'Explain compound interest shortcut', 'What should I study today?']
    }
  ];

  const matched = kb.find(item => item.match.test(lower));
  const chosen = matched || {
    concept,
    simpleExplanation: `${concept} is an important topic for ${perf.user.targetRole} interviews. Start by understanding the core problem it solves, then trace one concrete input-to-output example before practicing timed questions.`,
    practicalExample: `Study pattern for ${concept}:\n1) Define the concept in 2 plain sentences.\n2) Write a minimal 5-line example.\n3) Identify 2 common edge cases or interview pitfalls.`,
    stepByStepBreakdown: [
      `Clarify the core definition and purpose of ${concept}.`,
      `Walk through a minimal working example step by step.`,
      `Verify understanding with a timed quiz or coding exercise in PrepSmart.`
    ],
    moduleKey: 'technical',
    label: 'Practice Technical Questions',
    prompt: `Attempt a ${perf.user.targetRole} technical quiz to reinforce ${concept}.`,
    followUpQuestions: ['What should I study today?', 'Explain my weak topics', 'Create a study plan']
  };

  return {
    reply: `Fallback explanation (Gemini AI unavailable — generated from PrepSmart's local coaching guide) for **${chosen.concept}**:`,
    mode: 'explanation',
    explanation: {
      concept: chosen.concept,
      simpleExplanation: chosen.simpleExplanation,
      practicalExample: chosen.practicalExample,
      stepByStepBreakdown: chosen.stepByStepBreakdown,
      relatedPractice: {
        moduleKey: chosen.moduleKey,
        label: chosen.label,
        prompt: chosen.prompt
      },
      followUpQuestions: chosen.followUpQuestions
    }
  };
}

function buildDeterministicCoachFallback(userMessage, intent, perf, recs, plan, pageContext = null) {
  const role = perf.user.targetRole;
  const topRec = recs[0];
  const lower = userMessage.toLowerCase();
  const activeView = pageContext?.activeView || '';

  // Dedicated Coding Error / Debugging Context Handler
  if (
    lower.includes('error') ||
    lower.includes('debug') ||
    lower.includes('compile') ||
    lower.includes('traceback') ||
    (pageContext?.codingProblemTitle && (lower.includes('coding') || lower.includes('problem') || activeView === 'coding'))
  ) {
    const codingMod = perf.moduleBreakdown.find(m => m.key === 'coding');
    if (pageContext?.codingProblemTitle) {
      const statusPart = pageContext.codingLastStatus ? `Last run status: **${pageContext.codingLastStatus}**. ` : '';
      const errPart = pageContext.codingErrorSummary ? `Observed output/error: "${pageContext.codingErrorSummary}". ` : '';
      return {
        reply: `Looking at your active Coding Practice problem **${pageContext.codingProblemTitle}** (${(pageContext.codingLanguage || 'python').toUpperCase()}): ${statusPart}${errPart}Verify edge cases (empty inputs, single elements, boundary values) and ensure your function signature returns the exact expected type rather than printing only. Overall Coding score: ${codingMod?.score !== null ? `${codingMod.score}%` : 'unrated'} across ${codingMod?.count || 0} submission(s).`,
        mode: 'coach',
        suggestedAction: { label: 'Review Hint in Coding Sandbox', targetView: 'coding' },
        followUpQuestions: ['Analyze my coding mistakes', 'What should I study today?', 'Explain time complexity simply']
      };
    }
  }

  // Dedicated Resume & ATS Context Handler
  if (lower.includes('resume') || lower.includes('ats') || lower.includes('cv') || (activeView === 'resume' && lower.includes('score'))) {
    if (perf.resumeSummary) {
      const rs = perf.resumeSummary;
      const missingText = rs.missingSkills.length > 0
        ? `Key skills missing for ${rs.targetRole}: ${rs.missingSkills.slice(0, 4).join(', ')}.`
        : `Core target skills for ${rs.targetRole} are well represented.`;
      return {
        reply: `Your latest analyzed resume for **${rs.targetRole}** scored **${rs.score}/100 ATS Readiness** with **${rs.matchPercentage}% role match**. ${missingText} Quantify project impact metrics (latency %, scale, accuracy) and paste your target Job Description in Resume Analyzer for tailored bullet-point rewrites.`,
        mode: 'coach',
        suggestedAction: { label: 'Open Resume Analyzer', targetView: 'resume' },
        followUpQuestions: ['What should I study today?', 'Explain my weak topics', 'Prepare me for technical interviews']
      };
    }
    return {
      reply: `You haven't uploaded a resume yet. Upload a PDF or DOCX in **Resume Analyzer** along with a target role or Job Description to extract verified skills, check ATS formatting, and get tailored improvement bullets.`,
      mode: 'coach',
      suggestedAction: { label: 'Open Resume Analyzer', targetView: 'resume' },
      followUpQuestions: ['Create a study plan', 'Prepare me for technical interviews', 'Give me aptitude practice']
    };
  }

  if (!perf.hasActivity) {
    const viewHint = activeView && activeView !== 'dashboard'
      ? ` Since you are currently on the **${activeView}** section, feel free to run your first attempt right here!`
      : '';
    return {
      reply: `Welcome ${perf.user.name}! You have not logged any practice attempts yet, so I have no historical mistakes to analyze yet. For your target role (${role} • ${perf.user.experienceLevel}), start with a quick 5-question Aptitude diagnostic and 1 beginner Coding problem to calibrate your Readiness Score.${viewHint}`,
      mode: 'coach',
      suggestedAction: { label: 'Start Diagnostic Aptitude Quiz', targetView: activeView && activeView !== 'ai-coach' ? activeView : 'aptitude' },
      followUpQuestions: ['Create a study plan', 'Explain Python concepts', 'Prepare me for technical interviews']
    };
  }

  if (intent === 'study_plan') {
    const pendingTasks = plan.tasks.filter(t => t.status !== 'completed');
    const summaryLines = (pendingTasks.length > 0 ? pendingTasks : plan.tasks)
      .slice(0, 3)
      .map((t, i) => `${i + 1}. ${t.title} (${t.estimatedMinutes} min, ${t.priority} Priority) — ${t.reason}`)
      .join('\n');
    return {
      reply: `Here is your personalized study plan for today (${plan.summary.completed}/${plan.summary.total} tasks completed so far):\n${summaryLines}`,
      mode: 'coach',
      suggestedAction: topRec ? { label: topRec.actionText, targetView: topRec.targetView } : { label: 'Practice Aptitude', targetView: 'aptitude' },
      followUpQuestions: ['Explain my weak topics', 'Analyze my coding mistakes', 'Give me aptitude practice']
    };
  }

  if (lower.includes('company') || (perf.companyPrep?.activeTargets?.length > 0 && lower.includes('placement'))) {
    const tgt = perf.companyPrep?.activeTargets?.[0];
    if (tgt) {
      return {
        reply: `You are actively tracking **${tgt.companyName}** (${tgt.roleName}) with ${tgt.skillMatchPercentage}% skill alignment and ${tgt.completedTopicsCount}/${tgt.totalTopicsCount} roadmap topics completed (readiness: ${tgt.interviewReadiness}%). ${tgt.missingSkills.length > 0 ? `Priority role gaps: ${tgt.missingSkills.slice(0, 4).join(', ')}.` : 'All listed core role skills are covered!'}`,
        mode: 'coach',
        suggestedAction: { label: `Open ${tgt.companyName} Roadmap`, targetView: 'companies' },
        followUpQuestions: ['What should I study today?', 'Explain my weak topics', 'Give me aptitude practice']
      };
    }
    return {
      reply: 'Explore the Company Preparation hub to view verified role expectations, compare your skill gaps, generate a personalized company roadmap, and take historical-pattern mock tests.',
      mode: 'coach',
      suggestedAction: { label: 'Open Company Preparation', targetView: 'companies' },
      followUpQuestions: ['What should I study today?', 'Create a study plan', 'Give me aptitude practice']
    };
  }

  if (lower.includes('coding') || lower.includes('mistake')) {
    const codingMod = perf.moduleBreakdown.find(m => m.key === 'coding');
    const mistakesText = perf.repeatedMistakes.length > 0
      ? `Repeated bottlenecks: ${perf.repeatedMistakes.map(m => `${m.topic} (${m.detail})`).join('; ')}.`
      : 'No repeated coding bottlenecks detected yet.';
    return {
      reply: `Your Coding Practice accuracy is ${codingMod?.score !== null ? `${codingMod.score}%` : 'not yet measured'} across ${codingMod?.count || 0} submission(s). ${mistakesText} Use the Hint button in the Coding Sandbox to step through failed test cases without guessing.`,
      mode: 'coach',
      suggestedAction: { label: 'Open Coding Sandbox', targetView: 'coding' },
      followUpQuestions: ['Explain Python concepts', 'What should I study today?', 'Explain my weak topics']
    };
  }

  if (lower.includes('aptitude')) {
    const aptMod = perf.moduleBreakdown.find(m => m.key === 'aptitude');
    return {
      reply: `Your Aptitude Practice average is ${aptMod?.score !== null ? `${aptMod.score}%` : 'not yet started'} across ${aptMod?.count || 0} attempt(s). Try an Adaptive 5- or 10-question set next — PrepSmart automatically tunes difficulty to your current mastery.`,
      mode: 'coach',
      suggestedAction: { label: 'Launch Aptitude Practice', targetView: 'aptitude' },
      followUpQuestions: ['Explain aptitude shortcuts', 'What should I study today?', 'Create a study plan']
    };
  }

  if (lower.includes('technical') || lower.includes('interview') || lower.includes('placement')) {
    const techMod = perf.moduleBreakdown.find(m => m.key === 'technical');
    const mockMod = perf.moduleBreakdown.find(m => m.key === 'mock');
    return {
      reply: `For ${role} placements, your current Readiness Score is ${perf.overallScore}% (${perf.readinessStatus}). Technical Quiz avg: ${techMod?.score ?? 'N/A'}% (${techMod?.count || 0} quizzes); AI Mock Interview avg: ${mockMod?.score ?? 'N/A'}% (${mockMod?.count || 0} sessions). Focus next on ${perf.topWeaknesses[0]?.topic || 'core CS fundamentals'} and practice structured STAR answers.`,
      mode: 'coach',
      suggestedAction: { label: 'Start Technical Practice', targetView: 'technical' },
      followUpQuestions: ['Explain SQL JOINs', 'Explain OOP pillars', 'What should I study today?']
    };
  }

  const weakStr = perf.topWeaknesses.length > 0
    ? perf.topWeaknesses.map(w => `${w.topic} (${w.detail})`).join(', ')
    : 'none identified yet';
  const strongStr = perf.topStrengths.length > 0
    ? perf.topStrengths.map(s => `${s.topic} (${s.detail})`).join(', ')
    : 'complete more attempts to establish strengths';

  return {
    reply: `Based on your real PrepSmart data (${perf.overallScore}% Readiness • ${perf.readinessStatus}):\n• Top Strengths: ${strongStr}\n• Priority Weaknesses: ${weakStr}\n• Next Best Step: ${topRec ? `${topRec.title} — ${topRec.reason}` : 'Take an assessment to unlock recommendations.'}`,
    mode: 'coach',
    suggestedAction: topRec ? { label: topRec.actionText, targetView: topRec.targetView } : null,
    followUpQuestions: ['Create a study plan', 'Explain my weak topics', 'Prepare me for technical interviews']
  };
}

/**
 * Handles AI Coach chat turn with history persistence, Gemini JSON validation, and honest fallback.
 */
async function handleCoachChat(userId, message, mode = 'auto', availableMinutes = 60, pageContext = null) {
  const cleanMsg = String(message || '').trim();
  if (!cleanMsg) {
    throw new Error('Message is required.');
  }

  const [perf, plan, history] = await Promise.all([
    analyzeStudentPerformance(userId),
    getOrCreateDailyStudyPlan(userId, availableMinutes, false),
    getChatHistory(userId, 8)
  ]);
  const recs = await getCoachRecommendations(userId, perf);
  const intent = detectIntent(cleanMsg, mode);

  // Persist user turn
  const userInsert = await dbAsync.run(
    `INSERT INTO ai_coach_messages (user_id, role, message, intent, structured_json, ai_source)
     VALUES (?, 'user', ?, ?, NULL, 'user')`,
    [userId, cleanMsg, intent]
  );

  // Build prompt for Gemini
  const recentHistoryText = history.slice(-6).map(h => `${h.role.toUpperCase()}: ${h.message}`).join('\n');
  const perfSnapshot = {
    targetRole: perf.user.targetRole,
    experienceLevel: perf.user.experienceLevel,
    hasActivity: perf.hasActivity,
    overallScore: perf.overallScore,
    readinessStatus: perf.readinessStatus,
    moduleBreakdown: perf.moduleBreakdown,
    topStrengths: perf.topStrengths,
    topWeaknesses: perf.topWeaknesses,
    repeatedMistakes: perf.repeatedMistakes,
    improvingSkills: perf.improvingSkills,
    decliningSkills: perf.decliningSkills,
    todayPlanTasks: plan.tasks.map(t => ({ title: t.title, status: t.status, minutes: t.estimatedMinutes }))
  };

  let promptText = '';
  if (intent === 'explain') {
    const concept = extractExplanationConcept(cleanMsg);
    promptText = `You are PrepSmart's AI Personal Placement Coach in Beginner-Friendly Explanation Mode.
Student Target Role: ${perf.user.targetRole} (${perf.user.experienceLevel}).
Recent Conversation:
${recentHistoryText || 'None'}

Student Request: "${cleanMsg}"
Concept to explain: "${concept}"

Return ONLY a valid JSON object matching this exact schema:
{
  "reply": "1-2 sentence encouraging intro",
  "mode": "explanation",
  "explanation": {
    "concept": "Concept Name",
    "simpleExplanation": "Clear beginner-friendly explanation in 2-4 sentences",
    "practicalExample": "Short practical code or real-world example",
    "stepByStepBreakdown": ["Step 1...", "Step 2...", "Step 3..."],
    "relatedPractice": {
      "moduleKey": "one of: aptitude, coding, technical, mock, resume",
      "label": "Short button label",
      "prompt": "One sentence practice prompt"
    },
    "followUpQuestions": ["Follow-up 1?", "Follow-up 2?"]
  }
}`;
  } else {
    promptText = `You are PrepSmart's AI Personal Placement Coach.
Use ONLY the real student data provided below. NEVER invent scores or fake activity. If hasActivity is false, clearly note they haven't taken assessments yet.
Real Student Data:
${JSON.stringify(perfSnapshot)}

Top Recommendations:
${JSON.stringify(recs.slice(0, 3))}

Recent Conversation:
${recentHistoryText || 'None'}

${pageContext && pageContext.activeView ? `Current Active Screen Context:\n${JSON.stringify(pageContext)}\n\n` : ''}Student Question: "${cleanMsg}"

Return ONLY a valid JSON object matching this exact schema:
{
  "reply": "Concise, personalized, actionable coaching response referencing their actual data (3-6 sentences)",
  "mode": "coach",
  "suggestedAction": {
    "label": "Short CTA button text",
    "targetView": "one of: aptitude, coding, technical, mock, resume, progress"
  },
  "followUpQuestions": ["Relevant follow-up 1?", "Relevant follow-up 2?"]
}`;
  }

  let structuredPayload = null;
  let aiSource = 'fallback';
  let fallbackReason = null;

  const geminiResult = await callGeminiJSON(promptText, 6500);
  if (geminiResult.ok && geminiResult.data) {
    const validated = intent === 'explain'
      ? validateExplanationPayload(geminiResult.data)
      : validateCoachPayload(geminiResult.data);
    if (validated) {
      structuredPayload = validated;
      aiSource = 'gemini';
    } else {
      fallbackReason = 'invalid_ai_schema';
    }
  } else {
    fallbackReason = geminiResult.reason || 'ai_unavailable';
  }

  if (!structuredPayload) {
    structuredPayload = intent === 'explain'
      ? buildDeterministicExplanationFallback(cleanMsg, perf)
      : buildDeterministicCoachFallback(cleanMsg, intent, perf, recs, plan, pageContext);
    structuredPayload.fallbackReason = fallbackReason;
  }

  const assistantInsert = await dbAsync.run(
    `INSERT INTO ai_coach_messages (user_id, role, message, intent, structured_json, ai_source)
     VALUES (?, 'assistant', ?, ?, ?, ?)`,
    [userId, structuredPayload.reply, intent, JSON.stringify(structuredPayload), aiSource]
  );

  return {
    userMessage: {
      id: userInsert.id,
      role: 'user',
      message: cleanMsg,
      intent,
      structured: null,
      aiSource: 'user',
      createdAt: new Date().toISOString()
    },
    assistantMessage: {
      id: assistantInsert.id,
      role: 'assistant',
      message: structuredPayload.reply,
      intent,
      structured: structuredPayload,
      aiSource,
      createdAt: new Date().toISOString()
    },
    aiSource
  };
}

module.exports = {
  analyzeStudentPerformance,
  getCoachRecommendations,
  getOrCreateDailyStudyPlan,
  updateStudyPlanTaskStatus,
  handleCoachChat,
  getChatHistory,
  clearChatHistory
};
