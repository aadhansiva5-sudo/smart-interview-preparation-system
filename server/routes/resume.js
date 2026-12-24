const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const pdfParsePkg = require('pdf-parse');
const mammoth = require('mammoth');
const { dbAsync } = require('../db');
const { requireAuth } = require('../middleware/auth');
const { requirePremium } = require('../middleware/subscription');
const { getUserSubscriptionStatus, PREMIUM_PRICE_INR } = require('../services/subscriptionService');
const { extractSkillsFromText } = require('../services/skillExtractor');
const { upsertStudentSkills } = require('../services/skillProfileService');
const { analyzeResumeFull, rematchWithJobDescription } = require('../services/resumeAnalysisService');
const { invalidateIntelligenceCache } = require('../services/placementIntelligenceService');
const { processVerifiedActivityReward } = require('../services/gamificationService');

// Ensure secure uploads directory exists (outside public folder; never statically served)
const uploadDir = path.join(__dirname, '..', '..', 'uploads', 'resumes');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

// Configure Multer storage with strict collision-free filenames (original resume is never overwritten)
const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, uploadDir);
  },
  filename: function (req, file, cb) {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1e9);
    const ext = path.extname(file.originalname).toLowerCase();
    const prefix = file.fieldname === 'jdFile' ? 'jd-tmp' : 'resume';
    cb(null, `${prefix}-${req.session.userId}-${uniqueSuffix}${ext}`);
  }
});

// Strict file type filter per field
const fileFilter = (req, file, cb) => {
  const ext = path.extname(file.originalname).toLowerCase();
  if (file.fieldname === 'jdFile') {
    if (ext === '.pdf' || ext === '.docx' || ext === '.txt') {
      return cb(null, true);
    }
    return cb(new Error('Invalid Job Description file format. Only .txt, .pdf, and .docx are supported.'), false);
  }

  if (ext === '.pdf' || ext === '.docx') {
    return cb(null, true);
  }
  return cb(new Error('Invalid resume file format. Only PDF (.pdf) and Word (.docx) files are allowed.'), false);
};

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB limit per file
  fileFilter
});

const uploadResumeFields = upload.fields([
  { name: 'resumeFile', maxCount: 1 },
  { name: 'jdFile', maxCount: 1 }
]);

const uploadJdOnly = upload.single('jdFile');

function handleMulterMiddleware(multerMiddleware) {
  return (req, res, next) => {
    multerMiddleware(req, res, (err) => {
      if (err) {
        if (err instanceof multer.MulterError) {
          if (err.code === 'LIMIT_FILE_SIZE') {
            return res.status(400).json({ success: false, error: 'File size exceeds the 5MB security limit.' });
          }
          return res.status(400).json({ success: false, error: `Upload error: ${err.message}` });
        }
        return res.status(400).json({ success: false, error: err.message || 'Invalid uploaded file.' });
      }
      next();
    });
  };
}

/**
 * Extracts plain text cleanly from .pdf, .docx, or .txt on disk.
 */
async function extractTextFromFile(filePath, ext) {
  if (!filePath || !fs.existsSync(filePath)) return '';
  if (ext === '.txt') {
    return fs.readFileSync(filePath, 'utf8');
  }
  if (ext === '.pdf') {
    const dataBuffer = fs.readFileSync(filePath);
    if (typeof pdfParsePkg === 'function') {
      const pdfData = await pdfParsePkg(dataBuffer);
      return (pdfData && pdfData.text) ? pdfData.text : '';
    }
    if (pdfParsePkg && typeof pdfParsePkg.PDFParse === 'function') {
      const parser = new pdfParsePkg.PDFParse({ data: dataBuffer });
      try {
        const pdfData = await parser.getText();
        const raw = (pdfData && pdfData.text) ? pdfData.text : '';
        return raw.replace(/\n--\s*\d+\s+of\s+\d+\s*--\s*/g, '\n').trim();
      } finally {
        if (typeof parser.destroy === 'function') {
          await parser.destroy().catch(() => {});
        }
      }
    }
    throw new Error('Unsupported pdf-parse module version');
  }
  if (ext === '.docx') {
    const mammothResult = await mammoth.extractRawText({ path: filePath });
    return (mammothResult && mammothResult.value) ? mammothResult.value : '';
  }
  return '';
}

function safeUnlinkResumeFile(storedFilename) {
  if (!storedFilename) return;
  const safeName = path.basename(String(storedFilename));
  const fullPath = path.join(uploadDir, safeName);
  try {
    if (fs.existsSync(fullPath)) {
      fs.unlinkSync(fullPath);
    }
  } catch (err) {
    console.warn('Could not delete file:', safeName, err.message);
  }
}

function parseJsonSafe(raw, fallback = {}) {
  if (!raw || typeof raw !== 'string') return fallback;
  try {
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

function buildTextReport({ filename, targetRole, score, matchPercentage, analysis, createdAt }) {
  const sr = analysis.structuredResume || {};
  const ats = analysis.atsAnalysis || {};
  const lines = [
    '============================================================',
    'PREPSMART - ADVANCED RESUME & JOB MATCHING ANALYSIS REPORT',
    '============================================================',
    `Document: ${filename}`,
    `Target Role / Profile: ${targetRole}`,
    `Analyzed On: ${createdAt ? new Date(createdAt).toISOString() : new Date().toISOString()}`,
    `Analysis Engine: ${analysis.analysisSource === 'gemini' ? 'Gemini AI + Deterministic ATS Rubric' : 'Deterministic ATS Rubric & Keyword Matcher'}`,
    '',
    `OVERALL ATS SCORE: ${score} / 100`,
    `JOB / ROLE MATCH SCORE: ${matchPercentage}%`,
    analysis.matchExplanation ? `Match Summary: ${analysis.matchExplanation}` : '',
    '',
    '--- 1. ATS CRITERIA BREAKDOWN ---',
    ...((ats.criteria || []).map(c => `- ${c.label}: ${c.score}/${c.max} (${c.status})`)),
    ...((ats.missingInformation && ats.missingInformation.length > 0)
      ? ['', 'Missing ATS Essentials:', ...ats.missingInformation.map(m => `  * ${m}`)]
      : []),
    '',
    '--- 2. PARSED RESUME PROFILE ---',
    `Name: ${sr.contact?.name || 'Not detected'}`,
    `Email: ${sr.contact?.email || 'Not detected'} | Phone: ${sr.contact?.phone || 'Not detected'}`,
    `Links: ${(sr.contact?.links || []).join(', ') || 'None detected'}`,
    `Education: ${(sr.education || []).join(' | ') || 'None detected'}`,
    `Technical Skills (${(sr.technicalSkills || []).length}): ${(sr.technicalSkills || []).join(', ') || 'None'}`,
    `Projects: ${(sr.projects || []).join(' | ') || 'None detected'}`,
    `Internships: ${(sr.internships || []).join(' | ') || 'None detected'}`,
    `Certifications: ${(sr.certifications || []).join(' | ') || 'None detected'}`,
    `Work Experience: ${(sr.workExperience || []).join(' | ') || 'None detected'}`,
    '',
    '--- 3. SKILL GAP ANALYSIS ---',
    `Matching Skills: ${(analysis.matchingSkills || []).join(', ') || 'None'}`,
    `Partially Matching Skills: ${(analysis.partialSkills || []).map(p => `${p.skill} (via ${p.relatedFound})`).join(', ') || 'None'}`,
    `Missing Skills: ${(analysis.missingSkills || []).join(', ') || 'None'}`,
    'Recommended Skills To Learn:',
    ...((analysis.recommendedToLearn || []).map(r => `  * [${r.priority}] ${r.skill}: ${r.reason}`)),
    '',
    '--- 4. AI BULLET REWRITES & PROJECT UPGRADES ---',
    ...((analysis.bulletRewrites || []).flatMap((b, i) => [
      `Bullet ${i + 1} Original: ${b.original}`,
      `Bullet ${i + 1} Improved: ${b.improved}`,
      `Why: ${b.reason}`,
      ''
    ])),
    ...((analysis.projectSuggestions || []).map(p => `* ${p.project}: ${p.suggestion}`)),
    '',
    '--- 5. ACTIONABLE IMPROVEMENT CHECKLIST ---',
    ...((analysis.improvementChecklist || []).map(item => `[${item.done ? 'x' : ' '}] (${item.priority}) ${item.task}`)),
    '',
    'Generated privately by PrepSmart Placement Preparation Platform.'
  ];
  return lines.filter(l => l !== undefined).join('\n');
}

// 1. POST /api/resume/analyze - Upload & parse PDF/DOCX (+ optional pasted/uploaded JD)
router.post('/analyze', requireAuth, handleMulterMiddleware(uploadResumeFields), async (req, res) => {
  const resumeFile = req.files?.resumeFile?.[0];
  const jdFile = req.files?.jdFile?.[0];

  if (!resumeFile) {
    if (jdFile) safeUnlinkResumeFile(jdFile.filename);
    return res.status(400).json({ success: false, error: 'Please select a valid PDF or DOCX resume file to upload.' });
  }

  const userId = req.session.userId;
  const role = String(req.body?.targetRole || 'Full Stack Developer').trim() || 'Full Stack Developer';
  let jobDescriptionText = String(req.body?.jobDescription || '').trim();

  const filePath = resumeFile.path;
  const originalName = resumeFile.originalname;
  const storedName = resumeFile.filename;
  const ext = path.extname(originalName).toLowerCase();

  try {
    // Restrict JD matching via /analyze to active Premium users while keeping basic resume analysis Free
    if (jdFile || jobDescriptionText.length > 0) {
      const subStatus = await getUserSubscriptionStatus(userId);
      if (!subStatus.isPremium) {
        safeUnlinkResumeFile(storedName);
        if (jdFile) safeUnlinkResumeFile(jdFile.filename);
        return res.status(403).json({
          success: false,
          premiumRequired: true,
          upgradeUrl: '/premium',
          planRequired: 'Premium',
          priceInr: PREMIUM_PRICE_INR,
          currentPlan: subStatus.planName,
          subscriptionStatus: subStatus.status,
          error: `Detailed AI Resume & Job Description Matching requires PrepSmart Premium (₹${PREMIUM_PRICE_INR}/month). Upgrade to PrepSmart Premium to unlock.`
        });
      }
    }

    // Extract uploaded JD file text if provided (merged with any pasted JD text)
    if (jdFile) {
      const jdExt = path.extname(jdFile.originalname).toLowerCase();
      const jdFileText = await extractTextFromFile(jdFile.path, jdExt);
      if (jdFileText && jdFileText.trim()) {
        jobDescriptionText = jobDescriptionText
          ? `${jobDescriptionText}\n${jdFileText.trim()}`
          : jdFileText.trim();
      }
    }

    let extractedText = '';
    try {
      extractedText = await extractTextFromFile(filePath, ext);
    } catch (parseErr) {
      console.error('Resume document parse error:', parseErr);
      safeUnlinkResumeFile(storedName);
      return res.status(400).json({
        success: false,
        error: 'Could not read text from the uploaded file. Ensure it is a valid, unencrypted PDF or DOCX document.'
      });
    }

    if (!extractedText || extractedText.trim().length < 20) {
      safeUnlinkResumeFile(storedName);
      return res.status(400).json({
        success: false,
        error: 'Could not extract sufficient readable text from this file. Please upload a text-based PDF or DOCX.'
      });
    }

    // Run structured extraction, ATS evaluation, JD matching, and Gemini/fallback enhancement
    const preExtractedSkills = await extractSkillsFromText(extractedText, {
      useAI: Boolean(process.env.GEMINI_API_KEY)
    });

    const output = await analyzeResumeFull({
      rawText: extractedText,
      targetRole: role,
      jobDescriptionText,
      preExtractedSkills
    });

    const checklistState = {};
    (output.analysis.improvementChecklist || []).forEach(item => {
      checklistState[item.id] = Boolean(item.done);
    });

    // Save record in database cleanly (original uploaded file remains untouched on disk)
    const result = await dbAsync.run(
      `INSERT INTO resume_analyses
         (user_id, filename, stored_filename, target_role, score, match_percentage, analysis_result, job_description, extracted_text, checklist_state)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        userId,
        originalName,
        storedName,
        role,
        output.score,
        output.matchPercentage,
        JSON.stringify(output.analysis),
        jobDescriptionText.slice(0, 8000),
        extractedText.slice(0, 25000),
        JSON.stringify(checklistState)
      ]
    );

    // Sync detected skills to persistent student skill profile for AI Coach & Progress integration
    await upsertStudentSkills(userId, preExtractedSkills, 'resume');
    invalidateIntelligenceCache(userId).catch(() => {});

    const gamification = await processVerifiedActivityReward(userId, {
      module: 'resume',
      refId: result.id,
      isValid: Boolean(extractedText && extractedText.trim().length >= 20),
      scorePct: output.score
    }).catch(() => null);

    return res.json({
      success: true,
      data: {
        id: result.id,
        filename: originalName,
        targetRole: role,
        score: output.score,
        matchPercentage: output.matchPercentage,
        analysisSource: output.analysisSource,
        hasJobDescription: output.analysis.hasJobDescription,
        checklistState,
        analysis: output.analysis,
        createdAt: new Date(),
        gamification
      }
    });
  } catch (err) {
    console.error('Error analyzing resume:', err);
    safeUnlinkResumeFile(storedName);
    return res.status(500).json({ success: false, error: 'Internal server error while processing resume analysis.' });
  } finally {
    if (jdFile) safeUnlinkResumeFile(jdFile.filename);
  }
});

// 2. POST /api/resume/match-jd - Match an existing uploaded resume against a pasted/uploaded Job Description
router.post('/match-jd', requireAuth, requirePremium('Detailed AI Resume & Job Description Matching'), handleMulterMiddleware(uploadJdOnly), async (req, res) => {
  const userId = req.session.userId;
  const jdFile = req.file;

  try {
    const resumeId = Number(req.body?.resumeId);
    if (!resumeId || Number.isNaN(resumeId)) {
      return res.status(400).json({ success: false, error: 'Valid resumeId is required.' });
    }

    const row = await dbAsync.get(
      'SELECT * FROM resume_analyses WHERE id = ? AND user_id = ?',
      [resumeId, userId]
    );
    if (!row) {
      return res.status(404).json({ success: false, error: 'Resume record not found or unauthorized.' });
    }

    let jobDescriptionText = String(req.body?.jobDescription || '').trim();
    if (jdFile) {
      const jdExt = path.extname(jdFile.originalname).toLowerCase();
      const jdFileText = await extractTextFromFile(jdFile.path, jdExt);
      if (jdFileText && jdFileText.trim()) {
        jobDescriptionText = jobDescriptionText
          ? `${jobDescriptionText}\n${jdFileText.trim()}`
          : jdFileText.trim();
      }
    }

    const targetRole = String(req.body?.targetRole || row.target_role || 'Full Stack Developer').trim();

    if (jobDescriptionText.length < 20 && targetRole === row.target_role) {
      return res.status(400).json({
        success: false,
        error: 'Please paste a job description (at least 20 characters) or upload a JD file to compare against.'
      });
    }

    // Re-use stored extracted text or extract read-only from stored uploaded file without modifying original file
    let rawText = row.extracted_text || '';
    if (!rawText && row.stored_filename) {
      const safePath = path.join(uploadDir, path.basename(row.stored_filename));
      const ext = path.extname(row.filename).toLowerCase();
      rawText = await extractTextFromFile(safePath, ext);
    }

    if (!rawText) {
      return res.status(400).json({ success: false, error: 'Original resume text is unavailable for re-matching.' });
    }

    const output = await rematchWithJobDescription({
      rawText,
      targetRole,
      jobDescriptionText
    });

    const checklistState = {};
    (output.analysis.improvementChecklist || []).forEach(item => {
      checklistState[item.id] = Boolean(item.done);
    });

    await dbAsync.run(
      `UPDATE resume_analyses
       SET target_role = ?, score = ?, match_percentage = ?, analysis_result = ?, job_description = ?, checklist_state = ?
       WHERE id = ? AND user_id = ?`,
      [
        targetRole,
        output.score,
        output.matchPercentage,
        JSON.stringify(output.analysis),
        jobDescriptionText.slice(0, 8000),
        JSON.stringify(checklistState),
        resumeId,
        userId
      ]
    );
    invalidateIntelligenceCache(userId).catch(() => {});

    return res.json({
      success: true,
      data: {
        id: row.id,
        filename: row.filename,
        targetRole,
        score: output.score,
        matchPercentage: output.matchPercentage,
        analysisSource: output.analysisSource,
        hasJobDescription: output.analysis.hasJobDescription,
        checklistState,
        analysis: output.analysis,
        createdAt: row.created_at
      }
    });
  } catch (err) {
    console.error('Error matching JD to resume:', err);
    return res.status(500).json({ success: false, error: 'Failed to compare resume with job description.' });
  } finally {
    if (jdFile) safeUnlinkResumeFile(jdFile.filename);
  }
});

// 3. GET /api/resume/history - Fetch user's past uploaded resumes & scores (owner-only, no internal paths)
router.get('/history', requireAuth, async (req, res) => {
  const userId = req.session.userId;
  try {
    const history = await dbAsync.all(
      `SELECT id, filename, target_role, score, match_percentage,
              CASE WHEN length(trim(coalesce(job_description, ''))) >= 20 THEN 1 ELSE 0 END AS has_job_description,
              created_at
       FROM resume_analyses
       WHERE user_id = ?
       ORDER BY created_at DESC`,
      [userId]
    );
    res.json({ success: true, history });
  } catch (err) {
    console.error('Error fetching resume history:', err);
    res.status(500).json({ success: false, error: 'Failed to load resume history' });
  }
});

// 4. GET /api/resume/history/:id - Fetch detailed analysis report for specific historical resume (owner-only)
router.get('/history/:id', requireAuth, async (req, res) => {
  const userId = req.session.userId;
  const { id } = req.params;
  try {
    const item = await dbAsync.get(
      `SELECT id, filename, target_role, score, match_percentage, analysis_result, checklist_state, job_description, created_at
       FROM resume_analyses
       WHERE id = ? AND user_id = ?`,
      [id, userId]
    );
    if (!item) {
      return res.status(404).json({ success: false, error: 'Resume analysis record not found' });
    }
    const parsed = parseJsonSafe(item.analysis_result, {});
    const checklistState = parseJsonSafe(item.checklist_state, {});
    res.json({
      success: true,
      data: {
        id: item.id,
        filename: item.filename,
        targetRole: item.target_role,
        score: item.score,
        matchPercentage: item.match_percentage,
        analysisSource: parsed.analysisSource || 'fallback',
        hasJobDescription: Boolean(item.job_description && item.job_description.trim().length >= 20),
        jobDescription: item.job_description || '',
        checklistState,
        analysis: parsed,
        createdAt: item.created_at
      }
    });
  } catch (err) {
    console.error('Error fetching resume detail:', err);
    res.status(500).json({ success: false, error: 'Failed to load resume details' });
  }
});

// 5. PATCH /api/resume/history/:id/checklist - Persist improvement checklist progress (owner-only)
router.patch('/history/:id/checklist', requireAuth, async (req, res) => {
  const userId = req.session.userId;
  const { id } = req.params;
  const { checklistState } = req.body || {};

  if (!checklistState || typeof checklistState !== 'object' || Array.isArray(checklistState)) {
    return res.status(400).json({ success: false, error: 'Invalid checklistState payload.' });
  }

  try {
    const cleanState = {};
    Object.entries(checklistState).slice(0, 30).forEach(([k, v]) => {
      cleanState[String(k).slice(0, 60)] = Boolean(v);
    });

    const upd = await dbAsync.run(
      'UPDATE resume_analyses SET checklist_state = ? WHERE id = ? AND user_id = ?',
      [JSON.stringify(cleanState), id, userId]
    );
    if (!upd || upd.changes === 0) {
      return res.status(404).json({ success: false, error: 'Resume analysis record not found' });
    }

    return res.json({ success: true, checklistState: cleanState });
  } catch (err) {
    console.error('Error updating resume checklist:', err);
    return res.status(500).json({ success: false, error: 'Failed to update checklist state' });
  }
});

// 6. GET /api/resume/history/:id/report - Download structured analysis report (owner-only)
router.get('/history/:id/report', requireAuth, requirePremium('Downloadable AI Resume Performance Report'), async (req, res) => {
  const userId = req.session.userId;
  const { id } = req.params;
  const format = String(req.query.format || 'txt').toLowerCase();

  try {
    const item = await dbAsync.get(
      `SELECT id, filename, target_role, score, match_percentage, analysis_result, created_at
       FROM resume_analyses
       WHERE id = ? AND user_id = ?`,
      [id, userId]
    );
    if (!item) {
      return res.status(404).json({ success: false, error: 'Resume analysis record not found' });
    }

    const analysis = parseJsonSafe(item.analysis_result, {});
    const safeSlug = String(item.filename || 'resume').replace(/[^a-zA-Z0-9._-]/g, '_').replace(/\.(pdf|docx)$/i, '');

    if (format === 'json') {
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="${safeSlug}-analysis-report.json"`);
      return res.send(JSON.stringify({
        filename: item.filename,
        targetRole: item.target_role,
        score: item.score,
        matchPercentage: item.match_percentage,
        createdAt: item.created_at,
        analysis
      }, null, 2));
    }

    const txt = buildTextReport({
      filename: item.filename,
      targetRole: item.target_role,
      score: item.score,
      matchPercentage: item.match_percentage,
      analysis,
      createdAt: item.created_at
    });
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${safeSlug}-analysis-report.txt"`);
    return res.send(txt);
  } catch (err) {
    console.error('Error exporting resume report:', err);
    return res.status(500).json({ success: false, error: 'Failed to generate analysis report.' });
  }
});

// 7. DELETE /api/resume/history/:id - Delete resume analysis and original stored file (owner-only)
router.delete('/history/:id', requireAuth, async (req, res) => {
  const userId = req.session.userId;
  const { id } = req.params;

  try {
    const existing = await dbAsync.get(
      'SELECT id, stored_filename FROM resume_analyses WHERE id = ? AND user_id = ?',
      [id, userId]
    );
    if (!existing) {
      return res.status(404).json({ success: false, error: 'Resume analysis record not found or unauthorized' });
    }

    await dbAsync.run('DELETE FROM resume_analyses WHERE id = ? AND user_id = ?', [id, userId]);
    safeUnlinkResumeFile(existing.stored_filename);

    return res.json({ success: true, deletedId: existing.id });
  } catch (err) {
    console.error('Error deleting resume record:', err);
    return res.status(500).json({ success: false, error: 'Failed to delete resume record' });
  }
});

module.exports = router;
