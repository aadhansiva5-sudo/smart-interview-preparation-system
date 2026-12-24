const { dbAsync } = require('../db');

const MODULE_WEIGHTS = {
  aptitude: 0.20,
  coding: 0.25,
  technical: 0.25,
  mock: 0.20,
  resume: 0.10
};

/**
 * Exclude legacy empty placeholder rows (final_score = 0 and answers = '[]')
 * so abandoned mock sessions never distort averages or counts.
 */
const COMPLETED_MOCK_SQL = "NOT (final_score = 0 AND (answers IS NULL OR answers = '[]' OR TRIM(answers) = ''))";

/**
 * Compute consistent 5-module scores, total completed sessions, and weighted readiness score
 * directly from persisted SQLite attempt/analysis tables.
 * @param {number} userId
 */
async function computeStudentModuleSummary(userId) {
  const [aptitudeRow, codingRow, techRow, mockRow, resumeRow] = await Promise.all([
    dbAsync.get(
      `SELECT AVG(percentage) as avg_score, COUNT(*) as count FROM aptitude_attempts WHERE user_id = ?`,
      [userId]
    ),
    dbAsync.get(
      `SELECT COUNT(*) as total_sub,
              SUM(CASE WHEN status = 'Accepted' THEN 1 ELSE 0 END) as accepted_sub,
              AVG(CASE WHEN status = 'Accepted' THEN 100 ELSE 30 END) as avg_score
       FROM coding_attempts WHERE user_id = ?`,
      [userId]
    ),
    dbAsync.get(
      `SELECT AVG(percentage) as avg_score, COUNT(*) as count FROM technical_attempts WHERE user_id = ?`,
      [userId]
    ),
    dbAsync.get(
      `SELECT AVG(final_score) as avg_score, COUNT(*) as count
       FROM mock_interviews
       WHERE user_id = ? AND ${COMPLETED_MOCK_SQL}`,
      [userId]
    ),
    dbAsync.get(
      `SELECT score, match_percentage,
              (SELECT COUNT(*) FROM resume_analyses WHERE user_id = ?) as total_count
       FROM resume_analyses
       WHERE user_id = ?
       ORDER BY created_at DESC LIMIT 1`,
      [userId, userId]
    )
  ]);

  const aptitudeAttempts = aptitudeRow ? aptitudeRow.count : 0;
  const aptitudeScore = (aptitudeAttempts > 0 && aptitudeRow.avg_score !== null)
    ? Math.round(aptitudeRow.avg_score)
    : null;

  const codingSubmissions = codingRow ? codingRow.total_sub : 0;
  const codingScore = (codingSubmissions > 0 && codingRow.avg_score !== null)
    ? Math.round(codingRow.avg_score)
    : null;

  const techAttempts = techRow ? techRow.count : 0;
  const techScore = (techAttempts > 0 && techRow.avg_score !== null)
    ? Math.round(techRow.avg_score)
    : null;

  const mockAttempts = mockRow ? mockRow.count : 0;
  const mockScore = (mockAttempts > 0 && mockRow.avg_score !== null)
    ? Math.round(mockRow.avg_score)
    : null;

  const resumeCount = resumeRow ? (resumeRow.total_count || 1) : 0;
  const resumeScore = resumeRow ? Math.round(resumeRow.score) : null;
  const resumeMatchPct = resumeRow ? Math.round(resumeRow.match_percentage) : null;

  const modules = [
    { key: 'aptitude', name: 'Aptitude Practice', score: aptitudeScore, count: aptitudeAttempts, unit: 'attempts', targetView: 'aptitude' },
    { key: 'coding', name: 'Coding Practice', score: codingScore, count: codingSubmissions, unit: 'submissions', targetView: 'coding' },
    { key: 'technical', name: 'Technical Interview', score: techScore, count: techAttempts, unit: 'quizzes', targetView: 'technical' },
    { key: 'mock', name: 'AI Mock Interview', score: mockScore, count: mockAttempts, unit: 'sessions', targetView: 'mock' },
    { key: 'resume', name: 'Resume Analyzer', score: resumeScore, count: resumeCount, unit: 'analyses', targetView: 'resume' }
  ];

  let totalWeightedScore = 0;
  let totalWeightUsed = 0;
  let attemptedModulesCount = 0;
  let totalSessions = 0;

  modules.forEach((m) => {
    totalSessions += (m.count || 0);
    if (m.score !== null) {
      totalWeightedScore += m.score * MODULE_WEIGHTS[m.key];
      totalWeightUsed += MODULE_WEIGHTS[m.key];
      attemptedModulesCount++;
    }
  });

  const overallScore = totalWeightUsed > 0 ? Math.round(totalWeightedScore / totalWeightUsed) : 0;

  let readinessStatus = 'Not Started';
  if (attemptedModulesCount > 0) {
    if (overallScore >= 80) readinessStatus = 'Interview Ready';
    else if (overallScore >= 60) readinessStatus = 'On Track';
    else readinessStatus = 'Needs Improvement';
  }

  return {
    aptitudeScore,
    aptitudeAttempts,
    codingScore,
    codingSubmissions,
    techScore,
    techAttempts,
    mockScore,
    mockAttempts,
    resumeScore,
    resumeMatchPct,
    resumeCount,
    modules,
    overallScore,
    readinessStatus,
    attemptedModulesCount,
    totalSessions
  };
}

module.exports = {
  MODULE_WEIGHTS,
  COMPLETED_MOCK_SQL,
  computeStudentModuleSummary
};
