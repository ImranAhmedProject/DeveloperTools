'use client';
import { downloadText } from '@/lib/download';
import { useI18n } from '@/i18n/LocaleProvider';
import { Button, type ButtonVariant } from './Button';

interface DownloadButtonProps {
  filename: string;
  text?: string;
  getText?: () => string;
  mime?: string;
  label?: string;
  size?: 'sm' | 'md';
  variant?: ButtonVariant;
  disabled?: boolean;
}

/** Downloads text as a file (generated in the browser — nothing is uploaded). */
export function DownloadButton({ filename, text = '', getText, mime, label, size = 'sm', variant = 'secondary', disabled }: DownloadButtonProps) {
  const { m } = useI18n();
  return (
    <Button size={size} variant={variant} icon="download" disabled={disabled} onClick={() => downloadText(filename, getText ? getText() : text, mime)}>
      {label ?? m.common.download}
    </Button>
  );
}
