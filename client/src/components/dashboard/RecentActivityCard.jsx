import React from 'react';
import { Bot, Brain, CalendarClock, Code2, FileSearch, FileText, Inbox } from 'lucide-react';
import { parseActivityDate } from './WeeklyActivityChart';

const ICON_MAP = {
  aptitude: { Icon: Brain, cls: 'blue' },
  coding: { Icon: Code2, cls: 'emerald' },
  technical: { Icon: FileText, cls: 'blue' },
  mock: { Icon: Bot, cls: 'emerald' },
  resume: { Icon: FileSearch, cls: 'amber' }
};

export default function RecentActivityCard({ events = [], upcomingSchedule = [] }) {
  const recent = events.slice(0, 6);

  return (
    <div className="ps-card ps-panel" id="react-recent-activities-card">
      <div className="ps-panel-header">
        <div>
          <h3 className="ps-panel-title">Recent Activities</h3>
          <p className="ps-panel-sub">Latest completed practice across all modules</p>
        </div>
        <span className="ps-badge badge-neutral">{events.length} total</span>
      </div>

      {recent.length === 0 ? (
        <div className="ps-empty-box">
          <Inbox size={24} />
          <p>
            No recent activity recorded yet. Complete an Aptitude test, Coding challenge, Mock Interview, or Resume check to track your progress here.
          </p>
        </div>
      ) : (
        <div className="ps-activity-list">
          {recent.map((ev, idx) => {
            const meta = ICON_MAP[ev.type] || ICON_MAP.aptitude;
            const IconComp = meta.Icon;
            const dt = parseActivityDate(ev.createdAt);
            const dtLabel = dt
              ? dt.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
              : '';
            return (
              <div className="ps-activity-row" key={`${ev.type}-${idx}-${ev.createdAt || idx}`}>
                <div className="ps-activity-left">
                  <div className={`ps-activity-icon ${meta.cls}`}>
                    <IconComp size={16} />
                  </div>
                  <div style={{ minWidth: 0 }}>
                    <div className="ps-activity-title">{ev.title}</div>
                    <div className="ps-activity-meta">
                      {ev.subtitle}
                      {dtLabel ? ` • ${dtLabel}` : ''}
                    </div>
                  </div>
                </div>
                <span className={`ps-badge ${ev.badgeTone || 'badge-info'}`}>{ev.scoreLabel}</span>
              </div>
            );
          })}
        </div>
      )}

      {upcomingSchedule.length > 0 && (
        <div className="ps-schedule-wrap">
          <div className="ps-schedule-heading">
            <CalendarClock size={15} />
            <span>Pending Study Plan Tasks</span>
          </div>
          <div className="ps-schedule-list">
            {upcomingSchedule.map((task) => (
              <div key={task.id} className="ps-schedule-row">
                <span className="ps-schedule-title">{task.title}</span>
                <span className="ps-schedule-meta">{task.date}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
