import React, { useEffect, useState } from 'react';
import {
  BarChart3,
  Bot,
  Brain,
  Building2,
  CheckCircle2,
  Code2,
  Cpu,
  ExternalLink,
  FileSearch,
  FileText,
  Layers,
  Shield,
  Sparkles
} from 'lucide-react';
import AppShell from '../components/AppShell';
import { useAuth } from '../context/AuthContext';
import { apiCall } from '../services/api';

export function DashboardShellPage() {
  const { user } = useAuth();
  const [summary, setSummary] = useState(null);

  useEffect(() => {
    apiCall('/api/dashboard/summary', 'GET').then((res) => {
      if (res.success && res.data) setSummary(res.data);
    });
  }, []);

  const stats = summary?.stats || {};

  return (
    <AppShell title="Dashboard">
      <div className="ps-card" style={{ padding: '1.35rem', marginBottom: '1.25rem' }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '1rem' }}>
          <div>
            <div style={{ fontSize: '0.82rem', color: 'var(--accent-text)', fontWeight: 600, marginBottom: '0.25rem' }}>
              <Sparkles size={14} style={{ verticalAlign: 'middle', marginRight: 5 }} />
              PrepSmart React Workspace (Phase 1 Shell Ready)
            </div>
            <h1 style={{ fontFamily: 'var(--font-display)', fontSize: '1.5rem', margin: '0 0 0.35rem' }}>
              Welcome back, {user?.name || 'Student'}
            </h1>
            <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: '0.92rem' }}>
              Target Role: <strong>{user?.target_role || 'Full Stack Developer'}</strong>
            </p>
          </div>

          <a href="/legacy" className="ps-btn ps-btn-primary">
            <ExternalLink size={16} />
            <span>Open Classic Modules (/legacy)</span>
          </a>
        </div>
      </div>

      <div className="ps-stat-grid">
        <div className="ps-card ps-stat-card">
          <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>Placement Readiness</div>
          <div style={{ fontSize: '1.65rem', fontWeight: 800, marginTop: '0.35rem' }}>
            {summary?.readiness?.overallScore ?? summary?.stats?.readinessScore ?? '—'}%
          </div>
        </div>
        <div className="ps-card ps-stat-card">
          <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>Aptitude Average</div>
          <div style={{ fontSize: '1.65rem', fontWeight: 800, marginTop: '0.35rem' }}>
            {stats.avgAptitudeScore ?? 0}%
          </div>
        </div>
        <div className="ps-card ps-stat-card">
          <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>Problems Solved</div>
          <div style={{ fontSize: '1.65rem', fontWeight: 800, marginTop: '0.35rem' }}>
            {stats.codingSolved ?? 0}
          </div>
        </div>
        <div className="ps-card ps-stat-card">
          <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>Mock Interviews</div>
          <div style={{ fontSize: '1.65rem', fontWeight: 800, marginTop: '0.35rem' }}>
            {stats.mockCompleted ?? 0}
          </div>
        </div>
      </div>
    </AppShell>
  );
}

const MODULE_META = {
  'Aptitude Practice': {
    Icon: Brain,
    legacyView: 'aptitude',
    summary: 'Adaptive Quantitative, Logical Reasoning, Verbal Ability & Data Interpretation drills with AI explanations and Mistake Notebook.',
    highlights: ['Timed module & question timers', 'Adaptive difficulty scaling', 'Saved mistake review & retry']
  },
  'Coding Practice': {
    Icon: Code2,
    legacyView: 'coding',
    summary: 'Isolated multi-language coding challenges (Python, Java, C++) with hidden test cases and step-by-step AI mentor hints.',
    highlights: ['Sample & hidden test case validation', 'Time & space complexity feedback', 'Progressive 3-level AI hints']
  },
  'Technical Interview': {
    Icon: FileText,
    legacyView: 'technical',
    summary: 'Core CS & full-stack concept quizzes locking answers immediately after evaluation with clear technical explanations.',
    highlights: ['Topic-weighted question banks', 'Immediate answer feedback', 'Skill matrix synchronization']
  },
  'AI Mock Interview': {
    Icon: Bot,
    legacyView: 'mock',
    summary: 'Real-time voice-first AI interviewer with speech-to-text transcription and structured 10-mark rubric scoring.',
    highlights: ['Spoken AI interviewer & live STT', '10-mark rubric (Technical, Relevance, Clarity, Completeness)', 'Resume-aware & resume-recovery support']
  },
  'Resume Analyzer': {
    Icon: FileSearch,
    legacyView: 'resume',
    summary: 'ATS score breakdown, skill-gap extraction, and target Job Description matching for PDF and DOCX resumes.',
    highlights: ['PDF & DOCX resume extraction', 'JD skill gap comparison', 'Downloadable improvement checklist']
  },
  'AI Coach': {
    Icon: Sparkles,
    legacyView: 'ai-coach',
    summary: 'Personalized placement mentoring, daily study task scheduler, and beginner-friendly concept breakdowns.',
    highlights: ['Database-backed weakness detection', 'Actionable daily study tasks', 'Interactive coaching conversation']
  },
  'Company Preparation': {
    Icon: Building2,
    legacyView: 'companies',
    summary: 'Company profiles, role skill matching, and bookmarks (Free), plus Personalized Roadmaps & Company Pattern Mock Tests (Premium ₹49/mo).',
    highlights: ['Searchable IT Services, Product & Startup roles (Free)', 'Personalized Company Prep Roadmap (Premium)', 'Historical Pattern Company Mock Tests (Premium)']
  },
  'Placement Intelligence': {
    Icon: Cpu,
    legacyView: 'intelligence',
    summary: 'Unified 5-pillar readiness overview and AI explanation queries (Free), plus Custom Weight Recalculation & Company Comparison Analytics (Premium ₹49/mo).',
    highlights: ['Unified readiness & skill gap breakdown (Free)', 'Custom Readiness Weight Sliders (Premium)', 'Company Readiness Comparison Analytics (Premium)']
  },
  'Reports & Analytics': {
    Icon: BarChart3,
    legacyView: 'progress',
    summary: 'Cross-module placement readiness analytics, Knowledge Tracing mastery matrix, and historical performance trends.',
    highlights: ['Weighted 5-module readiness score', 'Company role comparison', 'Weekly mastery tracking']
  },
  'Admin Panel': {
    Icon: Shield,
    summary: 'Platform question bank management, student progress oversight, and moderation tools.',
    highlights: ['Add & manage practice questions', 'View student analytics', 'Platform administration']
  }
};

export function ModuleBridgePage({ title, description }) {
  const meta = MODULE_META[title] || {
    Icon: Layers,
    summary: description || 'This full interactive module runs in the classic PrepSmart workspace while keeping your session signed in seamlessly.',
    highlights: ['Live Express & SQLite integration', 'Preserved authenticated session']
  };
  const IconComp = meta.Icon;

  return (
    <AppShell title={title}>
      <div className="ps-card ps-module-bridge-card">
        <div className="ps-module-bridge-header">
          <div className="ps-module-icon blue ps-module-bridge-icon">
            <IconComp size={22} />
          </div>
          <div>
            <span className="ps-badge badge-info" style={{ marginBottom: '0.35rem' }}>Full Interactive Module</span>
            <h1 style={{ margin: 0, fontFamily: 'var(--font-display)', fontSize: '1.35rem' }}>{title}</h1>
          </div>
        </div>

        <p className="ps-module-bridge-summary">{meta.summary}</p>

        <ul className="ps-module-bridge-list">
          {meta.highlights.map((item) => (
            <li key={item}>
              <CheckCircle2 size={16} style={{ color: 'var(--success)', flexShrink: 0 }} />
              <span>{item}</span>
            </li>
          ))}
        </ul>

        <a
          href={meta.legacyView ? `/legacy?view=${meta.legacyView}` : '/legacy'}
          className="ps-btn ps-btn-primary ps-mobile-full-btn"
        >
          <ExternalLink size={16} />
          <span>Launch {title}</span>
        </a>
      </div>
    </AppShell>
  );
}
