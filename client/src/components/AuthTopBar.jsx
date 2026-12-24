import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Moon, Sun } from 'lucide-react';
import { useTheme } from '../context/ThemeContext';

export default function AuthTopBar({ backTo = '/', backLabel = 'Back to Home', backId = undefined, onBackClick = undefined }) {
  const { theme, toggleTheme } = useTheme();

  return (
    <div className="ps-auth-top-nav">
      {onBackClick ? (
        <button type="button" className="ps-btn ps-btn-ghost ps-auth-back-btn" id={backId} onClick={onBackClick}>
          <ArrowLeft size={16} />
          <span>{backLabel}</span>
        </button>
      ) : (
        <Link to={backTo} className="ps-btn ps-btn-ghost ps-auth-back-btn" id={backId}>
          <ArrowLeft size={16} />
          <span>{backLabel}</span>
        </Link>
      )}

      <button
        type="button"
        className="ps-btn ps-btn-ghost ps-auth-theme-btn"
        onClick={toggleTheme}
        aria-label="Toggle dark and light theme"
        title="Toggle Theme"
      >
        {theme === 'light' ? <Moon size={17} /> : <Sun size={17} />}
      </button>
    </div>
  );
}
