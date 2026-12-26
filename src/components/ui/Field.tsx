'use client';
import { cloneElement, isValidElement, useId, useRef, useState, type InputHTMLAttributes, type KeyboardEvent, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react';
import { cx } from '@/lib/cx';

interface FieldShellProps {
  label: ReactNode;
  hint?: ReactNode;
  error?: ReactNode;
  className?: string;
  children: ReactNode;
}

interface ControlProps {
  'aria-labelledby'?: string;
  'aria-describedby'?: string;
}

/**
 * Label + control + hint/error. The label wraps the control, so clicking the label focuses it.
 *
 * The control is named by the label text alone (aria-labelledby) and the hint or error is attached as its
 * description (aria-describedby). Without that, a screen reader would read the hint, or the whole error message,
 * as part of the field's name.
 */
export function Field({ label, hint, error, className, children }: FieldShellProps) {
  const id = useId();
  const labelId = `${id}-label`;
  const noteId = `${id}-note`;
  const hasNote = Boolean(hint || error);
  const control = isValidElement<ControlProps>(children)
    ? cloneElement(children, {
        'aria-labelledby': children.props['aria-labelledby'] ?? labelId,
        'aria-describedby': children.props['aria-describedby'] ?? (hasNote ? noteId : undefined)
      })
    : children;
  return (
    <label className={cx('field', className)}>
      <span className="field__label" id={labelId}>{label}</span>
      {control}
      {hint && !error ? <span className="field__hint" id={noteId}>{hint}</span> : null}
      {error ? <span className="field__error" id={noteId} role="alert">{error}</span> : null}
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

/**
 * A checkbox with a label. An optional `hint` explains the option under the label. It sits outside the <label> (so it is not part of
 * the checkbox's name) and is connected with aria-describedby, which screen readers read after the name.
 */
export function CheckField({ label, hint, checked, onChange, disabled, className }: { label: ReactNode; hint?: ReactNode; checked: boolean; onChange: (checked: boolean) => void; disabled?: boolean; className?: string }) {
  const hintId = useId();
  const box = (
    <label className={cx('check', !hint && className)}>
      <input type="checkbox" checked={checked} disabled={disabled} aria-describedby={hint ? hintId : undefined} onChange={(e) => onChange(e.target.checked)} />
      <span>{label}</span>
    </label>
  );
  if (!hint) return box;
  return (
    <div className={cx('check-row', className)}>
      {box}
      <p className="check__hint" id={hintId}>
        {hint}
      </p>
    </div>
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

/**
 * Slider with a live numeric read-out.
 *
 * Note: a label that contains an <output> before the <input> would label the <output> (the first labelable
 * element inside it), leaving the slider unnamed. So the label points at the input explicitly, the name is just the
 * label text, and the read-out is hidden from screen readers because the slider already announces its own value.
 */
export function RangeField({ label, min, max, step = 1, value, onChange, unit = '', className }: RangeFieldProps) {
  const id = useId();
  const text = `${value}${unit}`;
  return (
    <label className={cx('field', className)} htmlFor={`${id}-input`}>
      <span className="field__label row row--between">
        <span id={`${id}-label`}>{label}</span>
        <output htmlFor={`${id}-input`} aria-hidden="true" className="mono tnum dim">{text}</output>
      </span>
      <input
        id={`${id}-input`}
        className="input"
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        aria-labelledby={`${id}-label`}
        aria-valuetext={text}
        onChange={(e) => onChange(Number(e.target.value))}
      />
    </label>
  );
}

interface SliderFieldProps {
  label: string;
  value: number;
  onChange: (v: number) => void;
  /** Range of the slider. Typing a value outside it widens the slider (unless a hard limit says no). */
  min: number;
  max: number;
  step?: number;
  /** Shown beside the number box, e.g. px, %, °. */
  unit?: string;
  /** Absolute limits for typed values. Typed numbers beyond them are pulled back to the limit. */
  hardMin?: number;
  hardMax?: number;
  disabled?: boolean;
  className?: string;
}

/**
 * A slider with a number box beside it, so a value can be dragged or typed exactly. Both controls are named by the
 * same label (they have different roles: slider and spin button). The box keeps what is being typed until it loses
 * focus, so "-" or "1." can be typed without the value jumping.
 */
export function SliderField({ label, value, onChange, min, max, step = 1, unit, hardMin, hardMax, disabled, className }: SliderFieldProps) {
  const id = useId();
  const [draft, setDraft] = useState<string | null>(null);
  const limit = (n: number) => Math.min(hardMax ?? Infinity, Math.max(hardMin ?? -Infinity, n));
  const lo = Math.min(min, value);
  const hi = Math.max(max, value);
  const text = `${value}${unit ?? ''}`;
  return (
    <div className={cx('sliderfield', className)}>
      <div className="sliderfield__head">
        <label className="field__label" id={`${id}-label`} htmlFor={`${id}-range`}>
          {label}
        </label>
        <span className="sliderfield__num">
          <input
            className="input mono"
            type="number"
            inputMode="decimal"
            aria-labelledby={`${id}-label`}
            value={draft ?? String(value)}
            min={hardMin}
            max={hardMax}
            step={step}
            disabled={disabled}
            onChange={(e) => {
              const raw = e.target.value;
              setDraft(raw);
              const n = Number(raw);
              if (raw.trim() !== '' && Number.isFinite(n)) onChange(limit(n));
            }}
            onBlur={() => setDraft(null)}
          />
          {unit ? (
            <span className="dim small" aria-hidden="true">
              {unit}
            </span>
          ) : null}
        </span>
      </div>
      <input
        id={`${id}-range`}
        className="input"
        type="range"
        min={lo}
        max={hi}
        step={step}
        value={value}
        aria-labelledby={`${id}-label`}
        aria-valuetext={text}
        disabled={disabled}
        onChange={(e) => {
          setDraft(null);
          onChange(Number(e.target.value));
        }}
      />
    </div>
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
