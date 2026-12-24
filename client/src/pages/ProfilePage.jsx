import React, { useState } from 'react';
import { Camera, CheckCircle2, Save, ShieldAlert, User } from 'lucide-react';
import AppShell from '../components/AppShell';
import { useAuth } from '../context/AuthContext';
import { apiCall } from '../services/api';

export default function ProfilePage() {
  const { user, setUser, refreshSession } = useAuth();

  const [name, setName] = useState(user?.name || '');
  const [targetRole, setTargetRole] = useState(user?.target_role || 'Full Stack Developer');
  const [experienceLevel, setExperienceLevel] = useState(user?.experience_level || 'Entry Level (0-2 yrs)');
  const [degree, setDegree] = useState(user?.degree || '');
  const [graduationYear, setGraduationYear] = useState(user?.graduation_year ? String(user.graduation_year) : '');
  const [saving, setSaving] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [feedback, setFeedback] = useState({ type: '', text: '' });

  const handleSave = async (e) => {
    e.preventDefault();
    setFeedback({ type: '', text: '' });

    if (name.trim().length < 2) {
      setFeedback({ type: 'error', text: 'Name must be at least 2 characters.' });
      return;
    }

    setSaving(true);
    const res = await apiCall('/api/dashboard/profile', 'PUT', {
      name: name.trim(),
      targetRole,
      experienceLevel,
      degree: degree.trim(),
      graduationYear
    });
    setSaving(false);

    if (res.success) {
      await refreshSession({ silent: true });
      setFeedback({ type: 'success', text: 'Profile updated successfully!' });
    } else {
      setFeedback({ type: 'error', text: res.error || 'Could not update profile.' });
    }
  };

  const handlePhotoUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingPhoto(true);
    setFeedback({ type: '', text: '' });

    const formData = new FormData();
    formData.append('photo', file);
    const res = await apiCall('/api/preferences/photo', 'POST', formData);
    setUploadingPhoto(false);

    if (res.success && res.photo_url) {
      setUser((prev) => (prev ? { ...prev, photo_url: res.photo_url } : prev));
      setFeedback({ type: 'success', text: 'Profile photo updated!' });
    } else {
      setFeedback({ type: 'error', text: res.error || 'Failed to upload profile photo.' });
    }
  };

  return (
    <AppShell title="My Profile">
      <div className="ps-card ps-panel" style={{ maxWidth: 740, margin: '0 auto' }} id="react-profile-page">
        <div className="ps-profile-header">
          <div className="ps-avatar-wrap">
            {user?.photo_url ? (
              <img src={user.photo_url} alt={user.name} className="ps-avatar-img" />
            ) : (
              <div className="ps-avatar-fallback">{(user?.name || 'U').charAt(0).toUpperCase()}</div>
            )}
            <label className="ps-avatar-upload-btn" title="Change Profile Photo">
              <Camera size={14} />
              <input type="file" accept="image/png,image/jpeg,image/webp,image/gif" hidden onChange={handlePhotoUpload} disabled={uploadingPhoto} />
            </label>
          </div>
          <div style={{ minWidth: 0 }}>
            <h2 style={{ margin: '0 0 0.25rem', fontFamily: 'var(--font-display)', fontSize: '1.3rem' }}>
              {user?.name || 'Student Profile'}
            </h2>
            <p style={{ margin: 0, fontSize: '0.86rem', color: 'var(--text-muted)', wordBreak: 'break-word' }}>
              {user?.email}
            </p>
          </div>
        </div>

        <form onSubmit={handleSave} style={{ marginTop: '1.25rem' }}>
          <div className="ps-grid-2">
            <div className="ps-field">
              <label className="ps-field-label" htmlFor="prof-name">Full Name</label>
              <div className="ps-input-box">
                <span className="ps-input-icon"><User size={16} /></span>
                <input
                  id="prof-name"
                  type="text"
                  className="ps-input"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                />
              </div>
            </div>

            <div className="ps-field">
              <label className="ps-field-label" htmlFor="prof-role">Target Role</label>
              <select
                id="prof-role"
                className="ps-input no-icon"
                value={targetRole}
                onChange={(e) => setTargetRole(e.target.value)}
              >
                <option value="Full Stack Developer">Full Stack Developer</option>
                <option value="Frontend Engineer">Frontend Engineer</option>
                <option value="Backend Engineer">Backend Engineer</option>
                <option value="Data Scientist">Data Scientist</option>
                <option value="DevOps & Cloud Engineer">DevOps &amp; Cloud Engineer</option>
                <option value="Product Manager">Product Manager</option>
              </select>
            </div>

            <div className="ps-field">
              <label className="ps-field-label" htmlFor="prof-exp">Experience Level</label>
              <select
                id="prof-exp"
                className="ps-input no-icon"
                value={experienceLevel}
                onChange={(e) => setExperienceLevel(e.target.value)}
              >
                <option value="Student / Fresher">Student / Fresher</option>
                <option value="Fresher">Fresher</option>
                <option value="Entry Level (0-2 yrs)">Entry Level (0-2 yrs)</option>
                <option value="Mid Level (2-5 yrs)">Mid Level (2-5 yrs)</option>
              </select>
            </div>

            <div className="ps-field">
              <label className="ps-field-label" htmlFor="prof-grad">Graduation Year</label>
              <input
                id="prof-grad"
                type="number"
                min="2005"
                max="2035"
                className="ps-input no-icon"
                value={graduationYear}
                onChange={(e) => setGraduationYear(e.target.value)}
                placeholder="e.g. 2026"
              />
            </div>
          </div>

          <div className="ps-field">
            <label className="ps-field-label" htmlFor="prof-degree">Degree / Specialization</label>
            <input
              id="prof-degree"
              type="text"
              className="ps-input no-icon"
              value={degree}
              onChange={(e) => setDegree(e.target.value)}
              placeholder="e.g. B.Tech Computer Science"
            />
          </div>

          {feedback.text && (
            <div className={`ps-alert ${feedback.type === 'error' ? 'ps-alert-error' : 'ps-alert-success'}`} role="status">
              {feedback.type === 'error' ? <ShieldAlert size={17} /> : <CheckCircle2 size={17} />}
              <span>{feedback.text}</span>
            </div>
          )}

          <button type="submit" className="ps-btn ps-btn-primary ps-mobile-full-btn" disabled={saving}>
            {saving && <span className="ps-spinner" />}
            <Save size={16} />
            <span>{saving ? 'Saving Profile…' : 'Save Profile Changes'}</span>
          </button>
        </form>
      </div>
    </AppShell>
  );
}
