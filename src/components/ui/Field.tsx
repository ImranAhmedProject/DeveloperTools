'use client';
import { useId, useRef, type InputHTMLAttributes, type KeyboardEvent, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react';
import { cx } from '@/lib/cx';

interface FieldShellProps {
  label: ReactNode;
  hint?: ReactNode;
  error?: ReactNode;
  className?: string;
  children: ReactNode;
}

/** Label + control + hint/error. The label wraps the control, so the name is announced and clicking the label focuses it. */
export function Field({ label, hint, error, className, children }: FieldShellProps) {
  return (
    <label className={cx('field', className)}>
      <span className="field__label">{label}</span>
      {children}
      {hint && !error ? <span className="field__hint">{hint}</span> : null}
      {error ? <span className="field__error" role="alert">{error}</span> : null}
    </label>
  );
}

type TextFieldProps = Omit<InputHTMLAttributes<HTMLInputElement>, 'onChange' | 'value'> & {
  label: ReactNode;
  hint?: ReactNode;
  error?: ReactNode;
  value: string;
  onChange: (value: string) => void;
  mono?: boolean;
};

export function TextField({ label, hint, error, value, onChange, mono, className, ...rest }: TextFieldProps) {
  return (
    <Field label={label} hint={hint} error={error} className={className}>
      <input className={cx('input', mono && 'input--mono')} value={value} onChange={(e) => onChange(e.target.value)} aria-invalid={error ? true : undefined} spellCheck={false} autoComplete="off" {...rest} />
    </Field>
  );
}

type NumberFieldProps = Omit<InputHTMLAttributes<HTMLInputElement>, 'onChange' | 'value' | 'type'> & {
  label: ReactNode;
  hint?: ReactNode;
  error?: ReactNode;
  /** Kept as a string so an empty or half-typed number never turns into 0. Parse it where you use it. */
  value: string;
  onChange: (value: string) => void;
};

export function NumberField({ label, hint, error, value, onChange, className, ...rest }: NumberFieldProps) {
  return (
    <Field label={label} hint={hint} error={error} className={className}>
      <input className="input input--num" type="number" inputMode="decimal" value={value} onChange={(e) => onChange(e.target.value)} aria-invalid={error ? true : undefined} {...rest} />
    </Field>
  );
}

type SelectFieldProps<T extends string> = Omit<SelectHTMLAttributes<HTMLSelectElement>, 'onChange' | 'value'> & {
  label: ReactNode;
  hint?: ReactNode;
  value: T;
  onChange: (value: T) => void;
  options: ReadonlyArray<{ value: T; label: string; disabled?: boolean }>;
};

export function SelectField<T extends string>({ label, hint, value, onChange, options, className, ...rest }: SelectFieldProps<T>) {
  return (
    <Field label={label} hint={hint} className={className}>
      <select className="select" value={value} onChange={(e) => onChange(e.target.value as T)} {...rest}>
        {options.map((o) => (
          <option key={o.value} value={o.value} disabled={o.disabled}>
            {o.label}
          </option>
        ))}
      </select>
    </Field>
  );
}

type TextAreaFieldProps = Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, 'onChange' | 'value'> & {
  label: ReactNode;
  hint?: ReactNode;
  error?: ReactNode;
  value: string;
  onChange: (value: string) => void;
  mono?: boolean;
};

export function TextAreaField({ label, hint, error, value, onChange, mono, className, ...rest }: TextAreaFieldProps) {
  return (
    <Field label={label} hint={hint} error={error} className={className}>
      <textarea className={cx('textarea', mono && 'textarea--mono')} value={value} onChange={(e) => onChange(e.target.value)} aria-invalid={error ? true : undefined} spellCheck={false} {...rest} />
    </Field>
  );
}

export function CheckField({ label, checked, onChange, disabled, className }: { label: ReactNode; checked: boolean; onChange: (checked: boolean) => void; disabled?: boolean; className?: string }) {
  return (
    <label className={cx('check', className)}>
      <input type="checkbox" checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} />
      <span>{label}</span>
    </label>
  );
}

interface RangeFieldProps {
  label: ReactNode;
  min: number;
  max: number;
  step?: number;
  value: number;
  onChange: (value: number) => void;
  /** Text shown after the number, e.g. 'px'. */
  unit?: string;
  className?: string;
}

/** Slider with a live numeric read-out. */
export function RangeField({ label, min, max, step = 1, value, onChange, unit = '', className }: RangeFieldProps) {
  return (
    <label className={cx('field', className)}>
      <span className="field__label row row--between">
        <span>{label}</span>
        <output className="mono tnum dim">{value}{unit}</output>
      </span>
      <input className="input" type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} />
    </label>
  );
}

interface SegmentedProps<T extends string> {
  label: string;
  value: T;
  onChange: (value: T) => void;
  options: ReadonlyArray<{ value: T; label: string }>;
  className?: string;
  /** Hide the visible label (it still names the group for screen readers). */
  hideLabel?: boolean;
}

/** Radio-group styled as a segmented control. Arrow keys move the selection (WAI-ARIA radio group pattern). */
export function SegmentedControl<T extends string>({ label, value, onChange, options, className, hideLabel }: SegmentedProps<T>) {
  const id = useId();
  const refs = useRef<Array<HTMLButtonElement | null>>([]);
  const onKey = (e: KeyboardEvent<HTMLButtonElement>, index: number) => {
    const last = options.length - 1;
    let next = -1;
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') next = index === last ? 0 : index + 1;
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') next = index === 0 ? last : index - 1;
    else if (e.key === 'Home') next = 0;
    else if (e.key === 'End') next = last;
    if (next < 0) return;
    e.preventDefault();
    const opt = options[next];
    if (opt) {
      onChange(opt.value);
      refs.current[next]?.focus();
    }
  };
  return (
    <div className={cx('field', className)}>
      <span className={hideLabel ? 'sr-only' : 'field__label'} id={`${id}-l`}>{label}</span>
      <div className="seg" role="radiogroup" aria-labelledby={`${id}-l`}>
        {options.map((o, i) => {
          const selected = o.value === value;
          return (
            <button
              key={o.value}
              ref={(el) => { refs.current[i] = el; }}
              type="button"
              role="radio"
              aria-checked={selected}
              tabIndex={selected ? 0 : -1}
              className="seg__btn"
              onClick={() => onChange(o.value)}
              onKeyDown={(e) => onKey(e, i)}
            >
              {o.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
