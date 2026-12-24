import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  BrainCircuit,
  CheckCircle2,
  GraduationCap,
  Mail,
  Moon,
  ShieldAlert,
  Sun
} from 'lucide-react';
import PasswordInput from '../components/PasswordInput';
import { apiCall } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';

export default function LandingPage() {
  const navigate = useNavigate();
  const { setOtpFlow } = useAuth();
  const { theme, toggleTheme } = useTheme();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [emailErr, setEmailErr] = useState('');
  const [pwErr, setPwErr] = useState('');
  const [globalErr, setGlobalErr] = useState('');
  const [loading, setLoading] = useState(false);

  const handleDesktopLogin = async (e) => {
    e.preventDefault();
    setEmailErr('');
    setPwErr('');
    setGlobalErr('');

    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setEmailErr('Please enter a valid email address.');
      return;
    }
    if (!password) {
      setPwErr('Please enter your password.');
      return;
    }

    setLoading(true);
    const res = await apiCall('/api/auth/login', 'POST', { email: cleanEmail, password });
    setLoading(false);

    if (res.success && res.otpRequired) {
      setOtpFlow({
        email: cleanEmail,
        maskedEmail: res.maskedEmail || cleanEmail,
        mode: 'login',
        resetToken: null
      });
      navigate('/otp');
      return;
    }

    setGlobalErr(res.error || 'Invalid email or password.');
  };

  return (
    <div>
      <header className="ps-guest-header">
        <div className="ps-guest-header-inner">
          <Link to="/" className="ps-brand" aria-label="PrepSmart Home">
            <span className="ps-brand-badge">
              <BrainCircuit size={20} />
            </span>
            <span>
              Prep<span className="ps-brand-highlight">Smart</span>
            </span>
          </Link>

          <div className="ps-header-actions">
            <button
              type="button"
              className="ps-btn ps-btn-ghost"
              onClick={toggleTheme}
              aria-label="Toggle dark and light theme"
              title="Toggle Theme"
            >
              {theme === 'light' ? <Moon size={18} /> : <Sun size={18} />}
            </button>
            <button
              type="button"
              className="ps-btn ps-btn-outline"
              id="btn-landing-login"
              onClick={() => navigate('/login')}
            >
              Log In
            </button>
            <button
              type="button"
              className="ps-btn ps-btn-primary"
              id="btn-landing-register"
              onClick={() => navigate('/register')}
            >
              Create Account
            </button>
          </div>
        </div>
      </header>

      <main className="ps-landing-main">
        <div className="ps-landing-grid">
          <section>
            <div className="ps-hero-pill">
              <GraduationCap size={16} />
              <span>Structured Placement Preparation</span>
            </div>

            <h1 className="ps-hero-title">
              Prepare Smarter for Campus Placements &amp;{' '}
              <span className="ps-hero-accent">Technical Interviews</span>
            </h1>

            <p className="ps-hero-desc">
              Build placement readiness through adaptive aptitude drills, isolated Python &amp; multi-language coding practice, ATS resume analysis, and real-time Voice AI mock interviews.
            </p>

            <ul className="ps-hero-list">
              <li>
                <CheckCircle2 size={18} />
                <span>Role-tailored preparation paths &amp; adaptive drills</span>
              </li>
              <li>
                <CheckCircle2 size={18} />
                <span>Real-time Voice AI Mock Interview with 10-mark rubric feedback</span>
              </li>
              <li>
                <CheckCircle2 size={18} />
                <span>ATS resume gap matching &amp; knowledge tracing analytics</span>
              </li>
              <li>
                <CheckCircle2 size={18} />
                <span>Company-specific preparation roadmaps &amp; daily study coach</span>
              </li>
            </ul>

            <div className="ps-mobile-hero-cta">
              <button
                type="button"
                className="ps-btn ps-btn-primary ps-btn-block"
                onClick={() => navigate('/login')}
              >
                <span>Sign In to PrepSmart</span>
                <ArrowRight size={17} />
              </button>
              <button
                type="button"
                className="ps-btn ps-btn-outline ps-btn-block"
                onClick={() => navigate('/register')}
              >
                <span>Create Free Account</span>
              </button>
            </div>
          </section>

          <section className="ps-desktop-auth-slot" aria-label="Sign in card">
            <div className="ps-card ps-auth-card" style={{ maxWidth: 430, marginLeft: 'auto' }}>
              <div style={{ marginBottom: '1.25rem' }}>
                <h2 className="ps-auth-heading" style={{ marginTop: 0 }}>
                  Welcome Back
                </h2>
                <p className="ps-auth-sub">Sign in to continue your placement preparation</p>
              </div>

              <form onSubmit={handleDesktopLogin} noValidate>
                <div className="ps-field">
                  <label className="ps-field-label" htmlFor="desktop-login-email">
                    Email Address
                  </label>
                  <div className="ps-input-box">
                    <span className="ps-input-icon" aria-hidden="true">
                      <Mail size={17} />
                    </span>
                    <input
                      id="desktop-login-email"
                      type="email"
                      className={`ps-input ${emailErr ? 'is-error' : ''}`}
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="name@example.com"
                      autoComplete="email"
                    />
                  </div>
                  {emailErr && (
                    <div className="ps-field-error" role="alert">
                      <AlertCircle size={14} />
                      <span>{emailErr}</span>
                    </div>
                  )}
                </div>

                <PasswordInput
                  id="desktop-login-password"
                  label="Password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  error={pwErr}
                />

                <div className="ps-forgot-row">
                  <Link to="/forgot-password" className="ps-link-btn">
                    Forgot Password?
                  </Link>
                </div>

                {globalErr && (
                  <div className="ps-alert ps-alert-error" role="alert">
                    <ShieldAlert size={17} style={{ flexShrink: 0, marginTop: 1 }} />
                    <span>{globalErr}</span>
                  </div>
                )}

                <button
                  type="submit"
                  className="ps-btn ps-btn-primary ps-btn-block"
                  disabled={loading}
                >
                  {loading && <span className="ps-spinner" aria-hidden="true" />}
                  <span>{loading ? 'Signing In…' : 'Sign In'}</span>
                  {!loading && <ArrowRight size={17} />}
                </button>
              </form>

              <div className="ps-divider">
                <span>or</span>
              </div>

              <button
                type="button"
                className="ps-btn ps-btn-outline ps-btn-block"
                onClick={() => navigate('/register')}
              >
                Create Account
              </button>
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}
