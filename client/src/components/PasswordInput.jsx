import React, { useState } from 'react';
import { AlertCircle, Eye, EyeOff, Lock } from 'lucide-react';

export default function PasswordInput({
  id,
  label,
  value,
  onChange,
  placeholder = '••••••••',
  autoComplete = 'current-password',
  error = ''
}) {
  const [visible, setVisible] = useState(false);

  return (
    <div className="ps-field">
      {label && (
        <label className="ps-field-label" htmlFor={id}>
          {label}
        </label>
      )}
      <div className="ps-input-box">
        <span className="ps-input-icon" aria-hidden="true">
          <Lock size={17} />
        </span>
        <input
          id={id}
          type={visible ? 'text' : 'password'}
          className={`ps-input has-toggle ${error ? 'is-error' : ''}`}
          value={value}
          onChange={onChange}
          placeholder={placeholder}
          autoComplete={autoComplete}
          aria-invalid={Boolean(error)}
        />
        <button
          type="button"
          className="ps-pw-toggle"
          onClick={() => setVisible((v) => !v)}
          aria-label={visible ? 'Hide password' : 'Show password'}
          aria-pressed={visible}
        >
          {visible ? <EyeOff size={17} /> : <Eye size={17} />}
        </button>
      </div>
      {error && (
        <div className="ps-field-error" role="alert">
          <AlertCircle size={14} />
          <span>{error}</span>
        </div>
      )}
    </div>
  );
}
