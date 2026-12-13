'use client';

import { useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { flushSync } from 'react-dom';
import { Button } from '@/components/ui/Button';
import { CodeEditor } from '@/components/ui/CodeEditor';
import { CopyButton } from '@/components/ui/CopyButton';
import { DownloadButton } from '@/components/ui/DownloadButton';
import { CheckField, SegmentedControl } from '@/components/ui/Field';
import { FileButton } from '@/components/ui/FileButton';
import type { IconName } from '@/components/ui/Icon';
import { Panel } from '@/components/ui/Panel';
import { ResultPanel } from '@/components/ui/Panels';
import { Status } from '@/components/ui/Status';
import { useI18n } from '@/i18n/LocaleProvider';
import { analyzeText } from '@/lib/text/counter';
import { EditHistory, type EditSnapshot } from '@/lib/text/edit-history';
import { documentTitle, guessLanguage, markdownToHtml, standalonePage } from '@/lib/text/markdown';
import { applyEdit, markdownEdit, type EditLabels, type MarkdownAction } from '@/lib/text/markdown-edit';
import { sanitizeMarkdownHtml } from '@/lib/text/markdown-sanitize';
import { useLiveText } from '@/lib/use-live-text';
import type { Bi } from '@/types';

const SOURCE_ID = 'md-source';
const MAX_CHARS = 1_000_000;
/**
 * Toolbar edits that insert more lines than this skip the browser's `insertText` command. Its cost grows with the
 * square of the inserted line count (measured in Chromium: about 60 ms for 250 lines, 1 s for 1,000, 4 s for 2,000),
 * so a toolbar click on a long document would freeze the page. Those edits set the text directly and use EditHistory.
 */
const NATIVE_EDIT_MAX_LINES = 300;

function countLines(text: string): number {
  let lines = 1;
  for (let i = text.indexOf('\n'); i !== -1; i = text.indexOf('\n', i + 1)) lines += 1;
  return lines;
}

/** The letter of a Ctrl/⌘ shortcut: the typed character, or the physical key on a non-Latin keyboard layout. */
function shortcutLetter(e: KeyboardEvent): string {
  const typed = e.key.length === 1 ? e.key.toLowerCase() : '';
  if (/^[a-z]$/.test(typed)) return typed;
  return /^Key[A-Z]$/.test(e.code) ? e.code.slice(3).toLowerCase() : '';
}

const SAMPLE = [
  '# Markdown editor',
  '',
  'Write on the left and the preview updates as you type. Everything stays in your browser.',
  '',
  '## Text styles',
  '',
  'This is **bold**, this is *italic*, this is ~~struck through~~ and this is `inline code`.',
  'A [link](https://example.com/) opens in a new tab.',
  '',
  '> A block quote is handy for notes and citations.',
  '',
  '## Lists',
  '',
  '- A bullet',
  '- Another bullet',
  '  - A nested bullet',
  '',
  '1. First step',
  '2. Second step',
  '',
  '- [x] A finished task',
  '- [ ] A task still to do',
  '',
  '## Code',
  '',
  '```js',
  'function greet(name) {',
  '  return `Hello, ${name}!`;',
  '}',
  '```',
  '',
  '## Table',
  '',
  '| Tool | Runs where | Needs an account |',
  '| --- | :---: | ---: |',
  '| This editor | Your browser | No |',
  '| A cloud service | Their server | Usually |',
  '',
  '---',
  '',
  'Raw HTML such as <kbd>Ctrl</kbd> + <kbd>B</kbd> works too, but scripts and event handlers are removed.'
].join('\n');

interface ToolbarItem {
  action: MarkdownAction;
  icon: IconName;
  label: Bi;
  /** A visual divider is drawn before this item. */
  divider?: boolean;
}

const TOOLBAR: ToolbarItem[] = [
  { action: 'heading', icon: 'heading', label: { en: 'Heading (press again for the next level)', bn: 'হেডিং (আবার চাপলে পরের লেভেল)' } },
  { action: 'bold', icon: 'bold', label: { en: 'Bold (Ctrl+B)', bn: 'বোল্ড (Ctrl+B)' }, divider: true },
  { action: 'italic', icon: 'italic', label: { en: 'Italic (Ctrl+I)', bn: 'ইটালিক (Ctrl+I)' } },
  { action: 'strike', icon: 'strikethrough', label: { en: 'Strikethrough', bn: 'কাটা দাগ' } },
  { action: 'code', icon: 'code', label: { en: 'Inline code', bn: 'ইনলাইন কোড' } },
  { action: 'link', icon: 'link', label: { en: 'Link', bn: 'লিংক' }, divider: true },
  { action: 'quote', icon: 'quote', label: { en: 'Quote', bn: 'উদ্ধৃতি' }, divider: true },
  { action: 'bullets', icon: 'list', label: { en: 'Bulleted list', bn: 'বুলেট তালিকা' } },
  { action: 'numbers', icon: 'list-ordered', label: { en: 'Numbered list', bn: 'নম্বরযুক্ত তালিকা' } },
  { action: 'tasks', icon: 'list-checks', label: { en: 'Task list', bn: 'টাস্ক তালিকা' } },
  { action: 'codeblock', icon: 'file-code', label: { en: 'Code block', bn: 'কোড ব্লক' }, divider: true },
  { action: 'table', icon: 'table', label: { en: 'Table', bn: 'টেবিল' } },
  { action: 'rule', icon: 'minus', label: { en: 'Horizontal rule', bn: 'আড়াআড়ি রেখা' } }
];

type View = 'split' | 'write' | 'preview' | 'html';

export default function MarkdownEditor() {
  const { m, t } = useI18n();
  const [md, setMd] = useState('');
  const [view, setView] = useState<View>('split');
  const [breaks, setBreaks] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [active, setActive] = useState(0);
  const toolbar = useRef<HTMLDivElement>(null);
  const history = useRef(new EditHistory());
  const dmd = useLiveText(md);
  const tooLarge = md.length > MAX_CHARS;

  const labels: EditLabels = { text: t('text', 'টেক্সট'), code: t('code', 'কোড'), column: t('Column', 'কলাম'), cell: t('Cell', 'ঘর') };

  const rendered = useMemo(() => {
    if (dmd.length > MAX_CHARS || dmd.trim() === '') return { html: '', error: null as string | null };
    try {
      return { html: sanitizeMarkdownHtml(markdownToHtml(dmd, { breaks })) ?? '', error: null as string | null };
    } catch (err) {
      return { html: '', error: err instanceof Error ? err.message : String(err) };
    }
  }, [dmd, breaks]);

  const page = useMemo(() => (rendered.html ? standalonePage(rendered.html, documentTitle(dmd, t('Document', 'ডকুমেন্ট')), guessLanguage(dmd)) : ''), [rendered.html, dmd, t]);
  const stats = useMemo(() => (dmd.length > MAX_CHARS ? null : analyzeText(dmd, { topN: 0 })), [dmd]);
  const hasImages = /<img\b/i.test(rendered.html);

  /**
   * Applies a toolbar action to the text area through the browser's own editing command, so Ctrl+Z undoes it.
   * Very large insertions (and browsers without the command) set the text directly instead, and are undone by `history`.
   */
  const apply = (action: MarkdownAction) => {
    const ta = document.getElementById(SOURCE_ID);
    if (!(ta instanceof HTMLTextAreaElement)) return;
    const before = ta.value;
    const selection = { start: ta.selectionStart, end: ta.selectionEnd };
    const edit = markdownEdit(before, selection.start, selection.end, action, labels);
    const expected = applyEdit(before, edit);
    ta.focus();
    let done = false;
    if (countLines(edit.insert) <= NATIVE_EDIT_MAX_LINES) {
      ta.setSelectionRange(edit.from, edit.to);
      try {
        done = document.execCommand('insertText', false, edit.insert);
      } catch {
        done = false;
      }
      if (done && ta.value !== expected) done = false;
    }
    if (!done) {
      history.current.record({ value: before, ...selection }, { value: expected, start: edit.selectStart, end: edit.selectEnd });
      flushSync(() => setMd(expected));
    }
    // Restore the selection right away, so a quick second shortcut (Ctrl+B then Ctrl+I) sees it.
    ta.setSelectionRange(edit.selectStart, edit.selectEnd);
  };

  const restore = (ta: HTMLTextAreaElement, snapshot: EditSnapshot) => {
    flushSync(() => setMd(snapshot.value));
    ta.setSelectionRange(snapshot.start, snapshot.end);
  };

  const onShortcut = (e: KeyboardEvent<HTMLDivElement>) => {
    const ta = e.target;
    if (!(ta instanceof HTMLTextAreaElement) || ta.id !== SOURCE_ID) return;
    if (!(e.ctrlKey || e.metaKey) || e.altKey || e.nativeEvent.isComposing) return;
    const letter = shortcutLetter(e);
    if (!e.shiftKey && (letter === 'b' || letter === 'i')) {
      e.preventDefault();
      apply(letter === 'b' ? 'bold' : 'italic');
      return;
    }
    // Undo/redo of the edits the browser's own history does not know about (see NATIVE_EDIT_MAX_LINES).
    const undo = letter === 'z' && !e.shiftKey;
    const redo = (letter === 'z' && e.shiftKey) || (letter === 'y' && !e.shiftKey);
    if (!undo && !redo) return;
    const snapshot = undo ? history.current.undo(ta.value) : history.current.redo(ta.value);
    if (snapshot) {
      e.preventDefault();
      restore(ta, snapshot);
    }
  };

  // One tab stop for the whole toolbar; arrow keys move between its buttons (WAI-ARIA toolbar pattern).
  const onToolbarKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const buttons = Array.from(toolbar.current?.querySelectorAll('button') ?? []);
    const index = buttons.findIndex((b) => b === document.activeElement);
    if (index < 0) return;
    let next = index;
    if (e.key === 'ArrowRight') next = (index + 1) % buttons.length;
    else if (e.key === 'ArrowLeft') next = (index - 1 + buttons.length) % buttons.length;
    else if (e.key === 'Home') next = 0;
    else if (e.key === 'End') next = buttons.length - 1;
    else return;
    e.preventDefault();
    setActive(next);
    buttons[next]?.focus();
  };

  const showEditor = view === 'split' || view === 'write';
  const showPreview = view === 'split' || view === 'preview';

  const editor = (
    <Panel
      key="editor"
      title="Markdown"
      icon="file-text"
      flush
      actions={
        <>
          <Button size="sm" icon="flask" onClick={() => { setMd(SAMPLE); setNote(null); }}>
            {m.common.sample}
          </Button>
          <FileButton accept=".md,.markdown,.mdx,.txt,text/markdown,text/plain" onText={(text) => { setMd(text); setNote(null); }} onError={setNote} />
          <Button size="sm" variant="ghost" icon="eraser" onClick={() => setMd('')} disabled={md === ''}>
            {m.common.clear}
          </Button>
        </>
      }
      footer={
        stats ? (
          <span className="tnum">
            {t(`${stats.words.toLocaleString('en')} words · ${stats.characters.toLocaleString('en')} characters · ${stats.lines.toLocaleString('en')} lines`, `${stats.words.toLocaleString('en')} শব্দ · ${stats.characters.toLocaleString('en')} অক্ষর · ${stats.lines.toLocaleString('en')} লাইন`)}
          </span>
        ) : null
      }
    >
      <div className="md-toolbar" role="toolbar" aria-label={t('Formatting', 'ফরম্যাটিং')} aria-controls={SOURCE_ID} ref={toolbar} onKeyDown={onToolbarKey}>
        {TOOLBAR.map((item, i) => (
          <span key={item.action} className="row" style={{ gap: '0.2rem', flexWrap: 'nowrap' }}>
            {item.divider ? <span className="md-toolbar__sep" aria-hidden="true" /> : null}
            <Button size="sm" variant="ghost" iconOnly icon={item.icon} title={t(item.label.en, item.label.bn)} tabIndex={i === active ? 0 : -1} onFocus={() => setActive(i)} onClick={() => apply(item.action)}>
              {t(item.label.en, item.label.bn)}
            </Button>
          </span>
        ))}
      </div>
      <CodeEditor id={SOURCE_ID} label={t('Markdown source', 'Markdown সোর্স')} value={md} onChange={setMd} wrap lineNumbers={false} size="tall" placeholder={t('Write Markdown here, or press Sample…', 'এখানে Markdown লিখুন, বা Sample চাপুন…')} />
    </Panel>
  );

  const preview = (
    <Panel
      key="preview"
      title={m.common.preview}
      icon="eye"
      flush
      footer={hasImages ? t('This document has images: your browser fetches them from their own addresses to show them.', 'এই ডকুমেন্টে ছবি আছে: দেখানোর জন্য আপনার ব্রাউজার সেগুলো নিজ নিজ ঠিকানা থেকে আনে।') : null}
    >
      {rendered.html ? (
        <div className="md-preview md-preview--framed" tabIndex={0} role="region" aria-label={m.common.preview} dangerouslySetInnerHTML={{ __html: rendered.html }} />
      ) : (
        <div className="md-preview md-preview--framed dim">{t('The formatted preview appears here as you type.', 'টাইপ করার সাথে সাথে ফরম্যাট করা প্রিভিউ এখানে দেখা যাবে।')}</div>
      )}
    </Panel>
  );

  return (
    <div className="stack" onKeyDown={onShortcut}>
      <Panel title={m.common.options} icon="sliders">
        <div className="row" style={{ gap: 'var(--space-5)', alignItems: 'flex-end' }}>
          <SegmentedControl
            label={t('View', 'ভিউ')}
            value={view}
            onChange={setView}
            options={[
              { value: 'split', label: t('Split', 'পাশাপাশি') },
              { value: 'write', label: t('Write', 'লেখা') },
              { value: 'preview', label: m.common.preview },
              { value: 'html', label: 'HTML' }
            ]}
          />
          <CheckField label={t('Line breaks: a single new line becomes <br>', 'লাইন ব্রেক: একটি নতুন লাইন <br> হবে')} checked={breaks} onChange={setBreaks} />
        </div>
      </Panel>

      {note ? <Status kind="warning">{note}</Status> : null}
      {tooLarge ? <Status kind="warning">{t(`This document is longer than ${MAX_CHARS.toLocaleString('en')} characters, so the preview is switched off to keep the page responsive. You can still edit it and download the Markdown.`, `ডকুমেন্টটি ${MAX_CHARS.toLocaleString('en')} অক্ষরের বেশি, তাই পেজ দ্রুত রাখতে প্রিভিউ বন্ধ আছে। আপনি এডিট করতে ও Markdown ডাউনলোড করতে পারবেন।`)}</Status> : null}
      {rendered.error ? <Status kind="error" title={t('The Markdown could not be converted', 'Markdown রূপান্তর করা যায়নি')}>{rendered.error}</Status> : null}

      {view === 'html' ? (
        <ResultPanel
          title="HTML"
          icon="code-xml"
          value={rendered.html}
          language="html"
          wrap
          size="tall"
          empty={t('Write some Markdown to see the HTML it produces.', 'Markdown লিখলে এখানে তার HTML দেখা যাবে।')}
          actions={page ? <DownloadButton filename="document.html" text={page} mime="text/html" label={t('Download page', 'পেজ ডাউনলোড')} /> : null}
          footer={t('Sanitised HTML: scripts, styles, forms, iframes and event handlers are removed. “Download page” wraps it in a complete HTML document.', 'স্যানিটাইজড HTML: স্ক্রিপ্ট, স্টাইল, ফর্ম, iframe ও ইভেন্ট হ্যান্ডলার বাদ দেওয়া হয়েছে। “Download page” এটিকে সম্পূর্ণ HTML ডকুমেন্টে মুড়ে দেয়।')}
        />
      ) : (
        <div className={view === 'split' ? 'split' : 'stack'}>
          {showEditor ? editor : null}
          {showPreview ? preview : null}
        </div>
      )}

      <div className="row">
        <CopyButton text={md} label={t('Copy Markdown', 'Markdown কপি')} disabled={md === ''} />
        <DownloadButton filename="document.md" text={md} mime="text/markdown" label={t('Download .md', '.md ডাউনলোড')} disabled={md === ''} />
        {view !== 'html' ? <CopyButton text={rendered.html} label={t('Copy HTML', 'HTML কপি')} disabled={rendered.html === ''} /> : null}
      </div>
    </div>
  );
}
