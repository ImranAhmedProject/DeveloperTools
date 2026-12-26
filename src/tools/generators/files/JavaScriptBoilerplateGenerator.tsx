'use client';

import { useEffect, useMemo, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { CheckField, NumberField, SelectField, TextField } from '@/components/ui/Field';
import { Spinner, Stat } from '@/components/ui/Misc';
import { Panel } from '@/components/ui/Panel';
import { ResultPanel } from '@/components/ui/Panels';
import { ProblemList } from '@/components/ui/ProblemList';
import { Status } from '@/components/ui/Status';
import { useI18n } from '@/i18n/LocaleProvider';
import { formatBytes } from '@/lib/format';
import { buildJs, DEFAULT_JS, DEFAULT_STYLE, fieldProblems, formatJs, type HostChoice, type Indent, type JsConfig, type JsFormatted, type JsKind, type JsStyle, kindInfo, KINDS, type ModuleSystem } from '@/lib/gen/js-boilerplate';
import { clip, type Problem } from '@/lib/web/problems';

/** The text boxes Clear empties: every box the templates have. Switches and choices stay as they are. */
const BLANK_TEXT: Pick<JsConfig, 'selector' | 'tag' | 'timeoutMs' | 'retries' | 'cliName' | 'port'> = { selector: '', tag: '', timeoutMs: '', retries: '', cliName: '', port: '' };

/** Asks the browser whether it accepts a CSS selector. Outside a browser there is nothing to ask, so it says yes. */
function browserAcceptsSelector(selector: string): boolean {
  if (typeof document === 'undefined') return true;
  try {
    document.createDocumentFragment().querySelector(selector);
    return true;
  } catch {
    return false;
  }
}

const ENVIRONMENT = { selectorIsValid: browserAcceptsSelector };

/** A formatted file together with what it was made from, so a result that is out of date can be told from the current one. */
interface Formatted {
  source: string;
  style: JsStyle;
  result: JsFormatted;
}

export default function JavaScriptBoilerplateGenerator() {
  const { m, t } = useI18n();
  const [config, setConfig] = useState<JsConfig>(DEFAULT_JS);
  const [style, setStyle] = useState<JsStyle>(DEFAULT_STYLE);
  const [formatted, setFormatted] = useState<Formatted | null>(null);
  const set = (patch: Partial<JsConfig>) => setConfig((c) => ({ ...c, ...patch }));
  const look = (patch: Partial<JsStyle>) => setStyle((s) => ({ ...s, ...patch }));

  const info = kindInfo(config.kind);
  const built = useMemo(() => buildJs(config, ENVIRONMENT), [config]);
  const errors = useMemo(() => fieldProblems(config, ENVIRONMENT), [config]);

  // Prettier applies the quotes, semicolons and indentation. It loads on first use, so the result arrives a moment later; state is only
  // set inside the promise callback, and a newer request makes an older answer be ignored.
  useEffect(() => {
    if (!built.ok) return;
    let cancelled = false;
    const source = built.source;
    formatJs(source, style)
      .then((result) => {
        if (!cancelled) setFormatted({ source, style, result });
      })
      .catch((error: unknown) => {
        if (!cancelled) setFormatted({ source, style, result: { ok: false, message: error instanceof Error ? error.message : 'Formatting failed.' } });
      });
    return () => {
      cancelled = true;
    };
  }, [built.ok, built.source, style]);

  const current = formatted !== null && formatted.source === built.source && formatted.style === style;
  const settled = !built.ok || current;
  const shown = built.ok && formatted ? (formatted.result.ok ? formatted.result.code : formatted.source) : '';

  const lines = shown === '' ? 0 : shown.trimEnd().split('\n').length;
  const bytes = useMemo(() => new TextEncoder().encode(shown).length, [shown]);

  const problems: Problem[] = built.problems.filter((p) => p.level !== 'error');
  if (built.ok && current && formatted && !formatted.result.ok) {
    problems.push({ level: 'warning', message: `Your quote, semicolon and indentation choices could not be applied, so the file is shown in the default style. (${clip(formatted.result.message, 120)})` });
  }

  const strictRelevant = !info.usesModule || config.module === 'cjs';
  const kindText: Record<JsKind, { label: string; hint: string }> = {
    'dom-script': {
      label: t('Page script (browser)', 'পাতার স্ক্রিপ্ট (ব্রাউজার)'),
      hint: t('Finds one element on the page and makes it interactive. The example is a click counter. It waits until the page has been read.', 'পাতার একটি এলিমেন্ট খুঁজে নিয়ে সেটিকে সক্রিয় করে। উদাহরণটি একটি ক্লিক-কাউন্টার। পাতা পড়া শেষ না হওয়া পর্যন্ত এটি অপেক্ষা করে।')
    },
    'custom-element': {
      label: t('Custom element (browser)', 'কাস্টম এলিমেন্ট (ব্রাউজার)'),
      hint: t('Your own HTML tag, with its markup and styles kept inside a shadow root. The example is a click counter with a start attribute, a count property and a count-change event.', 'আপনার নিজের HTML ট্যাগ, যার মার্কআপ ও স্টাইল শ্যাডো রুটের ভেতরে থাকে। উদাহরণটি একটি ক্লিক-কাউন্টার, যাতে start অ্যাট্রিবিউট, count প্রপার্টি ও count-change ইভেন্ট আছে।')
    },
    'fetch-json': {
      label: t('Fetch JSON helper', 'JSON fetch সহায়ক'),
      hint: t('A wrapper around fetch with a time limit, retries for safe requests, and clear errors for failed requests and invalid JSON. Works in the browser and in Node.', 'fetch-এর একটি মোড়ক: সময়সীমা, নিরাপদ অনুরোধের জন্য পুনরায় চেষ্টা, আর ব্যর্থ অনুরোধ ও ভুল JSON-এর জন্য স্পষ্ট ত্রুটি। ব্রাউজারে ও Node-এ চলে।')
    },
    'debounce-throttle': {
      label: t('Debounce and throttle', 'debounce ও throttle'),
      hint: t('Two small helpers that limit how often a function runs. Debounce waits for a pause; throttle runs at most once per interval. Works in the browser and in Node.', 'দুটি ছোট সহায়ক, যা একটি ফাংশন কতবার চলবে তা সীমিত করে। debounce বিরতির জন্য অপেক্ষা করে; throttle প্রতিটি সময়-ব্যবধানে সর্বোচ্চ একবার চালায়। ব্রাউজারে ও Node-এ চলে।')
    },
    'node-cli': {
      label: t('Command-line tool (Node)', 'কমান্ড-লাইন টুল (Node)'),
      hint: t('A command-line program with --help, flags and proper exit codes, using the argument parser built into Node.', 'কমান্ড-লাইন প্রোগ্রাম, যাতে --help, ফ্ল্যাগ ও সঠিক এক্সিট কোড আছে। Node-এর নিজস্ব আর্গুমেন্ট পার্সার ব্যবহার করে।')
    },
    'node-http-server': {
      label: t('HTTP server (Node)', 'HTTP সার্ভার (Node)'),
      hint: t('A small web server on Node’s built-in http module: a health route, 404 and 405 answers, and a clean shutdown.', 'Node-এর নিজস্ব http মডিউলে একটি ছোট ওয়েব সার্ভার: health রুট, 404 ও 405 উত্তর, আর পরিষ্কারভাবে বন্ধ হওয়া।')
    },
    'node-test': {
      label: t('Test file (Node)', 'টেস্ট ফাইল (Node)'),
      hint: t('A test file for the test runner built into Node, with describe, it, before and after. There is no test library to install.', 'Node-এর নিজস্ব টেস্ট রানারের জন্য একটি টেস্ট ফাইল, যাতে describe, it, before ও after আছে। কোনো টেস্ট লাইব্রেরি ইনস্টল করতে হয় না।')
    }
  };

  const formatLabel = info.usesModule ? (config.module === 'esm' ? t('ES module', 'ES মডিউল') : 'CommonJS') : t('classic script', 'সাধারণ স্ক্রিপ্ট');

  const empty = !built.ok ? (
    t('Fix the problem above to see the file.', 'ফাইল দেখতে ওপরের সমস্যাটি ঠিক করুন।')
  ) : (
    <span className="row">
      <Spinner label={t('Preparing the file', 'ফাইল তৈরি হচ্ছে')} />
      <span aria-hidden="true">{t('Preparing the file…', 'ফাইল তৈরি হচ্ছে…')}</span>
    </span>
  );

  return (
    <div className="stack">
      <Panel
        title={t('What to generate', 'কী তৈরি করবেন')}
        icon="braces"
        actions={
          <>
            <Button
              size="sm"
              icon="refresh"
              onClick={() => {
                setConfig(DEFAULT_JS);
                setStyle(DEFAULT_STYLE);
              }}
            >
              {m.common.reset}
            </Button>
            <Button size="sm" icon="eraser" onClick={() => set(BLANK_TEXT)}>
              {m.common.clear}
            </Button>
          </>
        }
      >
        <div className="stack">
          <SelectField
            label={t('Template', 'টেমপ্লেট')}
            hint={kindText[config.kind].hint}
            value={config.kind}
            onChange={(kind: JsKind) => set({ kind })}
            options={KINDS.map((k) => ({ value: k.kind, label: kindText[k.kind].label }))}
          />

          {config.kind === 'dom-script' ? (
            <TextField
              label={t('Element to set up (CSS selector)', 'যে এলিমেন্ট সাজাবেন (CSS সিলেক্টর)')}
              hint={t('Examples: #app, .card, main. If the page has no such element, the script writes a warning to the console and does nothing.', 'উদাহরণ: #app, .card, main। পাতায় এমন এলিমেন্ট না থাকলে স্ক্রিপ্ট কনসোলে একটি সতর্কবার্তা লেখে আর কিছু করে না।')}
              value={config.selector}
              onChange={(selector) => set({ selector })}
              mono
              error={errors.selector}
            />
          ) : null}

          {config.kind === 'custom-element' ? (
            <TextField
              label={t('Element name', 'এলিমেন্টের নাম')}
              hint={t('Lower case, with a hyphen, for example click-counter. The hyphen is how browsers tell a custom element from a built-in one. The file is named after it.', 'ছোট হাতের অক্ষরে, হাইফেনসহ, যেমন click-counter। হাইফেন দেখেই ব্রাউজার কাস্টম এলিমেন্ট ও বিল্ট-ইন এলিমেন্ট আলাদা করে। ফাইলের নামও এটি থেকে হয়।')}
              value={config.tag}
              onChange={(tag) => set({ tag })}
              mono
              error={errors.tag}
            />
          ) : null}

          {config.kind === 'fetch-json' ? (
            <div className="grid grid--2 grid--start">
              <NumberField
                label={t('Default time limit (ms)', 'ডিফল্ট সময়সীমা (ms)')}
                hint={t('A request is cancelled after this long. 1000 ms is one second. Each call can set its own limit.', 'এত সময় পরে অনুরোধ বাতিল হয়। ১০০০ ms মানে এক সেকেন্ড। প্রতিটি কলে আলাদা সীমা দেওয়া যায়।')}
                value={config.timeoutMs}
                onChange={(timeoutMs) => set({ timeoutMs })}
                min={100}
                max={120000}
                step={100}
                error={errors.timeoutMs}
              />
              <NumberField
                label={t('Default retries', 'ডিফল্ট পুনরায় চেষ্টা')}
                hint={t('Extra attempts after a network error, a timeout or a 5xx answer. Only GET and HEAD requests are retried.', 'নেটওয়ার্ক ত্রুটি, সময়সীমা পার হওয়া বা 5xx উত্তরের পর বাড়তি চেষ্টা। শুধু GET ও HEAD অনুরোধ আবার চেষ্টা করা হয়।')}
                value={config.retries}
                onChange={(retries) => set({ retries })}
                min={0}
                max={5}
                error={errors.retries}
              />
            </div>
          ) : null}

          {config.kind === 'node-cli' ? (
            <div className="grid grid--2 grid--start">
              <TextField
                label={t('Command name', 'কমান্ডের নাম')}
                hint={t('Lower-case letters, digits and hyphens, for example greet or my-tool. The file is named after it.', 'ছোট হাতের অক্ষর, সংখ্যা ও হাইফেন, যেমন greet বা my-tool। ফাইলের নামও এটি থেকে হয়।')}
                value={config.cliName}
                onChange={(cliName) => set({ cliName })}
                mono
                error={errors.cliName}
              />
              <CheckField
                label={<strong>{t('Add a #! line', '#! লাইন যোগ করুন')}</strong>}
                hint={t('Lets you run the file directly on macOS and Linux after chmod +x. Windows ignores the line.', 'chmod +x করার পর macOS ও Linux-এ ফাইলটি সরাসরি চালানো যায়। Windows লাইনটি উপেক্ষা করে।')}
                checked={config.shebang}
                onChange={(shebang) => set({ shebang })}
              />
            </div>
          ) : null}

          {config.kind === 'node-http-server' ? (
            <div className="grid grid--2 grid--start">
              <NumberField
                label={t('Default port', 'ডিফল্ট পোর্ট')}
                hint={t('The PORT environment variable overrides it. Port 0 lets the system choose a free port.', 'PORT এনভায়রনমেন্ট ভ্যারিয়েবল দিলে সেটিই চলে। পোর্ট 0 দিলে সিস্টেম একটি খালি পোর্ট বেছে নেয়।')}
                value={config.port}
                onChange={(port) => set({ port })}
                min={0}
                max={65535}
                error={errors.port}
              />
              <SelectField
                label={t('Listen on', 'কোথায় শুনবে')}
                hint={
                  config.host === 'local'
                    ? t('Only programs on this computer can reach the server. The safe choice while you develop.', 'শুধু এই কম্পিউটারের প্রোগ্রাম সার্ভারে পৌঁছাতে পারে। ডেভেলপ করার সময় এটিই নিরাপদ।')
                    : t('Anyone who can reach this machine can reach the server. Use it inside a container or behind a firewall.', 'এই মেশিনে যে-ই পৌঁছাতে পারে সে-ই সার্ভারে পৌঁছাতে পারবে। কনটেইনারের ভেতরে বা ফায়ারওয়ালের পেছনে ব্যবহার করুন।')
                }
                value={config.host}
                onChange={(host: HostChoice) => set({ host })}
                options={[
                  { value: 'local', label: t('This computer (127.0.0.1)', 'এই কম্পিউটার (127.0.0.1)') },
                  { value: 'all', label: t('All interfaces (0.0.0.0)', 'সব ইন্টারফেস (0.0.0.0)') }
                ]}
              />
            </div>
          ) : null}

          {info.usesModule ? (
            <SelectField
              label={t('Module system', 'মডিউল পদ্ধতি')}
              hint={
                config.module === 'esm'
                  ? t('ES modules use import and export. They work in browsers and in current versions of Node.', 'ES মডিউলে import ও export ব্যবহার হয়। এটি ব্রাউজারে ও Node-এর বর্তমান সংস্করণে চলে।')
                  : t('CommonJS uses require and module.exports. It is the older format of Node and works in every version.', 'CommonJS-এ require ও module.exports ব্যবহার হয়। এটি Node-এর পুরোনো ফরম্যাট এবং সব সংস্করণে চলে।')
              }
              value={config.module}
              onChange={(system: ModuleSystem) => set({ module: system })}
              options={[
                { value: 'esm', label: t('ES modules (import)', 'ES মডিউল (import)') },
                { value: 'cjs', label: t('CommonJS (require)', 'CommonJS (require)') }
              ]}
            />
          ) : null}
        </div>
      </Panel>

      <Panel title={t('Extras and code style', 'বাড়তি অংশ ও কোডের ধরন')} icon="sliders">
        <div className="stack">
          <CheckField
            label={<strong>{t('Explanatory comments', 'ব্যাখ্যামূলক মন্তব্য')}</strong>}
            hint={t('Comments that say what each part does and why. Turn them off for a bare file.', 'প্রতিটি অংশ কী করে এবং কেন, তা বলা মন্তব্য। শুধু কোড চাইলে বন্ধ করুন।')}
            checked={config.comments}
            onChange={(comments) => set({ comments })}
          />
          <CheckField
            label={<strong>{'"use strict"'}</strong>}
            hint={
              strictRelevant
                ? t('Makes JavaScript report some mistakes as errors instead of quietly ignoring them.', 'কিছু ভুল চুপচাপ উপেক্ষা না করে ত্রুটি হিসেবে জানায়।')
                : t('Not needed here: ES modules are always in strict mode.', 'এখানে দরকার নেই: ES মডিউল সবসময়ই স্ট্রিক্ট মোডে থাকে।')
            }
            checked={strictRelevant ? config.strict : true}
            disabled={!strictRelevant}
            onChange={(strict) => set({ strict })}
          />
          <CheckField
            label={<strong>{'// @ts-check'}</strong>}
            hint={t('Editors such as VS Code then check the file’s types from its JSDoc comments, with no TypeScript setup.', 'VS Code-এর মতো এডিটর তখন ফাইলের JSDoc মন্তব্য থেকে টাইপ যাচাই করে, TypeScript সেটআপ ছাড়াই।')}
            checked={config.tsCheck}
            onChange={(tsCheck) => set({ tsCheck })}
          />
          <div className="grid grid--opts grid--start">
            <CheckField label={<strong>{t('Semicolons', 'সেমিকোলন')}</strong>} hint={t('Ends statements with ;', 'স্টেটমেন্টের শেষে ; বসে।')} checked={style.semi} onChange={(semi) => look({ semi })} />
            <SelectField
              label={t('Quotes', 'উদ্ধৃতিচিহ্ন')}
              value={style.quotes}
              onChange={(quotes: JsStyle['quotes']) => look({ quotes })}
              options={[
                { value: 'double', label: t('Double "text"', 'ডাবল "text"') },
                { value: 'single', label: t("Single 'text'", "সিঙ্গল 'text'") }
              ]}
            />
            <SelectField
              label={t('Indentation', 'ইনডেন্টেশন')}
              value={style.indent}
              onChange={(indent: Indent) => look({ indent })}
              options={[
                { value: '2', label: t('2 spaces', '২টি স্পেস') },
                { value: '4', label: t('4 spaces', '৪টি স্পেস') },
                { value: 'tab', label: t('Tab', 'ট্যাব') }
              ]}
            />
          </div>
        </div>
      </Panel>

      <ProblemList
        problems={problems}
        titles={{ error: t('Fix this first', 'আগে এটি ঠিক করুন'), warning: t('Worth a second look', 'আরেকবার দেখুন'), info: t('Good to know', 'জেনে রাখুন') }}
        lineLabel={(n) => t(`Line ${n}`, `লাইন ${n}`)}
      />

      <div className="stack" inert={!settled} aria-busy={!settled}>
        <ResultPanel
          title={built.fileName}
          icon="file-code"
          value={shown}
          language="javascript"
          filename={built.fileName}
          mime="text/javascript"
          size="auto"
          empty={empty}
          footer={t('Read it before you use it: this is a starting point, not a finished program.', 'ব্যবহারের আগে পড়ে নিন: এটি একটি শুরুর খসড়া, সম্পূর্ণ প্রোগ্রাম নয়।')}
        />
        <ResultPanel
          title={t('How to use it', 'কীভাবে ব্যবহার করবেন')}
          copyLabel={t('Copy usage', 'ব্যবহারবিধি কপি')}
          icon="terminal"
          value={built.ok ? built.usage : ''}
          language={built.usageLanguage}
          size="auto"
          className="codeout--compact"
          lineNumbers={false}
          empty={t('Fix the problem above to see how to use the file.', 'ফাইলটি কীভাবে ব্যবহার করবেন দেখতে ওপরের সমস্যাটি ঠিক করুন।')}
        />
      </div>

      <section aria-label={t('Summary', 'সারাংশ')} className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 8.5rem), 1fr))' }}>
        <Stat label={t('Lines', 'লাইন')} value={shown ? String(lines) : '–'} />
        <Stat label={t('Size', 'আকার')} value={shown ? formatBytes(bytes) : '–'} />
        <Stat label={t('Format', 'ধরন')} value={formatLabel} />
      </section>

      <Status kind="info">
        {t(
          'Nothing you type leaves your browser. Text you enter is either checked against a strict pattern or written into the file as a quoted string, so it cannot add code of its own.',
          'আপনার লেখা কিছুই ব্রাউজারের বাইরে যায় না। আপনার দেওয়া লেখা হয় কড়া নিয়মে যাচাই হয়, নয়তো উদ্ধৃতিচিহ্নের ভেতরে স্ট্রিং হিসেবে ফাইলে বসে, তাই সেটি নিজে থেকে কোড যোগ করতে পারে না।'
        )}
      </Status>
    </div>
  );
}
