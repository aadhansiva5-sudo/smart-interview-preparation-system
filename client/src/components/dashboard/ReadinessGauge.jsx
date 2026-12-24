import React from 'react';
import { ArrowRight, Award, Target } from 'lucide-react';

export default function ReadinessGauge({
  score = 0,
  hasAttempts = false,
  status = 'Calibrating',
  weakestArea = 'General Prep',
  onViewReport
}) {
  const safeScore = Math.max(0, Math.min(100, Number(score) || 0));
  const displayScore = hasAttempts ? safeScore : 0;
  const radius = 48;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (circumference * displayScore) / 100;

  const badgeTone =
    displayScore >= 80 ? 'badge-success' : displayScore >= 60 ? 'badge-info' : 'badge-warning';

  const statusMessage = hasAttempts
    ? displayScore >= 75
      ? `Strong momentum. Keep sharpening ${weakestArea} to reach top readiness.`
      : `Priority focus area: ${weakestArea}. Consistent sessions will raise your score.`
    : 'Complete an assessment, coding challenge, or interview to calculate your readiness score.';

  return (
    <section className="ps-card ps-panel ps-readiness-card" id="react-readiness-card" aria-label="Placement Readiness">
      <div className="ps-panel-header" style={{ marginBottom: '0.85rem' }}>
        <div>
          <h2 className="ps-panel-title">Placement Readiness</h2>
          <p className="ps-panel-sub">Verified across your active modules</p>
        </div>
        <span className={`ps-badge ${badgeTone}`}>
          <Award size={13} />
          <span>{status}</span>
        </span>
      </div>

      <div className="ps-readiness-body">
        <div className="ps-gauge-svg-wrap">
          <svg
            viewBox="0 0 120 120"
            width="116"
            height="116"
            role="img"
            aria-label={`Placement readiness ${hasAttempts ? displayScore : 0}%`}
          >
            <circle
              cx="60"
              cy="60"
              r={radius}
              fill="none"
              stroke="var(--gauge-track, rgba(37, 99, 235, 0.12))"
              strokeWidth="10"
            />
            <circle
              cx="60"
              cy="60"
              r={radius}
              fill="none"
              stroke={displayScore >= 80 ? '#10b981' : 'var(--chart-accent, #2563eb)'}
              strokeWidth="10"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={strokeDashoffset}
              transform="rotate(-90 60 60)"
              style={{ transition: 'stroke-dashoffset 0.65s ease' }}
            />
            <text
              x="60"
              y="56"
              textAnchor="middle"
              fill="var(--text-primary)"
              fontSize="22"
              fontWeight="800"
              fontFamily="var(--font-display)"
            >
              {hasAttempts ? `${displayScore}%` : '--%'}
            </text>
            <text
              x="60"
              y="73"
              textAnchor="middle"
              fill="var(--text-muted)"
              fontSize="9"
              fontWeight="700"
              letterSpacing="0.06em"
            >
              READINESS
            </text>
          </svg>
        </div>

        <div className="ps-readiness-info">
          <div className="ps-readiness-status-row">
            <Target size={15} style={{ color: 'var(--accent-primary)', flexShrink: 0, marginTop: 2 }} />
            <p className="ps-readiness-msg">{statusMessage}</p>
          </div>
          {onViewReport && (
            <button
              type="button"
              className="ps-btn ps-btn-primary ps-readiness-cta"
              id="btn-view-detailed-report"
              onClick={onViewReport}
            >
              <span>View Detailed Report</span>
              <ArrowRight size={15} />
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
