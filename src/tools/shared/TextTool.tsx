'use client';

import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Button } from '@/components/ui/Button';
import { CheckField, NumberField, SegmentedControl, SelectField, TextField } from '@/components/ui/Field';
import { FileButton } from '@/components/ui/FileButton';
import { Stat } from '@/components/ui/Misc';
import { Panel } from '@/components/ui/Panel';
import { EditorPanel, ResultPanel } from '@/components/ui/Panels';
import { Status } from '@/components/ui/Status';
import { useI18n } from '@/i18n/LocaleProvider';
import { readClipboardText } from '@/lib/clipboard';
import { formatBytes, utf8Length } from '@/lib/format';
import { useLiveText } from '@/lib/use-live-text';
import type { Bi } from '@/types';

/** Values of the option controls, keyed by option id. */
export type OptionValues = Record<string, string | boolean | number>;

export type OptionDef = (
  | { id: string; kind: 'segmented'; label: Bi; options: ReadonlyArray<{ value: string; label: Bi }>; default: string }
  | { id: string; kind: 'select'; label: Bi; options: ReadonlyArray<{ value: string; label: Bi }>; default: string; hint?: Bi }
  | { id: string; kind: 'check'; label: Bi; default: boolean }
  | { id: string; kind: 'number'; label: Bi; default: number; min?: number; max?: number; step?: number; hint?: Bi }
  | { id: string; kind: 'text'; label: Bi; default: string; placeholder?: string; mono?: boolean; hint?: Bi }
) & {
  /** Hides the control while it does not apply (for example options of another mode). Its value is still passed to `run`. */
  visible?: (values: OptionValues) => boolean;
};

/** Plain English text, or a bilingual pair shown in the visitor's language. Technical error details may stay English-only. */
export type Msg = string | Bi;

export interface ToolError {
  message: Msg;
  hint?: Msg;
  line?: number;
  column?: number;
  /** Optional preformatted excerpt of the input around the error. */
  frame?: string;
}

export type RunResult =
  | { ok: true; output: string; stats?: Array<{ label: Msg; value: string }>; notes?: Array<{ kind: 'info' | 'warning'; text: Msg }> }
  | { ok: false; error: ToolError };

interface TextToolBase {
  /** Names the input panel (default: "Input"). */
  inputLabel?: Bi;
  placeholder: Bi;
  outputLabel?: Bi;
  /** Sample inputs. The first one is the main "Sample" button; the others get their own labelled buttons. */
  samples: ReadonlyArray<{ label?: Bi; text: string; /** Option values that go with this sample (for example the mode it is meant for). */ options?: OptionValues }>;
  options?: ReadonlyArray<OptionDef>;
  outputLanguage?: string;
  inputLanguage?: string;
  filename: string | ((options: OptionValues) => string);
  mime?: string;
  /** File types accepted by the Upload button; omit to hide the button. */
  accept?: string;
  /** Adds a "Use as input" button to the result (round trips such as encode → decode). */
  swappable?: boolean;
  /** When false, nothing runs until the Run button is pressed (expensive operations). Default true. */
  live?: boolean;
  /** Label of the run button when live is false. */
  runLabel?: Bi;
  /** Inputs longer than this are not processed (default 5 000 000 characters). */
  maxChars?: number;
  wrapInput?: boolean;
  /** Soft-wrap the result. A function decides from the current options (tables need long lines, escaped text needs wrapping). */
  wrapOutput?: boolean | ((options: OptionValues) => boolean);
  /** Extra content between the panels and the messages (for example an explanatory notice). */
  notice?: (state: { input: string; options: OptionValues }) => ReactNode;
}

/** A tool whose logic is a pure, synchronous function: input and option values in, output or a specific error out. */
export interface TextToolConfig extends TextToolBase {
  run: (input: string, options: OptionValues) => RunResult;
  runAsync?: undefined;
}

/**
 * Same contract for work that has to be asynchronous (Prettier, Terser, SVGO load their code on first use). The result panel says
 * "Working…" until the answer for the current input and options has arrived; answers for older input are discarded, never shown.
 */
export interface AsyncTextToolConfig extends TextToolBase {
  run?: undefined;
  runAsync: (input: string, options: OptionValues) => Promise<RunResult>;
}

const defaultsOf = (defs: ReadonlyArray<OptionDef> | undefined): OptionValues => Object.fromEntries((defs ?? []).map((d) => [d.id, d.default]));

/**
 * Generic "text in → text out" tool body used by most converters, encoders and formatters: options, sample(s), paste, upload, clear, reset,
 * live result with copy/download, statistics, warnings and a specific error with line/column and a hint. The logic stays in a pure `run`
 * function (unit-tested); this component only presents it. Nothing is stored.
 */
export function TextTool({ config }: { config: TextToolConfig | AsyncTextToolConfig }) {
  const { m, t } = useI18n();
  const bi = (b: Bi): string => t(b.en, b.bn);
  const msg = (x: Msg): string => (typeof x === 'string' ? x : bi(x));
  const [input, setInput] = useState('');
  const [options, setOptions] = useState<OptionValues>(() => defaultsOf(config.options));
  const [note, setNote] = useState<string | null>(null);
  const [ran, setRan] = useState<{ input: string; options: OptionValues } | null>(null);
  const live = config.live !== false;
  const deferred = useLiveText(input);
  const maxChars = config.maxChars ?? 5_000_000;
  const tooLarge = input.length > maxChars;

  const source = useMemo(() => (live ? { input: deferred, options } : ran), [live, deferred, options, ran]);
  const runnable = Boolean(source && source.input.trim() !== '' && source.input.length <= maxChars);
  const failure = (error: unknown): RunResult => ({ ok: false, error: { message: error instanceof Error ? error.message : String(error), hint: t('This input could not be processed.', 'এই ইনপুট প্রক্রিয়া করা যায়নি।') } });
  const syncResult = useMemo<RunResult | null>(() => {
    if (!runnable || !source || !config.run) return null;
    try {
      return config.run(source.input, source.options);
    } catch (error) {
      return failure(error);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `t` only changes with the language, which remounts the tool
  }, [runnable, source, config]);

  // Asynchronous tools: an answer for older input or options is never shown (it could be copied by mistake), so the panel says "Working…" meanwhile.
  const [asyncDone, setAsyncDone] = useState<{ source: typeof source; result: RunResult } | null>(null);
  useEffect(() => {
    const runAsync = config.runAsync;
    if (!runAsync || !runnable || !source) return;
    let cancelled = false;
    runAsync(source.input, source.options).then(
      (result) => {
        if (!cancelled) setAsyncDone({ source, result });
      },
      (error: unknown) => {
        if (!cancelled) setAsyncDone({ source, result: failure(error) });
      }
    );
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `t` only changes with the language, which remounts the tool
  }, [runnable, source, config]);
  const pending = Boolean(config.runAsync) && runnable && asyncDone?.source !== source;
  const result: RunResult | null = config.runAsync ? (runnable && !pending ? (asyncDone?.result ?? null) : null) : syncResult;

  const set = (id: string, value: string | boolean | number) => setOptions((prev) => ({ ...prev, [id]: value }));
  const load = (text: string, withOptions?: OptionValues) => {
    setInput(text);
    if (withOptions) setOptions((prev) => ({ ...prev, ...withOptions }));
    setNote(null);
    setRan(null);
  };
  const reset = () => {
    setInput('');
    setOptions(defaultsOf(config.options));
    setNote(null);
    setRan(null);
  };
  const paste = async () => {
    const clip = await readClipboardText();
    if (clip === null) setNote(t('The browser did not allow reading the clipboard. Paste with Ctrl/⌘+V instead.', 'ব্রাউজার ক্লিপবোর্ড পড়তে দেয়নি। এর বদলে Ctrl/⌘+V দিয়ে পেস্ট করুন।'));
    else load(clip);
  };

  const output = result?.ok ? result.output : '';
  const error = result && !result.ok ? result.error : null;
  const filename = typeof config.filename === 'function' ? config.filename(options) : config.filename;
  const [first, ...more] = config.samples;

  const sourceActions = (
    <>
      {first ? (
        <Button size="sm" icon="flask" onClick={() => load(first.text, first.options)}>
          {first.label ? bi(first.label) : m.common.sample}
        </Button>
      ) : null}
      {more.map((s, i) => (
        <Button key={i} size="sm" onClick={() => load(s.text, s.options)}>
          {s.label ? bi(s.label) : `${m.common.sample} ${i + 2}`}
        </Button>
      ))}
      <Button size="sm" icon="clipboard" onClick={paste}>
        {m.common.paste}
      </Button>
      {config.accept ? <FileButton accept={config.accept} onText={(v) => load(v)} onError={setNote} /> : null}
      <Button size="sm" variant="ghost" icon="eraser" onClick={() => load('')} disabled={input === ''}>
        {m.common.clear}
      </Button>
    </>
  );

  return (
    <div className="stack">
      {config.options && config.options.length > 0 ? (
        <Panel title={m.common.options} icon="sliders">
          <div className="row" style={{ gap: 'var(--space-5)', alignItems: 'flex-end' }}>
            {config.options.filter((def) => !def.visible || def.visible(options)).map((def) => {
              const value = options[def.id];
              switch (def.kind) {
                case 'segmented':
                  return <SegmentedControl key={def.id} label={bi(def.label)} value={String(value)} onChange={(v) => set(def.id, v)} options={def.options.map((o) => ({ value: o.value, label: bi(o.label) }))} />;
                case 'select':
                  return <SelectField key={def.id} label={bi(def.label)} hint={def.hint ? bi(def.hint) : undefined} value={String(value)} onChange={(v) => set(def.id, v)} options={def.options.map((o) => ({ value: o.value, label: bi(o.label) }))} />;
                case 'check':
                  return <CheckField key={def.id} label={bi(def.label)} checked={Boolean(value)} onChange={(v) => set(def.id, v)} />;
                case 'number':
                  return <NumberField key={def.id} label={bi(def.label)} hint={def.hint ? bi(def.hint) : undefined} value={String(value)} min={def.min} max={def.max} step={def.step} onChange={(v) => set(def.id, v === '' ? def.default : Number(v))} />;
                case 'text':
                  return <TextField key={def.id} label={bi(def.label)} hint={def.hint ? bi(def.hint) : undefined} value={String(value)} placeholder={def.placeholder} mono={def.mono} onChange={(v) => set(def.id, v)} />;
              }
            })}
            <Button size="sm" variant="ghost" icon="undo" onClick={reset}>
              {m.common.reset}
            </Button>
          </div>
        </Panel>
      ) : null}

      {config.notice ? config.notice({ input, options }) : null}

      <div className="split">
        <EditorPanel
          title={config.inputLabel ? bi(config.inputLabel) : m.common.input}
          icon="file-text"
          actions={sourceActions}
          value={input}
          onChange={(v) => {
            setInput(v);
            setNote(null);
          }}
          placeholder={bi(config.placeholder)}
          errorLine={error?.line ?? null}
          invalid={Boolean(error)}
          indentOnTab
          wrap={config.wrapInput}
          size="tall"
          footer={
            <span className="tnum">
              {input.length.toLocaleString('en')} {m.common.characters} · {formatBytes(utf8Length(input))}
            </span>
          }
        />
        <ResultPanel
          title={config.outputLabel ? bi(config.outputLabel) : m.common.output}
          value={output}
          language={config.outputLanguage}
          size="tall"
          wrap={typeof config.wrapOutput === 'function' ? config.wrapOutput(options) : config.wrapOutput}
          filename={filename}
          mime={config.mime}
          empty={error ? t('Fix the error to see the result.', 'ফলাফল দেখতে ত্রুটি ঠিক করুন।') : pending ? t('Working…', 'কাজ চলছে…') : live || ran ? m.common.noOutput : t('Press “Run” to see the result.', 'ফলাফল দেখতে “চালান” চাপুন।')}
          actions={
            <>
              {!live ? (
                <Button size="sm" variant="primary" icon="play" onClick={() => setRan({ input, options })} disabled={input.trim() === ''}>
                  {config.runLabel ? bi(config.runLabel) : m.common.run}
                </Button>
              ) : null}
              {config.swappable && output ? (
                <Button size="sm" icon="arrow-left" onClick={() => load(output)}>
                  {t('Use as input', 'ইনপুট হিসেবে ব্যবহার')}
                </Button>
              ) : null}
            </>
          }
          footer={output ? <span className="tnum">{formatBytes(utf8Length(output))}</span> : null}
        />
      </div>

      {note ? <Status kind="warning">{note}</Status> : null}
      {tooLarge ? (
        <Status kind="warning">
          {t(`This input is larger than ${maxChars.toLocaleString('en')} characters and is not processed, to keep the page responsive.`, `এই ইনপুট ${maxChars.toLocaleString('en')} অক্ষরের বেশি, তাই পেজ দ্রুত রাখতে এটি প্রক্রিয়া করা হচ্ছে না।`)}
        </Status>
      ) : null}

      {error ? (
        <Status
          kind="error"
          title={
            <>
              {m.common.error}
              {error.line ? ` — ${m.common.line} ${error.line}${error.column ? `, ${m.common.column} ${error.column}` : ''}` : ''}
            </>
          }
        >
          <p style={{ margin: 0 }}>{msg(error.message)}</p>
          {error.hint ? (
            <p style={{ margin: '0.25rem 0 0' }}>
              <strong>{t('Hint', 'ইঙ্গিত')}:</strong> {msg(error.hint)}
            </p>
          ) : null}
          {error.frame ? (
            <pre className="mono xsmall" style={{ margin: '0.5rem 0 0', overflowX: 'auto' }} aria-label={t('Error location', 'ত্রুটির অবস্থান')}>
              {error.frame}
            </pre>
          ) : null}
        </Status>
      ) : null}

      {result?.ok && result.notes?.map((n, i) => (
        <Status key={i} kind={n.kind === 'warning' ? 'warning' : 'info'}>
          {msg(n.text)}
        </Status>
      ))}

      {result?.ok && result.stats && result.stats.length > 0 ? (
        <section aria-label={t('Summary', 'সারাংশ')} className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 8.5rem), 1fr))' }}>
          {result.stats.map((s, i) => (
            <Stat key={i} label={msg(s.label)} value={s.value} />
          ))}
        </section>
      ) : null}
    </div>
  );
}
