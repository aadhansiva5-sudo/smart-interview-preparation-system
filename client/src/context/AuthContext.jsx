import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { apiCall } from '../services/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loadingSession, setLoadingSession] = useState(true);
  const [otpFlow, setOtpFlow] = useState({
    email: '',
    maskedEmail: '',
    mode: 'login', // 'login' | 'password_reset'
    resetToken: null
  });

  const refreshSession = useCallback(async ({ silent = false } = {}) => {
    if (!silent) setLoadingSession(true);
    const res = await apiCall('/api/auth/me', 'GET');
    if (res.success && res.user) {
      setUser(res.user);
    } else {
      setUser(null);
    }
    if (!silent) setLoadingSession(false);
    return res.user || null;
  }, []);

  useEffect(() => {
    refreshSession();
  }, [refreshSession]);

  const logout = useCallback(async () => {
    const res = await apiCall('/api/auth/logout', 'POST');
    if (res.success) {
      setUser(null);
      setOtpFlow({ email: '', maskedEmail: '', mode: 'login', resetToken: null });
    }
    return res;
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        setUser,
        loadingSession,
        refreshSession,
        logout,
        otpFlow,
        setOtpFlow
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
