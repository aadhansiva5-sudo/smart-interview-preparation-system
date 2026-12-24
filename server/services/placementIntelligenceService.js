const https = require('https');
const { dbAsync } = require('../db');
const { analyzeStudentPerformance, getCoachRecommendations, getOrCreateDailyStudyPlan } = require('./aiCoachService');
const { computeStudentModuleSummary, COMPLETED_MOCK_SQL } = require('./readinessService');
const { getKnowledgeTracingOverview } = require('./knowledgeTracingService');
const { listCompanies, getCompanyProfile } = require('./companyPrepService');
const { ROLE_REQUIREMENTS } = require('./resumeAnalysisService');

const DEFAULT_WEIGHTS = {
  aptitude: 20,
  coding: 25,
  technical: 25,
  mock: 20,
  resume: 10
};

const READINESS_DISCLAIMER =
  'Placement Readiness summarizes deterministic practice metrics from completed PrepSmart assessments and does not guarantee hiring or predict actual placement outcomes without validated hiring outcome data.';

const memCache = new Map();
const CACHE_TTL_MS = 10 * 60 * 1000;

function safeJsonParse(raw, fb) {
  if (!raw || typeof raw !== 'string') return fb;
  try {
    return JSON.parse(raw);
  } catch {
    return fb;
  }
}

function normalizeWeights(customWeights) {
  if (!customWeights || typeof customWeights !== 'object') {
    return { ...DEFAULT_WEIGHTS };
  }
  const keys = ['aptitude', 'coding', 'technical', 'mock', 'resume'];
  const raw = {};
  let sum = 0;
  for (const k of keys) {
    const val = Math.max(0, Math.min(100, Number(customWeights[k])));
    raw[k] = Number.isFinite(val) ? val : DEFAULT_WEIGHTS[k];
    sum += raw[k];
  }
  if (sum <= 0) return { ...DEFAULT_WEIGHTS };

  const normalized = {};
  let running = 0;
  keys.forEach((k, idx) => {
    if (idx === keys.length - 1) {
      normalized[k] = Math.max(0, 100 - running);
    } else {
      normalized[k] = Math.round((raw[k] / sum) * 100);
      running += normalized[k];
    }
  });
  return normalized;
}

async function invalidateIntelligenceCache(userId) {
  if (!userId) return;
  memCache.delete(Number(userId));
  try {
    await dbAsync.run('UPDATE placement_intelligence_cache SET dirty = 1 WHERE user_id = ?', [userId]);
  } catch {
    // Ignore when cache table row does not exist yet
  }
}

function toMs(dtStr) {
  if (!dtStr) return 0;
  const iso = dtStr.includes('T') ? dtStr : `${dtStr.replace(' ', 'T')}Z`;
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? 0 : d.getTime();
}

/**
 * Fetches granular telemetry from all 6 required data inputs without creating duplicate rows.
 */
async function collectGranularInputs(userId) {
  const [aptRows, codRows, techRows, mockRows, resRows, compMockRows, studyRows, recActions] = await Promise.all([
    dbAsync.all(
      'SELECT category, difficulty, percentage, avg_time_per_question, total_time_sec, created_at FROM aptitude_attempts WHERE user_id = ? ORDER BY created_at DESC',
      [userId]
    ),
    dbAsync.all(
      `SELECT ca.question_id, ca.status, ca.language, ca.passed_cases, ca.total_cases, ca.created_at, cq.title, cq.category, cq.difficulty
       FROM coding_attempts ca
       LEFT JOIN coding_questions cq ON ca.question_id = cq.id
       WHERE ca.user_id = ? ORDER BY ca.created_at DESC`,
      [userId]
    ),
    dbAsync.all(
      'SELECT category, difficulty, percentage, created_at FROM technical_attempts WHERE user_id = ? ORDER BY created_at DESC',
      [userId]
    ),
    dbAsync.all(
      `SELECT target_role, interview_type, difficulty, final_score, concept_scores_json, created_at
       FROM mock_interviews WHERE user_id = ? AND ${COMPLETED_MOCK_SQL} ORDER BY created_at DESC`,
      [userId]
    ),
    dbAsync.all(
      'SELECT filename, target_role, score, match_percentage, analysis_result, created_at FROM resume_analyses WHERE user_id = ? ORDER BY created_at DESC LIMIT 6',
      [userId]
    ),
    dbAsync.all(
      'SELECT role_name, score_percentage, created_at FROM company_mock_attempts WHERE user_id = ? ORDER BY created_at DESC LIMIT 8',
      [userId]
    ).catch(() => []),
    dbAsync.all(
      'SELECT id, title, topic, module_key, status, plan_date, updated_at FROM ai_study_plan_tasks WHERE user_id = ? ORDER BY updated_at DESC LIMIT 30',
      [userId]
    ).catch(() => []),
    dbAsync.all(
      'SELECT rec_key, action_type, title, updated_at FROM intelligence_recommendation_actions WHERE user_id = ?',
      [userId]
    ).catch(() => [])
  ]);

  return { aptRows, codRows, techRows, mockRows, resRows, compMockRows, studyRows, recActions };
}

/**
 * Builds chronological trend points AND 4-week monthly progress buckets across all real attempts.
 */
function buildTrendsAndMonthly({ aptRows, codRows, techRows, mockRows, resRows, compMockRows }) {
  const allPoints = [
    ...aptRows.map(r => ({ module: 'Aptitude', title: r.category || 'Aptitude', score: Math.round(Number(r.percentage || 0)), createdAt: r.created_at })),
    ...codRows.map(r => ({ module: 'Coding', title: r.title || 'Coding', score: r.status === 'Accepted' ? 100 : 30, createdAt: r.created_at })),
    ...techRows.map(r => ({ module: 'Technical', title: r.category || 'Technical', score: Math.round(Number(r.percentage || 0)), createdAt: r.created_at })),
    ...mockRows.map(r => ({ module: 'Mock', title: r.target_role || 'Mock Interview', score: Math.round(Number(r.final_score || 0)), createdAt: r.created_at })),
    ...resRows.map(r => ({ module: 'Resume', title: `Resume (${r.target_role || 'CV'})`, score: Math.round(Number(r.score || 0)), createdAt: r.created_at })),
    ...compMockRows.map(r => ({ module: 'Company Mock', title: r.role_name || 'Company Test', score: Math.round(Number(r.score_percentage || 0)), createdAt: r.created_at }))
  ].sort((a, b) => toMs(a.createdAt) - toMs(b.createdAt));

  const performanceTrend = allPoints.slice(-14).map((p, idx) => {
    const d = new Date(toMs(p.createdAt) || Date.now());
    return {
      index: idx + 1,
      label: d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }),
      module: p.module,
      title: p.title,
      score: p.score,
      createdAt: p.createdAt
    };
  });

  // Monthly 4-week buckets (last 28 days divided into W1..W4 chronologically)
  const nowMs = Date.now();
  const dayMs = 24 * 60 * 60 * 1000;
  const monthlyImprovement = [];
  for (let w = 3; w >= 0; w--) {
    const endMs = nowMs - w * 7 * dayMs;
    const startMs = endMs - 7 * dayMs;
    const inBucket = allPoints.filter(p => {
      const t = toMs(p.createdAt);
      return t >= startMs && t <= endMs;
    });
    const avgScore = inBucket.length > 0
      ? Math.round(inBucket.reduce((s, p) => s + p.score, 0) / inBucket.length)
      : null;
    const labelIdx = 4 - w;
    const startDate = new Date(startMs).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
    const endDate = new Date(endMs).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
    monthlyImprovement.push({
      label: `Wk ${labelIdx}`,
      dateRange: `${startDate} - ${endDate}`,
      attempts: inBucket.length,
      avgScore
    });
  }

  return { performanceTrend, monthlyImprovement };
}

/**
 * Computes exact 6 canonical Skill Radar axes:
 * Aptitude, Programming, DSA, Technical Knowledge, Communication, Resume Skills.
 */
function buildCanonicalSkillRadar({ aptRows, codRows, techRows, mockRows, resRows }, ktMatrix) {
  const ktByName = new Map((ktMatrix || []).map(k => [String(k.skillName || '').toLowerCase(), k]));

  // 1. Aptitude (accuracy weighted with pace bonus/penalty only when measured)
  const aptScores = aptRows.map(r => Number(r.percentage || 0));
  const aptAvg = aptScores.length > 0 ? Math.round(aptScores.reduce((s, v) => s + v, 0) / aptScores.length) : 0;

  // 2. Programming (Language technical quizzes + Coding Basics/Strings/Math)
  const progLangs = new Set(['python', 'java', 'c', 'javascript', 'html/css']);
  const progTech = techRows.filter(r => progLangs.has(String(r.category || '').toLowerCase())).map(r => Number(r.percentage || 0));
  const progCoding = codRows.filter(r => ['basics', 'strings', 'math'].includes(String(r.category || '').toLowerCase())).map(r => (r.status === 'Accepted' ? 100 : 30));
  const progAll = [...progTech, ...progCoding];
  const progAvg = progAll.length > 0 ? Math.round(progAll.reduce((s, v) => s + v, 0) / progAll.length) : 0;

  // 3. DSA (Algorithms/Arrays/Dynamic Programming coding + KT Algorithms)
  const dsaCoding = codRows.filter(r => ['arrays', 'algorithms', 'dynamic programming'].includes(String(r.category || '').toLowerCase())).map(r => (r.status === 'Accepted' ? 100 : 30));
  const dsaFallbackCod = dsaCoding.length > 0 ? dsaCoding : codRows.map(r => (r.status === 'Accepted' ? 100 : 30));
  const ktAlg = ktByName.get('algorithms')?.estimatedMastery;
  const dsaSamples = [...dsaFallbackCod];
  if (dsaSamples.length === 0 && typeof ktAlg === 'number') dsaSamples.push(ktAlg);
  const dsaAvg = dsaSamples.length > 0 ? Math.round(dsaSamples.reduce((s, v) => s + v, 0) / dsaSamples.length) : 0;

  // 4. Technical Knowledge (SQL, DBMS, OOP, OS, core tech attempts)
  const coreSet = new Set(['sql', 'dbms', 'oop', 'system design', 'dbms/sql']);
  const coreTech = techRows.filter(r => coreSet.has(String(r.category || '').toLowerCase())).map(r => Number(r.percentage || 0));
  const techSamples = coreTech.length > 0 ? coreTech : techRows.map(r => Number(r.percentage || 0));
  const techAvg = techSamples.length > 0 ? Math.round(techSamples.reduce((s, v) => s + v, 0) / techSamples.length) : 0;

  // 5. Communication (Mock interview communication dimension / overall completed mock score)
  const commVals = mockRows.map(m => {
    const cs = safeJsonParse(m.concept_scores_json, {});
    return Number.isFinite(Number(cs.communication)) ? Number(cs.communication) : Number(m.final_score || 0);
  });
  const commAvg = commVals.length > 0 ? Math.round(commVals.reduce((s, v) => s + v, 0) / commVals.length) : 0;

  // 6. Resume Skills (Latest resume skill match & ATS composite)
  const latestRes = resRows[0] || null;
  const resumeVal = latestRes
    ? Math.round((Number(latestRes.score || 0) * 0.5) + (Number(latestRes.match_percentage || 0) * 0.5))
    : 0;

  return [
    {
      key: 'aptitude',
      label: 'Aptitude',
      value: aptAvg,
      measured: aptScores.length > 0,
      attemptCount: aptScores.length,
      dataSource: 'measured',
      formulaNote: aptScores.length > 0 ? `Measured ${aptAvg}% across ${aptScores.length} quiz(zes)` : 'Not measured yet'
    },
    {
      key: 'programming',
      label: 'Programming',
      value: progAvg,
      measured: progAll.length > 0,
      attemptCount: progAll.length,
      dataSource: 'measured',
      formulaNote: progAll.length > 0 ? `Measured ${progAvg}% from language quizzes & basic coding` : 'Not measured yet'
    },
    {
      key: 'dsa',
      label: 'DSA',
      value: dsaAvg,
      measured: dsaSamples.length > 0,
      attemptCount: dsaSamples.length,
      dataSource: dsaFallbackCod.length > 0 ? 'measured' : 'semantic_estimate',
      formulaNote: dsaSamples.length > 0 ? `Measured ${dsaAvg}% from DSA coding challenges` : 'Not measured yet'
    },
    {
      key: 'technical_knowledge',
      label: 'Technical Knowledge',
      value: techAvg,
      measured: techSamples.length > 0,
      attemptCount: techSamples.length,
      dataSource: 'measured',
      formulaNote: techSamples.length > 0 ? `Measured ${techAvg}% across ${techSamples.length} technical quiz(zes)` : 'Not measured yet'
    },
    {
      key: 'communication',
      label: 'Communication',
      value: commAvg,
      measured: commVals.length > 0,
      attemptCount: commVals.length,
      dataSource: commVals.length > 0 ? 'semantic_estimate' : 'measured',
      formulaNote: commVals.length > 0 ? `AI/NLP interview communication score (${commAvg}%) across ${commVals.length} session(s)` : 'Not measured yet'
    },
    {
      key: 'resume_skills',
      label: 'Resume Skills',
      value: resumeVal,
      measured: Boolean(latestRes),
      attemptCount: resRows.length,
      dataSource: latestRes ? 'semantic_estimate' : 'measured',
      formulaNote: latestRes ? `ATS (${latestRes.score}) & role match (${latestRes.match_percentage}%) from latest resume` : 'Not measured yet'
    }
  ];
}

/**
 * Maintains unified non-duplicate topic-wise performance across modules.
 */
function buildTopicProfile({ aptRows, codRows, techRows, resRows }, ktMatrix) {
  const map = new Map();
  const upsert = (topic, moduleLabel, score, attempts, responseSpeedSec = null, sourceType = 'measured', trend = 'stable') => {
    const key = `${moduleLabel}::${String(topic || '').toLowerCase()}`;
    const prev = map.get(key);
    if (!prev) {
      map.set(key, { topic, module: moduleLabel, measuredScore: Math.round(score), attempts, responseSpeedSec, sourceType, trend });
    }
  };

  const aptMap = new Map();
  aptRows.forEach(a => {
    const rec = aptMap.get(a.category) || { sum: 0, n: 0, tSum: 0 };
    rec.sum += Number(a.percentage || 0);
    rec.tSum += Number(a.avg_time_per_question || 0);
    rec.n += 1;
    aptMap.set(a.category, rec);
  });
  aptMap.forEach((v, cat) => upsert(cat, 'Aptitude', v.sum / v.n, v.n, Math.round(v.tSum / v.n), 'measured'));

  const codMap = new Map();
  codRows.forEach(c => {
    const cat = c.category || 'Algorithms';
    const rec = codMap.get(cat) || { accepted: 0, total: 0 };
    rec.total += 1;
    if (c.status === 'Accepted') rec.accepted += 1;
    codMap.set(cat, rec);
  });
  codMap.forEach((v, cat) => upsert(cat, 'Coding', Math.round((v.accepted / v.total) * 100), v.total, null, 'measured'));

  const techMap = new Map();
  techRows.forEach(t => {
    const rec = techMap.get(t.category) || { sum: 0, n: 0 };
    rec.sum += Number(t.percentage || 0);
    rec.n += 1;
    techMap.set(t.category, rec);
  });
  techMap.forEach((v, cat) => upsert(cat, 'Technical', v.sum / v.n, v.n, null, 'measured'));

  (ktMatrix || []).forEach(k => {
    const mod = k.category === 'Aptitude' ? 'Aptitude' : 'Technical';
    const key = `${mod}::${String(k.skillName || '').toLowerCase()}`;
    if (map.has(key)) {
      map.get(key).trend = k.trendDirection || 'stable';
    }
  });

  if (resRows[0]) {
    const parsed = safeJsonParse(resRows[0].analysis_result, {});
    (parsed.detectedSkills || []).slice(0, 6).forEach(sk => {
      upsert(sk, 'Resume', resRows[0].match_percentage || 50, 1, null, 'semantic_estimate');
    });
  }

  return Array.from(map.values()).slice(0, 20);
}

/**
 * Evidence-backed 5-bucket Skill Gap Intelligence + Structured Weakness Categories.
 */
function buildSkillGapIntelligence(perf, ktMatrix, targetRole, companyTargetSummary, moduleSummary) {
  const strongSkills = [];
  const weakSkills = [];
  const improvingSkills = [];
  const revisionSkills = [];
  const missingSkills = [];
  const seenNames = new Set();

  (ktMatrix || []).forEach(s => {
    const score = Math.round(s.estimatedMastery || 0);
    seenNames.add(String(s.skillName || '').toLowerCase());
    const modKey = s.category === 'Aptitude' ? 'aptitude' : (['Arrays', 'Strings', 'Algorithms', 'Dynamic Programming'].includes(s.skillName) ? 'coding' : 'technical');

    if (score >= 75) {
      strongSkills.push({
        skill: s.skillName,
        score,
        category: s.category || 'Core',
        status: 'Strong',
        evidence: `${score}% mastery across ${s.attemptCount || 1} measured attempt(s).`,
        evidenceBasis: 'measured',
        recommendedModule: modKey
      });
    } else if (score < 65) {
      weakSkills.push({
        skill: s.skillName,
        score,
        category: s.category || 'Core',
        status: 'Weak',
        evidence: `${score}% mastery across ${s.attemptCount || 1} evaluation(s) — below 65% threshold.`,
        evidenceBasis: 'measured',
        recommendedModule: modKey
      });
    }

    if (s.trendDirection === 'improving') {
      improvingSkills.push({
        skill: s.skillName,
        score,
        category: s.category || 'Core',
        status: 'Improving',
        evidence: `Upward Knowledge Tracing trend (${score}% current mastery).`,
        evidenceBasis: 'measured',
        recommendedModule: modKey
      });
    } else if (s.trendDirection === 'declining') {
      revisionSkills.push({
        skill: s.skillName,
        score,
        category: s.category || 'Core',
        status: 'Needs Revision',
        evidence: `Declining trend detected (${score}% mastery); spaced repetition advised.`,
        evidenceBasis: 'measured',
        recommendedModule: modKey
      });
    }
  });

  (perf.topStrengths || []).forEach(st => {
    if (!seenNames.has(String(st.topic || '').toLowerCase()) && strongSkills.length < 6) {
      strongSkills.push({
        skill: st.topic,
        score: st.score,
        category: st.moduleKey || 'General',
        status: 'Strong',
        evidence: st.detail,
        evidenceBasis: st.moduleKey === 'resume' || st.moduleKey === 'mock' ? 'semantic_estimate' : 'measured',
        recommendedModule: st.moduleKey || 'technical'
      });
    }
  });

  (perf.topWeaknesses || []).forEach(wk => {
    if (!seenNames.has(String(wk.topic || '').toLowerCase()) && weakSkills.length < 6) {
      weakSkills.push({
        skill: wk.topic,
        score: wk.score,
        category: wk.moduleKey || 'General',
        status: 'Weak',
        evidence: wk.detail,
        evidenceBasis: wk.moduleKey === 'resume' || wk.moduleKey === 'mock' ? 'semantic_estimate' : 'measured',
        recommendedModule: wk.moduleKey || 'aptitude'
      });
    }
  });

  (perf.repeatedMistakes || []).forEach(rm => {
    if (!revisionSkills.some(r => r.skill.toLowerCase() === rm.topic.toLowerCase())) {
      revisionSkills.push({
        skill: rm.topic,
        score: 40,
        category: rm.moduleKey || 'Practice',
        status: 'Needs Revision',
        evidence: rm.detail,
        evidenceBasis: 'measured',
        recommendedModule: rm.moduleKey || 'coding'
      });
    }
  });

  const roleMissing = companyTargetSummary?.skillMatch?.missing?.map(m => m.skill) || [];
  const resumeMissing = perf.latestResume?.missingSkills || [];
  const roleBaseline = ROLE_REQUIREMENTS[targetRole]?.required || [];
  const candidateMissing = Array.from(new Set([...roleBaseline, ...roleMissing, ...resumeMissing]));

  candidateMissing.forEach(sk => {
    const low = String(sk || '').toLowerCase();
    if (!seenNames.has(low) && !(perf.latestResume?.detectedSkills || []).some(d => d.toLowerCase() === low)) {
      const fromCompany = roleMissing.includes(sk);
      const fromResume = resumeMissing.includes(sk);
      missingSkills.push({
        skill: sk,
        score: 0,
        category: 'Role Gap',
        status: 'Missing',
        evidence: fromCompany
          ? `Required/preferred for ${companyTargetSummary.company.name} (${companyTargetSummary.selectedRole.title}).`
          : fromResume
            ? `Missing in latest resume (${perf.latestResume.filename}) for ${perf.latestResume.targetRole}.`
            : `Expected for ${targetRole} — no verified practice or resume match yet.`,
        evidenceBasis: fromResume ? 'semantic_estimate' : 'measured',
        recommendedModule: ['Arrays', 'Strings', 'Algorithms', 'Dynamic Programming'].includes(sk) ? 'coding' : 'technical'
      });
    }
  });

  const unevaluatedModules = (moduleSummary?.modules || []).filter(m => m.score === null).map(m => m.name);

  return {
    skillGaps: {
      strongSkills: strongSkills.slice(0, 8),
      weakSkills: weakSkills.slice(0, 8),
      missingSkills: missingSkills.slice(0, 8),
      improvingSkills: improvingSkills.slice(0, 6),
      revisionSkills: revisionSkills.slice(0, 8)
    },
    weaknessBreakdown: {
      repeatedMistakes: (perf.repeatedMistakes || []).slice(0, 6),
      lowScoringAreas: [
        ...weakSkills.slice(0, 4).map(w => ({ area: w.skill, detail: w.evidence, moduleKey: w.recommendedModule })),
        ...(perf.slowAreas || []).slice(0, 2).map(sa => ({ area: `${sa.topic} Speed`, detail: sa.detail, moduleKey: 'aptitude' }))
      ].slice(0, 6),
      incompleteKnowledge: [
        ...unevaluatedModules.map(m => ({ topic: m, detail: 'Module has not been evaluated yet.' })),
        ...missingSkills.slice(0, 4).map(m => ({ topic: m.skill, detail: m.evidence }))
      ].slice(0, 6)
    }
  };
}

function buildReadinessBreakdown(moduleSummary, weights, targetRole, inputSignals) {
  const mods = moduleSummary?.modules || [];
  const labelMap = {
    aptitude: 'Aptitude Performance',
    coding: 'Coding Performance',
    technical: 'Technical Knowledge',
    mock: 'Communication & Interview',
    resume: 'Resume & Role Alignment'
  };

  let weightedEarned = 0;
  let activeWeightSum = 0;
  const components = [];
  const missingModules = [];
  const areasToImprove = [];

  for (const m of mods) {
    const w = weights[m.key] ?? DEFAULT_WEIGHTS[m.key] ?? 20;
    const attempted = m.score !== null && m.score !== undefined;
    const weightedContribution = attempted ? Math.round(((m.score * w) / 100) * 10) / 10 : 0;

    if (attempted) {
      weightedEarned += m.score * w;
      activeWeightSum += w;
      if (m.score < 70) {
        areasToImprove.push(`${labelMap[m.key]} (${m.score}% average across ${m.count} ${m.unit})`);
      }
    } else {
      missingModules.push(labelMap[m.key]);
      areasToImprove.push(`${labelMap[m.key]} (Not evaluated yet)`);
    }

    let extraDetail = `${m.count} ${m.unit}`;
    if (m.key === 'aptitude' && inputSignals?.aptRows?.length > 0) {
      const avgTime = Math.round(inputSignals.aptRows.reduce((s, r) => s + Number(r.avg_time_per_question || 0), 0) / inputSignals.aptRows.length);
      extraDetail = `${m.count} quiz(zes) • avg ${avgTime}s/q`;
    } else if (m.key === 'coding' && inputSignals?.codRows?.length > 0) {
      const acc = inputSignals.codRows.filter(c => c.status === 'Accepted').length;
      extraDetail = `${acc}/${inputSignals.codRows.length} Accepted (${Math.round((acc / inputSignals.codRows.length) * 100)}%)`;
    }

    components.push({
      key: m.key,
      label: labelMap[m.key] || m.name,
      score: attempted ? m.score : null,
      weightPct: w,
      weightedContribution,
      attemptCount: m.count || 0,
      unit: m.unit || 'attempts',
      extraDetail,
      dataSource: (m.key === 'mock' || m.key === 'resume') ? 'semantic_estimate' : 'measured',
      targetView: m.targetView,
      status: !attempted ? 'Not Attempted' : m.score >= 80 ? 'Strong' : m.score >= 60 ? 'Moderate' : 'Needs Work'
    });
  }

  const attemptedCount = components.filter(c => c.score !== null).length;
  const overallReadiness = activeWeightSum > 0 ? Math.round(weightedEarned / activeWeightSum) : 0;
  const completenessPct = Math.round((attemptedCount / 5) * 100);

  let statusLabel = 'Not Started';
  if (attemptedCount > 0) {
    if (overallReadiness >= 80 && attemptedCount >= 3) statusLabel = 'Interview Ready';
    else if (overallReadiness >= 60) statusLabel = 'On Track';
    else statusLabel = 'Needs Focused Prep';
  }

  const attemptedPartsStr = components
    .filter(c => c.score !== null)
    .map(c => `${c.label.split(' ')[0]} (${c.score}% × ${c.weightPct}%)`)
    .join(' + ');

  const calculationExplanation = attemptedCount === 0
    ? `Readiness for ${targetRole} is 0% because no modules have been evaluated yet. Unevaluated areas are never estimated.`
    : `Role readiness for ${targetRole} = [${attemptedPartsStr}] ÷ active weight (${activeWeightSum}%) = ${overallReadiness}% (${attemptedCount}/5 modules evaluated).`;

  return {
    targetRole,
    overallReadiness,
    statusLabel,
    weights,
    components,
    dataCompleteness: {
      attemptedModules: attemptedCount,
      totalModules: 5,
      completenessPct,
      missingModules
    },
    calculationExplanation,
    areasToImprove,
    disclaimer: READINESS_DISCLAIMER
  };
}

function decorateRecommendationsWithControls(rawRecs, actionRows) {
  const actionMap = new Map((actionRows || []).map(a => [a.rec_key, a]));
  const recommendations = (rawRecs || []).map((rec, idx) => {
    const recKey = String(rec.id || rec.topicName || `rec-${idx + 1}`).toLowerCase().replace(/[^a-z0-9_-]/g, '-');
    const saved = actionMap.get(recKey);
    const evidenceBasis = (rec.moduleKey === 'mock' || rec.moduleKey === 'resume') ? 'semantic_estimate' : 'measured';
    return {
      ...rec,
      recKey,
      evidenceBasis,
      whyGenerated: rec.reason || rec.description || 'Identified from your recorded module telemetry.',
      userStatus: saved ? saved.action_type : 'active' // 'active' | 'completed' | 'dismissed'
    };
  });

  const activeRecs = recommendations.filter(r => r.userStatus !== 'dismissed');
  const completedCount = (actionRows || []).filter(a => a.action_type === 'completed').length;
  const dismissedItems = (actionRows || [])
    .filter(a => a.action_type === 'dismissed')
    .map(a => ({ recKey: a.rec_key, title: a.title || a.rec_key, userStatus: 'dismissed' }));

  return {
    recommendations: activeRecs,
    allRecommendations: recommendations,
    nextBestActivity: activeRecs.find(r => r.userStatus === 'active') || activeRecs[0] || null,
    controlsSummary: {
      total: recommendations.length,
      activeCount: activeRecs.filter(r => r.userStatus === 'active').length,
      completedCount,
      dismissedCount: dismissedItems.length,
      dismissedItems
    }
  };
}

function buildAdaptiveIntelligenceRoadmap(perf, skillGaps, dailyPlan, companyComp, recommendations) {
  const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  const priorityTopics = [
    ...skillGaps.weakSkills.slice(0, 3).map(s => ({ topic: s.skill, reason: s.evidence, moduleKey: s.recommendedModule, priority: 'High', evidenceBasis: s.evidenceBasis })),
    ...skillGaps.missingSkills.slice(0, 3).map(s => ({ topic: s.skill, reason: s.evidence, moduleKey: s.recommendedModule, priority: 'Medium', evidenceBasis: s.evidenceBasis }))
  ].slice(0, 5);

  const codingTasks = [];
  const codingMod = perf.moduleBreakdown.find(m => m.key === 'coding');
  if (perf.repeatedMistakes.some(r => r.moduleKey === 'coding')) {
    const rm = perf.repeatedMistakes.find(r => r.moduleKey === 'coding');
    codingTasks.push({ title: `Re-solve ${rm.topic}`, reason: rm.detail, actionView: 'coding' });
  }
  codingTasks.push({
    title: `Solve 2 ${perf.adaptiveLevels?.coding || 'Medium'} DSA challenges`,
    reason: codingMod?.score !== null ? `Measured coding score: ${codingMod.score}%. Focus on hidden edge cases & complexity.` : 'Run your first coding diagnostic in Python, Java, or C++.',
    actionView: 'coding'
  });

  const interviewTasks = [];
  const mockMod = perf.moduleBreakdown.find(m => m.key === 'mock');
  interviewTasks.push({
    title: `Complete 1 Voice Mock Interview (${perf.user?.targetRole || 'Target Role'})`,
    reason: mockMod?.score !== null ? `Current semantic mock evaluation avg: ${mockMod.score}%.` : 'No mock sessions evaluated yet — establish your verbal clarity baseline.',
    actionView: 'mock'
  });

  const resumeTasks = [];
  if (!perf.latestResume) {
    resumeTasks.push({ title: 'Upload Resume for ATS & JD Matching', reason: 'Resume module not evaluated yet.', actionView: 'resume' });
  } else if (perf.latestResume.missingSkills?.length > 0) {
    resumeTasks.push({ title: `Add project proof for ${perf.latestResume.missingSkills.slice(0, 2).join(', ')}`, reason: `Latest ATS ${perf.latestResume.score}/100 • Role match ${perf.latestResume.matchPercentage}%.`, actionView: 'resume' });
  }

  const weeklyPlan = days.map((day, idx) => {
    const activeRec = (recommendations || []).find(r => r.userStatus === 'active');
    if (idx === 0 && activeRec) {
      return { day, focus: activeRec.title, moduleKey: activeRec.targetView || activeRec.moduleKey, minutes: activeRec.estimatedMinutes || 30 };
    }
    if (idx === 0 || idx === 3) {
      const topWeak = skillGaps.weakSkills[0]?.skill || 'Quantitative & Logical Aptitude';
      return { day, focus: `Aptitude & Speed Drill (${topWeak})`, moduleKey: 'aptitude', minutes: 45 };
    }
    if (idx === 1 || idx === 4) {
      return { day, focus: codingTasks[0]?.title || 'Coding Practice Problems', moduleKey: 'coding', minutes: 60 };
    }
    if (idx === 2) {
      return { day, focus: skillGaps.missingSkills[0] ? `Close Skill Gap: ${skillGaps.missingSkills[0].skill}` : 'Technical Quiz Practice', moduleKey: 'technical', minutes: 45 };
    }
    if (idx === 5) {
      return { day, focus: companyComp ? `${companyComp.company.name} Pattern Mock & Resume Match` : interviewTasks[0].title, moduleKey: companyComp ? 'companies' : 'mock', minutes: 50 };
    }
    return { day, focus: 'Review Mistake Notebook & AI Coach Check-In', moduleKey: 'ai-coach', minutes: 35 };
  });

  return {
    dailyGoals: dailyPlan?.tasks || [],
    dailySummary: dailyPlan?.summary || { total: 0, completed: 0, pending: 0 },
    priorityTopics,
    codingTasks,
    interviewTasks,
    resumeTasks,
    weeklyPlan,
    roadmapSource: 'deterministic_adaptive'
  };
}

async function getUnifiedIntelligence(userId, options = {}) {
  const {
    companySlug = '',
    roleName = '',
    targetRoleOverride = '',
    customWeights = null,
    saveWeights = false,
    forceRefresh = false,
    includeCompanyComparison = true
  } = options;

  const userRow = await dbAsync.get('SELECT target_role, intelligence_weights_json FROM users WHERE id = ?', [userId]);
  const storedWeights = safeJsonParse(userRow?.intelligence_weights_json, null);
  const selectedTargetRole = String(targetRoleOverride || userRow?.target_role || 'Full Stack Developer');

  let activeWeights = storedWeights ? normalizeWeights(storedWeights) : { ...DEFAULT_WEIGHTS };
  if (customWeights) {
    activeWeights = normalizeWeights(customWeights);
    if (saveWeights) {
      await dbAsync.run('UPDATE users SET intelligence_weights_json = ? WHERE id = ?', [JSON.stringify(activeWeights), userId]);
    }
  }

  const isDefaultQuery = !companySlug && !roleName && !targetRoleOverride && !customWeights;
  if (isDefaultQuery && !forceRefresh) {
    const m = memCache.get(Number(userId));
    if (m && Date.now() - m.ts < CACHE_TTL_MS && (!includeCompanyComparison || m.data.companyComparison)) {
      if (!includeCompanyComparison) {
        return { ...m.data, companyComparison: null, companyComparisonLocked: true, cacheHit: 'memory' };
      }
      return { ...m.data, cacheHit: 'memory' };
    }

    const dbCache = await dbAsync.get(
      'SELECT snapshot_json, dirty, refreshed_at FROM placement_intelligence_cache WHERE user_id = ?',
      [userId]
    ).catch(() => null);

    if (dbCache && dbCache.dirty === 0 && dbCache.snapshot_json) {
      const parsed = safeJsonParse(dbCache.snapshot_json, null);
      if (parsed && (!includeCompanyComparison || parsed.companyComparison)) {
        memCache.set(Number(userId), { ts: Date.now(), data: parsed });
        if (!includeCompanyComparison) {
          return { ...parsed, companyComparison: null, companyComparisonLocked: true, cacheHit: 'sqlite', refreshedAt: dbCache.refreshed_at };
        }
        return { ...parsed, cacheHit: 'sqlite', refreshedAt: dbCache.refreshed_at };
      }
    }
  }

  const [perf, moduleSummary, ktOverview, dailyPlan, rawRecs, companyDirectory, inputs] = await Promise.all([
    analyzeStudentPerformance(userId),
    computeStudentModuleSummary(userId),
    getKnowledgeTracingOverview(userId),
    getOrCreateDailyStudyPlan(userId, 60, false),
    getCoachRecommendations(userId),
    listCompanies(userId, {}),
    collectGranularInputs(userId)
  ]);

  let companyProfile = null;
  if (includeCompanyComparison) {
    let targetSlug = companySlug;
    if (!targetSlug) {
      targetSlug = perf.companyPrep?.activeTargets?.[0]?.companySlug ||
        perf.companyPrep?.bookmarkedCompanies?.[0]?.slug ||
        companyDirectory[0]?.slug ||
        'tcs';
    }
    companyProfile = await getCompanyProfile(userId, targetSlug, roleName).catch(() => null);
  }

  const companyComparison = companyProfile
    ? {
        company: {
          slug: companyProfile.company.slug,
          name: companyProfile.company.name,
          industry: companyProfile.company.industry,
          disclaimerBanner: companyProfile.company.disclaimerBanner
        },
        selectedRole: companyProfile.selectedRole?.title || '',
        availableRoles: (companyProfile.company.roles || []).map(r => r.title),
        skillAlignmentPct: companyProfile.skillMatch?.matchPercentage || 0,
        matchedSkills: companyProfile.skillMatch?.matched || [],
        partialSkills: companyProfile.skillMatch?.partial || [],
        missingRequirements: (companyProfile.skillMatch?.missing || []).map(m => m.skill),
        practiceCompletion: {
          completedTopics: companyProfile.tracker?.completedTopicsCount || 0,
          totalTopics: companyProfile.tracker?.totalTopicsCount || 0,
          interviewReadiness: companyProfile.tracker?.interviewReadiness || 0,
          readinessLabel: companyProfile.tracker?.readinessLabel || 'Not Started',
          aptitudeAccuracy: companyProfile.tracker?.practiceAccuracy,
          codingPerformance: companyProfile.tracker?.codingPerformance,
          technicalAccuracy: companyProfile.tracker?.technicalAccuracy,
          mockAverage: companyProfile.tracker?.mockAverage
        },
        areasRequiringRevision: (perf.areasRequiringRevision || []).slice(0, 4),
        recommendedNextActions: (companyProfile.skillMatch?.missing || []).slice(0, 3).map(m => ({
          label: `Build ${m.skill}`,
          moduleKey: companyProfile.company.codingTopics.includes(m.skill) ? 'coding' : 'technical'
        }))
      }
    : null;

  const ktMatrix = ktOverview?.data?.masteryMatrix || [];
  const { performanceTrend, monthlyImprovement } = buildTrendsAndMonthly(inputs);
  const radarAxes = buildCanonicalSkillRadar(inputs, ktMatrix);
  const topicProfile = buildTopicProfile(inputs, ktMatrix);
  const { skillGaps, weaknessBreakdown } = buildSkillGapIntelligence(perf, ktMatrix, selectedTargetRole, companyProfile, moduleSummary);
  const readiness = buildReadinessBreakdown(moduleSummary, activeWeights, selectedTargetRole, inputs);
  const recBundle = decorateRecommendationsWithControls(rawRecs, inputs.recActions);
  const roadmap = buildAdaptiveIntelligenceRoadmap(perf, skillGaps, dailyPlan, companyProfile, recBundle.recommendations);

  const snapshot = {
    user: { ...perf.user, selectedTargetRole },
    hasActivity: perf.hasActivity,
    readiness,
    topicProfile,
    skillGaps,
    weaknessBreakdown,
    roadmap,
    recommendations: recBundle.recommendations.slice(0, 6),
    nextBestActivity: recBundle.nextBestActivity,
    controlsSummary: recBundle.controlsSummary,
    learningActivityHistory: (inputs.studyRows || []).slice(0, 12),
    companyComparison,
    companyComparisonLocked: !includeCompanyComparison,
    companyOptions: companyDirectory.map(c => ({
      slug: c.slug,
      name: c.name,
      roles: c.roles,
      isBookmarked: c.isBookmarked,
      skillMatchPercentage: c.skillMatchPercentage
    })),
    charts: {
      radarAxes,
      performanceTrend,
      weeklyImprovement: perf.weeklyTrends || [],
      monthlyImprovement,
      skillGapCounts: {
        strong: skillGaps.strongSkills.length,
        weak: skillGaps.weakSkills.length,
        missing: skillGaps.missingSkills.length,
        improving: skillGaps.improvingSkills.length,
        revision: skillGaps.revisionSkills.length
      }
    },
    generatedAt: new Date().toISOString()
  };

  if (isDefaultQuery && includeCompanyComparison) {
    memCache.set(Number(userId), { ts: Date.now(), data: snapshot });
    try {
      await dbAsync.run(
        `INSERT INTO placement_intelligence_cache (user_id, snapshot_json, weights_json, dirty, refreshed_at)
         VALUES (?, ?, ?, 0, CURRENT_TIMESTAMP)
         ON CONFLICT(user_id) DO UPDATE SET
           snapshot_json = excluded.snapshot_json,
           weights_json = excluded.weights_json,
           dirty = 0,
           refreshed_at = CURRENT_TIMESTAMP`,
        [userId, JSON.stringify(snapshot), JSON.stringify(activeWeights)]
      );
    } catch {
      // Cache persistence is non-fatal
    }
  }

  return { ...snapshot, cacheHit: 'recomputed' };
}

/**
 * Allows student to dismiss, mark complete, or restore a recommendation (strictly owner-scoped).
 */
async function recordRecommendationAction(userId, { recKey, action, title = '' }) {
  const cleanKey = String(recKey || '').trim().toLowerCase().slice(0, 80);
  if (!cleanKey) return null;

  if (action === 'restore') {
    await dbAsync.run('DELETE FROM intelligence_recommendation_actions WHERE user_id = ? AND rec_key = ?', [userId, cleanKey]);
  } else {
    const actionType = action === 'complete' ? 'completed' : 'dismissed';
    await dbAsync.run(
      `INSERT INTO intelligence_recommendation_actions (user_id, rec_key, action_type, title, updated_at)
       VALUES (?, ?, ?, ?, CURRENT_TIMESTAMP)
       ON CONFLICT(user_id, rec_key) DO UPDATE SET
         action_type = excluded.action_type,
         title = excluded.title,
         updated_at = CURRENT_TIMESTAMP`,
      [userId, cleanKey, actionType, String(title || '').slice(0, 140)]
    );
  }

  await invalidateIntelligenceCache(userId);
  return getUnifiedIntelligence(userId, { forceRefresh: true });
}

function callGeminiExplain(question, contextSummary) {
  return new Promise((resolve) => {
    const apiKey = (process.env.GEMINI_API_KEY || '').trim();
    if (!apiKey || apiKey === 'your_gemini_api_key_here' || apiKey.startsWith('AIzaSy_demo')) {
      return resolve(null);
    }

    const prompt = `
You are PrepSmart's AI Placement Intelligence Engine answering a student's question using ONLY their verified database metrics below. Clearly distinguish measured results from AI/semantic estimates and NEVER claim to predict actual hiring/placement success.

Student Telemetry Summary:
${JSON.stringify(contextSummary)}

Student Question: "${question}"

Return ONLY valid JSON:
{
  "headline": "concise direct answer headline",
  "answer": "clear, data-grounded 3-4 sentence explanation citing actual numbers and missing/weak skills",
  "evidencePoints": ["up to 3 concrete DB data points from telemetry"],
  "nextAction": { "label": "short CTA label", "targetView": "aptitude|coding|technical|mock|resume|companies|ai-coach" }
}
`.trim();

    const payload = JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: { responseMimeType: 'application/json', temperature: 0.2 }
    });
    const model = process.env.GEMINI_MODEL || 'gemini-2.0-flash';
    const req = https.request({
      hostname: 'generativelanguage.googleapis.com',
      path: `/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${apiKey}`,
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(payload) },
      timeout: 5500
    }, (res) => {
      let body = '';
      res.on('data', c => { body += c; });
      res.on('end', () => {
        if (res.statusCode !== 200) return resolve(null);
        try {
          const outer = JSON.parse(body);
          const raw = outer?.candidates?.[0]?.content?.parts?.[0]?.text || '';
          const parsed = JSON.parse(raw.replace(/```json/gi, '').replace(/```/g, '').trim());
          return resolve(parsed && typeof parsed.answer === 'string' ? parsed : null);
        } catch {
          return resolve(null);
        }
      });
    });
    req.on('error', () => resolve(null));
    req.on('timeout', () => { req.destroy(); resolve(null); });
    req.write(payload);
    req.end();
  });
}

async function explainIntelligenceQuery(userId, question, { companySlug = '', roleName = '', targetRole = '' } = {}) {
  const q = String(question || '').trim();
  if (!q) return null;

  const intel = await getUnifiedIntelligence(userId, { companySlug, roleName, targetRoleOverride: targetRole });
  const r = intel.readiness;
  const g = intel.skillGaps;
  const cc = intel.companyComparison;

  const compactTelemetry = {
    targetRole: r.targetRole,
    overallReadiness: r.overallReadiness,
    dataCompleteness: r.dataCompleteness,
    components: r.components.map(c => ({ label: c.label, score: c.score, attempts: c.attemptCount, source: c.dataSource })),
    weakSkills: g.weakSkills.slice(0, 4).map(s => ({ skill: s.skill, score: s.score, evidence: s.evidence })),
    missingSkills: g.missingSkills.slice(0, 4).map(s => s.skill),
    revisionSkills: g.revisionSkills.slice(0, 3).map(s => s.skill),
    companyComparison: cc
      ? { company: cc.company.name, role: cc.selectedRole, skillAlignmentPct: cc.skillAlignmentPct, missing: cc.missingRequirements.slice(0, 4), readiness: cc.practiceCompletion.interviewReadiness }
      : null,
    dailyPendingCount: intel.roadmap.dailySummary?.pending || 0
  };

  const geminiOut = await callGeminiExplain(q, compactTelemetry);
  if (geminiOut) {
    return {
      question: q,
      aiSource: 'gemini',
      ...geminiOut
    };
  }

  const low = q.toLowerCase();
  const attemptedComps = r.components.filter(c => c.score !== null);
  const lowestComp = [...attemptedComps].sort((a, b) => a.score - b.score)[0];

  if (!intel.hasActivity) {
    return {
      question: q,
      aiSource: 'fallback',
      headline: 'No recorded assessments yet (0% Readiness)',
      answer: `Your readiness score for ${r.targetRole} is 0% because you have 0 completed attempts across Aptitude, Coding, Technical, Mock Interview, and Resume Analyzer. Start with a quick Aptitude diagnostic or 1 Coding challenge to unlock deterministic skill metrics.`,
      evidencePoints: ['0 of 5 readiness pillars evaluated (no estimated placeholders)', `Target Role: ${r.targetRole}`],
      nextAction: { label: 'Start Aptitude Diagnostic', targetView: 'aptitude' }
    };
  }

  if (low.includes('why') && (low.includes('low') || low.includes('readiness') || low.includes('score'))) {
    return {
      question: q,
      aiSource: 'fallback',
      headline: `Readiness Score Breakdown: ${r.overallReadiness}% (${r.statusLabel})`,
      answer: `${r.calculationExplanation} ${lowestComp ? `Lowest pillar: ${lowestComp.label} (${lowestComp.score}%, source: ${lowestComp.dataSource === 'measured' ? 'Measured attempts' : 'Semantic AI estimate'}).` : ''} Note: this metric summarizes practice history and does not predict hiring outcomes.`,
      evidencePoints: [
        `Data completeness: ${r.dataCompleteness.attemptedModules}/5 modules (${r.dataCompleteness.completenessPct}%)`,
        ...r.areasToImprove.slice(0, 2)
      ],
      nextAction: lowestComp
        ? { label: `Boost ${lowestComp.label.split(' ')[0]}`, targetView: lowestComp.targetView }
        : { label: 'Practice Weak Area', targetView: 'aptitude' }
    };
  }

  if (low.includes('first') || (low.includes('which') && low.includes('skill'))) {
    const topWeak = g.weakSkills[0] || g.revisionSkills[0] || g.missingSkills[0];
    return {
      question: q,
      aiSource: 'fallback',
      headline: topWeak ? `Priority #1 Skill: ${topWeak.skill}` : 'Priority #1: Evaluate Remaining Modules',
      answer: topWeak
        ? `${topWeak.skill} should be improved first. Evidence (${topWeak.evidenceBasis === 'measured' ? 'Measured' : 'Semantic Estimate'}): ${topWeak.evidence}`
        : `No low-scoring skills recorded yet; evaluate remaining modules (${r.dataCompleteness.missingModules.join(', ') || 'all complete'}).`,
      evidencePoints: [
        ...(g.weakSkills.slice(0, 2).map(s => `${s.skill}: ${s.score}% (${s.evidence})`)),
        ...(g.missingSkills.slice(0, 1).map(s => `Missing: ${s.skill}`))
      ],
      nextAction: { label: `Practice ${topWeak?.skill || 'Core Skills'}`, targetView: topWeak?.recommendedModule || 'technical' }
    };
  }

  if (low.includes('company') || low.includes('prepared') || low.includes('role')) {
    if (cc) {
      return {
        question: q,
        aiSource: 'fallback',
        headline: `${cc.company.name} (${cc.selectedRole}): ${cc.skillAlignmentPct}% Skill Match`,
        answer: `For ${cc.company.name} — ${cc.selectedRole}, your verified skills match ${cc.skillAlignmentPct}% of public role requirements (${cc.practiceCompletion.completedTopics}/${cc.practiceCompletion.totalTopics} roadmap topics done). ${cc.missingRequirements.length > 0 ? `Close missing skills next: ${cc.missingRequirements.slice(0, 4).join(', ')}.` : 'All listed skills matched.'} PrepSmart does not predict hiring outcomes.`,
        evidencePoints: [
          `Skill Alignment: ${cc.skillAlignmentPct}%`,
          `Aptitude: ${cc.practiceCompletion.aptitudeAccuracy ?? 'Unattempted'}% | Coding: ${cc.practiceCompletion.codingPerformance ?? 'Unattempted'}%`,
          `Missing Role Requirements: ${cc.missingRequirements.slice(0, 3).join(', ') || 'None'}`
        ],
        nextAction: { label: `Open ${cc.company.name} Prep`, targetView: 'companies' }
      };
    }
  }

  if (low.includes('coding') || low.includes('dsa')) {
    const codComp = r.components.find(c => c.key === 'coding');
    const codPriority = intel.roadmap.codingTasks[0];
    return {
      question: q,
      aiSource: 'fallback',
      headline: `Coding Performance: ${codComp?.score !== null ? `${codComp.score}%` : 'Not Yet Tested'}`,
      answer: `${codComp?.score !== null ? `Measured coding status: ${codComp.extraDetail}.` : 'No coding submissions recorded yet.'} ${codPriority ? `Next step: ${codPriority.title} — ${codPriority.reason}` : ''}`,
      evidencePoints: [
        `Coding Submissions: ${codComp?.attemptCount || 0} (${codComp?.extraDetail || '0 attempts'})`,
        ...(g.revisionSkills.filter(s => s.recommendedModule === 'coding').slice(0, 2).map(s => `Revision needed: ${s.skill}`))
      ],
      nextAction: { label: 'Open Coding Mentor', targetView: 'coding' }
    };
  }

  const nextAct = intel.nextBestActivity || intel.roadmap.dailyGoals.find(t => t.status !== 'completed') || intel.roadmap.priorityTopics[0];
  return {
    question: q,
    aiSource: 'fallback',
    headline: nextAct ? `Today’s Top Priority: ${nextAct.title || nextAct.topic}` : `Today’s Goal: Build Readiness (${r.overallReadiness}%)`,
    answer: `${nextAct ? `Start with "${nextAct.title || nextAct.topic}" — ${nextAct.whyGenerated || nextAct.reason || 'highest impact on skill gaps'}.` : ''} Current readiness for ${r.targetRole} is ${r.overallReadiness}% across ${r.dataCompleteness.attemptedModules}/5 modules.`,
    evidencePoints: [
      `Daily Plan Progress: ${intel.roadmap.dailySummary.completed}/${intel.roadmap.dailySummary.total} completed`,
      ...(intel.roadmap.priorityTopics.slice(0, 2).map(p => `${p.priority} Priority: ${p.topic}`))
    ],
    nextAction: { label: 'Open Today’s Module', targetView: nextAct?.targetView || nextAct?.moduleKey || 'aptitude' }
  };
}

module.exports = {
  DEFAULT_WEIGHTS,
  normalizeWeights,
  invalidateIntelligenceCache,
  getUnifiedIntelligence,
  recordRecommendationAction,
  explainIntelligenceQuery
};
