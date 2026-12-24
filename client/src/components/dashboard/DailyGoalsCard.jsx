import React, { useMemo } from 'react';
import { CheckCircle2, Circle, Flame, Target } from 'lucide-react';
import { getLocalDayKey, parseActivityDate } from './WeeklyActivityChart';

export default function DailyGoalsCard({
  events = [],
  dailyTarget = 3,
  onChangeTarget,
  dailyReport = null
}) {
  const { doneCount, pct, hasAptToday, hasCodingToday, hasInterviewToday } = useMemo(() => {
    const todayKey = getLocalDayKey(new Date());
    const todayEvents = events.filter((ev) => {
      const dt = parseActivityDate(ev.createdAt);
      return dt ? getLocalDayKey(dt) === todayKey : false;
    });

    const done = todayEvents.length;
    const progressPct = Math.min(100, Math.round((done / Math.max(1, dailyTarget)) * 100));

    return {
      doneCount: done,
      pct: progressPct,
      hasAptToday: todayEvents.some((e) => e.type === 'aptitude'),
      hasCodingToday: todayEvents.some((e) => e.type === 'coding'),
      hasInterviewToday: todayEvents.some((e) => e.type === 'technical' || e.type === 'mock')
    };
  }, [events, dailyTarget]);

  const checklist = [
    { key: 'aptitude', label: 'Complete 1 Aptitude practice test', done: hasAptToday },
    { key: 'coding', label: 'Solve or attempt 1 Coding problem', done: hasCodingToday },
    { key: 'interview', label: 'Attempt 1 Technical or Mock interview', done: hasInterviewToday }
  ];

  return (
    <div className="ps-card ps-panel" id="react-daily-goals-card">
      <div className="ps-panel-header">
        <div>
          <h3 className="ps-panel-title">Daily Study Goals</h3>
          <p className="ps-panel-sub">Consistent practice builds readiness</p>
        </div>
        <select
          aria-label="Daily study goal target"
          className="ps-compact-select"
          value={dailyTarget}
          onChange={(e) => onChangeTarget?.(Number(e.target.value))}
          id="react-daily-goal-select"
        >
          <option value={2}>2 / day</option>
          <option value={3}>3 / day</option>
          <option value={5}>5 / day</option>
          <option value={8}>8 / day</option>
        </select>
      </div>

      <div className="ps-goal-progress-row">
        <span style={{ fontSize: '0.88rem', color: 'var(--text-secondary)' }}>
          <strong id="react-daily-goal-count">{doneCount}</strong> / {dailyTarget} sessions today
        </span>
        <span className="ps-badge badge-info" id="react-daily-goal-pct">
          {pct}%
        </span>
      </div>

      <div className="ps-progress-track">
        <div className="ps-progress-fill" style={{ width: `${pct}%` }} />
      </div>

      <ul className="ps-goal-checklist">
        {checklist.map((item) => (
          <li key={item.key} className={`ps-goal-item ${item.done ? 'completed' : ''}`}>
            {item.done ? (
              <CheckCircle2 size={16} style={{ color: 'var(--success)', flexShrink: 0 }} />
            ) : (
              <Circle size={16} style={{ color: 'var(--text-muted)', flexShrink: 0 }} />
            )}
            <span>{item.label}</span>
          </li>
        ))}
      </ul>

      {dailyReport && (
        <div className="ps-daily-feedback-box" id="react-daily-feedback-banner">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', marginBottom: '0.35rem', fontWeight: 600, fontSize: '0.84rem' }}>
            {dailyReport.goalPercentage >= 80 ? (
              <Flame size={15} style={{ color: 'var(--success)' }} />
            ) : (
              <Target size={15} style={{ color: 'var(--accent-text)' }} />
            )}
            <span>{dailyReport.title || 'Daily Progress Summary'}</span>
          </div>
          <p style={{ margin: 0, fontSize: '0.82rem', color: 'var(--text-secondary)', lineHeight: 1.45 }}>
            {dailyReport.message}
          </p>
        </div>
      )}
    </div>
  );
}
