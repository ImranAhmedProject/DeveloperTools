'use client';
import { useMemo, useRef, type ReactNode } from 'react';
import { cx } from '@/lib/cx';
import { highlightCode } from '@/lib/highlight';
import { useI18n } from '@/i18n/LocaleProvider';

export interface CodeOutputProps {
  value: string;
  /** Language for syntax highlighting (json, html, css, javascript, sql, …). Unknown languages render as plain text. */
  language?: string;
  /** Accessible name of the output region. */
  label: string;
  size?: 'short' | 'default' | 'tall' | 'auto';
  empty?: ReactNode;
  wrap?: boolean;
  lineNumbers?: boolean;
  className?: string;
}

/** Read-only, syntax-highlighted result view with a line-number gutter. Keyboard users can focus it and scroll. */
export function CodeOutput({ value, language, label, size = 'default', empty, wrap, lineNumbers = true, className }: CodeOutputProps) {
  const { m } = useI18n();
  const gutter = useRef<HTMLDivElement>(null);
  const html = useMemo(() => (value ? highlightCode(value, language) : ''), [value, language]);
  const showGutter = lineNumbers && !wrap && value !== '';
  const lines = useMemo(() => (showGutter ? Array.from({ length: value.split('\n').length }, (_, i) => i + 1).join('\n') : ''), [value, showGutter]);

  return (
    <div className={cx('codeout', size === 'short' && 'codeout--short', size === 'tall' && 'codeout--tall', size === 'auto' && 'codeout--auto', className)} style={showGutter ? undefined : { gridTemplateColumns: 'minmax(0, 1fr)' }}>
      {value === '' ? (
        <div className="codeout__empty">{empty ?? m.common.noOutput}</div>
      ) : (
        <>
          {showGutter ? (
            <div className="codeout__gutter" ref={gutter} aria-hidden="true">
              {lines}
            </div>
          ) : null}
          <pre
            className={cx('codeout__pre', wrap && 'codeout__pre--wrap')}
            tabIndex={0}
            role="region"
            aria-label={label}
            onScroll={(e) => {
              if (gutter.current) gutter.current.scrollTop = e.currentTarget.scrollTop;
            }}
          >
            <code className={cx('hljs', language && `language-${language}`)} dangerouslySetInnerHTML={{ __html: html }} />
          </pre>
        </>
      )}
    </div>
  );
}
