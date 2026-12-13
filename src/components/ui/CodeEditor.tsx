'use client';
import { useLayoutEffect, useMemo, useRef, type KeyboardEvent } from 'react';
import { cx } from '@/lib/cx';

export interface CodeEditorProps {
  /** The text. It is the single source of truth: `onChange` must store what it is given (as with any controlled input). */
  value: string;
  onChange?: (value: string) => void;
  /** Accessible name of the text area (required — the visible title usually lives in the surrounding Panel). */
  label: string;
  placeholder?: string;
  readOnly?: boolean;
  /** 1-based line to mark as the error line in the gutter. */
  errorLine?: number | null;
  size?: 'short' | 'default' | 'tall';
  /** Soft-wrap long lines (hides line numbers, which cannot stay aligned with wrapped lines). */
  wrap?: boolean;
  /** Tab inserts two spaces instead of moving focus. Press Escape first to release the Tab key again. */
  indentOnTab?: boolean;
  maxLength?: number;
  invalid?: boolean;
  describedBy?: string;
  id?: string;
  lineNumbers?: boolean;
  className?: string;
}

const MAX_MARKED_LINES = 3000;

/**
 * Plain-text code editor: monospaced textarea + line-number gutter + drag-to-resize.
 * Deliberately simple and dependency-free; it never executes or stores what is typed.
 */
export function CodeEditor({ value, onChange, label, placeholder, readOnly, errorLine, size = 'default', wrap, indentOnTab, maxLength, invalid, describedBy, id, lineNumbers = true, className }: CodeEditorProps) {
  const gutter = useRef<HTMLDivElement>(null);
  const area = useRef<HTMLTextAreaElement>(null);
  const releaseTab = useRef(false);
  const showGutter = lineNumbers && !wrap;

  // The text area is deliberately not given a `value` prop. React would copy the text into the element's
  // `defaultValue` after every keystroke, and Chromium then undoes typing one character at a time (measured:
  // Ctrl+Z after typing "XYZ" left "XY"). Syncing here instead keeps `value` authoritative and leaves the
  // browser's own undo history for typing intact. It only writes when the text really differs, so the caret
  // and the undo history are untouched while someone types.
  useLayoutEffect(() => {
    const el = area.current;
    if (el && el.value !== value) el.value = value;
  });
  const lineCount = useMemo(() => (showGutter ? value.split('\n').length : 0), [value, showGutter]);

  const gutterNodes = useMemo(() => {
    if (!showGutter) return null;
    if (lineCount > MAX_MARKED_LINES) return <>{Array.from({ length: lineCount }, (_, i) => i + 1).join('\n')}</>;
    return Array.from({ length: lineCount }, (_, i) => (
      <span key={i} className={cx('ln', errorLine === i + 1 && 'ln--err')}>
        {i + 1}
      </span>
    ));
  }, [lineCount, errorLine, showGutter]);

  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (!indentOnTab || readOnly || !onChange) return;
    if (e.key === 'Escape') {
      releaseTab.current = true;
      return;
    }
    if (e.key !== 'Tab') {
      releaseTab.current = false;
      return;
    }
    if (releaseTab.current) {
      releaseTab.current = false;
      return;
    }
    e.preventDefault();
    const ta = e.currentTarget;
    const { selectionStart: s, selectionEnd: en } = ta;
    if (e.shiftKey) {
      const lineStart = value.lastIndexOf('\n', s - 1) + 1;
      const m = /^ {1,2}/.exec(value.slice(lineStart));
      if (!m) return;
      onChange(value.slice(0, lineStart) + value.slice(lineStart + m[0].length));
      requestAnimationFrame(() => {
        ta.selectionStart = Math.max(lineStart, s - m[0].length);
        ta.selectionEnd = Math.max(lineStart, en - m[0].length);
      });
      return;
    }
    onChange(value.slice(0, s) + '  ' + value.slice(en));
    requestAnimationFrame(() => {
      ta.selectionStart = ta.selectionEnd = s + 2;
    });
  };

  return (
    <div className={cx('editor', size === 'short' && 'editor--short', size === 'tall' && 'editor--tall', invalid && 'editor--invalid', className)} style={showGutter ? undefined : { gridTemplateColumns: 'minmax(0, 1fr)' }}>
      {showGutter ? (
        <div className="editor__gutter" ref={gutter} aria-hidden="true">
          {gutterNodes}
        </div>
      ) : null}
      <textarea
        id={id}
        ref={area}
        className={cx('editor__text', wrap && 'editor__text--wrap')}
        onChange={(e) => onChange?.(e.target.value)}
        onScroll={(e) => {
          if (gutter.current) gutter.current.scrollTop = e.currentTarget.scrollTop;
        }}
        onKeyDown={onKeyDown}
        placeholder={placeholder}
        readOnly={readOnly}
        maxLength={maxLength}
        aria-label={label}
        aria-invalid={invalid || undefined}
        aria-describedby={describedBy}
        spellCheck={false}
        autoCapitalize="off"
        autoCorrect="off"
        autoComplete="off"
        wrap={wrap ? 'soft' : 'off'}
      />
    </div>
  );
}
