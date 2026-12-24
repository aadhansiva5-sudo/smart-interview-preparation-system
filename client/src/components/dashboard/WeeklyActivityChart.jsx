import React, { useMemo, useState } from 'react';
import { CalendarDays, Check } from 'lucide-react';

export function parseActivityDate(createdAt) {
  if (!createdAt) return null;
  const isoLike = String(createdAt).includes('T')
    ? String(createdAt)
    : `${String(createdAt).replace(' ', 'T')}Z`;
  const dt = new Date(isoLike);
  return Number.isNaN(dt.getTime()) ? null : dt;
}

export function getLocalDayKey(dateObj) {
  const y = dateObj.getFullYear();
  const m = String(dateObj.getMonth() + 1).padStart(2, '0');
  const d = String(dateObj.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

const WEEK_LABELS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export default function WeeklyActivityChart({ events = [] }) {
  const [selectedDay, setSelectedDay] = useState(null);

  const { days, totalWeek, activeDaysCount, maxCount } = useMemo(() => {
    const now = new Date();
    const todayKey = getLocalDayKey(now);
    const mondayOffset = (now.getDay() + 6) % 7; // Mon=0 ... Sun=6
    const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - mondayOffset);

    const list = WEEK_LABELS.map((label, idx) => {
      const d = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + idx);
      const key = getLocalDayKey(d);
      return {
        key,
        label,
        dateNum: d.getDate(),
        isToday: key === todayKey,
        count: 0
      };
    });

    events.forEach((ev) => {
      const dt = parseActivityDate(ev.createdAt);
      if (!dt) return;
      const bucket = list.find((item) => item.key === getLocalDayKey(dt));
      if (bucket) bucket.count += 1;
    });

    const total = list.reduce((sum, item) => sum + item.count, 0);
    const activeDays = list.filter((d) => d.count > 0).length;
    const maxVal = Math.max(3, ...list.map((d) => d.count));
    return { days: list, totalWeek: total, activeDaysCount: activeDays, maxCount: maxVal };
  }, [events]);

  const svgW = 350;
  const svgH = 128;
  const padL = 22;
  const padT = 12;
  const padB = 22;
  const plotH = svgH - padT - padB;
  const colW = (svgW - padL - 8) / 7;
  const barW = 24;

  return (
    <div className="ps-card ps-panel" id="react-weekly-chart-card">
      <div className="ps-panel-header" style={{ marginBottom: '0.85rem' }}>
        <div>
          <h3 className="ps-panel-title">Weekly Activity</h3>
          <p className="ps-panel-sub">Monday – Sunday • {activeDaysCount}/7 active days</p>
        </div>
        <span className="ps-badge badge-info" id="react-weekly-total-badge">
          {totalWeek} {totalWeek === 1 ? 'session' : 'sessions'}
        </span>
      </div>

      {/* Compact Monday–Sunday Day Pill Strip */}
      <div className="ps-week-strip" role="list" aria-label="Monday to Sunday practice status">
        {days.map((d) => {
          const completed = d.count > 0;
          return (
            <button
              key={d.key}
              type="button"
              role="listitem"
              onClick={() => setSelectedDay(d)}
              className={`ps-week-day-pill ${completed ? 'is-completed' : ''} ${d.isToday ? 'is-today' : ''}`}
              title={`${d.label} (${d.dateNum}): ${d.count} session(s)`}
            >
              <span className="ps-week-day-name">{d.label}</span>
              <span className="ps-week-day-dot">
                {completed ? <Check size={12} strokeWidth={3} /> : d.dateNum}
              </span>
            </button>
          );
        })}
      </div>

      {selectedDay && (
        <div className="ps-chart-tooltip" style={{ marginTop: '0.55rem' }}>
          {selectedDay.label}: <strong>{selectedDay.count}</strong>{' '}
          {selectedDay.count === 1 ? 'session' : 'sessions'}
        </div>
      )}

      {totalWeek === 0 ? (
        <div className="ps-week-empty-note">
          <CalendarDays size={16} style={{ flexShrink: 0, color: 'var(--accent-primary)' }} />
          <span>No sessions logged yet this week. Complete a module to highlight today.</span>
        </div>
      ) : (
        <div className="ps-chart-fit-wrap">
          <svg
            viewBox={`0 0 ${svgW} ${svgH}`}
            className="ps-chart-svg"
            role="img"
            aria-label="Monday to Sunday weekly activity chart"
          >
            {[0, 1, 2].map((step) => {
              const y = padT + (plotH * step) / 2;
              const val = Math.round(maxCount - (maxCount * step) / 2);
              return (
                <g key={step}>
                  <line
                    x1={padL}
                    y1={y}
                    x2={svgW - 6}
                    y2={y}
                    stroke="var(--chart-grid, rgba(100, 116, 139, 0.18))"
                    strokeDasharray="3 3"
                  />
                  <text x={padL - 5} y={y + 3.5} textAnchor="end" fill="var(--text-muted)" fontSize="9.5">
                    {val}
                  </text>
                </g>
              );
            })}

            {days.map((d, idx) => {
              const x = padL + idx * colW + (colW - barW) / 2;
              const h = d.count > 0 ? Math.max(8, (d.count / maxCount) * plotH) : 3;
              const y = padT + plotH - h;
              return (
                <g key={d.key} onClick={() => setSelectedDay(d)} style={{ cursor: 'pointer' }}>
                  <rect
                    x={x}
                    y={y}
                    width={barW}
                    height={h}
                    rx="5"
                    fill={d.count > 0 ? 'var(--chart-accent, #1d4ed8)' : 'var(--chart-bar-empty, rgba(148, 163, 184, 0.25))'}
                  />
                  <text
                    x={x + barW / 2}
                    y={svgH - 6}
                    textAnchor="middle"
                    fill={d.isToday ? 'var(--accent-text)' : 'var(--text-muted)'}
                    fontWeight={d.isToday ? '700' : '500'}
                    fontSize="10"
                  >
                    {d.label}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>
      )}
    </div>
  );
}
