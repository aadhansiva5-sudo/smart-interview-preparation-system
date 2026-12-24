import React, { useEffect, useRef, useState } from 'react';
import { CheckCircle2, Clock, ShieldAlert, ShieldCheck } from 'lucide-react';
import AuthTopBar from './AuthTopBar';
import { apiCall } from '../services/api';

export default function OtpPanel({
  email,
  maskedEmail,
  mode = 'login',
  onBack,
  onLoginSuccess,
  onResetOtpVerified
}) {
  const [digits, setDigits] = useState(['', '', '', '']);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [resending, setResending] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);
  const [expirySec, setExpirySec] = useState(300);
  const inputRefs = useRef([]);

  useEffect(() => {
    inputRefs.current[0]?.focus();
  }, []);

  useEffect(() => {
    if (expirySec <= 0) return;
    const t = setInterval(() => {
      setExpirySec((s) => (s > 0 ? s - 1 : 0));
    }, 1000);
    return () => clearInterval(t);
  }, [expirySec]);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const t = setInterval(() => {
      setResendCooldown((s) => (s > 0 ? s - 1 : 0));
    }, 1000);
    return () => clearInterval(t);
  }, [resendCooldown]);

  const handleDigitChange = (idx, raw) => {
    const clean = raw.replace(/\D/g, '');
    if (clean.length > 1) {
      const next = [...digits];
      clean
        .slice(0, 4 - idx)
        .split('')
        .forEach((ch, offset) => {
          next[idx + offset] = ch;
        });
      setDigits(next);
      const focusIdx = Math.min(idx + clean.length, 3);
      inputRefs.current[focusIdx]?.focus();
      return;
    }

    const next = [...digits];
    next[idx] = clean;
    setDigits(next);
    if (clean && idx < 3) {
      inputRefs.current[idx + 1]?.focus();
    }
  };

  const handleKeyDown = (idx, e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleVerify(e);
      return;
    }
    if (e.key === 'Backspace' && !digits[idx] && idx > 0) {
      e.preventDefault();
      const next = [...digits];
      next[idx - 1] = '';
      setDigits(next);
      inputRefs.current[idx - 1]?.focus();
    } else if (e.key === 'ArrowLeft' && idx > 0) {
      inputRefs.current[idx - 1]?.focus();
    } else if (e.key === 'ArrowRight' && idx < 3) {
      inputRefs.current[idx + 1]?.focus();
    }
  };

  const handlePaste = (e) => {
    e.preventDefault();
    const pasted = (e.clipboardData || window.clipboardData)
      .getData('text')
      .replace(/\D/g, '')
      .slice(0, 4);
    if (!pasted) return;
    const next = ['', '', '', ''];
    pasted.split('').forEach((ch, i) => {
      next[i] = ch;
    });
    setDigits(next);
    inputRefs.current[Math.min(pasted.length - 1, 3)]?.focus();
  };

  const handleVerify = async (e) => {
    if (e) e.preventDefault();
    if (submitting || expirySec <= 0) return;

    const code = digits.join('');
    setError('');
    if (!/^\d{4}$/.test(code)) {
      setError('Please enter all 4 digits of your verification code.');
      return;
    }

    setSubmitting(true);
    const endpoint =
      mode === 'password_reset' ? '/api/auth/forgot-password/verify-otp' : '/api/auth/otp/verify';
    const res = await apiCall(endpoint, 'POST', { email, otp: code });

    if (mode === 'password_reset' && res.success && res.resetToken) {
      setSuccessMsg('OTP verified! Continuing to reset password…');
      setTimeout(() => {
        setSubmitting(false);
        onResetOtpVerified?.(res.resetToken);
      }, 500);
      return;
    }

    if (mode === 'login' && res.success && res.user) {
      setSuccessMsg('OTP verified! Opening your dashboard…');
      setTimeout(() => {
        setSubmitting(false);
        onLoginSuccess?.(res.user);
      }, 500);
      return;
    }

    setSubmitting(false);
    setError(res.error || 'Incorrect OTP. Please try again.');
  };

  const handleResend = async () => {
    if (resending || resendCooldown > 0) return;
    setError('');
    setResending(true);
    const endpoint =
      mode === 'password_reset' ? '/api/auth/forgot-password/resend' : '/api/auth/otp/resend';
    const res = await apiCall(endpoint, 'POST', { email });
    setResending(false);

    if (res.success) {
      setDigits(['', '', '', '']);
      setExpirySec(300);
      setResendCooldown(60);
      inputRefs.current[0]?.focus();
    } else {
      setError(res.error || 'Unable to resend verification code right now.');
      if (typeof res.waitSeconds === 'number' && res.waitSeconds > 0) {
        setResendCooldown(Math.ceil(res.waitSeconds));
      }
    }
  };

  const mins = Math.floor(expirySec / 60);
  const secs = String(expirySec % 60).padStart(2, '0');

  return (
    <div className="ps-card ps-auth-card" id="react-otp-panel">
      <AuthTopBar onBackClick={onBack} backLabel="Back" />

      <div className="ps-auth-logo-header">
        <div className="ps-auth-logo-mark">
          <ShieldCheck size={24} />
        </div>
        <h2 className="ps-auth-heading">
          {mode === 'password_reset' ? 'Verify Reset Code' : 'Verify Your Identity'}
        </h2>
        <p className="ps-auth-sub">
          {mode === 'password_reset'
            ? 'If registered, a 4-digit reset code was sent to '
            : 'We sent a 4-digit code to '}
          <strong style={{ color: 'var(--text-primary)' }}>{maskedEmail || email}</strong>
        </p>
      </div>

      <form onSubmit={handleVerify} noValidate>
        <div className="ps-otp-grid" role="group" aria-label="4-digit verification code">
          {digits.map((d, idx) => (
            <input
              key={idx}
              ref={(el) => {
                inputRefs.current[idx] = el;
              }}
              className={`ps-otp-digit ${d ? 'is-filled' : ''}`}
              type="text"
              inputMode="numeric"
              pattern="[0-9]*"
              size={1}
              maxLength={idx === 0 ? 4 : 1}
              autoComplete={idx === 0 ? 'one-time-code' : 'off'}
              aria-label={`OTP digit ${idx + 1}`}
              value={d}
              onFocus={(e) => e.target.select()}
              onChange={(e) => handleDigitChange(idx, e.target.value)}
              onKeyDown={(e) => handleKeyDown(idx, e)}
              onPaste={handlePaste}
            />
          ))}
        </div>

        {error && (
          <div className="ps-alert ps-alert-error" role="alert">
            <ShieldAlert size={17} style={{ flexShrink: 0, marginTop: 1 }} />
            <span>{error}</span>
          </div>
        )}

        {successMsg && (
          <div className="ps-alert ps-alert-success" role="status">
            <CheckCircle2 size={17} style={{ flexShrink: 0, marginTop: 1 }} />
            <span>{successMsg}</span>
          </div>
        )}

        <button
          type="submit"
          className="ps-btn ps-btn-primary ps-btn-block ps-otp-verify-btn"
          disabled={submitting || expirySec <= 0}
        >
          {submitting && <span className="ps-spinner" aria-hidden="true" />}
          <span>{submitting ? 'Verifying…' : 'Verify OTP'}</span>
        </button>
      </form>

      <div className="ps-otp-resend-row">
        <span>Didn&apos;t receive the code?</span>
        <button
          type="button"
          className="ps-link-btn ps-otp-resend-btn"
          disabled={resending || resendCooldown > 0}
          onClick={handleResend}
        >
          {resending
            ? 'Sending…'
            : resendCooldown > 0
              ? `Resend (${resendCooldown}s)`
              : 'Resend OTP'}
        </button>
      </div>

      <div
        className={`ps-otp-expiry-row ${expirySec <= 60 ? 'is-urgent' : ''}`}
        style={{
          color: expirySec <= 60 ? '#f87171' : 'var(--text-muted)'
        }}
      >
        <Clock size={14} />
        <span>
          {expirySec > 0 ? `Code expires in ${mins}:${secs}` : 'OTP expired — please resend'}
        </span>
      </div>
    </div>
  );
}
