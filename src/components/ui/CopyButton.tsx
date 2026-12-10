'use client';
import { useEffect, useRef, useState } from 'react';
import { copyText } from '@/lib/clipboard';
import { useI18n } from '@/i18n/LocaleProvider';
import { Button, type ButtonVariant } from './Button';

interface CopyButtonProps {
  /** Text to copy. Use getText for large values that should only be built on click. */
  text?: string;
  getText?: () => string;
  label?: string;
  size?: 'sm' | 'md';
  variant?: ButtonVariant;
  iconOnly?: boolean;
  disabled?: boolean;
  className?: string;
}

/** Copy-to-clipboard button with a visible "Copied" state and a screen-reader announcement. */
export function CopyButton({ text = '', getText, label, size = 'sm', variant = 'secondary', iconOnly, disabled, className }: CopyButtonProps) {
  const { m } = useI18n();
  const [state, setState] = useState<'idle' | 'copied' | 'failed'>('idle');
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);

  const onClick = async () => {
    const ok = await copyText(getText ? getText() : text);
    setState(ok ? 'copied' : 'failed');
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setState('idle'), 1800);
  };

  const shown = state === 'copied' ? m.common.copied : label ?? m.common.copy;
  return (
    <>
      <Button size={size} variant={variant} icon={state === 'copied' ? 'check' : 'copy'} iconOnly={iconOnly} onClick={onClick} disabled={disabled} className={className}>
        {shown}
      </Button>
      <span className="live" role="status" aria-live="polite">
        {state === 'copied' ? m.a11y.copied : state === 'failed' ? m.a11y.copyFailed : ''}
      </span>
    </>
  );
}
