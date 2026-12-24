const { dbAsync } = require('../db');
const { upsertStudentSkills } = require('./skillProfileService');
const { updateSkillKnowledgeTracing } = require('./knowledgeTracingService');

/**
 * Maps a numeric proficiency score (0-100) to a difficulty string
 * @param {number} score 
 * @returns {'Easy' | 'Medium' | 'Hard'}
 */
function scoreToDifficulty(score) {
  if (score < 50) return 'Easy';
  if (score < 78) return 'Medium';
  return 'Hard';
}

/**
 * Fetch recommended difficulty for a user in a specific category or module
 * @param {number} userId 
 * @param {string} category 
 * @param {string} moduleName - 'aptitude' | 'technical' | 'coding' | 'mock'
 * @returns {Promise<'Easy' | 'Medium' | 'Hard'>}
 */
async function getRecommendedDifficulty(userId, category = null, moduleName = 'general') {
  if (!userId) return 'Medium';

  try {
    let skillRow = null;

    // 1. Check exact skill match if category provided
    if (category && category !== 'All' && category !== 'All Categories' && category !== 'All Technologies') {
      skillRow = await dbAsync.get(
        `SELECT proficiency_score, confidence_level, mastery_score, trend_direction FROM student_skill_profiles 
         WHERE user_id = ? AND (LOWER(skill_name) = LOWER(?) OR LOWER(category) = LOWER(?)) 
         ORDER BY proficiency_score DESC LIMIT 1`,
        [userId, category, category]
      );
    }

    // 2. Knowledge Tracing Trend-Aware Adjustment
    if (skillRow) {
      const baseScore = skillRow.mastery_score !== undefined && skillRow.mastery_score !== null
        ? skillRow.mastery_score
        : skillRow.proficiency_score;

      let calcDiff = scoreToDifficulty(baseScore);

      // Guardrail: If skill trend is declining, prevent escalating to Hard prematurely
      if (skillRow.trend_direction === 'declining' && calcDiff === 'Hard') {
        calcDiff = 'Medium';
      }

      return calcDiff;
    }

    // 3. Check average proficiency across category or module
    const avgRow = await dbAsync.get(
      `SELECT AVG(proficiency_score) as avg_score, COUNT(*) as total FROM student_skill_profiles WHERE user_id = ?`,
      [userId]
    );

    if (avgRow && avgRow.total > 0 && avgRow.avg_score !== null) {
      return scoreToDifficulty(avgRow.avg_score);
    }

    // 4. Fallback to user experience level if profile is completely empty
    const user = await dbAsync.get(`SELECT experience_level FROM users WHERE id = ?`, [userId]);
    if (user && user.experience_level) {
      const exp = user.experience_level.toLowerCase();
      if (exp.includes('senior') || exp.includes('lead')) return 'Hard';
      if (exp.includes('mid') || exp.includes('intermediate')) return 'Medium';
      if (exp.includes('entry') || exp.includes('junior') || exp.includes('fresh')) return 'Easy';
    }

    return 'Medium';
  } catch (error) {
    console.error('Error calculating recommended difficulty:', error);
    return 'Medium';
  }
}

/**
 * Adaptively filters and orders questions matching target difficulty with fallback
 * @param {Array<Object>} questions 
 * @param {string} targetDifficulty - 'Easy' | 'Medium' | 'Hard'
 * @param {number} limit 
 * @returns {Array<Object>}
 */
function pickAdaptiveQuestions(questions, targetDifficulty = 'Medium', limit = 10) {
  if (!Array.isArray(questions) || questions.length === 0) return [];

  const normTarget = targetDifficulty.toLowerCase();

  // Group by difficulty
  const targetGroup = [];
  const adjacentGroup = [];
  const otherGroup = [];

  questions.forEach(q => {
    const diff = (q.difficulty || 'Medium').toLowerCase();
    if (diff === normTarget) {
      targetGroup.push(q);
    } else if (
      (normTarget === 'medium' && (diff === 'easy' || diff === 'hard')) ||
      (normTarget === 'easy' && diff === 'medium') ||
      (normTarget === 'hard' && diff === 'medium')
    ) {
      adjacentGroup.push(q);
    } else {
      otherGroup.push(q);
    }
  });

  // Shuffle array helper
  const shuffle = (arr) => arr.sort(() => Math.random() - 0.5);

  // Combine with priority: Target difficulty > Adjacent difficulty > Remaining
  const pool = [...shuffle(targetGroup), ...shuffle(adjacentGroup), ...shuffle(otherGroup)];
  return pool.slice(0, limit);
}

/**
 * Updates user's skill profile based on attempt submission performance
 * @param {number} userId 
 * @param {string} category 
 * @param {number} percentage 
 * @param {string} sourceModule - 'aptitude' | 'technical' | 'coding' | 'mock'
 */
async function updateSkillProfileFromAttempt(userId, category, percentage, sourceModule) {
  if (!userId || !category) return;

  try {
    const existing = await dbAsync.get(
      `SELECT proficiency_score, confidence_level FROM student_skill_profiles WHERE user_id = ? AND skill_name = ?`,
      [userId, category]
    );

    let currentProf = existing ? existing.proficiency_score : 60;
    // Exponential moving average for smooth adaptive skill adjustment
    let newProf = Math.round(currentProf * 0.65 + percentage * 0.35);
    newProf = Math.min(100, Math.max(10, newProf));

    const isVerified = percentage >= 80 ? 1 : (existing && existing.verified_by_testing ? 1 : 0);
    const confidence = Math.min(1.0, Math.max(0.5, (existing ? existing.confidence_level : 0.6) + 0.05));

    const isAptitudeCat = /aptitude|reasoning|verbal|data interpretation|general/i.test(category);
    await upsertStudentSkills(userId, [{
      name: category,
      category: isAptitudeCat ? 'Aptitude' : 'Technical',
      proficiency: newProf,
      confidence,
      verified: isVerified
    }], sourceModule);

    // Sync Knowledge Tracing BKT/ERWMA Metrics
    updateSkillKnowledgeTracing(userId, category, category, percentage, sourceModule).catch(e => console.error('KT sync error:', e));

  } catch (error) {
    console.error('Error updating skill profile from attempt:', error);
  }
}

/**
 * Analyzes accuracy AND response time to recommend the next aptitude difficulty.
 * @param {Object} params
 * @param {string} params.currentDifficulty - 'Easy' | 'Medium' | 'Hard' | 'Adaptive' | 'Mixed'
 * @param {Array<Object>} params.questionResults
 * @param {Object} params.questionTimes - { [questionId]: seconds }
 * @param {number} params.totalTimeSec
 * @returns {Object}
 */
function analyzeAptitudeAdaptiveRecommendation({
  currentDifficulty = 'Medium',
  questionResults = [],
  questionTimes = {},
  totalTimeSec = 0
}) {
  const total = questionResults.length;
  const correct = questionResults.filter(q => q.isCorrect).length;
  const accuracy = total > 0 ? Math.round((correct / total) * 100 * 10) / 10 : 0;

  const perQuestionSecs = questionResults.map(q => {
    const raw = Number(questionTimes?.[q.questionId] ?? questionTimes?.[String(q.questionId)] ?? 0);
    return Number.isFinite(raw) && raw > 0 ? raw : 0;
  });
  const measuredSum = perQuestionSecs.reduce((s, v) => s + v, 0);
  const effectiveTotalSec = totalTimeSec > 0 ? Math.round(totalTimeSec) : Math.round(measuredSum);
  const avgTimeSec = total > 0 && effectiveTotalSec > 0
    ? Math.round((effectiveTotalSec / total) * 10) / 10
    : 0;

  // Baseline difficulty derived from questions if currentDifficulty is Adaptive/Mixed/All
  const levels = ['Easy', 'Medium', 'Hard'];
  let baseDiff = levels.includes(currentDifficulty) ? currentDifficulty : 'Medium';
  if (!levels.includes(currentDifficulty) && total > 0) {
    const freq = { Easy: 0, Medium: 0, Hard: 0 };
    questionResults.forEach(q => {
      if (levels.includes(q.difficulty)) freq[q.difficulty] += 1;
    });
    baseDiff = Object.entries(freq).sort((a, b) => b[1] - a[1])[0]?.[0] || 'Medium';
  }

  const targetPaceMap = { Easy: 35, Medium: 55, Hard: 75 };
  const targetPace = targetPaceMap[baseDiff] || 50;

  let paceStatus = 'Not timed';
  if (avgTimeSec > 0) {
    if (avgTimeSec <= targetPace * 0.75) paceStatus = 'Fast';
    else if (avgTimeSec <= targetPace * 1.15) paceStatus = 'Optimal';
    else paceStatus = 'Slow';
  }

  let recommendedDifficulty = baseDiff;
  let adaptiveReason = '';

  const baseIdx = levels.indexOf(baseDiff);
  if (accuracy >= 80 && (avgTimeSec === 0 || avgTimeSec <= targetPace * 1.15)) {
    recommendedDifficulty = levels[Math.min(2, baseIdx + 1)];
    adaptiveReason = baseIdx < 2
      ? `Strong ${accuracy}% accuracy${avgTimeSec ? ` at ${avgTimeSec}s/question (${paceStatus} pace)` : ''} — ready to step up from ${baseDiff} to ${recommendedDifficulty}.`
      : `Maintained ${accuracy}% mastery at Hard difficulty${avgTimeSec ? ` (${avgTimeSec}s/question)` : ''}. Keep challenging yourself with Hard & AI-generated sets.`;
  } else if (accuracy >= 65 && avgTimeSec > targetPace * 1.35) {
    recommendedDifficulty = baseDiff;
    adaptiveReason = `Good accuracy (${accuracy}%), but response time averaged ${avgTimeSec}s/question (target ≤ ${targetPace}s). Consolidate speed at ${baseDiff} before escalating.`;
  } else if (accuracy < 50 || (accuracy < 65 && avgTimeSec > targetPace * 1.4)) {
    recommendedDifficulty = levels[Math.max(0, baseIdx - 1)];
    adaptiveReason = baseIdx > 0
      ? `Accuracy of ${accuracy}%${avgTimeSec ? ` with ${avgTimeSec}s/question` : ''} suggests stepping down to ${recommendedDifficulty} to reinforce fundamentals.`
      : `Accuracy of ${accuracy}% indicates foundational gaps — focus on Easy drills and Mistake Notebook review before moving up.`;
  } else {
    recommendedDifficulty = baseDiff;
    adaptiveReason = `Steady ${accuracy}% accuracy${avgTimeSec ? ` (${avgTimeSec}s/question)` : ''}. Continue practicing ${baseDiff} sets to push past 80%.`;
  }

  return {
    baseDifficulty: baseDiff,
    recommendedDifficulty,
    accuracy,
    totalTimeSec: effectiveTotalSec,
    avgTimeSec,
    paceStatus,
    targetPaceSec: targetPace,
    adaptiveReason
  };
}

/**
 * Live single-question step difficulty adjustment for Adaptive tests.
 */
function stepLiveAdaptiveDifficulty({ currentDifficulty = 'Medium', isCorrect, responseTimeSec = 0 }) {
  const levels = ['Easy', 'Medium', 'Hard'];
  const idx = Math.max(0, levels.indexOf(levels.includes(currentDifficulty) ? currentDifficulty : 'Medium'));
  const sec = Number(responseTimeSec) || 0;
  const target = { Easy: 35, Medium: 55, Hard: 75 }[levels[idx]];

  let nextIdx = idx;
  let signal = 'steady';
  if (isCorrect && (sec === 0 || sec <= target)) {
    nextIdx = Math.min(2, idx + 1);
    signal = nextIdx > idx ? 'escalated' : 'peak';
  } else if (!isCorrect) {
    nextIdx = Math.max(0, idx - 1);
    signal = nextIdx < idx ? 'stepped_down' : 'foundation';
  } else if (isCorrect && sec > target * 1.4) {
    signal = 'steady_speed_focus';
  }

  return {
    previousDifficulty: levels[idx],
    nextDifficulty: levels[nextIdx],
    signal
  };
}

module.exports = {
  getRecommendedDifficulty,
  pickAdaptiveQuestions,
  updateSkillProfileFromAttempt,
  scoreToDifficulty,
  analyzeAptitudeAdaptiveRecommendation,
  stepLiveAdaptiveDifficulty
};
