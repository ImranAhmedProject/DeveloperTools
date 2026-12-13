/** Pure runners for the text utility tools (unit-tested in runners.test.ts). */
import { CASE_KINDS, convertCase, hasCaselessScript, type CaseKind } from '@/lib/text/case';
import { DEFAULT_WHITESPACE, cleanWhitespace, type WhitespaceKey, type WhitespaceOptions } from '@/lib/text/whitespace';
import type { OptionValues, RunResult } from '@/tools/shared/TextTool';

const count = (n: number): string => n.toLocaleString('en');
const pick = <T extends string>(value: unknown, allowed: readonly T[], fallback: T): T => (allowed.includes(value as T) ? (value as T) : fallback);

export function runCaseConvert(input: string, o: OptionValues): RunResult {
  const kind: CaseKind = pick(o.kind, CASE_KINDS, 'title');
  const output = convertCase(input, kind);
  const notes: Array<{ kind: 'info' | 'warning'; text: { en: string; bn: string } }> = [];
  if (hasCaselessScript(input)) {
    notes.push({
      kind: 'info',
      text: {
        en: 'Bangla letters have no upper or lower case, so they stay as they are. Styles that join words (snake_case, camelCase, kebab-case …) still work on them.',
        bn: 'বাংলা অক্ষরে বড় বা ছোট হাতের কোনো ভেদ নেই, তাই সেগুলো অপরিবর্তিত থাকে। শব্দ জোড়া দেওয়ার স্টাইল (snake_case, camelCase, kebab-case …) তবুও কাজ করে।'
      }
    });
  }
  const before = [...input];
  const after = [...output];
  // Only meaningful when no character was added or removed (styles such as snake_case change the length).
  const changed = before.length === after.length ? before.filter((c, i) => c !== after[i]).length : null;
  return {
    ok: true,
    output,
    stats: [
      { label: { en: 'Characters', bn: 'অক্ষর' }, value: count(after.length) },
      { label: { en: 'Lines', bn: 'লাইন' }, value: count(output.split('\n').length) },
      ...(changed === null ? [] : [{ label: { en: 'Characters changed', bn: 'বদলানো অক্ষর' }, value: count(changed) }])
    ],
    notes
  };
}

const REPORT_LABELS: Record<WhitespaceKey, { en: string; bn: string }> = {
  trailing: { en: 'lines with trailing spaces trimmed', bn: 'শেষের স্পেস ছাঁটা লাইন' },
  leading: { en: 'lines with leading spaces trimmed', bn: 'শুরুর স্পেস ছাঁটা লাইন' },
  collapse: { en: 'runs of repeated spaces collapsed', bn: 'একাধিক স্পেস এক করা হয়েছে' },
  tabs: { en: 'tabs replaced or removed', bn: 'ট্যাব বদলানো বা মোছা হয়েছে' },
  blankLines: { en: 'blank lines removed', bn: 'ফাঁকা লাইন মোছা হয়েছে' },
  unicodeSpaces: { en: 'non-breaking and other Unicode spaces replaced', bn: 'non-breaking ও অন্যান্য Unicode স্পেস বদলানো হয়েছে' },
  zeroWidth: { en: 'zero-width characters removed', bn: 'zero-width অক্ষর মোছা হয়েছে' },
  joiners: { en: 'ZWNJ / ZWJ joiners removed', bn: 'ZWNJ / ZWJ মোছা হয়েছে' },
  controls: { en: 'control characters removed', bn: 'কন্ট্রোল অক্ষর মোছা হয়েছে' },
  lineEndings: { en: 'line endings converted', bn: 'লাইনের শেষ চিহ্ন বদলানো হয়েছে' },
  joinLines: { en: 'line breaks joined', bn: 'লাইন ব্রেক জোড়া লেগেছে' }
};

export function toWhitespaceOptions(o: OptionValues): WhitespaceOptions {
  const flag = (id: string, fallback: boolean): boolean => (typeof o[id] === 'boolean' ? (o[id] as boolean) : fallback);
  return {
    trailing: flag('trailing', DEFAULT_WHITESPACE.trailing),
    leading: flag('leading', DEFAULT_WHITESPACE.leading),
    collapse: flag('collapse', DEFAULT_WHITESPACE.collapse),
    keepIndent: flag('keepIndent', DEFAULT_WHITESPACE.keepIndent),
    tabs: pick(o.tabs, ['keep', 'spaces', 'remove'] as const, 'keep'),
    tabSize: Math.max(1, Math.min(16, Number(o.tabSize) || DEFAULT_WHITESPACE.tabSize)),
    blankLines: pick(o.blankLines, ['keep', 'collapse', 'remove'] as const, 'keep'),
    unicodeSpaces: flag('unicodeSpaces', DEFAULT_WHITESPACE.unicodeSpaces),
    zeroWidth: flag('zeroWidth', DEFAULT_WHITESPACE.zeroWidth),
    joiners: flag('joiners', DEFAULT_WHITESPACE.joiners),
    controls: flag('controls', DEFAULT_WHITESPACE.controls),
    lineEndings: pick(o.lineEndings, ['keep', 'lf', 'crlf'] as const, 'keep'),
    joinLines: flag('joinLines', DEFAULT_WHITESPACE.joinLines),
    trimEnds: flag('trimEnds', DEFAULT_WHITESPACE.trimEnds)
  };
}

export function runWhitespaceClean(input: string, o: OptionValues): RunResult {
  const { text, report } = cleanWhitespace(input, toWhitespaceOptions(o));
  const parts = report.map((r) => ({ en: `${REPORT_LABELS[r.key].en}: ${count(r.count)}`, bn: `${REPORT_LABELS[r.key].bn}: ${count(r.count)}` }));
  const removed = [...input].length - [...text].length;
  const notes: Array<{ kind: 'info' | 'warning'; text: { en: string; bn: string } }> = [];
  if (parts.length === 0) {
    notes.push({ kind: 'info', text: { en: 'Nothing needed cleaning with the selected options.', bn: 'নির্বাচিত অপশনে পরিষ্কার করার মতো কিছু পাওয়া যায়নি।' } });
  } else {
    notes.push({ kind: 'info', text: { en: parts.map((p) => p.en).join(' · '), bn: parts.map((p) => p.bn).join(' · ') } });
  }
  if (toWhitespaceOptions(o).joiners && /[ঀ-৿؀-ۿ]/.test(input) && report.some((r) => r.key === 'joiners')) {
    notes.push({
      kind: 'warning',
      text: {
        en: 'ZWNJ/ZWJ were removed from text that contains Bangla or Arabic-script letters. In these scripts they decide how letters join, so words may now look different.',
        bn: 'বাংলা বা আরবি লিপির অক্ষরযুক্ত টেক্সট থেকে ZWNJ/ZWJ মুছে ফেলা হয়েছে। এই লিপিতে এগুলো অক্ষর কীভাবে জুড়বে তা ঠিক করে, তাই শব্দের চেহারা বদলে যেতে পারে।'
      }
    });
  }
  return {
    ok: true,
    output: text,
    stats: [
      { label: { en: 'Characters before', bn: 'আগে অক্ষর' }, value: count([...input].length) },
      { label: { en: 'Characters after', bn: 'পরে অক্ষর' }, value: count([...text].length) },
      { label: { en: 'Difference', bn: 'পার্থক্য' }, value: removed === 0 ? '0' : `${removed > 0 ? '−' : '+'}${count(Math.abs(removed))}` }
    ],
    notes
  };
}
