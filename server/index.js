const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });
const express = require('express');
const session = require('express-session');
const fs = require('fs');
const cors = require('cors');

const authRoutes = require('./routes/auth');
const dashboardRoutes = require('./routes/dashboard');
const aptitudeRoutes = require('./routes/aptitude');
const codingRoutes = require('./routes/coding');
const technicalRoutes = require('./routes/technical');
const mockInterviewRoutes = require('./routes/mockInterview');
const resumeRoutes = require('./routes/resume');
const progressRoutes = require('./routes/progress');
const adminRoutes = require('./routes/admin');
const preferencesRoutes = require('./routes/preferences');
const aiCoachRoutes = require('./routes/aiCoach');
const companyPrepRoutes = require('./routes/companyPrep');
const intelligenceRoutes = require('./routes/intelligence');
const gamificationRoutes = require('./routes/gamification');
const communityRoutes = require('./routes/community');
const notificationsRoutes = require('./routes/notifications');
const subscriptionRoutes = require('./routes/subscription');
const { startDailyNotificationScheduler } = require('./services/dailyNotificationService');

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware: restrict CORS credentials to same-host, local dev origins (non-production), or explicitly configured origins
const devOrigins = process.env.NODE_ENV === 'production'
  ? []
  : ['http://localhost:3000', 'http://127.0.0.1:3000', 'http://localhost:5173', 'http://127.0.0.1:5173'];
const allowedOrigins = Array.from(new Set([
  ...devOrigins,
  ...(process.env.CORS_ORIGIN || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
]));

app.use(cors((req, callback) => {
  const origin = req.header('Origin');
  const host = req.header('Host');
  const isSameHost = !origin || (host && (origin === `http://${host}` || origin === `https://${host}`));
  const isAllowed = isSameHost || allowedOrigins.includes(origin);
  callback(null, { origin: isAllowed ? origin || false : false, credentials: isAllowed });
}));

app.use(express.json({
  verify: (req, res, buf) => {
    if (req.originalUrl && req.originalUrl.startsWith('/api/subscription/razorpay/webhook')) {
      req.rawBody = buf.toString('utf8');
    }
  }
}));
app.use(express.urlencoded({ extended: true }));

// Session Configuration
const sessionSecret = process.env.SESSION_SECRET || 'smart-interview-prep-secret-key-2026-dev-only';
if (!process.env.SESSION_SECRET) {
  console.warn('[WARN] SESSION_SECRET not set in .env — using insecure default (development only)');
}
app.use(
  session({
    secret: sessionSecret,
    resave: false,
    saveUninitialized: false,
    cookie: {
      secure: process.env.NODE_ENV === 'production',
      httpOnly: true,
      sameSite: 'lax',
      maxAge: 24 * 60 * 60 * 1000 // 1 day
    }
  })
);

// Device-separated SPA entry points:
// - Desktop / Laptop -> Original full PrepSmart UI (public/index.html)
// - Mobile devices   -> Mobile-optimized React app (client/dist/index.html)
const publicDir = path.join(__dirname, '..', 'public');
const reactDistDir = path.join(__dirname, '..', 'client', 'dist');
const reactIndexPath = path.join(reactDistDir, 'index.html');
const legacyIndexPath = path.join(publicDir, 'index.html');

function isMobileRequest(req) {
  if (req.get('sec-ch-ua-mobile') === '?1') return true;
  const ua = req.get('user-agent') || '';
  if (!ua || /iPad|Tablet/i.test(ua)) return false;
  return /Android|webOS|iPhone|iPod|BlackBerry|IEMobile|Opera Mini|\bMobile\b/i.test(ua);
}

function sendAppShell(res, filePath) {
  res.setHeader('Vary', 'User-Agent, Sec-CH-UA-Mobile');
  res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
  return res.sendFile(filePath);
}

// Mount static asset folders with index: false so `/` always flows through device detection
if (fs.existsSync(reactDistDir)) {
  app.use(express.static(reactDistDir, { index: false }));
}

app.use(express.static(publicDir, {
  index: false,
  setHeaders: (res, filePath) => {
    if (filePath.endsWith(`${path.sep}sw.js`) || filePath.endsWith('/sw.js')) {
      res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
      res.setHeader('Service-Worker-Allowed', '/');
    } else if (filePath.endsWith('.webmanifest')) {
      res.setHeader('Content-Type', 'application/manifest+json');
    }
  }
}));

// Explicit Classic / Rollback route (always serves Original UI)
app.get('/legacy', (req, res) => {
  return sendAppShell(res, legacyIndexPath);
});
// Serve uploaded avatars ONLY (never expose uploaded resumes publicly)
app.use('/uploads/avatars', express.static(path.join(__dirname, '..', 'uploads', 'avatars')));

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/aptitude', aptitudeRoutes);
app.use('/api/coding', codingRoutes);
app.use('/api/technical', technicalRoutes);
app.use('/api/mock-interview', mockInterviewRoutes);
app.use('/api/resume', resumeRoutes);
app.use('/api/progress', progressRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/preferences', preferencesRoutes);
app.use('/api/ai-coach', aiCoachRoutes);
app.use('/api/companies', companyPrepRoutes);
app.use('/api/intelligence', intelligenceRoutes);
app.use('/api/gamification', gamificationRoutes);
app.use('/api/community', communityRoutes);
app.use('/api/notifications', notificationsRoutes);
app.use('/api/subscription', subscriptionRoutes);



// Health check route
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', service: 'Smart Interview Preparation System API', timestamp: new Date() });
});

// Device-based SPA routing: Desktop/Laptop -> Original UI; Mobile -> React Mobile UI
app.get('*', (req, res) => {
  if (!req.path.startsWith('/api')) {
    const serveReactMobile = fs.existsSync(reactIndexPath) && isMobileRequest(req);
    return sendAppShell(res, serveReactMobile ? reactIndexPath : legacyIndexPath);
  } else {
    return res.status(404).json({ success: false, error: 'API endpoint not found' });
  }
});

// Start Server & Daily Motivational Notification Scheduler
app.listen(PORT, () => {
  startDailyNotificationScheduler();
  console.log(`====================================================`);
  console.log(`🚀 Smart Interview Prep System running on port ${PORT}`);
  console.log(`🔗 Local URL: http://localhost:${PORT}`);
  console.log(`====================================================`);
});
