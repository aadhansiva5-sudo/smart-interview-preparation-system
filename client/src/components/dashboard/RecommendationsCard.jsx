import React from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, CheckCircle2, Compass } from 'lucide-react';

const VIEW_ROUTE_MAP = {
  aptitude: '/aptitude',
  coding: '/coding',
  technical: '/technical',
  mock: '/mock-interview',
  'mock-interview': '/mock-interview',
  resume: '/resume',
  'ai-coach': '/ai-coach',
  progress: '/progress'
};

export default function RecommendationsCard({ recommendations = [] }) {
  const navigate = useNavigate();

  const resolveRoute = (targetView) => VIEW_ROUTE_MAP[targetView] || '/aptitude';

  return (
    <div className="ps-card ps-panel" id="react-recommendations-card">
      <div className="ps-panel-header">
        <div>
          <h3 className="ps-panel-title">Personalized Recommendations</h3>
          <p className="ps-panel-sub">Targeted next steps from your performance profile</p>
        </div>
        <Compass size={18} style={{ color: 'var(--accent-text)' }} />
      </div>

      {recommendations.length === 0 ? (
        <div className="ps-empty-box">
          <CheckCircle2 size={24} style={{ color: 'var(--success)' }} />
          <p>
            No urgent gaps flagged right now. Keep practicing coding challenges or mock interviews to sharpen your readiness.
          </p>
        </div>
      ) : (
        <div className="ps-rec-list">
          {recommendations.slice(0, 4).map((rec, idx) => {
            const priority = rec.priority || 'Medium';
            const badgeTone = priority === 'High' ? 'badge-warning' : 'badge-info';
            return (
              <div key={rec.id || idx} className="ps-rec-item">
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap', marginBottom: '0.3rem' }}>
                    <span className={`ps-badge ${badgeTone}`}>{priority} Priority</span>
                    <strong style={{ fontSize: '0.94rem' }}>{rec.title}</strong>
                  </div>
                  <p style={{ margin: 0, fontSize: '0.84rem', color: 'var(--text-secondary)', lineHeight: 1.45 }}>
                    {rec.description}
                  </p>
                </div>
                <button
                  type="button"
                  className="ps-btn ps-btn-primary ps-rec-cta"
                  onClick={() => navigate(resolveRoute(rec.targetView || rec.moduleKey))}
                >
                  <span>{rec.actionText || 'Start Practice'}</span>
                  <ArrowRight size={15} />
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
