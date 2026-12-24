import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertCircle, ArrowRight, BrainCircuit, Mail, ShieldAlert, User } from 'lucide-react';
import AuthTopBar from '../components/AuthTopBar';
import PasswordInput from '../components/PasswordInput';
import { apiCall } from '../services/api';
import { useAuth } from '../context/AuthContext';

export default function RegisterPage() {
  const navigate = useNavigate();
  const { setOtpFlow } = useAuth();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [targetRole, setTargetRole] = useState('Full Stack Developer');
  const [experienceLevel, setExperienceLevel] = useState('Entry Level (0-2 yrs)');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleRegister = async (e) => {
    e.preventDefault();
    setError('');

    if (name.trim().length < 2) {
      setError('Full name must be at least 2 characters.');
      return;
    }
    const cleanEmail = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setError('Please enter a valid email address.');
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters long.');
      return;
    }

    setLoading(true);
    const res = await apiCall('/api/auth/register', 'POST', {
      name: name.trim(),
      email: cleanEmail,
      password,
      targetRole,
      experienceLevel
    });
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

    setError(res.error || 'Could not create account. Please try again.');
  };

  return (
    <main className="ps-auth-screen" id="mobile-register-screen">
      <div className="ps-card ps-auth-card">
        <AuthTopBar backTo="/" backLabel="Back to Home" />

        <div className="ps-auth-logo-header">
          <div className="ps-auth-logo-mark" aria-hidden="true">
            <BrainCircuit size={25} />
          </div>
          <div className="ps-auth-brand-title">
            Prep<span className="ps-brand-highlight">Smart</span>
          </div>
          <h1 className="ps-auth-heading">Create Account</h1>
          <p className="ps-auth-sub">Start your structured placement preparation</p>
        </div>

        <form onSubmit={handleRegister} noValidate>
          <div className="ps-field">
            <label className="ps-field-label" htmlFor="reg-name-input">
              Full Name
            </label>
            <div className="ps-input-box">
              <span className="ps-input-icon" aria-hidden="true">
                <User size={17} />
              </span>
              <input
                id="reg-name-input"
                type="text"
                className="ps-input"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="John Doe"
                autoComplete="name"
              />
            </div>
          </div>

          <div className="ps-field">
            <label className="ps-field-label" htmlFor="reg-email-input">
              Email Address
            </label>
            <div className="ps-input-box">
              <span className="ps-input-icon" aria-hidden="true">
                <Mail size={17} />
              </span>
              <input
                id="reg-email-input"
                type="email"
                className="ps-input"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="john@example.com"
                autoComplete="email"
              />
            </div>
          </div>

          <PasswordInput
            id="reg-password-input"
            label="Password (min. 6 characters)"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Create a strong password"
            autoComplete="new-password"
          />

          <div className="ps-grid-2">
            <div className="ps-field">
              <label className="ps-field-label" htmlFor="reg-role-select">
                Target Role
              </label>
              <select
                id="reg-role-select"
                className="ps-input no-icon"
                value={targetRole}
                onChange={(e) => setTargetRole(e.target.value)}
              >
                <option value="Full Stack Developer">Full Stack Developer</option>
                <option value="Frontend Engineer">Frontend Engineer</option>
                <option value="Backend Engineer">Backend Engineer</option>
                <option value="Data Scientist">Data Scientist</option>
                <option value="DevOps & Cloud Engineer">DevOps &amp; Cloud Engineer</option>
                <option value="Product Manager">Product Manager</option>
              </select>
            </div>

            <div className="ps-field">
              <label className="ps-field-label" htmlFor="reg-exp-select">
                Experience
              </label>
              <select
                id="reg-exp-select"
                className="ps-input no-icon"
                value={experienceLevel}
                onChange={(e) => setExperienceLevel(e.target.value)}
              >
                <option value="Student / Fresher">Student / Fresher</option>
                <option value="Entry Level (0-2 yrs)">Entry Level (0-2 yrs)</option>
                <option value="Mid Level (2-5 yrs)">Mid Level (2-5 yrs)</option>
              </select>
            </div>
          </div>

          {error && (
            <div className="ps-alert ps-alert-error" role="alert">
              <ShieldAlert size={17} style={{ flexShrink: 0, marginTop: 1 }} />
              <span>{error}</span>
            </div>
          )}

          <button type="submit" className="ps-btn ps-btn-primary ps-btn-block" disabled={loading}>
            {loading && <span className="ps-spinner" aria-hidden="true" />}
            <span>{loading ? 'Creating Account…' : 'Create Free Account'}</span>
            {!loading && <ArrowRight size={17} />}
          </button>
        </form>

        <div className="ps-divider">
          <span>Already registered?</span>
        </div>

        <button
          type="button"
          className="ps-btn ps-btn-outline ps-btn-block"
          onClick={() => navigate('/login')}
        >
          Sign In
        </button>
      </div>
    </main>
  );
}
