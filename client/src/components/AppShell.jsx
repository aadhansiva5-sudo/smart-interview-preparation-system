import React, { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  BarChart3,
  Bell,
  Bot,
  Brain,
  BrainCircuit,
  Building2,
  Code2,
  Cpu,
  Crown,
  ExternalLink,
  FileSearch,
  FileText,
  LayoutDashboard,
  LayoutGrid,
  LogOut,
  Menu,
  Moon,
  Settings,
  Shield,
  Sparkles,
  Sun,
  User,
  X
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { apiCall } from '../services/api';

const NAV_ITEMS = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/aptitude', label: 'Aptitude Practice', icon: Brain },
  { to: '/coding', label: 'Coding Practice', icon: Code2 },
  { to: '/technical', label: 'Technical Interview', icon: FileText },
  { to: '/mock-interview', label: 'AI Mock Interview', icon: Bot },
  { to: '/resume', label: 'Resume Analyzer', icon: FileSearch },
  { to: '/companies', label: 'Company Prep', icon: Building2 },
  { to: '/intelligence', label: 'Placement Intelligence', icon: Cpu },
  { to: '/ai-coach', label: 'AI Coach', icon: Sparkles },
  { to: '/progress', label: 'Reports & Analytics', icon: BarChart3 },
  { to: '/premium', label: 'Go Premium (₹49/mo)', icon: Crown, isPremiumNav: true },
  { to: '/profile', label: 'Profile', icon: User },
  { to: '/settings', label: 'Settings', icon: Settings }
];

export default function AppShell({ title, isDashboard = false, children }) {
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [isPremium, setIsPremium] = useState(false);
  const [premiumAlert, setPremiumAlert] = useState(null);
  const notifRef = useRef(null);
  const navigate = useNavigate();
  const location = useLocation();

  const items =
    user?.is_admin === 1
      ? [...NAV_ITEMS, { to: '/admin', label: 'Admin Panel', icon: Shield }]
      : NAV_ITEMS;

  useEffect(() => {
    let active = true;
    Promise.all([
      apiCall('/api/notifications'),
      apiCall('/api/subscription/status')
    ]).then(([notifRes, subRes]) => {
      if (!active) return;
      if (notifRes.success && notifRes.data) {
        setNotifications(notifRes.data.notifications || []);
        setUnreadCount(Number(notifRes.data.unreadCount) || 0);
      }
      if (subRes && subRes.success && subRes.subscription) {
        setIsPremium(Boolean(subRes.subscription.isPremium));
      }
    });
    return () => {
      active = false;
    };
  }, [location.pathname]);

  useEffect(() => {
    const onPremiumRequired = (evt) => {
      const detail = evt?.detail || {};
      setPremiumAlert({
        message: detail.error || 'This feature requires PrepSmart Premium (₹49/month).',
        upgradeUrl: detail.upgradeUrl || '/premium'
      });
    };
    const onSubscriptionUpdated = (evt) => {
      if (evt?.detail && typeof evt.detail.isPremium === 'boolean') {
        setIsPremium(evt.detail.isPremium);
        if (evt.detail.isPremium) setPremiumAlert(null);
      }
    };
    window.addEventListener('prepsmart:premium-required', onPremiumRequired);
    window.addEventListener('prepsmart:subscription-updated', onSubscriptionUpdated);
    return () => {
      window.removeEventListener('prepsmart:premium-required', onPremiumRequired);
      window.removeEventListener('prepsmart:subscription-updated', onSubscriptionUpdated);
    };
  }, []);

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        setDrawerOpen(false);
        setNotifOpen(false);
      }
    };
    const onClickOutside = (e) => {
      if (notifRef.current && !notifRef.current.contains(e.target)) {
        setNotifOpen(false);
      }
    };
    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('mousedown', onClickOutside);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('mousedown', onClickOutside);
    };
  }, []);

  useEffect(() => {
    if (!drawerOpen) return undefined;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [drawerOpen]);

  const handleMarkAllRead = async () => {
    const res = await apiCall('/api/notifications/read-all', 'POST');
    if (res.success) {
      setUnreadCount(0);
      setNotifications((prev) => prev.map((n) => ({ ...n, is_read: 1 })));
    }
  };

  const handleLogout = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  const handleThemeToggle = () => {
    const nextTheme = theme === 'light' ? 'dark' : 'light';
    toggleTheme();
    if (user) {
      apiCall('/api/preferences', 'POST', { theme_mode: nextTheme });
    }
  };

  const avatarSrc = user?.photo_url || user?.profile_picture || '';
  const practiceActive = ['/aptitude', '/coding', '/technical'].includes(location.pathname);

  return (
    <div className={`ps-app-shell ${isDashboard ? 'ps-dash-blue' : ''}`}>
      {drawerOpen && (
        <div
          className="ps-drawer-backdrop"
          aria-hidden="true"
          onClick={() => setDrawerOpen(false)}
        />
      )}

      <aside className={`ps-sidebar ${drawerOpen ? 'open' : ''}`} aria-label="Main navigation">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <Link to="/dashboard" className="ps-brand" onClick={() => setDrawerOpen(false)}>
            <span className="ps-brand-badge">
              <BrainCircuit size={19} />
            </span>
            <span>
              Prep<span className="ps-brand-highlight">Smart</span>
            </span>
          </Link>
          {drawerOpen && (
            <button
              type="button"
              className="ps-btn ps-btn-ghost ps-mobile-menu-btn"
              onClick={() => setDrawerOpen(false)}
              aria-label="Close navigation menu"
            >
              <X size={18} />
            </button>
          )}
        </div>

        <div className="ps-drawer-profile-card">
          <div className="ps-drawer-avatar" style={avatarSrc ? { overflow: 'hidden', padding: 0 } : undefined}>
            {avatarSrc ? (
              <img src={avatarSrc} alt={user?.name || 'Student'} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
            ) : (
              (user?.name || 'U').charAt(0).toUpperCase()
            )}
          </div>
          <div style={{ minWidth: 0 }}>
            <div className="ps-drawer-name">{user?.name || 'Student'}</div>
            <div className="ps-drawer-role">{user?.target_role || 'Placement Candidate'}</div>
          </div>
        </div>

        <nav className="ps-sidebar-nav" id="react-sidebar-nav">
          {items.map((item) => {
            const Icon = item.icon;
            const navLabel = item.isPremiumNav
              ? (isPremium ? 'Premium Active' : 'Go Premium (₹49/mo)')
              : item.label;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                onClick={() => setDrawerOpen(false)}
                className={({ isActive }) =>
                  `ps-nav-item ${isActive ? 'active' : ''} ${item.isPremiumNav && isPremium ? 'ps-nav-premium-active' : ''}`
                }
              >
                <Icon size={17} />
                <span>{navLabel}</span>
              </NavLink>
            );
          })}
        </nav>

        <div style={{ borderTop: '1px solid var(--border-color)', paddingTop: '0.75rem', marginTop: '0.75rem' }}>
          <button
            type="button"
            className="ps-nav-item ps-drawer-theme-btn"
            style={{ width: '100%', background: 'none', border: 'none', cursor: 'pointer', marginBottom: '0.25rem' }}
            onClick={handleThemeToggle}
          >
            {theme === 'light' ? <Moon size={16} /> : <Sun size={16} />}
            <span>{theme === 'light' ? 'Dark Mode' : 'Light Mode'}</span>
          </button>
          <a
            href="/legacy"
            className="ps-nav-item"
            style={{ marginBottom: '0.35rem', color: 'var(--accent-text)' }}
          >
            <ExternalLink size={16} />
            <span>Open Classic Workspace</span>
          </a>
          <button
            type="button"
            className="ps-btn ps-btn-outline ps-btn-block"
            style={{ minHeight: 40, color: '#f87171', borderColor: 'rgba(239,68,68,0.35)' }}
            onClick={handleLogout}
          >
            <LogOut size={16} />
            <span>Logout</span>
          </button>
        </div>
      </aside>

      <div className="ps-app-content-col">
        <header className="ps-topbar">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', minWidth: 0 }}>
            <button
              type="button"
              className="ps-btn ps-btn-ghost ps-mobile-menu-btn"
              id="btn-react-mobile-menu"
              onClick={() => setDrawerOpen(true)}
              aria-label="Open menu"
              aria-expanded={drawerOpen}
            >
              <Menu size={20} />
            </button>
            {isDashboard ? (
              <Link to="/dashboard" className="ps-brand ps-topbar-brand">
                <span className="ps-brand-badge ps-topbar-logo">
                  <BrainCircuit size={17} />
                </span>
                <span>
                  Prep<span className="ps-brand-highlight">Smart</span>
                </span>
              </Link>
            ) : (
              <strong
                style={{
                  fontFamily: 'var(--font-display)',
                  fontSize: '1.05rem',
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis'
                }}
              >
                {title}
              </strong>
            )}
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
            <div ref={notifRef} style={{ position: 'relative' }}>
              <button
                type="button"
                className="ps-btn ps-btn-ghost ps-topbar-icon-btn"
                id="btn-react-notif-bell"
                onClick={() => setNotifOpen((o) => !o)}
                aria-label="Notifications"
                aria-expanded={notifOpen}
              >
                <Bell size={19} />
                {unreadCount > 0 && <span className="ps-notif-dot">{unreadCount}</span>}
              </button>

              {notifOpen && (
                <div className="ps-card ps-notif-popover" role="region" aria-label="Notifications">
                  <div className="ps-notif-head">
                    <strong>Notifications</strong>
                    {unreadCount > 0 && (
                      <button type="button" className="ps-link-btn" onClick={handleMarkAllRead}>
                        Mark all read
                      </button>
                    )}
                  </div>
                  <div className="ps-notif-list">
                    {notifications.length === 0 ? (
                      <p style={{ margin: 0, fontSize: '0.82rem', color: 'var(--text-muted)', textAlign: 'center', padding: '0.75rem' }}>
                        No notifications yet.
                      </p>
                    ) : (
                      notifications.slice(0, 5).map((n) => (
                        <div key={n.id} className={`ps-notif-item ${n.is_read ? '' : 'unread'}`}>
                          <div style={{ fontWeight: 600, fontSize: '0.84rem' }}>{n.title}</div>
                          <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', marginTop: 2 }}>{n.message}</div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            {!isDashboard && (
              <button
                type="button"
                className="ps-btn ps-btn-ghost ps-topbar-icon-btn"
                onClick={handleThemeToggle}
                aria-label="Toggle dark and light theme"
              >
                {theme === 'light' ? <Moon size={18} /> : <Sun size={18} />}
              </button>
            )}

            <button
              type="button"
              onClick={() => navigate('/profile')}
              className="ps-user-pill-btn ps-topbar-avatar-btn"
              aria-label="Student Profile"
              title="Open Profile"
            >
              {avatarSrc ? (
                <img
                  src={avatarSrc}
                  alt={user?.name || 'Student'}
                  className="ps-topbar-avatar-img"
                />
              ) : (
                <span className="ps-topbar-avatar-initial">
                  {(user?.name || 'U').charAt(0).toUpperCase()}
                </span>
              )}
              <span className="ps-user-pill-name">{user?.name || 'Student'}</span>
            </button>
          </div>
        </header>

        <main className="ps-shell-main">
          {premiumAlert && (
            <div className="ps-premium-gate-banner" id="react-premium-required-banner" role="alert">
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flex: 1, minWidth: 0 }}>
                <Crown size={17} style={{ flexShrink: 0, color: '#f59e0b' }} />
                <span>{premiumAlert.message}</span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexShrink: 0 }}>
                <button
                  type="button"
                  className="ps-btn ps-btn-primary"
                  style={{ padding: '0.35rem 0.7rem', minHeight: 32, fontSize: '0.78rem' }}
                  onClick={() => {
                    const target = premiumAlert.upgradeUrl || '/premium';
                    setPremiumAlert(null);
                    navigate(target);
                  }}
                >
                  Upgrade ₹49/mo
                </button>
                <button
                  type="button"
                  className="ps-btn ps-btn-ghost"
                  style={{ padding: '0.25rem', minHeight: 30 }}
                  aria-label="Dismiss upgrade alert"
                  onClick={() => setPremiumAlert(null)}
                >
                  <X size={15} />
                </button>
              </div>
            </div>
          )}
          {children}
        </main>

        <nav className="ps-mobile-bottom-nav" id="react-mobile-bottom-nav" aria-label="Mobile quick navigation">
          <Link to="/dashboard" className={`ps-bottom-link ${location.pathname === '/dashboard' ? 'active' : ''}`}>
            <LayoutDashboard size={18} />
            <span>Home</span>
          </Link>
          <Link to="/aptitude" className={`ps-bottom-link ${practiceActive ? 'active' : ''}`}>
            <Brain size={18} />
            <span>Practice</span>
          </Link>
          <Link to="/mock-interview" className={`ps-bottom-link ${location.pathname === '/mock-interview' ? 'active' : ''}`}>
            <Bot size={18} />
            <span>Voice AI</span>
          </Link>
          <Link to="/progress" className={`ps-bottom-link ${location.pathname === '/progress' ? 'active' : ''}`}>
            <BarChart3 size={18} />
            <span>Progress</span>
          </Link>
          <button
            type="button"
            className={`ps-bottom-link ps-bottom-more-btn ${drawerOpen ? 'active' : ''}`}
            onClick={() => setDrawerOpen(true)}
            aria-label="More modules"
          >
            <LayoutGrid size={18} />
            <span>More</span>
          </button>
        </nav>
      </div>
    </div>
  );
}
