import React, { useEffect, useState } from 'react';
import { Bell, CheckCircle2, Moon, Palette, Save, ShieldAlert, Sun } from 'lucide-react';
import AppShell from '../components/AppShell';
import { useTheme } from '../context/ThemeContext';
import { apiCall } from '../services/api';

export default function SettingsPage() {
  const { theme, setTheme } = useTheme();

  const [language, setLanguage] = useState('en');
  const [notifEnabled, setNotifEnabled] = useState(true);
  const [reminderTime, setReminderTime] = useState('20:00');
  const [dailyGoalTarget, setDailyGoalTarget] = useState(3);
  const [timezone, setTimezone] = useState('Asia/Kolkata');
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState({ type: '', text: '' });

  useEffect(() => {
    Promise.all([apiCall('/api/preferences'), apiCall('/api/notifications/preferences')]).then(([prefRes, notifRes]) => {
      if (prefRes.success && prefRes.preferences) {
        if (prefRes.preferences.theme_mode) setTheme(prefRes.preferences.theme_mode);
        if (prefRes.preferences.language) setLanguage(prefRes.preferences.language);
      }
      if (notifRes.success && notifRes.preferences) {
        setNotifEnabled(Boolean(notifRes.preferences.enabled));
        if (notifRes.preferences.reminder_time) setReminderTime(notifRes.preferences.reminder_time);
        if (notifRes.preferences.daily_goal_target) setDailyGoalTarget(Number(notifRes.preferences.daily_goal_target));
        if (notifRes.preferences.timezone) setTimezone(notifRes.preferences.timezone);
      }
    });
  }, [setTheme]);

  const handleSaveSettings = async (e) => {
    e.preventDefault();
    setSaving(true);
    setStatus({ type: '', text: '' });

    const [pRes, nRes] = await Promise.all([
      apiCall('/api/preferences', 'POST', { theme_mode: theme, language }),
      apiCall('/api/notifications/preferences', 'PUT', {
        enabled: notifEnabled,
        reminder_time: reminderTime,
        daily_goal_target: Number(dailyGoalTarget),
        timezone
      })
    ]);

    setSaving(false);
    if (pRes.success && nRes.success) {
      setStatus({ type: 'success', text: 'Appearance & daily notification preferences saved!' });
    } else {
      setStatus({ type: 'error', text: pRes.error || nRes.error || 'Could not save preferences.' });
    }
  };

  return (
    <AppShell title="Settings">
      <div className="ps-card ps-panel" style={{ maxWidth: 740, margin: '0 auto' }} id="react-settings-page">
        <div className="ps-panel-header">
          <div>
            <h2 className="ps-panel-title" style={{ fontSize: '1.25rem' }}>Platform &amp; Reminder Preferences</h2>
            <p className="ps-panel-sub">Customize your PrepSmart theme, language, and daily motivation schedule</p>
          </div>
          <Palette size={20} style={{ color: 'var(--accent-text)' }} />
        </div>

        <form onSubmit={handleSaveSettings}>
          <div className="ps-field">
            <label className="ps-field-label">Appearance Theme</label>
            <div className="ps-grid-2">
              <button
                type="button"
                className={`ps-btn ${theme === 'dark' ? 'ps-btn-primary' : 'ps-btn-outline'}`}
                onClick={() => setTheme('dark')}
              >
                <Moon size={16} />
                <span>Dark Navy Theme</span>
              </button>
              <button
                type="button"
                className={`ps-btn ${theme === 'light' ? 'ps-btn-primary' : 'ps-btn-outline'}`}
                onClick={() => setTheme('light')}
              >
                <Sun size={16} />
                <span>Light Theme</span>
              </button>
            </div>
          </div>

          <div className="ps-grid-2">
            <div className="ps-field">
              <label className="ps-field-label" htmlFor="set-lang">Interface Language</label>
              <select
                id="set-lang"
                className="ps-input no-icon"
                value={language}
                onChange={(e) => setLanguage(e.target.value)}
              >
                <option value="en">English</option>
                <option value="hi">Hindi</option>
                <option value="ta">Tamil</option>
                <option value="te">Telugu</option>
              </select>
            </div>

            <div className="ps-field">
              <label className="ps-field-label" htmlFor="set-goal">Daily Sessions Goal</label>
              <select
                id="set-goal"
                className="ps-input no-icon"
                value={dailyGoalTarget}
                onChange={(e) => setDailyGoalTarget(Number(e.target.value))}
              >
                <option value={2}>2 sessions / day</option>
                <option value={3}>3 sessions / day</option>
                <option value={5}>5 sessions / day</option>
                <option value={8}>8 sessions / day</option>
              </select>
            </div>

            <div className="ps-field">
              <label className="ps-field-label" htmlFor="set-time">Daily Reminder Time</label>
              <input
                id="set-time"
                type="time"
                className="ps-input no-icon"
                value={reminderTime}
                onChange={(e) => setReminderTime(e.target.value)}
              />
            </div>

            <div className="ps-field">
              <label className="ps-field-label" htmlFor="set-tz">Timezone</label>
              <input
                id="set-tz"
                type="text"
                className="ps-input no-icon"
                value={timezone}
                onChange={(e) => setTimezone(e.target.value)}
              />
            </div>
          </div>

          <label style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', margin: '0.35rem 0 1.1rem', cursor: 'pointer', fontSize: '0.9rem' }}>
            <input
              type="checkbox"
              checked={notifEnabled}
              onChange={(e) => setNotifEnabled(e.target.checked)}
            />
            <Bell size={16} style={{ color: 'var(--accent-text)' }} />
            <span>Enable daily practice feedback notifications</span>
          </label>

          {status.text && (
            <div className={`ps-alert ${status.type === 'error' ? 'ps-alert-error' : 'ps-alert-success'}`} role="status">
              {status.type === 'error' ? <ShieldAlert size={17} /> : <CheckCircle2 size={17} />}
              <span>{status.text}</span>
            </div>
          )}

          <button type="submit" className="ps-btn ps-btn-primary ps-mobile-full-btn" disabled={saving}>
            {saving && <span className="ps-spinner" />}
            <Save size={16} />
            <span>{saving ? 'Saving Preferences…' : 'Save Preferences'}</span>
          </button>
        </form>
      </div>
    </AppShell>
  );
}
