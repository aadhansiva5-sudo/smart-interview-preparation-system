const { dbAsync } = require('../db');

const ACHIEVEMENT_CATALOG = [
  // Coding Achievements
  { key: 'first-accepted-code', title: 'First Code Solved', category: 'Coding', description: 'Pass all test cases for your first coding problem.', icon: 'code-2' },
  { key: 'coding-triple', title: 'Algorithm Trio', category: 'Coding', description: 'Solve 3 distinct coding problems cleanly.', icon: 'cpu' },
  { key: 'coding-polyglot', title: 'Multi-Language Coder', category: 'Coding', description: 'Submit accepted solutions in 2 or more programming languages.', icon: 'terminal' },
  // Aptitude Achievements
  { key: 'first-aptitude-quiz', title: 'Aptitude Starter', category: 'Aptitude', description: 'Complete your first verified aptitude quiz with at least one correct answer.', icon: 'brain' },
  { key: 'aptitude-sharpshooter', title: 'Aptitude Sharpshooter', category: 'Aptitude', description: 'Score 80% or higher in an Aptitude assessment.', icon: 'target' },
  // Interview Badges
  { key: 'first-technical-quiz', title: 'CS Core Challenger', category: 'Interview', description: 'Complete a Technical Interview quiz with verified answers.', icon: 'file-check' },
  { key: 'first-mock-interview', title: 'Mock Interview Graduate', category: 'Interview', description: 'Complete an end-to-end AI Mock Interview session.', icon: 'bot' },
  { key: 'voice-communicator', title: 'Voice Interview Pro', category: 'Interview', description: 'Score 70% or higher in a Voice Mock Interview.', icon: 'mic' },
  // Personal Milestones
  { key: 'resume-analyzed', title: 'ATS Ready', category: 'Milestone', description: 'Analyze your PDF or DOCX resume for ATS & role matching.', icon: 'file-search' },
  { key: 'streak-3-days', title: '3-Day Streak', category: 'Milestone', description: 'Maintain verified daily learning activity for 3 consecutive days.', icon: 'flame' },
  { key: 'streak-7-days', title: '7-Day Momentum', category: 'Milestone', description: 'Complete verified activities 7 days in a row.', icon: 'zap' },
  { key: 'xp-250', title: '250 XP Milestone', category: 'Milestone', description: 'Earn 250 verified reward points across PrepSmart.', icon: 'award' },
  { key: 'xp-500', title: 'Placement Achiever', category: 'Milestone', description: 'Reach 500 verified XP through consistent practice.', icon: 'trophy' }
];

function getTodayDateStr() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getYesterdayDateStr() {
  const now = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getIsoWeekKey() {
  const date = new Date();
  const tmp = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const dayNum = tmp.getUTCDay() || 7;
  tmp.setUTCDate(tmp.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(tmp.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((tmp - yearStart) / 86400000 + 1) / 7);
  return `${tmp.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
}

async function ensureGamificationRow(userId) {
  await dbAsync.run(
    `INSERT OR IGNORE INTO student_gamification (user_id, total_xp, current_streak, longest_streak, last_activity_date)
     VALUES (?, 0, 0, 0, '')`,
    [userId]
  );
  return dbAsync.get('SELECT * FROM student_gamification WHERE user_id = ?', [userId]);
}

/**
 * Atomic idempotent XP grant using UNIQUE(user_id, event_key).
 * Duplicate calls for the same event_key grant 0 additional XP.
 */
async function grantUniqueXp(userId, { eventKey, sourceModule, refId = '', xpAmount, description = '' }) {
  const amount = Math.max(0, Math.round(Number(xpAmount) || 0));
  if (!userId || !eventKey || amount <= 0) return 0;

  await ensureGamificationRow(userId);
  const ins = await dbAsync.run(
    `INSERT OR IGNORE INTO gamification_xp_ledger (user_id, event_key, source_module, ref_id, xp_amount, description)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [userId, String(eventKey).slice(0, 120), sourceModule, String(refId), amount, description]
  );

  if (ins && ins.changes > 0) {
    await dbAsync.run(
      'UPDATE student_gamification SET total_xp = total_xp + ?, updated_at = CURRENT_TIMESTAMP WHERE user_id = ?',
      [amount, userId]
    );
    return amount;
  }
  return 0;
}

async function unlockAchievement(userId, badgeKey) {
  const meta = ACHIEVEMENT_CATALOG.find(a => a.key === badgeKey);
  if (!meta) return null;

  const ins = await dbAsync.run(
    `INSERT OR IGNORE INTO student_achievements (user_id, badge_key, title, category, description, icon)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [userId, meta.key, meta.title, meta.category, meta.description, meta.icon]
  );
  if (ins && ins.changes > 0) {
    return meta;
  }
  return null;
}

async function touchDailyStreak(userId) {
  const row = await ensureGamificationRow(userId);
  const today = getTodayDateStr();
  const yesterday = getYesterdayDateStr();

  if (row.last_activity_date === today) {
    return { currentStreak: row.current_streak, longestStreak: row.longest_streak, bonusXp: 0 };
  }

  const nextStreak = row.last_activity_date === yesterday ? (row.current_streak || 0) + 1 : 1;
  const nextLongest = Math.max(row.longest_streak || 0, nextStreak);
  await dbAsync.run(
    `UPDATE student_gamification
     SET current_streak = ?, longest_streak = ?, last_activity_date = ?, updated_at = CURRENT_TIMESTAMP
     WHERE user_id = ?`,
    [nextStreak, nextLongest, today, userId]
  );

  const bonusXp = await grantUniqueXp(userId, {
    eventKey: `streak-day-${today}`,
    sourceModule: 'streak',
    refId: today,
    xpAmount: 10,
    description: `Daily learning streak (${nextStreak} day${nextStreak > 1 ? 's' : ''})`
  });

  return { currentStreak: nextStreak, longestStreak: nextLongest, bonusXp };
}

/**
 * Evaluates weekly challenge progress strictly from verified DB attempts during the past 7 days
 * and awards unique per-week XP when targets complete.
 */
async function evaluateWeeklyChallenges(userId) {
  const weekKey = getIsoWeekKey();
  const [aptCnt, codCnt, mockCnt, techCnt, claimedRows] = await Promise.all([
    dbAsync.get(
      `SELECT COUNT(*) AS c FROM aptitude_attempts
       WHERE user_id = ? AND percentage >= 60 AND created_at >= datetime('now', '-7 days')`,
      [userId]
    ),
    dbAsync.get(
      `SELECT COUNT(DISTINCT question_id) AS c FROM coding_attempts
       WHERE user_id = ? AND status = 'Accepted' AND created_at >= datetime('now', '-7 days')`,
      [userId]
    ),
    dbAsync.get(
      `SELECT COUNT(*) AS c FROM mock_interviews
       WHERE user_id = ? AND final_score > 0 AND created_at >= datetime('now', '-7 days')`,
      [userId]
    ),
    dbAsync.get(
      `SELECT COUNT(*) AS c FROM technical_attempts
       WHERE user_id = ? AND correct_answers >= 1 AND created_at >= datetime('now', '-7 days')`,
      [userId]
    ),
    dbAsync.all(
      'SELECT event_key FROM gamification_xp_ledger WHERE user_id = ? AND source_module = ?',
      [userId, 'weekly_challenge']
    )
  ]);

  const defs = [
    {
      key: 'wk-aptitude-sprint',
      title: 'Aptitude Sprint',
      description: 'Complete 2 Aptitude quizzes with 60%+ accuracy this week',
      target: 2,
      progress: Number(aptCnt?.c || 0),
      xpReward: 40,
      targetView: 'aptitude'
    },
    {
      key: 'wk-algorithm-builder',
      title: 'Algorithm Builder',
      description: 'Solve 2 distinct coding problems with Accepted verdict this week',
      target: 2,
      progress: Number(codCnt?.c || 0),
      xpReward: 60,
      targetView: 'coding'
    },
    {
      key: 'wk-mock-communicator',
      title: 'Interview Ready',
      description: 'Complete 1 full AI Mock Interview session this week',
      target: 1,
      progress: Number(mockCnt?.c || 0),
      xpReward: 50,
      targetView: 'mock'
    },
    {
      key: 'wk-tech-core',
      title: 'Technical Core Drill',
      description: 'Complete 2 Technical quizzes with verified answers this week',
      target: 2,
      progress: Number(techCnt?.c || 0),
      xpReward: 40,
      targetView: 'technical'
    }
  ];

  const claimedSet = new Set((claimedRows || []).map(r => r.event_key));
  const newlyCompleted = [];
  let bonusXp = 0;

  for (const ch of defs) {
    const evKey = `${weekKey}-${ch.key}`;
    ch.completed = ch.progress >= ch.target;
    ch.progressCapped = Math.min(ch.target, ch.progress);
    if (ch.completed && !claimedSet.has(evKey)) {
      const gained = await grantUniqueXp(userId, {
        eventKey: evKey,
        sourceModule: 'weekly_challenge',
        refId: weekKey,
        xpAmount: ch.xpReward,
        description: `Completed Weekly Challenge: ${ch.title}`
      });
      if (gained > 0) {
        bonusXp += gained;
        newlyCompleted.push(ch.title);
      }
    }
  }

  return { weekKey, challenges: defs, bonusXp, newlyCompleted };
}

/**
 * Checks all Coding, Aptitude, Interview, Streak, and XP milestones and unlocks newly qualified badges.
 */
async function evaluateAndUnlockBadges(userId) {
  const [gRow, codSolvedRow, codLangRows, aptBestRow, aptCntRow, techCntRow, mockBestRow, voiceRow, resRow] = await Promise.all([
    ensureGamificationRow(userId),
    dbAsync.get(`SELECT COUNT(DISTINCT question_id) AS c FROM coding_attempts WHERE user_id = ? AND status = 'Accepted'`, [userId]),
    dbAsync.get(`SELECT COUNT(DISTINCT language) AS c FROM coding_attempts WHERE user_id = ? AND status = 'Accepted'`, [userId]),
    dbAsync.get(`SELECT MAX(percentage) AS maxPct FROM aptitude_attempts WHERE user_id = ?`, [userId]),
    dbAsync.get(`SELECT COUNT(*) AS c FROM aptitude_attempts WHERE user_id = ? AND correct_answers >= 1`, [userId]),
    dbAsync.get(`SELECT COUNT(*) AS c FROM technical_attempts WHERE user_id = ? AND correct_answers >= 1`, [userId]),
    dbAsync.get(`SELECT COUNT(*) AS c FROM mock_interviews WHERE user_id = ? AND final_score > 0`, [userId]),
    dbAsync.get(`SELECT MAX(final_score) AS best FROM mock_interviews WHERE user_id = ? AND interview_mode = 'voice'`, [userId]),
    dbAsync.get(`SELECT COUNT(*) AS c FROM resume_analyses WHERE user_id = ?`, [userId])
  ]);

  const toCheck = [];
  if (Number(codSolvedRow?.c || 0) >= 1) toCheck.push('first-accepted-code');
  if (Number(codSolvedRow?.c || 0) >= 3) toCheck.push('coding-triple');
  if (Number(codLangRows?.c || 0) >= 2) toCheck.push('coding-polyglot');
  if (Number(aptCntRow?.c || 0) >= 1) toCheck.push('first-aptitude-quiz');
  if (Number(aptBestRow?.maxPct || 0) >= 80) toCheck.push('aptitude-sharpshooter');
  if (Number(techCntRow?.c || 0) >= 1) toCheck.push('first-technical-quiz');
  if (Number(mockBestRow?.c || 0) >= 1) toCheck.push('first-mock-interview');
  if (Number(voiceRow?.best || 0) >= 70) toCheck.push('voice-communicator');
  if (Number(resRow?.c || 0) >= 1) toCheck.push('resume-analyzed');
  if (Number(gRow?.longest_streak || 0) >= 3) toCheck.push('streak-3-days');
  if (Number(gRow?.longest_streak || 0) >= 7) toCheck.push('streak-7-days');
  if (Number(gRow?.total_xp || 0) >= 250) toCheck.push('xp-250');
  if (Number(gRow?.total_xp || 0) >= 500) toCheck.push('xp-500');

  const newlyUnlocked = [];
  for (const key of toCheck) {
    const unlocked = await unlockAchievement(userId, key);
    if (unlocked) newlyUnlocked.push(unlocked);
  }
  return newlyUnlocked;
}

/**
 * Primary server-only entry point invoked after a verified learning activity completes.
 * Never rewards empty, unverified, or duplicate events.
 */
async function processVerifiedActivityReward(userId, { module, refId = '', isValid = false, scorePct = 0, meta = {} }) {
  if (!userId || !isValid) {
    return { xpAwarded: 0, newlyUnlocked: [], streak: null };
  }

  let eventKey = '';
  let baseXp = 0;
  let desc = '';

  if (module === 'aptitude') {
    eventKey = `aptitude-attempt-${refId}`;
    baseXp = scorePct >= 80 ? 40 : 25;
    desc = `Completed Aptitude quiz (${scorePct}%)`;
  } else if (module === 'coding') {
    // Only first Accepted submission per coding problem receives points
    eventKey = `coding-solve-${refId}`;
    baseXp = 50;
    desc = `Solved Coding challenge (#${refId} Accepted)`;
  } else if (module === 'technical') {
    eventKey = `technical-attempt-${refId}`;
    baseXp = scorePct >= 80 ? 40 : 25;
    desc = `Completed Technical quiz (${scorePct}%)`;
  } else if (module === 'mock') {
    eventKey = `mock-attempt-${refId}`;
    baseXp = scorePct >= 75 ? 60 : 40;
    desc = `Completed AI Mock Interview (${scorePct}%)`;
  } else if (module === 'resume') {
    // Capped at once per calendar day to avoid repeated upload farming
    const today = getTodayDateStr();
    eventKey = `resume-daily-${today}`;
    baseXp = 30;
    desc = `Analyzed resume for ATS & Role Fit`;
  } else if (module === 'company_mock') {
    eventKey = `company-mock-${refId}`;
    baseXp = scorePct >= 75 ? 45 : 35;
    desc = `Completed Company Pattern Mock (${scorePct}%)`;
  } else {
    return { xpAwarded: 0, newlyUnlocked: [], streak: null };
  }

  const activityXp = await grantUniqueXp(userId, {
    eventKey,
    sourceModule: module,
    refId: String(refId),
    xpAmount: baseXp,
    description: desc
  });

  const streakInfo = await touchDailyStreak(userId);
  const wkInfo = await evaluateWeeklyChallenges(userId);
  const newlyUnlocked = await evaluateAndUnlockBadges(userId);
  const profile = await ensureGamificationRow(userId);

  return {
    xpAwarded: activityXp + (streakInfo.bonusXp || 0) + (wkInfo.bonusXp || 0),
    totalXp: profile.total_xp,
    streak: streakInfo,
    weeklyChallengesCompleted: wkInfo.newlyCompleted,
    newlyUnlocked
  };
}

/**
 * Privacy-safe Weekly Leaderboard (exposes ONLY display name, avatar color, target role, XP, streak & badge count).
 */
async function getWeeklyLeaderboard(currentUserId, limit = 15) {
  const rows = await dbAsync.all(
    `SELECT u.id AS uid,
            u.name AS displayName,
            u.avatar_color AS avatarColor,
            u.target_role AS targetRole,
            COALESCE(sg.total_xp, 0) AS totalXp,
            COALESCE(sg.current_streak, 0) AS currentStreak,
            COALESCE((SELECT SUM(l.xp_amount) FROM gamification_xp_ledger l WHERE l.user_id = u.id AND l.created_at >= datetime('now', '-7 days')), 0) AS weeklyXp,
            COALESCE((SELECT COUNT(*) FROM student_achievements sa WHERE sa.user_id = u.id), 0) AS badgeCount
     FROM users u
     LEFT JOIN student_gamification sg ON sg.user_id = u.id
     ORDER BY weeklyXp DESC, totalXp DESC, badgeCount DESC, u.id ASC
     LIMIT ?`,
    [limit]
  );

  return rows.map((r, idx) => ({
    rank: idx + 1,
    displayName: r.displayName || 'Student',
    avatarColor: r.avatarColor || 'blue',
    targetRole: r.targetRole || 'Full Stack Developer',
    weeklyXp: Number(r.weeklyXp || 0),
    totalXp: Number(r.totalXp || 0),
    currentStreak: Number(r.currentStreak || 0),
    badgeCount: Number(r.badgeCount || 0),
    isCurrentUser: Number(r.uid) === Number(currentUserId)
  }));
}

async function getGamificationOverview(userId) {
  const profile = await ensureGamificationRow(userId);
  const wk = await evaluateWeeklyChallenges(userId);
  const [achievements, recentXp, leaderboard] = await Promise.all([
    dbAsync.all('SELECT badge_key, title, category, description, icon, unlocked_at FROM student_achievements WHERE user_id = ? ORDER BY unlocked_at DESC', [userId]),
    dbAsync.all('SELECT source_module, xp_amount, description, created_at FROM gamification_xp_ledger WHERE user_id = ? ORDER BY created_at DESC LIMIT 12', [userId]),
    getWeeklyLeaderboard(userId, 15)
  ]);

  const unlockedSet = new Set(achievements.map(a => a.badge_key));
  const badges = ACHIEVEMENT_CATALOG.map(cat => {
    const u = achievements.find(a => a.badge_key === cat.key);
    return {
      ...cat,
      unlocked: unlockedSet.has(cat.key),
      unlockedAt: u ? u.unlocked_at : null
    };
  });

  const level = Math.floor(Math.sqrt(Math.max(0, profile.total_xp) / 25)) + 1;
  const currentLevelMinXp = Math.pow(level - 1, 2) * 25;
  const nextLevelXp = Math.pow(level, 2) * 25;
  const levelProgressPct = Math.min(100, Math.round(((profile.total_xp - currentLevelMinXp) / Math.max(1, nextLevelXp - currentLevelMinXp)) * 100));

  const myRankEntry = leaderboard.find(l => l.isCurrentUser);

  return {
    totalXp: profile.total_xp || 0,
    level,
    nextLevelXp,
    levelProgressPct,
    currentStreak: profile.current_streak || 0,
    longestStreak: profile.longest_streak || 0,
    lastActivityDate: profile.last_activity_date || '',
    unlockedCount: unlockedSet.size,
    totalBadgesCount: ACHIEVEMENT_CATALOG.length,
    badges,
    weeklyChallenges: wk.challenges,
    weekKey: wk.weekKey,
    recentXp,
    leaderboard,
    myWeeklyRank: myRankEntry ? myRankEntry.rank : null,
    myWeeklyXp: myRankEntry ? myRankEntry.weeklyXp : 0
  };
}

module.exports = {
  ACHIEVEMENT_CATALOG,
  processVerifiedActivityReward,
  getGamificationOverview,
  getWeeklyLeaderboard,
  unlockAchievement
};
