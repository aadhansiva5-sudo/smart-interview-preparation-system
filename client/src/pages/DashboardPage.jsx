import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Award,
  BookOpenCheck,
  Bot,
  Brain,
  ChevronRight,
  Clock,
  Code2,
  Crown,
  FileSearch,
  GraduationCap,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  Zap
} from 'lucide-react';
import AppShell from '../components/AppShell';
import ReadinessGauge from '../components/dashboard/ReadinessGauge';
import WeeklyActivityChart, { parseActivityDate } from '../components/dashboard/WeeklyActivityChart';
import SkillRadarChart from '../components/dashboard/SkillRadarChart';
import DailyGoalsCard from '../components/dashboard/DailyGoalsCard';
import RecentActivityCard from '../components/dashboard/RecentActivityCard';
import RecommendationsCard from '../components/dashboard/RecommendationsCard';
import { useAuth } from '../context/AuthContext';
import { apiCall } from '../services/api';

const TARGET_ROUTE_MAP = {
  aptitude: '/aptitude',
  coding: '/coding',
  technical: '/technical',
  mock: '/mock-interview',
  'mock-interview': '/mock-interview',
  resume: '/resume',
  'ai-coach': '/ai-coach',
  progress: '/progress'
};

export default function DashboardPage() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [dashData, setDashData] = useState(null);
  const [progSummary, setProgSummary] = useState(null);
  const [intelligenceData, setIntelligenceData] = useState(null);
  const [knowledgeTracing, setKnowledgeTracing] = useState(null);
  const [dailyReport, setDailyReport] = useState(null);
  const [subscriptionStatus, setSubscriptionStatus] = useState(null);
  const [histories, setHistories] = useState({
    aptitude: [],
    coding: [],
    technical: [],
    mock: [],
    resume: []
  });

  const [dailyTarget, setDailyTarget] = useState(() => {
    try {
      const saved = Number(localStorage.getItem('prepsmart_daily_goal'));
      return saved >= 2 && saved <= 10 ? saved : 3;
    } catch {
      return 3;
    }
  });

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError('');

    const [
      dashRes,
      progRes,
      ktRes,
      aptHistRes,
      codingHistRes,
      techHistRes,
      mockHistRes,
      resumeHistRes,
      intelRes,
      notifRes,
      subRes
    ] = await Promise.all([
      apiCall('/api/dashboard/summary'),
      apiCall('/api/progress/summary'),
      apiCall('/api/progress/knowledge-tracing'),
      apiCall('/api/aptitude/history'),
      apiCall('/api/coding/history'),
      apiCall('/api/technical/history'),
      apiCall('/api/mock-interview/history'),
      apiCall('/api/resume/history'),
      apiCall('/api/intelligence/overview'),
      apiCall('/api/notifications'),
      apiCall('/api/subscription/status')
    ]);

    if (!dashRes.success && !progRes.success) {
      setError(progRes.error || dashRes.error || 'Could not load dashboard metrics.');
      setLoading(false);
      return;
    }

    if (dashRes.success && dashRes.data) setDashData(dashRes.data);
    if (progRes.success && progRes.data) setProgSummary(progRes.data);
    if (intelRes.success && intelRes.data) setIntelligenceData(intelRes.data);
    if (ktRes.success) setKnowledgeTracing(ktRes);
    if (notifRes.success && notifRes.data) {
      setDailyReport(notifRes.data.dailyReport || null);
      if (notifRes.data.preferences?.daily_goal_target) {
        setDailyTarget(Number(notifRes.data.preferences.daily_goal_target));
      }
    }

    if (subRes && subRes.success && subRes.subscription) {
      setSubscriptionStatus(subRes.subscription);
    }

    setHistories({
      aptitude: aptHistRes.success ? (aptHistRes.attempts || []) : [],
      coding: codingHistRes.success ? (codingHistRes.attempts || []) : [],
      technical: techHistRes.success ? (techHistRes.attempts || []) : [],
      mock: mockHistRes.success ? (mockHistRes.interviews || []) : [],
      resume: resumeHistRes.success ? (resumeHistRes.history || []) : []
    });

    setLoading(false);
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const handleChangeDailyTarget = async (nextTarget) => {
    setDailyTarget(nextTarget);
    try {
      localStorage.setItem('prepsmart_daily_goal', String(nextTarget));
    } catch {}
    const res = await apiCall('/api/notifications/preferences', 'PUT', {
      daily_goal_target: nextTarget
    });
    if (res.success && res.dailyReport) {
      setDailyReport(res.dailyReport);
    }
  };

  // Merge real activity events chronologically
  const unifiedEvents = useMemo(() => {
    const events = [];

    histories.aptitude.forEach((a) => {
      const pct = Math.round(Number(a.percentage) || 0);
      events.push({
        type: 'aptitude',
        title: `Aptitude: ${a.category}`,
        subtitle: `${a.correct_answers}/${a.total_questions} correct • ${a.difficulty}`,
        scoreLabel: `${pct}%`,
        badgeTone: pct >= 70 ? 'badge-success' : 'badge-warning',
        createdAt: a.created_at
      });
    });

    histories.coding.forEach((c) => {
      events.push({
        type: 'coding',
        title: `Coding: ${c.title || `Problem #${c.question_id}`}`,
        subtitle: `${c.category || 'Algorithms'} • ${c.difficulty || 'Easy'}`,
        scoreLabel: c.status || 'Attempted',
        badgeTone: c.status === 'Accepted' ? 'badge-success' : 'badge-warning',
        createdAt: c.created_at
      });
    });

    histories.technical.forEach((t) => {
      const pct = Math.round(Number(t.percentage) || 0);
      events.push({
        type: 'technical',
        title: `Technical: ${t.category}`,
        subtitle: `${t.correct_answers}/${t.total_questions} correct • ${t.difficulty}`,
        scoreLabel: `${pct}%`,
        badgeTone: pct >= 70 ? 'badge-success' : 'badge-warning',
        createdAt: t.created_at
      });
    });

    histories.mock.forEach((m) => {
      const score = Number(m.final_score) || 0;
      events.push({
        type: 'mock',
        title: `AI Mock: ${m.target_role}`,
        subtitle: `${m.interview_type} • ${m.difficulty}`,
        scoreLabel: `${score}/100`,
        badgeTone: score >= 70 ? 'badge-success' : 'badge-warning',
        createdAt: m.created_at
      });
    });

    histories.resume.forEach((r) => {
      const score = Number(r.score) || 0;
      events.push({
        type: 'resume',
        title: `Resume: ${r.filename}`,
        subtitle: `Target: ${r.target_role} • ${r.match_percentage}% match`,
        scoreLabel: `${score}/100`,
        badgeTone: score >= 70 ? 'badge-success' : 'badge-info',
        createdAt: r.created_at
      });
    });

    events.sort((a, b) => {
      const da = parseActivityDate(a.createdAt)?.getTime() || 0;
      const db = parseActivityDate(b.createdAt)?.getTime() || 0;
      return db - da;
    });

    return events;
  }, [histories]);

  // Extract module breakdown stats
  const modulesByKey = useMemo(() => {
    const map = {};
    (progSummary?.modules || []).forEach((m) => {
      map[m.key] = m;
    });
    return map;
  }, [progSummary]);

  const hr = new Date().getHours();
  const greeting = hr < 12 ? 'Good Morning' : hr < 17 ? 'Good Afternoon' : 'Good Evening';

  const stats = dashData?.stats || {};
  const modulesList = progSummary?.modules || [];
  const hasAttempts = modulesList.some((m) => (m.count || 0) > 0);
  const overallScore = hasAttempts ? (progSummary?.overallScore ?? stats.readiness_score ?? 0) : 0;
  const readinessStatus = progSummary?.readinessStatus || stats.readiness_status || 'Calibrating';
  const practiceHours = Number(stats.practice_hours || 0);
  const sessionsTotal = stats.interviews_completed ?? unifiedEvents.length;
  const verifiedSkills = progSummary?.skillProfile?.verifiedCount ?? stats.topics_mastered ?? 0;
  const totalSkills = progSummary?.skillProfile?.totalSkills ?? (dashData?.practiceTopics?.length || 0);
  const gamification = progSummary?.gamification || null;

  const aptMod = modulesByKey.aptitude;
  const codeMod = modulesByKey.coding;
  const techMod = modulesByKey.technical;
  const mockMod = modulesByKey.mock;
  const resumeMod = modulesByKey.resume;

  const interviewCount = (techMod?.count || 0) + (mockMod?.count || 0);
  const interviewScores = [techMod?.score, mockMod?.score].filter((s) => s !== null && s !== undefined);
  const interviewAvg =
    interviewScores.length > 0
      ? Math.round(interviewScores.reduce((a, b) => a + b, 0) / interviewScores.length)
      : null;
  const latestResume = histories.resume[0] || null;
  const topRec = progSummary?.recommendations?.[0] || null;

  const studentName = dashData?.user?.name || user?.name || 'Student';
  const targetRole = dashData?.user?.target_role || user?.target_role || 'Software Developer';
  const experienceLevel = dashData?.user?.experience_level || user?.experience_level || 'Entry Level';

  const quickActions = [
    {
      key: 'coding',
      title: 'Coding Practice',
      sub: codeMod && codeMod.count > 0 ? `${codeMod.count} submission(s)` : 'Solve challenges',
      score: codeMod && codeMod.score !== null ? `${codeMod.score}%` : null,
      tone: 'blue',
      Icon: Code2,
      to: '/coding'
    },
    {
      key: 'aptitude',
      title: 'Aptitude Quiz',
      sub: aptMod && aptMod.count > 0 ? `${aptMod.count} test(s) done` : 'Timed practice',
      score: aptMod && aptMod.score !== null ? `${aptMod.score}%` : null,
      tone: 'indigo',
      Icon: Brain,
      to: '/aptitude'
    },
    {
      key: 'interview',
      title: 'AI Interview',
      sub: interviewCount > 0 ? `${interviewCount} interview(s)` : 'Voice & Tech mock',
      score: interviewAvg !== null ? `${interviewAvg}%` : null,
      tone: 'emerald',
      Icon: Bot,
      to: '/mock-interview'
    },
    {
      key: 'resume',
      title: 'Resume Analyzer',
      sub: latestResume ? `${latestResume.match_percentage}% JD match` : 'ATS & skill gap check',
      score: resumeMod && resumeMod.score !== null ? `${resumeMod.score}%` : null,
      tone: 'amber',
      Icon: FileSearch,
      to: '/resume'
    }
  ];

  return (
    <AppShell title="Dashboard" isDashboard>
      {error && (
        <div className="ps-alert ps-alert-error" role="alert" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem' }}>
            <ShieldAlert size={18} />
            <span>{error}</span>
          </div>
          <button type="button" className="ps-btn ps-btn-outline" style={{ minHeight: 34, padding: '0.35rem 0.75rem' }} onClick={loadDashboard}>
            <RefreshCw size={14} />
            <span>Retry</span>
          </button>
        </div>
      )}

      {loading ? (
        <div id="react-dashboard-skeleton" className="ps-dash-skeleton-wrap">
          <div className="ps-card ps-skeleton-box" style={{ height: 158 }} />
          <div className="ps-dash-stats-grid">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="ps-card ps-skeleton-box" style={{ height: 108 }} />
            ))}
          </div>
          <div className="ps-card ps-skeleton-box" style={{ height: 190 }} />
          <div className="ps-dash-2col">
            <div className="ps-card ps-skeleton-box" style={{ height: 220 }} />
            <div className="ps-card ps-skeleton-box" style={{ height: 220 }} />
          </div>
        </div>
      ) : (
        <div className="ps-dash-stack" id="react-dashboard-content">
          {/* 1. Welcome Banner */}
          <section className="ps-dash-banner" id="react-welcome-banner" aria-label="Welcome Banner">
            <div className="ps-dash-banner-content">
              <div className="ps-banner-greeting-pill">
                <Sparkles size={13} />
                <span>{greeting}</span>
              </div>

              <h1 className="ps-banner-title">Hello, {studentName}</h1>

              <div className="ps-banner-role-row">
                <span className="ps-banner-role-chip">{targetRole}</span>
                <span className="ps-banner-level-text">{experienceLevel}</span>
                <button
                  type="button"
                  id="react-dash-plan-chip"
                  className={`ps-banner-plan-chip ${subscriptionStatus?.isPremium ? 'premium' : ''}`}
                  onClick={() => navigate('/premium')}
                >
                  <Crown size={12} />
                  <span>{subscriptionStatus?.isPremium ? 'Premium Active' : 'Free Plan • Upgrade ₹49/mo'}</span>
                </button>
              </div>

              <p className="ps-banner-subtitle">
                {topRec
                  ? topRec.description
                  : 'Keep up steady daily practice across coding, aptitude, and interviews to boost your readiness.'}
              </p>

              {topRec && (
                <div className="ps-banner-cta-row">
                  <button
                    type="button"
                    className="ps-btn ps-banner-primary-btn"
                    onClick={() => navigate(TARGET_ROUTE_MAP[topRec.targetView] || '/aptitude')}
                  >
                    <span>{topRec.actionText || 'Continue Practice'}</span>
                    <ArrowRight size={15} />
                  </button>
                </div>
              )}
            </div>

            <div className="ps-banner-illustration" aria-hidden="true">
              <div className="ps-banner-illus-ring">
                <GraduationCap size={34} />
              </div>
            </div>
          </section>

          {/* 2. 2-Column Pastel Statistics Cards */}
          <section className="ps-dash-stats-grid" id="react-stats-grid" aria-label="Student Progress Statistics">
            <article className="ps-pastel-stat pastel-blue">
              <div className="ps-pastel-stat-top">
                <span className="ps-pastel-stat-icon">
                  <Clock size={17} />
                </span>
                <span className="ps-pastel-stat-label">Practice Hours</span>
              </div>
              <div className="ps-pastel-stat-value">
                {practiceHours % 1 !== 0 ? practiceHours.toFixed(1) : practiceHours}h
              </div>
              <div className="ps-pastel-stat-sub">Total logged study</div>
            </article>

            <article className="ps-pastel-stat pastel-mint">
              <div className="ps-pastel-stat-top">
                <span className="ps-pastel-stat-icon">
                  <Award size={17} />
                </span>
                <span className="ps-pastel-stat-label">Verified Skills</span>
              </div>
              <div className="ps-pastel-stat-value">
                {totalSkills > 0 ? `${verifiedSkills}/${totalSkills}` : verifiedSkills}
              </div>
              <div className="ps-pastel-stat-sub">Topics validated</div>
            </article>

            <article className="ps-pastel-stat pastel-indigo">
              <div className="ps-pastel-stat-top">
                <span className="ps-pastel-stat-icon">
                  <BookOpenCheck size={17} />
                </span>
                <span className="ps-pastel-stat-label">Sessions</span>
              </div>
              <div className="ps-pastel-stat-value">{sessionsTotal}</div>
              <div className="ps-pastel-stat-sub">Completed activities</div>
            </article>

            <article className="ps-pastel-stat pastel-amber">
              <div className="ps-pastel-stat-top">
                <span className="ps-pastel-stat-icon">
                  <Zap size={17} />
                </span>
                <span className="ps-pastel-stat-label">XP Points</span>
              </div>
              <div className="ps-pastel-stat-value">{gamification?.totalXp ?? 0}</div>
              <div className="ps-pastel-stat-sub">
                {gamification?.currentStreak ?? 0}d active streak
              </div>
            </article>
          </section>

          {/* 3. Placement Readiness */}
          <ReadinessGauge
            score={overallScore}
            hasAttempts={hasAttempts}
            status={readinessStatus}
            weakestArea={progSummary?.weakestArea || 'General Prep'}
            onViewReport={() => navigate('/progress')}
          />

          {/* 4. Quick Actions (4 Compact Cards) */}
          <section className="ps-card ps-panel" id="react-quick-actions-card" aria-label="Quick Actions">
            <div className="ps-panel-header" style={{ marginBottom: '0.85rem' }}>
              <div>
                <h2 className="ps-panel-title">Quick Actions</h2>
                <p className="ps-panel-sub">Jump directly into your preparation modules</p>
              </div>
            </div>

            <div className="ps-quick-actions-grid">
              {quickActions.map((act) => {
                const IconComp = act.Icon;
                return (
                  <button
                    key={act.key}
                    type="button"
                    className="ps-quick-action-card"
                    onClick={() => navigate(act.to)}
                  >
                    <div className="ps-quick-action-top">
                      <span className={`ps-module-icon ${act.tone}`}>
                        <IconComp size={18} />
                      </span>
                      {act.score ? (
                        <span className="ps-quick-score-pill">{act.score}</span>
                      ) : (
                        <ChevronRight size={16} className="ps-quick-arrow" />
                      )}
                    </div>
                    <div className="ps-quick-action-title">{act.title}</div>
                    <div className="ps-quick-action-sub">{act.sub}</div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* 5. Weekly Activity (Mon-Sun) & Skill Radar */}
          <section className="ps-dash-2col">
            <WeeklyActivityChart events={unifiedEvents} />
            <SkillRadarChart
              intelligenceData={intelligenceData}
              knowledgeTracing={knowledgeTracing}
              onViewDetails={() => navigate('/progress')}
            />
          </section>

          {/* 6. Daily Study Goals & Recommendations */}
          <section className="ps-dash-2col">
            <DailyGoalsCard
              events={unifiedEvents}
              dailyTarget={dailyTarget}
              onChangeTarget={handleChangeDailyTarget}
              dailyReport={dailyReport}
            />
            <RecommendationsCard recommendations={progSummary?.recommendations || []} />
          </section>

          {/* 7. Recent Activities & Study Schedule */}
          <section>
            <RecentActivityCard
              events={unifiedEvents}
              upcomingSchedule={dashData?.upcomingSchedule || []}
            />
          </section>
        </div>
      )}
    </AppShell>
  );
}
