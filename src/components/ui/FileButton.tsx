'use client';
import { useRef, type ChangeEvent } from 'react';
import { useI18n } from '@/i18n/LocaleProvider';
import { Button, type ButtonVariant } from './Button';
import type { IconName } from './Icon';

interface FileButtonProps {
  label?: string;
  accept?: string;
  /** Called with the file's text (UTF-8). */
  onText?: (text: string, file: File) => void;
  /** Called with the raw File (for images and binary data). */
  onFile?: (file: File) => void;
  onError?: (message: string) => void;
  /** Reject files larger than this many bytes (default 5 MB). */
  maxBytes?: number;
  icon?: IconName;
  size?: 'sm' | 'md';
  variant?: ButtonVariant;
}

/** A button that opens the file picker. Files are read in the browser and never uploaded. */
export function FileButton({ label, accept, onText, onFile, onError, maxBytes = 5 * 1024 * 1024, icon = 'upload', size = 'sm', variant = 'secondary' }: FileButtonProps) {
  const { m, t } = useI18n();
  const input = useRef<HTMLInputElement>(null);
  const onChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > maxBytes) {
      onError?.(t(`File is too large (limit ${Math.round(maxBytes / 1024 / 1024)} MB).`, `ফাইলটি অনেক বড় (সীমা ${Math.round(maxBytes / 1024 / 1024)} MB)।`));
      return;
    }
    try {
      onFile?.(file);
      if (onText) onText(await file.text(), file);
    } catch {
      onError?.(t('The file could not be read.', 'ফাইলটি পড়া যায়নি।'));
    }
  };
  return (
    <>
      <input ref={input} type="file" accept={accept} className="sr-only" tabIndex={-1} aria-hidden="true" onChange={onChange} />
      <Button size={size} variant={variant} icon={icon} onClick={() => input.current?.click()}>
        {label ?? m.common.upload}
      </Button>
    </>
  );
}
