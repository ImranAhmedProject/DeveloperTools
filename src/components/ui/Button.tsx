import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { cx } from '@/lib/cx';
import { Icon, type IconName } from './Icon';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'outline' | 'danger';

export interface ButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'type'> {
  variant?: ButtonVariant;
  size?: 'sm' | 'md' | 'lg';
  /** Leading icon. */
  icon?: IconName;
  /** Icon-only button: children become the accessible name (visually hidden). */
  iconOnly?: boolean;
  loading?: boolean;
  type?: 'button' | 'submit' | 'reset';
  children?: ReactNode;
}

export function buttonClass(variant: ButtonVariant = 'secondary', size: 'sm' | 'md' | 'lg' = 'md', iconOnly = false, extra?: string): string {
  return cx('btn', variant !== 'secondary' && `btn--${variant}`, size !== 'md' && `btn--${size}`, iconOnly && 'btn--icon', extra);
}

/** The standard button. Always type="button" unless told otherwise, so it never submits a form by accident. */
export function Button({ variant = 'secondary', size = 'md', icon, iconOnly, loading, type = 'button', className, children, disabled, ...rest }: ButtonProps) {
  return (
    <button type={type} className={buttonClass(variant, size, iconOnly, className)} disabled={disabled || loading} aria-busy={loading || undefined} {...rest}>
      {loading ? <span className="spinner" aria-hidden="true" /> : icon ? <Icon name={icon} /> : null}
      {iconOnly ? <span className="sr-only">{children}</span> : children}
    </button>
  );
}
