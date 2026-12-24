const express = require('express');
const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const { dbAsync } = require('../db');

const router = express.Router();

// ============================================================
//  Rate limiting helpers (in-memory, per-process)
// ============================================================
const loginAttempts = new Map();     // ip -> { count, resetAt }
const otpSendAttempts = new Map();   // email -> { count, resetAt }
const otpVerifyAttempts = new Map(); // ip -> { count, resetAt }

const WINDOW_MS = 15 * 60 * 1000;   // 15 min window
const MAX_LOGIN_ATTEMPTS = 10;       // per IP per window
const MAX_OTP_RESEND = 5;            // per email per window
const MAX_OTP_VERIFY_ATTEMPTS = 5;   // per OTP record
const MAX_OTP_VERIFY_IP = 20;        // per IP per window

function checkRateLimit(map, key, max) {
  const now = Date.now();
  const entry = map.get(key);
  if (!entry || now > entry.resetAt) {
    map.set(key, { count: 1, resetAt: now + WINDOW_MS });
    return false; // not limited
  }
  entry.count += 1;
  if (entry.count > max) return true; // limited
  return false;
}

// ============================================================
//  OTP helpers
// ============================================================
const OTP_EXPIRY_SECONDS = 5 * 60; // 5 minutes

/**
 * Generate a cryptographically secure 4-digit OTP.
 * Returns the plaintext OTP (never stored) and its bcrypt hash.
 */
async function generateOTP() {
  // randomInt(min, max) is [min, max) — use 10000 so 9999 is reachable
  const raw = crypto.randomInt(1000, 10000).toString();
  const hash = await bcrypt.hash(raw, 10);
  return { raw, hash };
}

/**
 * Read and validate dedicated OTP SMTP + sender configuration from environment variables.
 * Never derives the sender address from any user/recipient email or falls back to SMTP_USER.
 */
function getOtpEmailConfig() {
  const host = (process.env.SMTP_HOST || '').trim();
  const port = parseInt(process.env.SMTP_PORT || '587', 10);
  const user = (process.env.SMTP_USER || '').trim();
  const pass = process.env.SMTP_PASS || '';
  const fromEmail = (process.env.OTP_FROM_EMAIL || '').trim();
  const fromName = (process.env.OTP_FROM_NAME || 'Smart Placement Preparation System').trim() || 'Smart Placement Preparation System';

  const missing = [];
  if (!host) missing.push('SMTP_HOST');
  if (!user) missing.push('SMTP_USER');
  if (!pass) missing.push('SMTP_PASS');
  if (!fromEmail) missing.push('OTP_FROM_EMAIL');

  const isValidFromEmail = !!fromEmail && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(fromEmail);
  return {
    host,
    port: Number.isFinite(port) && port > 0 ? port : 587,
    user,
    pass,
    fromEmail,
    fromName,
    missing,
    isValidFromEmail,
    isConfigured: missing.length === 0 && isValidFromEmail
  };
}

const RESET_TOKEN_EXPIRY_SECONDS = 10 * 60; // 10 minutes
const resetRequestAttempts = new Map();     // ip -> { count, resetAt }

function maskEmailAddress(email) {
  return String(email || '').replace(/(.{2})(.*)(@.*)/, (_, a, b, c) => a + '*'.repeat(Math.max(b.length, 4)) + c);
}

function validateStrongPassword(pw) {
  if (typeof pw !== 'string' || pw.length < 8) {
    return 'Password must be at least 8 characters long.';
  }
  if (!/[A-Z]/.test(pw) || !/[a-z]/.test(pw)) {
    return 'Password must contain both uppercase and lowercase letters.';
  }
  if (!/[0-9]/.test(pw)) {
    return 'Password must include at least one number.';
  }
  if (!/[^A-Za-z0-9]/.test(pw)) {
    return 'Password must include at least one special character (e.g. !@#$%).';
  }
  return null;
}

/**
 * Send OTP email via nodemailer using dedicated PrepSmart SMTP & sender configuration.
 * Throws on missing configuration, invalid sender/recipient separation, or delivery failure —
 * callers must handle this and return a real error; never pretend the OTP was delivered when it was not.
 */
async function sendOTPEmail(recipientEmail, otp, { purpose = 'login' } = {}) {
  const toEmail = String(recipientEmail || '').trim().toLowerCase();
  if (!toEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(toEmail)) {
    const err = new Error('Cannot send OTP: invalid registered recipient email.');
    err.code = 'OTP_INVALID_RECIPIENT';
    throw err;
  }

  const cfg = getOtpEmailConfig();
  if (!cfg.isConfigured) {
    const detail = cfg.missing.length > 0
      ? `Missing email configuration: ${cfg.missing.join(', ')}.`
      : 'Invalid OTP_FROM_EMAIL address configured.';
    const err = new Error(`OTP email service is not properly configured. ${detail}`);
    err.code = 'OTP_CONFIG_MISSING';
    throw err;
  }

  const nodemailer = require('nodemailer');

  const sender = { name: cfg.fromName, address: cfg.fromEmail };
  const isReset = purpose === 'password_reset';
  const subject = isReset
    ? 'Your PrepSmart Password Reset Code'
    : 'Your PrepSmart OTP Verification Code';
  const introText = isReset
    ? 'Use the one-time verification code below to reset your PrepSmart account password. This code expires in <strong style="color:#f8fafc;">5 minutes</strong>.'
    : 'Use the one-time verification code below to complete your PrepSmart sign-in. This code expires in <strong style="color:#f8fafc;">5 minutes</strong>.';
  const securityFooter = isReset
    ? 'Do not share this code with anyone. If you did not request a password reset, you can safely ignore this email — your password has not changed.'
    : 'Do not share this code with anyone. PrepSmart will never ask you for your verification code outside the login screen.';

  const mailPayload = {
    from: sender,
    replyTo: sender,
    to: toEmail,
    envelope: {
      from: cfg.fromEmail,
      to: toEmail
    },
    subject,
    text: [
      'PrepSmart — Smart Placement Preparation System',
      '',
      isReset ? `Your password reset OTP code is: ${otp}` : `Your OTP verification code is: ${otp}`,
      '',
      'This code expires in 5 minutes.',
      'Do not share this code with anyone.',
      '',
      isReset
        ? 'If you did not request a password reset, you can safely ignore this email.'
        : 'If you did not request this verification code, you can safely ignore this email.'
    ].join('\n'),
    html: `
      <div style="font-family:'Inter',Arial,sans-serif;max-width:500px;margin:0 auto;background:#0f172a;color:#f8fafc;padding:32px;border-radius:16px;border:1px solid #1e293b;">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin-bottom:24px;">
          <tr>
            <td style="vertical-align:middle;width:44px;">
              <div style="width:40px;height:40px;border-radius:10px;background:linear-gradient(135deg,#6366f1,#8b5cf6);color:#ffffff;font-weight:800;font-size:16px;line-height:40px;text-align:center;font-family:'Outfit','Inter',Arial,sans-serif;">PS</div>
            </td>
            <td style="vertical-align:middle;padding-left:12px;">
              <div style="font-size:20px;font-weight:800;letter-spacing:-0.02em;color:#f8fafc;">Prep<span style="color:#818cf8;">Smart</span></div>
              <div style="font-size:12px;color:#94a3b8;margin-top:2px;">${cfg.fromName}</div>
            </td>
          </tr>
        </table>
        <p style="color:#cbd5e1;font-size:14px;line-height:1.6;margin:0 0 20px;">${introText}</p>
        <div style="background:#1e293b;border:1px solid #334155;border-radius:12px;padding:24px;text-align:center;letter-spacing:12px;font-size:36px;font-weight:800;color:#f8fafc;font-family:monospace;">
          ${otp}
        </div>
        <p style="color:#64748b;font-size:12px;line-height:1.5;margin:24px 0 0;border-top:1px solid #1e293b;padding-top:16px;">${securityFooter}</p>
      </div>
    `
  };

  async function attemptSend(transportConfig) {
    const transporter = nodemailer.createTransport({
      host: cfg.host,
      auth: { user: cfg.user, pass: cfg.pass },
      pool: false,
      family: 4, // Force IPv4 to avoid slow/broken IPv6 SMTP routes on Windows
      connectionTimeout: 8000,
      greetingTimeout: 8000,
      socketTimeout: 15000,
      ...transportConfig
    });
    try {
      return await transporter.sendMail(mailPayload);
    } finally {
      if (typeof transporter.close === 'function') {
        transporter.close();
      }
    }
  }

  let info;
  try {
    info = await attemptSend({
      port: cfg.port,
      secure: cfg.port === 465
    });
  } catch (firstErr) {
    const isTransient =
      ['ETIMEDOUT', 'ESOCKET', 'ECONNRESET', 'ECONNREFUSED', 'EAI_AGAIN', 'EDNS', 'ENOTFOUND'].includes(firstErr.code) ||
      /timeout/i.test(firstErr.message || '');
    if (!isTransient) throw firstErr;

    // One clean retry via STARTTLS (587) if primary was 465, or retry primary port
    const fallbackOpts = cfg.port === 465
      ? { port: 587, secure: false, requireTLS: true }
      : { port: cfg.port, secure: cfg.port === 465 };
    console.warn(`[OTP] Primary SMTP attempt failed (${firstErr.code || firstErr.message}); retrying via port ${fallbackOpts.port}...`);
    info = await attemptSend(fallbackOpts);
  }

  const accepted = Array.isArray(info?.accepted) ? info.accepted : [];
  const rejected = Array.isArray(info?.rejected) ? info.rejected : [];
  const messageId = info?.messageId || 'unknown';

  console.log(
    `[OTP] SMTP sendMail result (${purpose}): accepted=${JSON.stringify(accepted)} rejected=${JSON.stringify(rejected)} messageId=${messageId}`
  );

  if (!info || accepted.length === 0 || (rejected.length > 0 && accepted.length === 0)) {
    const err = new Error('OTP email was not accepted by the SMTP server.');
    err.code = 'OTP_DELIVERY_REJECTED';
    err.rejected = rejected;
    throw err;
  }

  return { accepted, rejected, messageId };
}

// ============================================================
//  POST /api/auth/register
// ============================================================
router.post('/register', async (req, res) => {
  const ip = req.ip || req.connection.remoteAddress;
  if (checkRateLimit(loginAttempts, `reg_${ip}`, MAX_LOGIN_ATTEMPTS)) {
    return res.status(429).json({ success: false, error: 'Too many registration attempts. Please wait 15 minutes and try again.' });
  }

  try {
    const { name, email, password, targetRole, experienceLevel } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({ success: false, error: 'Name, email, and password are required.' });
    }

    const trimmedEmail = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      return res.status(400).json({ success: false, error: 'Please enter a valid email address.' });
    }
    if (password.length < 6) {
      return res.status(400).json({ success: false, error: 'Password must be at least 6 characters long.' });
    }
    if (name.trim().length < 2) {
      return res.status(400).json({ success: false, error: 'Name must be at least 2 characters.' });
    }

    const existingUser = await dbAsync.get('SELECT id FROM users WHERE email = ?', [trimmedEmail]);
    if (existingUser) {
      return res.status(400).json({ success: false, error: 'An account with this email already exists.' });
    }

    // Check per-email OTP send rate limit before creating the account
    if (checkRateLimit(otpSendAttempts, trimmedEmail, MAX_OTP_RESEND)) {
      return res.status(429).json({ success: false, error: 'Too many OTP requests for this email. Please wait 15 minutes.' });
    }

    const saltRounds = 10;
    const passwordHash = await bcrypt.hash(password, saltRounds);
    const role = targetRole || 'Full Stack Developer';
    const exp = experienceLevel || 'Entry Level';

    const result = await dbAsync.run(
      `INSERT INTO users (name, email, password_hash, target_role, experience_level) VALUES (?, ?, ?, ?, ?)`,
      [name.trim(), trimmedEmail, passwordHash, role, exp]
    );
    const userId = result.id;

    await dbAsync.run(
      `INSERT INTO student_stats (user_id, readiness_score, interviews_completed, practice_hours, topics_mastered) VALUES (?, ?, ?, ?, ?)`,
      [userId, 65, 0, 0.0, 0]
    );

    // Generate and send OTP — do NOT create an authenticated session yet
    const { raw, hash } = await generateOTP();
    const expiresAt = Math.floor(Date.now() / 1000) + OTP_EXPIRY_SECONDS;

    await dbAsync.run(
      `INSERT INTO otp_verifications (email, otp_hash, expires_at, resend_count, last_resend_at)
       VALUES (?, ?, ?, 0, strftime('%s','now'))`,
      [trimmedEmail, hash, expiresAt]
    );

    try {
      await sendOTPEmail(trimmedEmail, raw);
    } catch (mailErr) {
      console.error(`[OTP] Registration email delivery FAILED [code=${mailErr.code || 'UNKNOWN'}, smtp=${mailErr.responseCode || 'N/A'}, cmd=${mailErr.command || 'N/A'}]:`, mailErr.message);
      // Invalidate the OTP so it can't be used
      await dbAsync.run(`UPDATE otp_verifications SET used = 1 WHERE email = ? AND used = 0`, [trimmedEmail]);
      return res.status(500).json({
        success: false,
        error: (mailErr.code === 'OTP_CONFIG_MISSING' || mailErr.code === 'OTP_INVALID_SENDER')
          ? 'Account created, but verification email could not be sent because server dedicated sender configuration is incomplete or invalid. Please contact support.'
          : 'Account created, but failed to send verification email. Please try again later.'
      });
    }

    // Clear any prior authenticated state and store only the pending email until OTP is verified
    delete req.session.userId;
    delete req.session.otpVerified;
    req.session.otpPendingEmail = trimmedEmail;

    const maskedEmail = trimmedEmail.replace(/(.{2})(.*)(@.*)/, (_, a, b, c) => a + '*'.repeat(Math.max(b.length, 4)) + c);

    return res.status(201).json({
      success: true,
      otpRequired: true,
      message: 'Account created! A 4-digit verification code has been sent to your email.',
      maskedEmail,
      devMode: false
    });

  } catch (error) {
    console.error('Registration Error:', error);
    return res.status(500).json({ success: false, error: 'Internal server error during registration.' });
  }
});

// ============================================================
//  POST /api/auth/login
//
//  Step 1 of the mandatory 2FA login flow:
//    1. Validate email + password against the database.
//    2. On credential match: generate OTP, send to email, store only the hash.
//    3. DO NOT create an authenticated session yet.
//    4. Respond with { otpRequired: true, maskedEmail, devMode }.
//    5. The client shows the OTP panel.
//    6. Session is created ONLY after /otp/verify succeeds.
// ============================================================
router.post('/login', async (req, res) => {
  const ip = req.ip || req.connection.remoteAddress;
  if (checkRateLimit(loginAttempts, ip, MAX_LOGIN_ATTEMPTS)) {
    return res.status(429).json({ success: false, error: 'Too many login attempts. Please wait 15 minutes and try again.' });
  }

  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ success: false, error: 'Email and password are required.' });
    }

    const trimmedEmail = email.trim().toLowerCase();
    const user = await dbAsync.get('SELECT * FROM users WHERE email = ?', [trimmedEmail]);

    // Use constant-time compare to prevent user enumeration via timing
    const dummyHash = '$2a$10$invalidhashforcomparison1234567890abcdefghijk';
    const isMatch = user
      ? await bcrypt.compare(password, user.password_hash)
      : await bcrypt.compare(password, dummyHash).then(() => false);

    if (!user || !isMatch) {
      return res.status(401).json({ success: false, error: 'Invalid email or password.' });
    }

    // ---- Credentials verified — now start the OTP flow ----

    // Check per-email OTP send rate limit
    if (checkRateLimit(otpSendAttempts, trimmedEmail, MAX_OTP_RESEND)) {
      return res.status(429).json({ success: false, error: 'Too many OTP requests for this account. Please wait 15 minutes.' });
    }

    // Invalidate any existing unused login OTPs for this user
    await dbAsync.run(`UPDATE otp_verifications SET used = 1 WHERE email = ? AND (purpose = 'login' OR purpose IS NULL) AND used = 0`, [trimmedEmail]);

    const { raw, hash } = await generateOTP();
    const expiresAt = Math.floor(Date.now() / 1000) + OTP_EXPIRY_SECONDS;

    await dbAsync.run(
      `INSERT INTO otp_verifications (email, otp_hash, purpose, expires_at, resend_count, last_resend_at)
       VALUES (?, ?, 'login', ?, 0, strftime('%s','now'))`,
      [trimmedEmail, hash, expiresAt]
    );

    // Attempt email delivery to the user's registered email — if it fails, invalidate the OTP and report the real error
    try {
      await sendOTPEmail(user.email, raw);
    } catch (mailErr) {
      console.error(`[OTP] Email delivery FAILED [code=${mailErr.code || 'UNKNOWN'}, smtp=${mailErr.responseCode || 'N/A'}, cmd=${mailErr.command || 'N/A'}]:`, mailErr.message);
      await dbAsync.run(`UPDATE otp_verifications SET used = 1 WHERE email = ? AND used = 0`, [trimmedEmail]);
      return res.status(500).json({
        success: false,
        error: (mailErr.code === 'OTP_CONFIG_MISSING' || mailErr.code === 'OTP_INVALID_SENDER')
          ? 'Unable to send OTP email: dedicated PrepSmart sender configuration is missing or invalid.'
          : 'Failed to send OTP email. Please check email server configuration or try again later.'
      });
    }

    // Clear any prior authenticated state and store only the pending email until OTP is verified
    delete req.session.userId;
    delete req.session.otpVerified;
    req.session.otpPendingEmail = user.email;

    const maskedEmail = user.email.replace(/(.{2})(.*)(@.*)/, (_, a, b, c) => a + '*'.repeat(Math.max(b.length, 4)) + c);

    return res.json({
      success: true,
      otpRequired: true,
      message: 'A 4-digit verification code has been sent to your email.',
      maskedEmail,
      devMode: false
    });

  } catch (error) {
    console.error('Login Error:', error);
    return res.status(500).json({ success: false, error: 'Internal server error during login.' });
  }
});

// ============================================================
//  POST /api/auth/otp/resend
//  Resend OTP for an active login session.
// ============================================================
router.post('/otp/resend', async (req, res) => {
  try {
    const { email } = req.body;
    if (!email) return res.status(400).json({ success: false, error: 'Email is required.' });
    const trimmedEmail = email.trim().toLowerCase();

    if (!req.session || !req.session.otpPendingEmail || req.session.otpPendingEmail !== trimmedEmail) {
      return res.status(401).json({ success: false, error: 'OTP session expired or invalid. Please log in again.' });
    }

    // Rate limit resend attempts
    if (checkRateLimit(otpSendAttempts, trimmedEmail + '_resend', MAX_OTP_RESEND)) {
      return res.status(429).json({ success: false, error: 'Too many resend attempts. Please wait 15 minutes.' });
    }

    // Verify user exists before proceeding (no enumeration: respond identically if not found)
    const user = await dbAsync.get('SELECT id, email FROM users WHERE email = ?', [trimmedEmail]);
    if (!user) {
      return res.json({ success: true, message: 'If that email is registered, an OTP has been resent.' });
    }

    // Server-side cooldown: enforce 60s between resends
    const lastOtp = await dbAsync.get(
      `SELECT last_resend_at, resend_count FROM otp_verifications WHERE email = ? AND (purpose = 'login' OR purpose IS NULL) AND used = 0 ORDER BY id DESC LIMIT 1`,
      [trimmedEmail]
    );
    if (lastOtp && lastOtp.last_resend_at) {
      const secondsSince = Math.floor(Date.now() / 1000) - lastOtp.last_resend_at;
      if (secondsSince < 60) {
        return res.status(429).json({
          success: false,
          error: `Please wait ${60 - secondsSince} seconds before requesting a new OTP.`,
          waitSeconds: 60 - secondsSince
        });
      }
    }

    // Invalidate previous login OTPs
    await dbAsync.run(`UPDATE otp_verifications SET used = 1 WHERE email = ? AND (purpose = 'login' OR purpose IS NULL) AND used = 0`, [trimmedEmail]);

    const { raw, hash } = await generateOTP();
    const expiresAt = Math.floor(Date.now() / 1000) + OTP_EXPIRY_SECONDS;

    await dbAsync.run(
      `INSERT INTO otp_verifications (email, otp_hash, purpose, expires_at, resend_count, last_resend_at)
       VALUES (?, ?, 'login', ?, ?, strftime('%s','now'))`,
      [trimmedEmail, hash, expiresAt, (lastOtp ? lastOtp.resend_count + 1 : 1)]
    );

    try {
      await sendOTPEmail(user.email, raw);
    } catch (mailErr) {
      console.error(`[OTP] Resend email FAILED [code=${mailErr.code || 'UNKNOWN'}, smtp=${mailErr.responseCode || 'N/A'}, cmd=${mailErr.command || 'N/A'}]:`, mailErr.message);
      await dbAsync.run(`UPDATE otp_verifications SET used = 1 WHERE email = ? AND used = 0`, [trimmedEmail]);
      return res.status(500).json({
        success: false,
        error: (mailErr.code === 'OTP_CONFIG_MISSING' || mailErr.code === 'OTP_INVALID_SENDER')
          ? 'Unable to resend OTP email: dedicated PrepSmart sender configuration is missing or invalid.'
          : 'Failed to resend OTP email. Please check email server configuration or try again later.'
      });
    }

    return res.json({ success: true, message: 'OTP resent successfully.', devMode: false });

  } catch (error) {
    console.error('OTP Resend Error:', error);
    return res.status(500).json({ success: false, error: 'Failed to resend OTP.' });
  }
});

// ============================================================
//  POST /api/auth/otp/verify
//  Step 2 of the 2FA login flow: verify OTP and create session.
// ============================================================
router.post('/otp/verify', async (req, res) => {
  const ip = req.ip || req.connection.remoteAddress;
  if (checkRateLimit(otpVerifyAttempts, ip, MAX_OTP_VERIFY_IP)) {
    return res.status(429).json({ success: false, error: 'Too many OTP verification attempts. Please wait 15 minutes and try again.' });
  }

  try {
    const { email, otp } = req.body;
    if (!email || !otp) {
      return res.status(400).json({ success: false, error: 'Email and OTP are required.' });
    }
    const trimmedEmail = email.trim().toLowerCase();
    const trimmedOTP = String(otp).trim();

    if (!req.session || !req.session.otpPendingEmail || req.session.otpPendingEmail !== trimmedEmail) {
      return res.status(401).json({ success: false, error: 'OTP verification session expired or invalid. Please log in again.' });
    }

    if (!/^\d{4}$/.test(trimmedOTP)) {
      return res.status(400).json({ success: false, error: 'OTP must be exactly 4 digits.' });
    }

    const now = Math.floor(Date.now() / 1000);
    const record = await dbAsync.get(
      `SELECT * FROM otp_verifications WHERE email = ? AND (purpose = 'login' OR purpose IS NULL) AND used = 0 ORDER BY id DESC LIMIT 1`,
      [trimmedEmail]
    );

    if (!record) {
      return res.status(401).json({ success: false, error: 'No active OTP found. Please request a new one.' });
    }

    // Check expiry
    if (now > record.expires_at) {
      await dbAsync.run(`UPDATE otp_verifications SET used = 1 WHERE id = ?`, [record.id]);
      return res.status(401).json({ success: false, error: 'OTP has expired. Please request a new one.' });
    }

    // Check attempt limit before incrementing
    if (record.attempt_count >= MAX_OTP_VERIFY_ATTEMPTS) {
      await dbAsync.run(`UPDATE otp_verifications SET used = 1 WHERE id = ?`, [record.id]);
      return res.status(429).json({ success: false, error: 'Too many incorrect attempts. Please request a new OTP.' });
    }

    // Increment attempt count before the comparison (prevents race-condition bypasses)
    await dbAsync.run(`UPDATE otp_verifications SET attempt_count = attempt_count + 1 WHERE id = ?`, [record.id]);

    // Constant-time compare via bcrypt
    const isMatch = await bcrypt.compare(trimmedOTP, record.otp_hash);
    if (!isMatch) {
      const remaining = MAX_OTP_VERIFY_ATTEMPTS - (record.attempt_count + 1);
      if (remaining <= 0) {
        await dbAsync.run(`UPDATE otp_verifications SET used = 1 WHERE id = ?`, [record.id]);
      }
      return res.status(401).json({
        success: false,
        error: `Incorrect OTP.${remaining > 0 ? ` ${remaining} attempt${remaining !== 1 ? 's' : ''} remaining.` : ' No attempts remaining. Please request a new OTP.'}`
      });
    }

    // Mark OTP as used — single-use enforcement
    await dbAsync.run(`UPDATE otp_verifications SET used = 1 WHERE id = ?`, [record.id]);

    // Fetch user and establish the authenticated session ONLY NOW
    const user = await dbAsync.get(
      'SELECT id, name, email, target_role, experience_level, is_admin FROM users WHERE email = ?',
      [trimmedEmail]
    );
    if (!user) {
      return res.status(404).json({ success: false, error: 'User not found.' });
    }

    req.session.regenerate((err) => {
      if (err) {
        console.error('Session regeneration error:', err);
        return res.status(500).json({ success: false, error: 'Server error creating authenticated session.' });
      }
      req.session.userId = user.id;
      req.session.otpVerified = true;
      delete req.session.otpPendingEmail;
      return res.json({
        success: true,
        message: 'OTP verified successfully!',
        user: {
          id: user.id,
          name: user.name,
          email: user.email,
          target_role: user.target_role,
          experience_level: user.experience_level,
          is_admin: user.is_admin || 0
        }
      });
    });

  } catch (error) {
    console.error('OTP Verify Error:', error);
    return res.status(500).json({ success: false, error: 'Server error during OTP verification.' });
  }
});

// ============================================================
//  POST /api/auth/forgot-password
//  Initiates secure password reset via registered email OTP.
//  Never sends OTP to unregistered emails and never reveals existence.
// ============================================================
router.post('/forgot-password', async (req, res) => {
  const ip = req.ip || req.connection.remoteAddress;
  if (checkRateLimit(resetRequestAttempts, `forgot_ip_${ip}`, MAX_LOGIN_ATTEMPTS)) {
    return res.status(429).json({
      success: false,
      error: 'Too many password reset requests. Please wait 15 minutes and try again.'
    });
  }

  try {
    const email = req.body?.email;
    if (!email || typeof email !== 'string') {
      return res.status(400).json({ success: false, error: 'Please enter your email address.' });
    }
    const trimmedEmail = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      return res.status(400).json({ success: false, error: 'Please enter a valid email address.' });
    }

    if (checkRateLimit(otpSendAttempts, `reset_${trimmedEmail}`, MAX_OTP_RESEND)) {
      return res.status(429).json({
        success: false,
        error: 'Too many password reset OTP requests for this email. Please wait 15 minutes.'
      });
    }

    const user = await dbAsync.get('SELECT id, email FROM users WHERE email = ?', [trimmedEmail]);
    const maskedEmail = maskEmailAddress(trimmedEmail);
    const genericMsg = 'If an account with that email exists, a 4-digit password reset code has been sent.';

    // Store pending reset email in session (not authenticated!) so step 2 works consistently without exposing account existence
    delete req.session.verifiedResetEmail;
    req.session.resetPendingEmail = trimmedEmail;

    if (!user) {
      // Unregistered email: do NOT insert OTP or invoke SMTP!
      req.session.resetUnregisteredLastResend = Math.floor(Date.now() / 1000);
      return res.json({
        success: true,
        otpRequired: true,
        message: genericMsg,
        maskedEmail,
        devMode: false
      });
    }

    // Invalidate previous unused password-reset OTPs for this user
    await dbAsync.run(
      `UPDATE otp_verifications SET used = 1 WHERE email = ? AND purpose = 'password_reset' AND used = 0`,
      [trimmedEmail]
    );

    const { raw, hash } = await generateOTP();
    const expiresAt = Math.floor(Date.now() / 1000) + OTP_EXPIRY_SECONDS;

    await dbAsync.run(
      `INSERT INTO otp_verifications (email, otp_hash, purpose, expires_at, resend_count, last_resend_at)
       VALUES (?, ?, 'password_reset', ?, 0, strftime('%s','now'))`,
      [trimmedEmail, hash, expiresAt]
    );

    try {
      await sendOTPEmail(user.email, raw, { purpose: 'password_reset' });
    } catch (mailErr) {
      console.error(`[FORGOT-PW] Email delivery FAILED [code=${mailErr.code || 'UNKNOWN'}, smtp=${mailErr.responseCode || 'N/A'}, cmd=${mailErr.command || 'N/A'}]:`, mailErr.message);
      await dbAsync.run(
        `UPDATE otp_verifications SET used = 1 WHERE email = ? AND purpose = 'password_reset' AND used = 0`,
        [trimmedEmail]
      );
      return res.status(500).json({
        success: false,
        error: (mailErr.code === 'OTP_CONFIG_MISSING' || mailErr.code === 'OTP_INVALID_SENDER')
          ? 'Unable to send reset code: dedicated PrepSmart email sender is not configured.'
          : 'Failed to send password reset code. Please try again shortly.'
      });
    }

    return res.json({
      success: true,
      otpRequired: true,
      message: genericMsg,
      maskedEmail,
      devMode: false
    });
  } catch (error) {
    console.error('Forgot Password Error:', error);
    return res.status(500).json({ success: false, error: 'Failed to initiate password reset.' });
  }
});

// ============================================================
//  POST /api/auth/forgot-password/resend
//  Resends password-reset OTP with strict rate limits & 60s cooldown.
// ============================================================
router.post('/forgot-password/resend', async (req, res) => {
  try {
    const email = req.body?.email;
    if (!email || typeof email !== 'string') {
      return res.status(400).json({ success: false, error: 'Email is required.' });
    }
    const trimmedEmail = email.trim().toLowerCase();

    if (!req.session || !req.session.resetPendingEmail || req.session.resetPendingEmail !== trimmedEmail) {
      return res.status(401).json({ success: false, error: 'Password reset session expired. Please submit your email again.' });
    }

    if (checkRateLimit(otpSendAttempts, `reset_resend_${trimmedEmail}`, MAX_OTP_RESEND)) {
      return res.status(429).json({ success: false, error: 'Too many resend attempts. Please wait 15 minutes.' });
    }

    const user = await dbAsync.get('SELECT id, email FROM users WHERE email = ?', [trimmedEmail]);
    if (!user) {
      const lastFake = Number(req.session.resetUnregisteredLastResend || 0);
      const nowSec = Math.floor(Date.now() / 1000);
      if (lastFake && nowSec - lastFake < 60) {
        return res.status(429).json({
          success: false,
          error: `Please wait ${60 - (nowSec - lastFake)} seconds before requesting a new OTP.`,
          waitSeconds: 60 - (nowSec - lastFake)
        });
      }
      req.session.resetUnregisteredLastResend = nowSec;
      return res.json({
        success: true,
        message: 'If an account with that email exists, a new 4-digit reset code has been sent.',
        devMode: false
      });
    }

    const lastOtp = await dbAsync.get(
      `SELECT last_resend_at, resend_count FROM otp_verifications WHERE email = ? AND purpose = 'password_reset' AND used = 0 ORDER BY id DESC LIMIT 1`,
      [trimmedEmail]
    );
    if (lastOtp && lastOtp.last_resend_at) {
      const secondsSince = Math.floor(Date.now() / 1000) - lastOtp.last_resend_at;
      if (secondsSince < 60) {
        return res.status(429).json({
          success: false,
          error: `Please wait ${60 - secondsSince} seconds before requesting a new OTP.`,
          waitSeconds: 60 - secondsSince
        });
      }
    }

    await dbAsync.run(
      `UPDATE otp_verifications SET used = 1 WHERE email = ? AND purpose = 'password_reset' AND used = 0`,
      [trimmedEmail]
    );

    const { raw, hash } = await generateOTP();
    const expiresAt = Math.floor(Date.now() / 1000) + OTP_EXPIRY_SECONDS;

    await dbAsync.run(
      `INSERT INTO otp_verifications (email, otp_hash, purpose, expires_at, resend_count, last_resend_at)
       VALUES (?, ?, 'password_reset', ?, ?, strftime('%s','now'))`,
      [trimmedEmail, hash, expiresAt, (lastOtp ? lastOtp.resend_count + 1 : 1)]
    );

    try {
      await sendOTPEmail(user.email, raw, { purpose: 'password_reset' });
    } catch (mailErr) {
      console.error('[FORGOT-PW] Resend email FAILED:', mailErr.message);
      await dbAsync.run(
        `UPDATE otp_verifications SET used = 1 WHERE email = ? AND purpose = 'password_reset' AND used = 0`,
        [trimmedEmail]
      );
      return res.status(500).json({
        success: false,
        error: 'Failed to resend password reset code. Please try again later.'
      });
    }

    return res.json({
      success: true,
      message: 'If an account with that email exists, a new 4-digit reset code has been sent.',
      devMode: false
    });
  } catch (error) {
    console.error('Forgot Password Resend Error:', error);
    return res.status(500).json({ success: false, error: 'Failed to resend password reset code.' });
  }
});

// ============================================================
//  POST /api/auth/forgot-password/verify-otp
//  Verifies password-reset OTP and issues a short-lived, single-use
//  cryptographic resetToken (SHA-256 hashed in DB).
// ============================================================
router.post('/forgot-password/verify-otp', async (req, res) => {
  const ip = req.ip || req.connection.remoteAddress;
  if (checkRateLimit(otpVerifyAttempts, ip, MAX_OTP_VERIFY_IP)) {
    return res.status(429).json({ success: false, error: 'Too many OTP verification attempts. Please wait 15 minutes.' });
  }

  try {
    const { email, otp } = req.body || {};
    if (!email || !otp) {
      return res.status(400).json({ success: false, error: 'Email and OTP are required.' });
    }
    const trimmedEmail = String(email).trim().toLowerCase();
    const trimmedOTP = String(otp).trim();

    if (!req.session || !req.session.resetPendingEmail || req.session.resetPendingEmail !== trimmedEmail) {
      return res.status(401).json({ success: false, error: 'Password reset session expired. Please request a new code.' });
    }

    if (!/^\d{4}$/.test(trimmedOTP)) {
      return res.status(400).json({ success: false, error: 'OTP must be exactly 4 digits.' });
    }

    const now = Math.floor(Date.now() / 1000);
    const record = await dbAsync.get(
      `SELECT * FROM otp_verifications WHERE email = ? AND purpose = 'password_reset' AND used = 0 ORDER BY id DESC LIMIT 1`,
      [trimmedEmail]
    );

    if (!record) {
      return res.status(401).json({ success: false, error: 'Invalid or expired OTP. Please request a new verification code.' });
    }

    if (now > record.expires_at) {
      await dbAsync.run(`UPDATE otp_verifications SET used = 1 WHERE id = ?`, [record.id]);
      return res.status(401).json({ success: false, error: 'OTP has expired. Please request a new one.' });
    }

    if (record.attempt_count >= MAX_OTP_VERIFY_ATTEMPTS) {
      await dbAsync.run(`UPDATE otp_verifications SET used = 1 WHERE id = ?`, [record.id]);
      return res.status(429).json({ success: false, error: 'Too many incorrect attempts. Please request a new OTP.' });
    }

    await dbAsync.run(`UPDATE otp_verifications SET attempt_count = attempt_count + 1 WHERE id = ?`, [record.id]);

    const isMatch = await bcrypt.compare(trimmedOTP, record.otp_hash);
    if (!isMatch) {
      const remaining = MAX_OTP_VERIFY_ATTEMPTS - (record.attempt_count + 1);
      if (remaining <= 0) {
        await dbAsync.run(`UPDATE otp_verifications SET used = 1 WHERE id = ?`, [record.id]);
      }
      return res.status(401).json({
        success: false,
        error: `Incorrect OTP.${remaining > 0 ? ` ${remaining} attempt${remaining !== 1 ? 's' : ''} remaining.` : ' No attempts remaining. Please request a new OTP.'}`
      });
    }

    const user = await dbAsync.get('SELECT id, email FROM users WHERE email = ?', [trimmedEmail]);
    if (!user) {
      return res.status(401).json({ success: false, error: 'Invalid or expired OTP.' });
    }

    // Consume OTP single-use
    await dbAsync.run(`UPDATE otp_verifications SET used = 1 WHERE id = ?`, [record.id]);

    // Invalidate all previous unused reset tokens for this user
    await dbAsync.run(`UPDATE password_reset_tokens SET used = 1 WHERE user_id = ? AND used = 0`, [user.id]);

    // Generate short-lived, single-use reset authorization token (SHA-256 stored, raw returned once)
    const rawResetToken = crypto.randomBytes(32).toString('hex');
    const tokenHash = crypto.createHash('sha256').update(rawResetToken).digest('hex');
    const tokenExpiresAt = Math.floor(Date.now() / 1000) + RESET_TOKEN_EXPIRY_SECONDS;

    await dbAsync.run(
      `INSERT INTO password_reset_tokens (user_id, email, token_hash, expires_at)
       VALUES (?, ?, ?, ?)`,
      [user.id, trimmedEmail, tokenHash, tokenExpiresAt]
    );

    req.session.verifiedResetEmail = trimmedEmail;

    return res.json({
      success: true,
      resetToken: rawResetToken,
      expiresInSeconds: RESET_TOKEN_EXPIRY_SECONDS,
      message: 'OTP verified. You may now set your new password.'
    });
  } catch (error) {
    console.error('Forgot Password Verify OTP Error:', error);
    return res.status(500).json({ success: false, error: 'Failed to verify password reset code.' });
  }
});

// ============================================================
//  POST /api/auth/reset-password
//  Resets password strictly with a valid, unexpired, single-use
//  resetToken issued after password-reset OTP verification.
// ============================================================
router.post('/reset-password', async (req, res) => {
  try {
    const { resetToken, newPassword, confirmPassword } = req.body || {};
    if (!resetToken || typeof resetToken !== 'string' || !resetToken.trim()) {
      return res.status(401).json({ success: false, error: 'Authorization token is required. Please verify your OTP first.' });
    }
    if (!newPassword || !confirmPassword) {
      return res.status(400).json({ success: false, error: 'New password and confirmation are required.' });
    }
    if (newPassword !== confirmPassword) {
      return res.status(400).json({ success: false, error: 'New password and confirm password do not match.' });
    }

    const strengthError = validateStrongPassword(newPassword);
    if (strengthError) {
      return res.status(400).json({ success: false, error: strengthError });
    }

    const tokenHash = crypto.createHash('sha256').update(resetToken.trim()).digest('hex');
    const now = Math.floor(Date.now() / 1000);

    const tokenRecord = await dbAsync.get(
      `SELECT * FROM password_reset_tokens WHERE token_hash = ? AND used = 0 ORDER BY id DESC LIMIT 1`,
      [tokenHash]
    );

    if (!tokenRecord) {
      return res.status(401).json({ success: false, error: 'Reset token is invalid or has already been used.' });
    }

    if (now > tokenRecord.expires_at) {
      await dbAsync.run(`UPDATE password_reset_tokens SET used = 1 WHERE id = ?`, [tokenRecord.id]);
      return res.status(401).json({ success: false, error: 'Reset session has expired. Please request a new OTP.' });
    }

    // Bind reset token to verified session when session context is present
    if (!req.session || req.session.verifiedResetEmail !== tokenRecord.email) {
      return res.status(401).json({ success: false, error: 'Reset session expired or mismatch. Please restart Forgot Password.' });
    }

    // Atomically consume this reset token first to prevent race-condition replay
    const consumeRes = await dbAsync.run(
      `UPDATE password_reset_tokens SET used = 1 WHERE id = ? AND used = 0`,
      [tokenRecord.id]
    );
    if (!consumeRes || consumeRes.changes !== 1) {
      return res.status(401).json({ success: false, error: 'Reset token has already been used.' });
    }

    const newHash = await bcrypt.hash(newPassword, 10);
    await dbAsync.run(`UPDATE users SET password_hash = ? WHERE id = ?`, [newHash, tokenRecord.user_id]);

    // Invalidate all remaining reset tokens & unused reset OTPs for this user/email
    await dbAsync.run(`UPDATE password_reset_tokens SET used = 1 WHERE user_id = ?`, [tokenRecord.user_id]);
    await dbAsync.run(
      `UPDATE otp_verifications SET used = 1 WHERE email = ? AND purpose = 'password_reset'`,
      [tokenRecord.email]
    );

    delete req.session.resetPendingEmail;
    delete req.session.verifiedResetEmail;
    delete req.session.resetUnregisteredLastResend;

    return res.json({
      success: true,
      message: 'Password updated successfully! Please sign in with your new password.'
    });
  } catch (error) {
    console.error('Reset Password Error:', error);
    return res.status(500).json({ success: false, error: 'Failed to update password.' });
  }
});

// ============================================================
//  POST /api/auth/logout
// ============================================================
router.post('/logout', (req, res) => {
  req.session.destroy((err) => {
    if (err) {
      return res.status(500).json({ success: false, error: 'Could not log out.' });
    }
    res.clearCookie('connect.sid', {
      httpOnly: true,
      sameSite: 'lax',
      path: '/'
    });
    return res.json({ success: true, message: 'Logged out successfully.' });
  });
});

// ============================================================
//  GET /api/auth/me
// ============================================================
router.get('/me', async (req, res) => {
  try {
    // Both userId AND otpVerified must be present for a fully authenticated session
    if (!req.session || !req.session.userId || !req.session.otpVerified) {
      return res.json({ success: true, user: null });
    }
    const user = await dbAsync.get(
      'SELECT id, name, email, target_role, experience_level, degree, graduation_year, is_admin, created_at, theme_mode, accent_color, language, avatar_color, photo_url FROM users WHERE id = ?',
      [req.session.userId]
    );
    if (!user) {
      req.session.destroy();
      return res.json({ success: true, user: null });
    }
    return res.json({ success: true, user });
  } catch (error) {
    console.error('Check Session Error:', error);
    return res.status(500).json({ success: false, error: 'Error validating session.' });
  }
});

router.sendOTPEmail = sendOTPEmail;
module.exports = router;
