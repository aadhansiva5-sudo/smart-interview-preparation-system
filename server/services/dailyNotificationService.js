const { dbAsync } = require('../db');
const { COMPLETED_MOCK_SQL } = require('./readinessService');

function isValidTimeZone(tz) {
  if (!tz || typeof tz !== 'string') return false;
  try {
    Intl.DateTimeFormat('en-US', { timeZone: tz.trim() });
    return true;
  } catch {
    return false;
  }
}

function normalizeTimeZone(tz) {
  return isValidTimeZone(tz) ? tz.trim() : 'UTC';
}

function isValidTimeHHMM(val) {
  return typeof val === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(val.trim());
}

/**
 * Computes YYYY-MM-DD, HH:MM, and UTC bounds [startMs, endMs) for a student's local calendar day.
 */
function getLocalDayContext(timezone = 'UTC', referenceDate = new Date()) {
  const safeTz = normalizeTimeZone(timezone);
  const dtf = new Intl.DateTimeFormat('en-CA', {
    timeZone: safeTz,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false
  });
  const parts = {};
  for (const p of dtf.formatToParts(referenceDate)) {
    if (p.type !== 'literal') parts[p.type] = p.value;
  }
  const hourNum = Number(parts.hour) === 24 ? 0 : Number(parts.hour);
  const hourStr = String(hourNum).padStart(2, '0');
  const reportDate = `${parts.year}-${parts.month}-${parts.day}`;
  const currentTime = `${hourStr}:${parts.minute}`;

  // Derive UTC offset for this instant in safeTz cleanly without DST bugs
  const asUtcMs = Date.UTC(
    Number(parts.year),
    Number(parts.month) - 1,
    Number(parts.day),
    hourNum,
    Number(parts.minute),
    Number(parts.second)
  );
  const tzOffsetMs = Math.round((asUtcMs - referenceDate.getTime()) / 60000) * 60000;
  const localMidnightAsUtc = Date.UTC(Number(parts.year), Number(parts.month) - 1, Number(parts.day), 0, 0, 0);
  const startMs = localMidnightAsUtc - tzOffsetMs;
  const endMs = startMs + 24 * 60 * 60 * 1000;

  return { timezone: safeTz, reportDate, currentTime, startMs, endMs };
}

function parseSqlUtcMs(raw) {
  if (!raw) return NaN;
  const s = String(raw).trim();
  if (/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}/.test(s)) {
    return Date.parse(s.replace(' ', 'T') + 'Z');
  }
  return Date.parse(s);
}

/**
 * Exact category mapping & motivational text matching requirements.
 */
function categorizeDailyPerformance(goalPercentage, totalSessionsCompleted) {
  const pct = Math.max(0, Math.min(100, Math.round(Number(goalPercentage) || 0)));
  if (!totalSessionsCompleted || totalSessionsCompleted <= 0) {
    return {
      key: 'no_practice',
      label: 'No Practice',
      badgeClass: 'badge-outline',
      title: 'Daily Check-In: Start Fresh Tomorrow',
      message:
        'We missed your practice activity today. Your placement goal needs consistent preparation. Start fresh tomorrow with a small, achievable target. Stay committed and take one step forward every day!'
    };
  }
  if (pct >= 80) {
    return {
      key: 'excellent',
      label: 'Excellent Performance',
      badgeClass: 'badge-success',
      title: `Excellent Progress Today (${pct}%)`,
      message:
        `Excellent work today! 🎉 You have completed ${pct}% of your daily preparation goal. Your consistency and dedication are helping you move closer to your placement goal. Keep up the great work and maintain this momentum tomorrow!`
    };
  }
  if (pct >= 40) {
    return {
      key: 'good',
      label: 'Good / Average Performance',
      badgeClass: 'badge-accent',
      title: `Good Effort Today (${pct}%)`,
      message:
        `Good effort today! 👍 You have completed ${pct}% of your daily preparation goal. You are making progress, but there is still room to improve. Try to practice a little more consistently tomorrow. Every small step brings you closer to your career goal!`
    };
  }
  return {
    key: 'needs_improvement',
    label: 'Needs Improvement',
    badgeClass: 'badge-warning',
    title: `Keep Building Momentum (${pct}%)`,
    message:
      "Today’s progress was below your preparation target. Don't get discouraged. Every day is a new opportunity to improve. Set a clear target for tomorrow, stay focused, and put in consistent effort. Remember, achieving your placement goal requires dedication and regular practice. You can improve!"
  };
}

function buildTomorrowTarget(metrics, categoryKey, goalTarget) {
  if (categoryKey === 'no_practice') {
    return 'Start with 1 short 5-question Aptitude quiz or 1 Easy Coding challenge (15 min) to rebuild momentum.';
  }
  if (metrics.codingCompleted === 0) {
    return `Solve 1 Coding challenge to completion and complete ${goalTarget} total sessions tomorrow.`;
  }
  if (metrics.aptitudeQuestionsAttempted === 0) {
    return `Attempt a timed 10-question Aptitude practice set and review weak concepts tomorrow.`;
  }
  if (metrics.interviewSessionsCompleted === 0) {
    return `Complete 1 Technical quiz or AI Mock Interview session tomorrow to balance interview readiness.`;
  }
  if (categoryKey === 'excellent') {
    return `Maintain your ${goalTarget}-session streak tomorrow and tackle 1 Medium/Hard problem in your target role.`;
  }
  return `Aim for ${goalTarget} completed sessions (${Math.min(100, metrics.goalPercentage + 25)}%+) across Aptitude, Coding, and Interview modules tomorrow.`;
}

async function ensureNotificationPreferences(userId) {
  await dbAsync.run(
    `INSERT OR IGNORE INTO notification_preferences
       (user_id, daily_reminders_enabled, practice_reminders, interview_reminders, progress_updates, browser_push_enabled, reminder_time, timezone, daily_goal_sessions)
     VALUES (?, 1, 1, 1, 1, 0, '20:00', 'UTC', 3)`,
    [userId]
  );
  const row = await dbAsync.get('SELECT * FROM notification_preferences WHERE user_id = ?', [userId]);
  return {
    dailyRemindersEnabled: Boolean(row?.daily_reminders_enabled),
    practiceReminders: Boolean(row?.practice_reminders),
    interviewReminders: Boolean(row?.interview_reminders),
    progressUpdates: Boolean(row?.progress_updates),
    browserPushEnabled: Boolean(row?.browser_push_enabled),
    reminderTime: row?.reminder_time || '20:00',
    timezone: normalizeTimeZone(row?.timezone || 'UTC'),
    dailyGoalSessions: Math.min(10, Math.max(1, Number(row?.daily_goal_sessions || 3)))
  };
}

async function updateNotificationPreferences(userId, payload = {}) {
  const current = await ensureNotificationPreferences(userId);
  const dailyRemindersEnabled = payload.dailyRemindersEnabled !== undefined ? (payload.dailyRemindersEnabled ? 1 : 0) : (current.dailyRemindersEnabled ? 1 : 0);
  const practiceReminders = payload.practiceReminders !== undefined ? (payload.practiceReminders ? 1 : 0) : (current.practiceReminders ? 1 : 0);
  const interviewReminders = payload.interviewReminders !== undefined ? (payload.interviewReminders ? 1 : 0) : (current.interviewReminders ? 1 : 0);
  const progressUpdates = payload.progressUpdates !== undefined ? (payload.progressUpdates ? 1 : 0) : (current.progressUpdates ? 1 : 0);
  const browserPushEnabled = payload.browserPushEnabled !== undefined ? (payload.browserPushEnabled ? 1 : 0) : (current.browserPushEnabled ? 1 : 0);

  let reminderTime = current.reminderTime;
  if (payload.reminderTime !== undefined) {
    if (!isValidTimeHHMM(payload.reminderTime)) {
      return { error: 'Reminder time must be in valid 24-hour HH:MM format.' };
    }
    reminderTime = payload.reminderTime.trim();
  }

  let timezone = current.timezone;
  if (payload.timezone !== undefined) {
    if (!isValidTimeZone(payload.timezone)) {
      return { error: 'Invalid IANA timezone specified.' };
    }
    timezone = payload.timezone.trim();
  }

  let dailyGoalSessions = current.dailyGoalSessions;
  if (payload.dailyGoalSessions !== undefined) {
    const parsedGoal = Number(payload.dailyGoalSessions);
    if (!Number.isInteger(parsedGoal) || parsedGoal < 1 || parsedGoal > 10) {
      return { error: 'Daily goal must be an integer between 1 and 10 sessions.' };
    }
    dailyGoalSessions = parsedGoal;
  }

  await dbAsync.run(
    `UPDATE notification_preferences
     SET daily_reminders_enabled = ?,
         practice_reminders = ?,
         interview_reminders = ?,
         progress_updates = ?,
         browser_push_enabled = ?,
         reminder_time = ?,
         timezone = ?,
         daily_goal_sessions = ?,
         updated_at = CURRENT_TIMESTAMP
     WHERE user_id = ?`,
    [
      dailyRemindersEnabled,
      practiceReminders,
      interviewReminders,
      progressUpdates,
      browserPushEnabled,
      reminderTime,
      timezone,
      dailyGoalSessions,
      userId
    ]
  );

  return { preferences: await ensureNotificationPreferences(userId) };
}

/**
 * Computes real verified daily progress directly from student database tables within the student's local day.
 */
async function computeDailyProgressReport(userId, { referenceDate = new Date(), timezoneOverride = null, goalTargetOverride = null } = {}) {
  const prefs = await ensureNotificationPreferences(userId);
  const tz = timezoneOverride && isValidTimeZone(timezoneOverride) ? timezoneOverride.trim() : prefs.timezone;
  const goalTarget = goalTargetOverride && Number(goalTargetOverride) >= 1
    ? Math.min(10, Math.round(Number(goalTargetOverride)))
    : prefs.dailyGoalSessions;

  const dayCtx = getLocalDayContext(tz, referenceDate);

  const [aptRows, codRows, techRows, mockRows] = await Promise.all([
    dbAsync.all(
      `SELECT id, total_questions, correct_answers, created_at
       FROM aptitude_attempts
       WHERE user_id = ? AND created_at >= datetime('now', '-3 days')`,
      [userId]
    ),
    dbAsync.all(
      `SELECT id, question_id, status, created_at
       FROM coding_attempts
       WHERE user_id = ? AND created_at >= datetime('now', '-3 days')`,
      [userId]
    ),
    dbAsync.all(
      `SELECT id, total_questions, correct_answers, created_at
       FROM technical_attempts
       WHERE user_id = ? AND created_at >= datetime('now', '-3 days')`,
      [userId]
    ),
    dbAsync.all(
      `SELECT id, duration_sec, created_at
       FROM mock_interviews
       WHERE user_id = ? AND ${COMPLETED_MOCK_SQL} AND created_at >= datetime('now', '-3 days')`,
      [userId]
    )
  ]);

  const inLocalDay = (row) => {
    const ms = parseSqlUtcMs(row.created_at);
    return Number.isFinite(ms) && ms >= dayCtx.startMs && ms < dayCtx.endMs;
  };

  const todayApt = aptRows.filter(inLocalDay);
  const todayCod = codRows.filter(inLocalDay);
  const todayTech = techRows.filter(inLocalDay);
  const todayMock = mockRows.filter(inLocalDay);

  const aptitudeAttempts = todayApt.length;
  const aptitudeQuestionsAttempted = todayApt.reduce((s, r) => s + Number(r.total_questions || 0), 0);
  const aptitudeCorrectAnswers = todayApt.reduce((s, r) => s + Number(r.correct_answers || 0), 0);

  const codingAttempted = todayCod.length;
  const solvedIds = new Set(todayCod.filter(r => r.status === 'Accepted').map(r => r.question_id));
  const codingCompleted = solvedIds.size;

  const technicalSessions = todayTech.length;
  const mockSessions = todayMock.length;
  const interviewSessionsCompleted = technicalSessions + mockSessions;

  // Compute real learning time in minutes based on recorded attempts/durations
  const aptMinutes = aptitudeQuestionsAttempted > 0 ? Math.max(5, Math.round(aptitudeQuestionsAttempted * 1.5)) : 0;
  const codMinutes = codingCompleted * 20 + Math.max(0, codingAttempted - todayCod.filter(r => r.status === 'Accepted').length) * 8;
  const techMinutes = technicalSessions * 12;
  const mockMinutes = todayMock.reduce((s, m) => s + (Number(m.duration_sec) > 0 ? Math.max(3, Math.round(Number(m.duration_sec) / 60)) : 20), 0);
  const learningTimeMinutes = aptMinutes + codMinutes + techMinutes + mockMinutes;

  const completedSessions = aptitudeAttempts + codingAttempted + interviewSessionsCompleted;
  const goalPercentage = completedSessions === 0
    ? 0
    : Math.min(100, Math.round((completedSessions / Math.max(1, goalTarget)) * 100));

  const categoryInfo = categorizeDailyPerformance(goalPercentage, completedSessions);
  const metrics = {
    aptitudeAttempts,
    aptitudeQuestionsAttempted,
    aptitudeCorrectAnswers,
    codingAttempted,
    codingCompleted,
    technicalSessions,
    mockSessions,
    interviewSessionsCompleted,
    completedSessions,
    learningTimeMinutes,
    goalPercentage
  };

  const tomorrowTarget = buildTomorrowTarget(metrics, categoryInfo.key, goalTarget);

  return {
    reportDate: dayCtx.reportDate,
    timezone: dayCtx.timezone,
    currentTime: dayCtx.currentTime,
    reminderTime: prefs.reminderTime,
    goalTarget,
    completedSessions,
    goalPercentage,
    category: categoryInfo.key,
    categoryLabel: categoryInfo.label,
    badgeClass: categoryInfo.badgeClass,
    title: categoryInfo.title,
    message: categoryInfo.message,
    tomorrowTarget,
    metrics
  };
}

/**
 * Evaluates whether the student's scheduled daily notification is due (or force-checked at configured time),
 * strictly enforcing preferences and UNIQUE(user_id, report_date) duplicate prevention.
 */
async function evaluateAndDispatchDueNotification(userId, { referenceDate = new Date(), bypassTimeCheck = false } = {}) {
  const prefs = await ensureNotificationPreferences(userId);
  if (!prefs.dailyRemindersEnabled) {
    return { dispatchedNow: false, skippedReason: 'reminders_disabled', notification: null };
  }

  const report = await computeDailyProgressReport(userId, { referenceDate });
  if (!bypassTimeCheck && report.currentTime < prefs.reminderTime) {
    return { dispatchedNow: false, skippedReason: 'before_scheduled_time', notification: null, report };
  }

  // Idempotent insert guaranteed by UNIQUE(user_id, report_date)
  const ins = await dbAsync.run(
    `INSERT OR IGNORE INTO daily_notifications
       (user_id, report_date, goal_target, completed_sessions, goal_percentage, category, title, message, metrics_json, tomorrow_target, is_read)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0)`,
    [
      userId,
      report.reportDate,
      report.goalTarget,
      report.completedSessions,
      report.goalPercentage,
      report.category,
      report.title,
      report.message,
      JSON.stringify(report.metrics),
      report.tomorrowTarget
    ]
  );

  if (!ins || ins.changes === 0) {
    return { dispatchedNow: false, skippedReason: 'already_sent_today', notification: null, report };
  }

  const row = await dbAsync.get('SELECT * FROM daily_notifications WHERE id = ?', [ins.id]);
  return {
    dispatchedNow: true,
    notification: formatNotificationRow(row),
    report
  };
}

function formatNotificationRow(r) {
  if (!r) return null;
  let metrics = {};
  try { metrics = JSON.parse(r.metrics_json || '{}'); } catch {}
  const catInfo = categorizeDailyPerformance(r.goal_percentage, r.completed_sessions);
  return {
    id: r.id,
    reportDate: r.report_date,
    goalTarget: r.goal_target,
    completedSessions: r.completed_sessions,
    goalPercentage: r.goal_percentage,
    category: r.category,
    categoryLabel: catInfo.label,
    badgeClass: catInfo.badgeClass,
    title: r.title,
    message: r.message,
    tomorrowTarget: r.tomorrow_target,
    metrics,
    isRead: Boolean(r.is_read),
    createdAt: r.created_at
  };
}

async function listUserNotifications(userId, limit = 20) {
  const rows = await dbAsync.all(
    'SELECT * FROM daily_notifications WHERE user_id = ? ORDER BY report_date DESC, id DESC LIMIT ?',
    [userId, limit]
  );
  const unreadRow = await dbAsync.get(
    'SELECT COUNT(*) AS c FROM daily_notifications WHERE user_id = ? AND is_read = 0',
    [userId]
  );
  return {
    notifications: rows.map(formatNotificationRow),
    unreadCount: Number(unreadRow?.c || 0)
  };
}

async function markNotificationRead(userId, notifId) {
  const res = await dbAsync.run(
    'UPDATE daily_notifications SET is_read = 1 WHERE id = ? AND user_id = ?',
    [notifId, userId]
  );
  return res.changes > 0;
}

async function markAllNotificationsRead(userId) {
  const res = await dbAsync.run(
    'UPDATE daily_notifications SET is_read = 1 WHERE user_id = ? AND is_read = 0',
    [userId]
  );
  return res.changes || 0;
}

/**
 * Lightweight background check every 60s across opted-in users so due reminders persist even between clicks.
 */
function startDailyNotificationScheduler() {
  const tick = async () => {
    try {
      const users = await dbAsync.all('SELECT user_id FROM notification_preferences WHERE daily_reminders_enabled = 1');
      for (const u of users) {
        await evaluateAndDispatchDueNotification(u.user_id).catch(() => {});
      }
    } catch {}
  };
  const timer = setInterval(tick, 60 * 1000);
  if (typeof timer.unref === 'function') timer.unref();
  return timer;
}

module.exports = {
  isValidTimeZone,
  normalizeTimeZone,
  isValidTimeHHMM,
  getLocalDayContext,
  categorizeDailyPerformance,
  ensureNotificationPreferences,
  updateNotificationPreferences,
  computeDailyProgressReport,
  evaluateAndDispatchDueNotification,
  listUserNotifications,
  markNotificationRead,
  markAllNotificationsRead,
  startDailyNotificationScheduler
};
