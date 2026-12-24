import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import LandingPage from './pages/LandingPage';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import ForgotPasswordPage from './pages/ForgotPasswordPage';
import OtpPage from './pages/OtpPage';
import ResetPasswordPage from './pages/ResetPasswordPage';
import DashboardPage from './pages/DashboardPage';
import ProfilePage from './pages/ProfilePage';
import SettingsPage from './pages/SettingsPage';
import SubscriptionPage from './pages/SubscriptionPage';
import { ModuleBridgePage } from './pages/DashboardShellPage';

function GuestOnlyRoute({ children }) {
  const { user, loadingSession } = useAuth();
  if (loadingSession) return null;
  if (user) return <Navigate to="/dashboard" replace />;
  return children;
}

function ProtectedRoute({ children }) {
  const { user, loadingSession } = useAuth();
  if (loadingSession) return null;
  if (!user) return <Navigate to="/login" replace />;
  return children;
}

function AdminRoute({ children }) {
  const { user, loadingSession } = useAuth();
  if (loadingSession) return null;
  if (!user) return <Navigate to="/login" replace />;
  if (user.is_admin !== 1) return <Navigate to="/dashboard" replace />;
  return children;
}

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            <Route
              path="/"
              element={
                <GuestOnlyRoute>
                  <LandingPage />
                </GuestOnlyRoute>
              }
            />
            <Route
              path="/login"
              element={
                <GuestOnlyRoute>
                  <LoginPage />
                </GuestOnlyRoute>
              }
            />
            <Route
              path="/register"
              element={
                <GuestOnlyRoute>
                  <RegisterPage />
                </GuestOnlyRoute>
              }
            />
            <Route path="/forgot-password" element={<ForgotPasswordPage />} />
            <Route path="/otp" element={<OtpPage />} />
            <Route path="/reset-password" element={<ResetPasswordPage />} />

            <Route
              path="/dashboard"
              element={
                <ProtectedRoute>
                  <DashboardPage />
                </ProtectedRoute>
              }
            />
            <Route path="/aptitude" element={<ProtectedRoute><ModuleBridgePage title="Aptitude Practice" /></ProtectedRoute>} />
            <Route path="/coding" element={<ProtectedRoute><ModuleBridgePage title="Coding Practice" /></ProtectedRoute>} />
            <Route path="/technical" element={<ProtectedRoute><ModuleBridgePage title="Technical Interview" /></ProtectedRoute>} />
            <Route path="/mock-interview" element={<ProtectedRoute><ModuleBridgePage title="AI Mock Interview" /></ProtectedRoute>} />
            <Route path="/resume" element={<ProtectedRoute><ModuleBridgePage title="Resume Analyzer" /></ProtectedRoute>} />
            <Route path="/companies" element={<ProtectedRoute><ModuleBridgePage title="Company Preparation" /></ProtectedRoute>} />
            <Route path="/intelligence" element={<ProtectedRoute><ModuleBridgePage title="Placement Intelligence" /></ProtectedRoute>} />
            <Route path="/ai-coach" element={<ProtectedRoute><ModuleBridgePage title="AI Coach" /></ProtectedRoute>} />
            <Route path="/progress" element={<ProtectedRoute><ModuleBridgePage title="Reports & Analytics" /></ProtectedRoute>} />
            <Route path="/profile" element={<ProtectedRoute><ProfilePage /></ProtectedRoute>} />
            <Route path="/settings" element={<ProtectedRoute><SettingsPage /></ProtectedRoute>} />
            <Route path="/premium" element={<ProtectedRoute><SubscriptionPage /></ProtectedRoute>} />
            <Route path="/subscription" element={<ProtectedRoute><SubscriptionPage /></ProtectedRoute>} />
            <Route path="/admin" element={<AdminRoute><ModuleBridgePage title="Admin Panel" /></AdminRoute>} />

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </ThemeProvider>
  );
}
