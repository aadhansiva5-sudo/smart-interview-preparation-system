import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertCircle, ArrowRight, KeyRound, Mail, ShieldAlert } from 'lucide-react';
import AuthTopBar from '../components/AuthTopBar';
import { apiCall } from '../services/api';
import { useAuth } from '../context/AuthContext';

export default function ForgotPasswordPage() {
  const navigate = useNavigate();
  const { setOtpFlow } = useAuth();

  const [email, setEmail] = useState('');
  const [emailErr, setEmailErr] = useState('');
  const [globalErr, setGlobalErr] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setEmailErr('');
    setGlobalErr('');

    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setEmailErr('Please enter a valid registered email address.');
      return;
    }

    setLoading(true);
    const res = await apiCall('/api/auth/forgot-password', 'POST', { email: cleanEmail });
    setLoading(false);

    if (res.success && res.otpRequired) {
      setOtpFlow({
        email: cleanEmail,
        maskedEmail: res.maskedEmail || cleanEmail,
        mode: 'password_reset',
        resetToken: null
      });
      navigate('/otp');
      return;
    }

    setGlobalErr(res.error || 'Unable to process password reset request right now.');
  };

  return (
    <main className="ps-auth-screen" id="mobile-forgot-screen">
      <div className="ps-card ps-auth-card">
        <AuthTopBar backTo="/login" backLabel="Back to Sign In" />

        <div className="ps-auth-logo-header">
          <div className="ps-auth-logo-mark" aria-hidden="true">
            <KeyRound size={24} />
          </div>
          <h1 className="ps-auth-heading">Forgot Password?</h1>
          <p className="ps-auth-sub">
            Enter your registered email and we&apos;ll send a 4-digit reset code.
          </p>
        </div>

        <form onSubmit={handleSubmit} noValidate>
          <div className="ps-field">
            <label className="ps-field-label" htmlFor="forgot-email-input">
              Registered Email Address
            </label>
            <div className="ps-input-box">
              <span className="ps-input-icon" aria-hidden="true">
                <Mail size={17} />
              </span>
              <input
                id="forgot-email-input"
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

          {globalErr && (
            <div className="ps-alert ps-alert-error" role="alert">
              <ShieldAlert size={17} style={{ flexShrink: 0, marginTop: 1 }} />
              <span>{globalErr}</span>
            </div>
          )}

          <button type="submit" className="ps-btn ps-btn-primary ps-btn-block" disabled={loading}>
            {loading && <span className="ps-spinner" aria-hidden="true" />}
            <span>{loading ? 'Sending Code…' : 'Send Reset OTP'}</span>
            {!loading && <ArrowRight size={17} />}
          </button>
        </form>
      </div>
    </main>
  );
}
