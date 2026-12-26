'use client';
import type { ReactNode } from 'react';
import { useI18n } from '@/i18n/LocaleProvider';
import { CodeEditor, type CodeEditorProps } from './CodeEditor';
import { CodeOutput } from './CodeOutput';
import { CopyButton } from './CopyButton';
import { DownloadButton } from './DownloadButton';
import { Panel } from './Panel';
import type { IconName } from './Icon';

interface EditorPanelProps extends Omit<CodeEditorProps, 'label'> {
  title: string;
  icon?: IconName;
  /** Extra buttons in the header (Sample, Clear, Upload …). */
  actions?: ReactNode;
  footer?: ReactNode;
}

/** The standard INPUT box of a tool: titled header with actions + code editor. */
export function EditorPanel({ title, icon, actions, footer, ...editor }: EditorPanelProps) {
  return (
    <Panel title={title} icon={icon} actions={actions} footer={footer} flush>
      <CodeEditor label={title} {...editor} />
    </Panel>
  );
}

interface ResultPanelProps {
  title?: string;
  icon?: IconName;
  value: string;
  language?: string;
  /** Adds a Download button that saves `value` under this name. */
  filename?: string;
  mime?: string;
  empty?: ReactNode;
  actions?: ReactNode;
  footer?: ReactNode;
  size?: 'short' | 'default' | 'tall' | 'auto';
  wrap?: boolean;
  lineNumbers?: boolean;
  /** Replaces the text copied by the Copy button (defaults to `value`). */
  copyText?: string;
  /** Replaces the word on the Copy button. Use it when a page has more than one result box, so each button has its own name. */
  copyLabel?: string;
  /** Extra class for the output box, e.g. `codeout--ids` to fit 36-character identifiers on a narrow screen. */
  className?: string;
}

/** The standard OUTPUT box of a tool: highlighted result + Copy (+ Download). Buttons are disabled while there is no result. */
export function ResultPanel({ title, icon, value, language, filename, mime, empty, actions, footer, size, wrap, lineNumbers, copyText, copyLabel, className }: ResultPanelProps) {
  const { m } = useI18n();
  const heading = title ?? m.common.output;
  return (
    <Panel
      title={heading}
      icon={icon}
      flush
      footer={footer}
      actions={
        <>
          {actions}
          <CopyButton text={copyText ?? value} label={copyLabel} disabled={value === ''} />
          {filename ? <DownloadButton filename={filename} text={value} mime={mime} disabled={value === ''} /> : null}
        </>
      }
    >
      <CodeOutput value={value} language={language} label={heading} size={size} empty={empty} wrap={wrap} lineNumbers={lineNumbers} className={className} />
    </Panel>
  );
}
