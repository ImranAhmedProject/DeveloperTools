'use client';

import { useMemo, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { CheckField, NumberField } from '@/components/ui/Field';
import { FileButton } from '@/components/ui/FileButton';
import { Stat } from '@/components/ui/Misc';
import { Panel } from '@/components/ui/Panel';
import { EditorPanel } from '@/components/ui/Panels';
import { Status } from '@/components/ui/Status';
import { useI18n } from '@/i18n/LocaleProvider';
import { readClipboardText } from '@/lib/clipboard';
import { formatBytes } from '@/lib/format';
import { analyzeText, formatDuration } from '@/lib/text/counter';
import { useLiveText } from '@/lib/use-live-text';

const MAX_CHARS = 2_000_000;
const SAMPLE =
  'Writing for the web is different from writing for print. Readers scan; they rarely read every word. Short sentences help. So do clear headings!\n\nA second paragraph keeps the idea moving. Good writing is rewriting — and counting words is only the first step.\n\nবাংলা লেখাও এখানে গণনা করা যায়। শব্দ, বাক্য ও অনুচ্ছেদ আলাদাভাবে গোনা হয়।';

const num = (n: number): string => n.toLocaleString('en');

export default function WordCounter() {
  const { m, t } = useI18n();
  const [text, setText] = useState('');
  const [stop, setStop] = useState(false);
  const [readWpm, setReadWpm] = useState('200');
  const [speakWpm, setSpeakWpm] = useState('130');
  const [limit, setLimit] = useState('');
  const [note, setNote] = useState<string | null>(null);
  const deferred = useLiveText(text);
  const tooLarge = text.length > MAX_CHARS;

  const stats = useMemo(
    () => analyzeText(deferred.length > MAX_CHARS ? '' : deferred, { readingWpm: Number(readWpm) || 200, speakingWpm: Number(speakWpm) || 130, topN: 10, ignoreStopWords: stop }),
    [deferred, readWpm, speakWpm, stop]
  );
  const limitValue = Math.floor(Number(limit));
  const hasLimit = limit !== '' && Number.isFinite(limitValue) && limitValue > 0;
  const remaining = hasLimit ? limitValue - stats.characters : 0;

  const paste = async () => {
    const clip = await readClipboardText();
    if (clip === null) setNote(t('The browser did not allow reading the clipboard. Paste with Ctrl/⌘+V instead.', 'ব্রাউজার ক্লিপবোর্ড পড়তে দেয়নি। এর বদলে Ctrl/⌘+V দিয়ে পেস্ট করুন।'));
    else {
      setText(clip);
      setNote(null);
    }
  };

  return (
    <div className="stack">
      <EditorPanel
        title={t('Text', 'টেক্সট')}
        icon="file-text"
        actions={
          <>
            <Button size="sm" icon="flask" onClick={() => setText(SAMPLE)}>
              {m.common.sample}
            </Button>
            <Button size="sm" icon="clipboard" onClick={paste}>
              {m.common.paste}
            </Button>
            <FileButton accept=".txt,.md,.csv,.log,text/plain" onText={(v) => setText(v)} onError={setNote} />
            <Button size="sm" variant="ghost" icon="eraser" onClick={() => setText('')} disabled={text === ''}>
              {m.common.clear}
            </Button>
          </>
        }
        value={text}
        onChange={setText}
        placeholder={t('Type or paste your text. The statistics update as you type.', 'আপনার টেক্সট লিখুন বা পেস্ট করুন। লেখার সাথে সাথে পরিসংখ্যান বদলাবে।')}
        wrap
        size="default"
      />
      {note ? <Status kind="warning">{note}</Status> : null}
      {tooLarge ? <Status kind="warning">{t(`The text is longer than ${num(MAX_CHARS)} characters and is not analysed, to keep the page responsive.`, `টেক্সট ${num(MAX_CHARS)} অক্ষরের বেশি, তাই পেজ দ্রুত রাখতে বিশ্লেষণ করা হচ্ছে না।`)}</Status> : null}

      <section aria-label={t('Statistics', 'পরিসংখ্যান')} className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 9rem), 1fr))' }}>
        <Stat label={t('Words', 'শব্দ')} value={num(stats.words)} />
        <Stat label={t('Characters', 'অক্ষর')} value={num(stats.characters)} />
        <Stat label={t('Characters (no spaces)', 'অক্ষর (স্পেস ছাড়া)')} value={num(stats.charactersNoSpaces)} />
        <Stat label={t('Sentences', 'বাক্য')} value={num(stats.sentences)} />
        <Stat label={t('Paragraphs', 'অনুচ্ছেদ')} value={num(stats.paragraphs)} />
        <Stat label={t('Lines', 'লাইন')} value={num(stats.lines)} />
        <Stat label={t('Reading time', 'পড়ার সময়')} value={formatDuration(stats.readingSeconds)} />
        <Stat label={t('Speaking time', 'বলার সময়')} value={formatDuration(stats.speakingSeconds)} />
        <Stat label={t('Unique words', 'অনন্য শব্দ')} value={num(stats.uniqueWords)} />
        <Stat label={t('Average word length', 'শব্দের গড় দৈর্ঘ্য')} value={stats.averageWordLength.toFixed(1)} />
        <Stat label={t('Longest word', 'সবচেয়ে বড় শব্দ')} value={<span style={{ overflowWrap: 'anywhere' }}>{stats.longestWord || '–'}</span>} />
        <Stat label={t('Size (UTF-8)', 'আকার (UTF-8)')} value={formatBytes(stats.bytes)} />
      </section>

      <div className="split">
        <Panel title={t('Limits and speed', 'সীমা ও গতি')} icon="sliders">
          <div className="stack">
            <NumberField label={t('Character limit (optional)', 'অক্ষরের সীমা (ঐচ্ছিক)')} hint={t('For example the length allowed by a form field or a meta description.', 'যেমন কোনো ফর্ম ফিল্ড বা meta description-এ অনুমোদিত দৈর্ঘ্য।')} value={limit} onChange={setLimit} min={1} step={1} />
            {hasLimit ? (
              <div aria-live="polite">
                <progress value={Math.min(stats.characters, limitValue)} max={limitValue} style={{ width: '100%' }} aria-label={t('Characters used', 'ব্যবহৃত অক্ষর')} />
                <p className="small" style={{ margin: '0.25rem 0 0' }}>
                  {remaining >= 0 ? t(`${num(remaining)} characters left`, `আর ${num(remaining)}টি অক্ষর বাকি`) : t(`${num(-remaining)} characters over the limit`, `সীমার চেয়ে ${num(-remaining)}টি অক্ষর বেশি`)}
                </p>
              </div>
            ) : null}
            <div className="row" style={{ gap: 'var(--space-4)' }}>
              <NumberField label={t('Reading speed (words/min)', 'পড়ার গতি (শব্দ/মিনিট)')} value={readWpm} onChange={setReadWpm} min={50} max={1000} step={10} />
              <NumberField label={t('Speaking speed (words/min)', 'বলার গতি (শব্দ/মিনিট)')} value={speakWpm} onChange={setSpeakWpm} min={50} max={400} step={10} />
            </div>
          </div>
        </Panel>

        <Panel title={t('Most frequent words', 'সবচেয়ে বেশি ব্যবহৃত শব্দ')} icon="list-ordered" actions={<CheckField label={t('Ignore common English words', 'সাধারণ ইংরেজি শব্দ বাদ দিন')} checked={stop} onChange={setStop} />}>
          {stats.topWords.length === 0 ? (
            <p className="small dim" style={{ margin: 0 }}>
              {t('No words yet.', 'এখনও কোনো শব্দ নেই।')}
            </p>
          ) : (
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th scope="col">{t('Word', 'শব্দ')}</th>
                    <th scope="col">{t('Count', 'সংখ্যা')}</th>
                    <th scope="col">{t('Share', 'অনুপাত')}</th>
                  </tr>
                </thead>
                <tbody>
                  {stats.topWords.map((w) => (
                    <tr key={w.word}>
                      <td style={{ overflowWrap: 'anywhere' }}>{w.word}</td>
                      <td className="tnum">{num(w.count)}</td>
                      <td className="tnum">{w.percent.toFixed(1)}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Panel>
      </div>
    </div>
  );
}
