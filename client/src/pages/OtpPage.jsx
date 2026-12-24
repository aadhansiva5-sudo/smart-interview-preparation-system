import React, { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import OtpPanel from '../components/OtpPanel';
import { useAuth } from '../context/AuthContext';

export default function OtpPage() {
  const navigate = useNavigate();
  const { otpFlow, setOtpFlow, setUser, refreshSession } = useAuth();

  useEffect(() => {
    if (!otpFlow.email) {
      navigate('/login', { replace: true });
    }
  }, [otpFlow.email, navigate]);

  if (!otpFlow.email) return null;

  return (
    <main className="ps-auth-screen">
      <OtpPanel
        email={otpFlow.email}
        maskedEmail={otpFlow.maskedEmail}
        mode={otpFlow.mode}
        onBack={() => navigate(otpFlow.mode === 'password_reset' ? '/forgot-password' : '/login')}
        onLoginSuccess={async (loggedUser) => {
          setUser(loggedUser);
          await refreshSession();
          navigate('/dashboard', { replace: true });
        }}
        onResetOtpVerified={(resetToken) => {
          setOtpFlow((prev) => ({ ...prev, resetToken }));
          navigate('/reset-password', { replace: true });
        }}
      />
    </main>
  );
}
