import { useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { t } from '../../../../shared/i18n';

interface Props {
  id: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
  autoComplete: string;
  error?: string;
  describedBy?: string;
  placeholder?: string;
}

/** Masked by default with a show/hide control (FR-05). */
export function PasswordField({ id, label, value, onChange, autoComplete, error, describedBy, placeholder }: Props) {
  const [show, setShow] = useState(false);
  return (
    <div>
      <label htmlFor={id} className="field-label">{label}</label>
      <div className="relative">
        <input
          id={id}
          type={show ? 'text' : 'password'}
          className="field pr-12"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          autoComplete={autoComplete}
          aria-invalid={!!error}
          aria-describedby={[error ? `${id}-err` : '', describedBy ?? ''].join(' ').trim() || undefined}
          placeholder={placeholder}
        />
        <button
          type="button"
          className="absolute right-0 top-0 flex h-11 w-11 items-center justify-center text-secondary hover:text-on-surface"
          onClick={() => setShow((s) => !s)}
          aria-label={show ? t('Hide password') : t('Show password')}
          aria-pressed={show}
        >
          {show ? <EyeOff size={18} /> : <Eye size={18} />}
        </button>
      </div>
      {error && <p id={`${id}-err`} className="field-error">{error}</p>}
    </div>
  );
}

export function TextField({ id, label, value, onChange, type = 'text', autoComplete, error, placeholder, inputMode }: {
  id: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
  type?: string;
  autoComplete?: string;
  error?: string;
  placeholder?: string;
  inputMode?: React.HTMLAttributes<HTMLInputElement>['inputMode'];
}) {
  return (
    <div>
      <label htmlFor={id} className="field-label">{label}</label>
      <input
        id={id}
        type={type}
        className="field"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        autoComplete={autoComplete}
        aria-invalid={!!error}
        aria-describedby={error ? `${id}-err` : undefined}
        placeholder={placeholder}
        inputMode={inputMode}
      />
      {error && <p id={`${id}-err`} className="field-error">{error}</p>}
    </div>
  );
}
