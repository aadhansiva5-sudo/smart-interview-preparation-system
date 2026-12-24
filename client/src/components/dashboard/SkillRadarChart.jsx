import React, { useMemo, useState } from 'react';
import { ArrowRight, Radar } from 'lucide-react';

export default function SkillRadarChart({
  intelligenceData = null,
  knowledgeTracing = null,
  onViewDetails
}) {
  const [hoveredAxis, setHoveredAxis] = useState(null);

  const { axes, badgeText } = useMemo(() => {
    const intelAxes = intelligenceData?.charts?.radarAxes || [];
    const measuredCount = intelAxes.filter((a) => a.measured).length;

    if (measuredCount > 0) {
      return {
        axes: intelAxes.map((a) => ({
          label: a.label.length > 12 ? `${a.label.slice(0, 11)}…` : a.label,
          displayName: a.label,
          fullName: `${a.label} (${a.measured ? (a.dataSource === 'measured' ? 'Measured' : 'Estimated') : 'Not Measured'})`,
          value: Math.min(100, Math.max(0, Number(a.value) || 0))
        })),
        badgeText: `${measuredCount}/6 measured`
      };
    }

    const ktMatrix = knowledgeTracing?.masteryMatrix || [];
    return {
      axes: ktMatrix.slice(0, 6).map((s) => ({
        label: s.skillName.length > 12 ? `${s.skillName.slice(0, 11)}…` : s.skillName,
        displayName: s.skillName,
        fullName: s.skillName,
        value: Math.min(100, Math.max(0, Number(s.estimatedMastery) || 0))
      })),
      badgeText: `${ktMatrix.length} tracked`
    };
  }, [intelligenceData, knowledgeTracing]);

  const size = 210;
  const cx = size / 2;
  const cy = size / 2;
  const maxR = 64;
  const n = axes.length;

  const polygonPoints = useMemo(() => {
    if (n < 3) return [];
    return axes.map((ax, i) => {
      const ang = (Math.PI * 2 * i) / n - Math.PI / 2;
      const r = (ax.value / 100) * maxR;
      return {
        x: cx + Math.cos(ang) * r,
        y: cy + Math.sin(ang) * r,
        ax
      };
    });
  }, [axes, cx, cy, maxR, n]);

  return (
    <div className="ps-card ps-panel" id="react-skill-radar-card">
      <div className="ps-panel-header" style={{ marginBottom: '0.8rem' }}>
        <div>
          <h3 className="ps-panel-title">Skill Radar</h3>
          <p className="ps-panel-sub">Skill mastery across placement areas</p>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
          <span className="ps-badge badge-info">{badgeText}</span>
        </div>
      </div>

      {axes.length < 3 ? (
        <div className="ps-empty-box">
          <Radar size={24} style={{ color: 'var(--accent-primary)' }} />
          <p>
            Evaluate at least 3 skills or modules (quizzes, coding, or resume analysis) to populate your Skill Radar.
          </p>
        </div>
      ) : (
        <div className="ps-radar-body">
          {hoveredAxis && (
            <div className="ps-chart-tooltip">
              {hoveredAxis.fullName}: <strong>{hoveredAxis.value}%</strong>
            </div>
          )}
          <div className="ps-chart-fit-wrap">
            <svg
              viewBox={`0 0 ${size + 110} ${size}`}
              className="ps-chart-svg ps-radar-svg"
              role="img"
              aria-label="Skill mastery radar chart"
            >
              <g transform="translate(55, 0)">
                {[0.25, 0.5, 0.75, 1].map((scale) => {
                  const pts = axes
                    .map((_, i) => {
                      const ang = (Math.PI * 2 * i) / n - Math.PI / 2;
                      return `${(cx + Math.cos(ang) * maxR * scale).toFixed(1)},${(cy + Math.sin(ang) * maxR * scale).toFixed(1)}`;
                    })
                    .join(' ');
                  return (
                    <polygon
                      key={scale}
                      points={pts}
                      fill="none"
                      stroke="var(--chart-grid, rgba(100, 116, 139, 0.22))"
                      strokeWidth="1"
                    />
                  );
                })}

                {axes.map((ax, i) => {
                  const ang = (Math.PI * 2 * i) / n - Math.PI / 2;
                  const xEnd = cx + Math.cos(ang) * maxR;
                  const yEnd = cy + Math.sin(ang) * maxR;
                  const lx = cx + Math.cos(ang) * (maxR + 16);
                  const ly = cy + Math.sin(ang) * (maxR + 15);
                  const anchor = Math.abs(Math.cos(ang)) < 0.2 ? 'middle' : Math.cos(ang) > 0 ? 'start' : 'end';

                  return (
                    <g key={ax.label + i}>
                      <line
                        x1={cx}
                        y1={cy}
                        x2={xEnd}
                        y2={yEnd}
                        stroke="var(--chart-grid, rgba(100, 116, 139, 0.22))"
                      />
                      <text x={lx} y={ly} textAnchor={anchor} fill="var(--text-secondary)" fontSize="9.5" fontWeight="600">
                        {ax.label}
                      </text>
                    </g>
                  );
                })}

                <polygon
                  points={polygonPoints.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ')}
                  fill="var(--chart-fill, rgba(29, 78, 216, 0.2))"
                  stroke="var(--chart-accent, #1d4ed8)"
                  strokeWidth="2"
                />

                {polygonPoints.map((p, idx) => (
                  <circle
                    key={idx}
                    cx={p.x}
                    cy={p.y}
                    r="4"
                    fill="var(--chart-accent, #1d4ed8)"
                    stroke="var(--bg-surface, #ffffff)"
                    strokeWidth="1.5"
                    style={{ cursor: 'pointer' }}
                    onMouseEnter={() => setHoveredAxis(p.ax)}
                    onMouseLeave={() => setHoveredAxis(null)}
                    onClick={() => setHoveredAxis(p.ax)}
                  />
                ))}
              </g>
            </svg>
          </div>

          <div className="ps-radar-score-grid" aria-label="Skill radar scores">
            {axes.map((ax, i) => (
              <div key={ax.displayName + i} className="ps-radar-score-pill">
                <span className="ps-radar-skill-name">{ax.displayName}</span>
                <strong className="ps-radar-skill-val">{ax.value}%</strong>
              </div>
            ))}
          </div>
        </div>
      )}

      {onViewDetails && (
        <div className="ps-panel-footer-action">
          <button
            type="button"
            className="ps-link-btn ps-radar-details-btn"
            id="btn-skill-radar-details"
            onClick={onViewDetails}
          >
            <span>View Details</span>
            <ArrowRight size={14} />
          </button>
        </div>
      )}
    </div>
  );
}
