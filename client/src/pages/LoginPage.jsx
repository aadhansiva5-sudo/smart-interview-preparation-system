import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertCircle, ArrowRight, BrainCircuit, Mail, ShieldAlert } from 'lucide-react';
import AuthTopBar from '../components/AuthTopBar';
import PasswordInput from '../components/PasswordInput';
import { apiCall } from '../services/api';
import { useAuth } from '../context/AuthContext';

export default function LoginPage() {
  const navigate = useNavigate();
  const { setOtpFlow } = useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [emailErr, setEmailErr] = useState('');
  const [pwErr, setPwErr] = useState('');
  const [globalErr, setGlobalErr] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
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
    <main className="ps-auth-screen" id="mobile-login-screen">
      <div className="ps-card ps-auth-card">
        <AuthTopBar backTo="/" backLabel="Back to Home" backId="btn-back-to-home" />

        <div className="ps-auth-logo-header">
          <div className="ps-auth-logo-mark" aria-hidden="true">
            <BrainCircuit size={25} />
          </div>
          <div className="ps-auth-brand-title">
            Prep<span className="ps-brand-highlight">Smart</span>
          </div>
          <h1 className="ps-auth-heading">Welcome Back</h1>
          <p className="ps-auth-sub">Sign in to continue your placement preparation</p>
        </div>

        <form onSubmit={handleSubmit} id="react-login-form" noValidate>
          <div className="ps-field">
            <label className="ps-field-label" htmlFor="login-email-input">
              Email Address
            </label>
            <div className="ps-input-box">
              <span className="ps-input-icon" aria-hidden="true">
                <Mail size={17} />
              </span>
              <input
                id="login-email-input"
                type="email"
                className={`ps-input ${emailErr ? 'is-error' : ''}`}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@example.com"
                autoComplete="email"
                aria-invalid={Boolean(emailErr)}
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
            id="login-password-input"
            label="Password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="current-password"
            error={pwErr}
          />

          <div className="ps-forgot-row">
            <Link to="/forgot-password" className="ps-link-btn" id="link-forgot-password">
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
            id="btn-sign-in"
            disabled={loading}
          >
            {loading && <span className="ps-spinner" aria-hidden="true" />}
            <span>{loading ? 'Signing In…' : 'Sign In'}</span>
            {!loading && <ArrowRight size={17} />}
          </button>
        </form>

        <div className="ps-divider">
          <span>New to PrepSmart?</span>
        </div>

        <button
          type="button"
          className="ps-btn ps-btn-outline ps-btn-block"
          id="btn-create-account"
          onClick={() => navigate('/register')}
        >
          Create Account
        </button>
      </div>
    </main>
  );
}
