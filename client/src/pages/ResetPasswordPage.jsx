import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CheckCircle2, ShieldAlert, ShieldCheck } from 'lucide-react';
import AuthTopBar from '../components/AuthTopBar';
import PasswordInput from '../components/PasswordInput';
import { apiCall } from '../services/api';
import { useAuth } from '../context/AuthContext';

function validateStrongPassword(pw) {
  if (!pw || pw.length < 8) return 'Password must be at least 8 characters long.';
  if (!/[A-Z]/.test(pw) || !/[a-z]/.test(pw)) return 'Include both uppercase and lowercase letters.';
  if (!/[0-9]/.test(pw)) return 'Include at least one number.';
  if (!/[^A-Za-z0-9]/.test(pw)) return 'Include at least one special character.';
  return '';
}

export default function ResetPasswordPage() {
  const navigate = useNavigate();
  const { otpFlow, setOtpFlow } = useAuth();

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [pwErr, setPwErr] = useState('');
  const [confirmErr, setConfirmErr] = useState('');
  const [globalErr, setGlobalErr] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!otpFlow.resetToken) {
      navigate('/forgot-password', { replace: true });
    }
  }, [otpFlow.resetToken, navigate]);

  const hasLen = newPassword.length >= 8;
  const hasCase = /[A-Z]/.test(newPassword) && /[a-z]/.test(newPassword);
  const hasNum = /[0-9]/.test(newPassword);
  const hasSym = /[^A-Za-z0-9]/.test(newPassword);
  const strengthScore = [hasLen, newPassword.length >= 12, hasCase, hasNum, hasSym].filter(Boolean).length;
  const barColors = ['transparent', '#ef4444', '#f59e0b', '#3b82f6', '#10b981', '#059669'];

  const handleSubmit = async (e) => {
    e.preventDefault();
    setPwErr('');
    setConfirmErr('');
    setGlobalErr('');

    const sErr = validateStrongPassword(newPassword);
    if (sErr) {
      setPwErr(sErr);
      return;
    }
    if (newPassword !== confirmPassword) {
      setConfirmErr('Passwords do not match.');
      return;
    }

    setLoading(true);
    const res = await apiCall('/api/auth/reset-password', 'POST', {
      resetToken: otpFlow.resetToken,
      newPassword,
      confirmPassword
    });
    setLoading(false);

    if (res.success) {
      setOtpFlow({ email: '', maskedEmail: '', mode: 'login', resetToken: null });
      setSuccessMsg('Password updated successfully! Redirecting to Sign In…');
      setTimeout(() => navigate('/login', { replace: true }), 900);
      return;
    }

    setGlobalErr(res.error || 'Failed to update password.');
  };

  if (!otpFlow.resetToken) return null;

  return (
    <main className="ps-auth-screen">
      <div className="ps-card ps-auth-card">
        <AuthTopBar backTo="/login" backLabel="Back to Sign In" />

        <div className="ps-auth-logo-header">
          <div className="ps-auth-logo-mark" aria-hidden="true">
            <ShieldCheck size={24} />
          </div>
          <h1 className="ps-auth-heading">Create New Password</h1>
          <p className="ps-auth-sub">Verified for {otpFlow.email}</p>
        </div>

        <form onSubmit={handleSubmit} noValidate>
          <PasswordInput
            id="reset-pw-input"
            label="New Password"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            placeholder="Strong password (8+ chars)"
            autoComplete="new-password"
            error={pwErr}
          />

          <div className="ps-strength-bar-track" style={{ marginTop: '-0.5rem', marginBottom: '0.35rem' }}>
            <div
              className="ps-strength-bar-fill"
              style={{
                width: `${(strengthScore / 5) * 100}%`,
                backgroundColor: barColors[strengthScore]
              }}
            />
          </div>

          <ul className="ps-strength-rules" style={{ marginBottom: '0.9rem' }}>
            <li className={hasLen ? 'met' : ''}>{hasLen ? '✓' : '○'} 8+ characters</li>
            <li className={hasCase ? 'met' : ''}>{hasCase ? '✓' : '○'} Upper &amp; lowercase</li>
            <li className={hasNum ? 'met' : ''}>{hasNum ? '✓' : '○'} At least 1 number</li>
            <li className={hasSym ? 'met' : ''}>{hasSym ? '✓' : '○'} At least 1 symbol</li>
          </ul>

          <PasswordInput
            id="reset-confirm-input"
            label="Confirm New Password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            placeholder="Re-enter your password"
            autoComplete="new-password"
            error={confirmErr}
          />

          {globalErr && (
            <div className="ps-alert ps-alert-error" role="alert">
              <ShieldAlert size={17} style={{ flexShrink: 0, marginTop: 1 }} />
              <span>{globalErr}</span>
            </div>
          )}

          {successMsg && (
            <div className="ps-alert ps-alert-success" role="status">
              <CheckCircle2 size={17} style={{ flexShrink: 0, marginTop: 1 }} />
              <span>{successMsg}</span>
            </div>
          )}

          <button type="submit" className="ps-btn ps-btn-primary ps-btn-block" disabled={loading}>
            {loading && <span className="ps-spinner" aria-hidden="true" />}
            <span>{loading ? 'Updating Password…' : 'Update Password'}</span>
          </button>
        </form>
      </div>
    </main>
  );
}
