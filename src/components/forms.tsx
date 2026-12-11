import { useState, type InputHTMLAttributes, type ReactNode } from 'react';
import { Icon } from './Icon';

export function Spinner({ size = 16 }: { size?: number }) {
  return <span className="spinner" style={{ width: size, height: size }} aria-hidden="true" />;
}

export function FormError({ children }: { children: ReactNode }) {
  if (!children) return null;
  return (
    <div className="form-error" role="alert">
      <Icon name="info" size={18} />
      <span>{children}</span>
    </div>
  );
}

interface FieldProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  icon?: string;
  prefix?: string;
  hint?: ReactNode;
  hintTone?: 'ok' | 'bad' | null;
  trailing?: ReactNode;
}

/** Labelled input with a leading icon, optional prefix (e.g. "@") and a hint line. */
export function Field({ label, icon, prefix, hint, hintTone, trailing, ...input }: FieldProps) {
  return (
    <label className="field">
      <span className="field-label">{label}</span>
      <span className={`field-box ${hintTone ?? ''}`}>
        {icon && <Icon name={icon} size={18} />}
        {prefix && <span className="field-prefix">{prefix}</span>}
        <input {...input} />
        {trailing}
      </span>
      {hint && <span className={`field-hint ${hintTone ?? ''}`}>{hint}</span>}
    </label>
  );
}

function passwordStrength(pw: string): 0 | 1 | 2 | 3 {
  if (pw.length < 8) return 0;
  const kinds = [/[a-z]/, /[A-Z]/, /\d/, /[^A-Za-z0-9]/].filter((r) => r.test(pw)).length;
  if (pw.length >= 12 && kinds >= 3) return 3;
  if (pw.length >= 10 || kinds >= 3) return 2;
  return 1;
}

const STRENGTH_COLORS = ['var(--coral)', 'var(--coral)', 'var(--amber)', 'var(--sage)'];

export function PasswordField({
  label,
  showLabel,
  hideLabel,
  strengthLabels,
  ...input
}: Omit<FieldProps, 'type' | 'trailing' | 'icon'> & {
  showLabel: string;
  hideLabel: string;
  /** When given, renders a 3-step strength meter with these labels (index 0–3). */
  strengthLabels?: string[];
}) {
  const [visible, setVisible] = useState(false);
  const value = String(input.value ?? '');
  const s = passwordStrength(value);
  return (
    <Field
      {...input}
      label={label}
      icon="key"
      type={visible ? 'text' : 'password'}
      trailing={
        <button
          type="button"
          className="icon-toggle"
          aria-label={visible ? hideLabel : showLabel}
          title={visible ? hideLabel : showLabel}
          onClick={() => setVisible((v) => !v)}
        >
          <Icon name={visible ? 'eyeOff' : 'eye'} size={18} />
        </button>
      }
      hint={
        strengthLabels && value ? (
          <>
            <span className="strength" aria-hidden="true">
              {[1, 2, 3].map((i) => (
                <i key={i} style={{ background: s >= i ? STRENGTH_COLORS[s] : undefined }} />
              ))}
            </span>
            {strengthLabels[s]}
          </>
        ) : (
          input.hint
        )
      }
    />
  );
}
