const express = require('express');
const { dbAsync } = require('../db');
const { requireAuth } = require('../middleware/auth');
const { computeStudentModuleSummary } = require('../services/readinessService');

const router = express.Router();

// GET Student Dashboard Summary
router.get('/summary', requireAuth, async (req, res) => {
  try {
    const userId = req.session.userId;

    const user = await dbAsync.get(
      'SELECT id, name, email, target_role, experience_level, degree, graduation_year, created_at FROM users WHERE id = ?',
      [userId]
    );

    if (!user) {
      return res.status(404).json({ success: false, error: 'User not found.' });
    }

    const [stats, summary, skillRows, studyTasks] = await Promise.all([
      dbAsync.get(
        'SELECT readiness_score, interviews_completed, practice_hours, topics_mastered, last_practice_date FROM student_stats WHERE user_id = ?',
        [userId]
      ),
      computeStudentModuleSummary(userId),
      dbAsync.all(
        `SELECT id, skill_name, category, proficiency_score, mastery_score, verified_by_testing
         FROM student_skill_profiles
         WHERE user_id = ?
         ORDER BY verified_by_testing DESC, proficiency_score DESC
         LIMIT 6`,
        [userId]
      ),
      dbAsync.all(
        `SELECT id, title, topic, module_key, priority, estimated_minutes, plan_date
         FROM ai_study_plan_tasks
         WHERE user_id = ? AND status = 'pending'
         ORDER BY plan_date DESC, id ASC
         LIMIT 4`,
        [userId]
      ).catch(() => [])
    ]);

    const verifiedTopicsCount = skillRows.filter(s => s.verified_by_testing === 1).length;
    const storedHours = stats && typeof stats.practice_hours === 'number'
      ? Math.round(stats.practice_hours * 10) / 10
      : 0;

    // Keep readiness_score consistent with /api/progress/summary (5-module weighted overallScore)
    // and never double-count practice_hours or total sessions.
    const dynamicStats = {
      readiness_score: summary.overallScore,
      readiness_status: summary.readinessStatus,
      interviews_completed: summary.totalSessions,
      practice_hours: storedHours,
      topics_mastered: verifiedTopicsCount,
      last_practice_date: (stats && stats.last_practice_date) || user.created_at || new Date().toISOString()
    };

    // Real DB-backed skill areas (empty array when unevaluated)
    const practiceTopics = skillRows.map(s => ({
      id: s.id,
      title: s.skill_name,
      category: s.category || 'Technical',
      progress: Math.round(s.mastery_score ?? s.proficiency_score ?? 0),
      status: s.verified_by_testing === 1 ? 'Verified' : 'Resume'
    }));

    // Real DB-backed pending study-plan tasks (empty array when none exist — no fake hardcoded schedule)
    const upcomingSchedule = (studyTasks || []).map(t => ({
      id: t.id,
      title: t.title,
      date: `${t.plan_date} (${t.estimated_minutes || 20}m)`,
      type: t.module_key || 'Study Plan'
    }));

    return res.json({
      success: true,
      data: {
        user,
        stats: dynamicStats,
        practiceTopics,
        upcomingSchedule
      }
    });

  } catch (error) {
    console.error('Dashboard Summary Error:', error);
    return res.status(500).json({ success: false, error: 'Failed to retrieve dashboard summary.' });
  }
});

// Update Profile Target Role / Experience Level / Name / Education / Graduation Year
router.put('/profile', requireAuth, async (req, res) => {
  try {
    const userId = req.session.userId;
    const { targetRole, experienceLevel, name, degree, graduationYear } = req.body;

    if (!targetRole || !experienceLevel) {
      return res.status(400).json({ success: false, error: 'Target role and experience level are required.' });
    }

    const safeDegree = typeof degree === 'string' ? degree.trim().slice(0, 80) : undefined;
    const parsedGrad = graduationYear !== undefined && graduationYear !== ''
      ? Math.min(2035, Math.max(2005, Math.round(Number(graduationYear) || 2026)))
      : undefined;

    const updates = ['target_role = ?', 'experience_level = ?'];
    const params = [targetRole, experienceLevel];

    if (name !== undefined) {
      const trimmedName = String(name).trim();
      if (trimmedName.length < 2) {
        return res.status(400).json({ success: false, error: 'Name must be at least 2 characters.' });
      }
      updates.push('name = ?');
      params.push(trimmedName);
    }
    if (safeDegree !== undefined) {
      updates.push('degree = ?');
      params.push(safeDegree);
    }
    if (parsedGrad !== undefined) {
      updates.push('graduation_year = ?');
      params.push(parsedGrad);
    }
    params.push(userId);

    await dbAsync.run(`UPDATE users SET ${updates.join(', ')} WHERE id = ?`, params);

    return res.json({
      success: true,
      message: 'Profile updated successfully!',
      updatedProfile: { targetRole, experienceLevel, name, degree: safeDegree, graduationYear: parsedGrad }
    });

  } catch (error) {
    console.error('Update Profile Error:', error);
    return res.status(500).json({ success: false, error: 'Failed to update profile.' });
  }
});

module.exports = router;
