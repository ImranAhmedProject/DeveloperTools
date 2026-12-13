import { describe, expect, it } from 'vitest';
import { CASE_KINDS, convertCase, hasCaselessScript, splitWords } from './case';
import { compareLists, compareRows } from './compare';
import { analyzeText, formatDuration } from './counter';
import { computeDiff, toSideBySide, unifiedPatch } from './diff';
import { DEFAULT_WHITESPACE, cleanWhitespace } from './whitespace';

describe('case converter', () => {
  it('splits identifiers and phrases into words', () => {
    expect(splitWords('HTTPServer2Go')).toEqual(['HTTP', 'Server2', 'Go']);
    expect(splitWords('user_name-field.value/path')).toEqual(['user', 'name', 'field', 'value', 'path']);
    expect(splitWords("Don't stop")).toEqual(['Dont', 'stop']);
    expect(splitWords('base64Encode sha256')).toEqual(['base64', 'Encode', 'sha256']);
    expect(splitWords('')).toEqual([]);
  });

  it('converts to every identifier style', () => {
    const input = 'Hello big-World_example HTTPServer';
    expect(convertCase(input, 'camel')).toBe('helloBigWorldExampleHttpServer');
    expect(convertCase(input, 'pascal')).toBe('HelloBigWorldExampleHttpServer');
    expect(convertCase(input, 'snake')).toBe('hello_big_world_example_http_server');
    expect(convertCase(input, 'constant')).toBe('HELLO_BIG_WORLD_EXAMPLE_HTTP_SERVER');
    expect(convertCase(input, 'kebab')).toBe('hello-big-world-example-http-server');
    expect(convertCase(input, 'train')).toBe('Hello-Big-World-Example-Http-Server');
    expect(convertCase(input, 'dot')).toBe('hello.big.world.example.http.server');
    expect(convertCase(input, 'path')).toBe('hello/big/world/example/http/server');
  });

  it('works line by line for identifier styles', () => {
    expect(convertCase('first name\nlast name\n\nemail', 'camel')).toBe('firstName\nlastName\n\nemail');
    expect(convertCase('a b\r\nc d', 'snake')).toBe('a_b\nc_d'.replace('\n', '\n'));
  });

  it('upper, lower, alternating and toggle', () => {
    expect(convertCase('Hello World', 'upper')).toBe('HELLO WORLD');
    expect(convertCase('Hello World', 'lower')).toBe('hello world');
    expect(convertCase('hello world', 'alternating')).toBe('hElLo WoRlD');
    expect(convertCase('Hello World 1', 'toggle')).toBe('hELLO wORLD 1');
  });

  it('title case keeps small words lower, but never at the edges, and keeps acronyms and brand names', () => {
    expect(convertCase('the lord of the rings', 'title')).toBe('The Lord of the Rings');
    expect(convertCase('a tale to remember in the city', 'title')).toBe('A Tale to Remember in the City');
    expect(convertCase('what are you up to', 'title')).toBe('What Are You up To');
    expect(convertCase('THE QUICK BROWN FOX', 'title')).toBe('The Quick Brown Fox');
    expect(convertCase('the NASA mission to the iPhone factory', 'title')).toBe('The NASA Mission to the iPhone Factory');
    expect(convertCase("don't stop believing", 'title')).toBe("Don't Stop Believing");
    expect(convertCase('one\nthe end of it', 'title')).toBe('One\nThe End of It');
    expect(convertCase('the lord of the rings', 'capitalize')).toBe('The Lord Of The Rings');
  });

  it('sentence case capitalises sentence starts and spares acronyms and "I"', () => {
    expect(convertCase('HELLO THERE. HOW ARE YOU? FINE!', 'sentence')).toBe('Hello there. How are you? Fine!');
    expect(convertCase('this Is Wrong. Another One', 'sentence')).toBe('This is wrong. Another one');
    expect(convertCase('we use NASA data. i think I am right. I\'m sure', 'sentence')).toBe("We use NASA data. I think I am right. I'm sure");
    expect(convertCase('first line\nsecond line', 'sentence')).toBe('First line\nSecond line');
    expect(convertCase('pi is 3.14 today', 'sentence')).toBe('Pi is 3.14 today');
  });

  it('leaves Bangla unchanged and detects it', () => {
    expect(convertCase('বাংলা টেক্সট', 'upper')).toBe('বাংলা টেক্সট');
    expect(convertCase('বাংলা টেক্সট', 'title')).toBe('বাংলা টেক্সট');
    expect(convertCase('বাংলা টেক্সট', 'snake')).toBe('বাংলা_টেক্সট');
    expect(hasCaselessScript('abc বাংলা')).toBe(true);
    expect(hasCaselessScript('abc')).toBe(false);
  });

  it('handles every kind on empty input', () => {
    for (const kind of CASE_KINDS) expect(convertCase('', kind)).toBe('');
  });
});

describe('word and character counter', () => {
  it('counts the basics', () => {
    const s = analyzeText('Hello, world! This is a test.\n\nSecond paragraph here.');
    expect(s.words).toBe(9);
    expect(s.sentences).toBe(3);
    expect(s.paragraphs).toBe(2);
    expect(s.lines).toBe(3);
    expect(s.nonEmptyLines).toBe(2);
    expect(s.characters).toBe(53);
    expect(s.charactersNoSpaces).toBe(44);
    expect(s.longestWord).toBe('paragraph');
    expect(s.uniqueWords).toBe(9);
  });

  it('counts graphemes the way a reader sees them, and bytes as UTF-8', () => {
    const s = analyzeText('a😀é👨‍👩‍👧ক্ষ');
    expect(s.characters).toBe(5);
    expect(s.bytes).toBe(new TextEncoder().encode('a😀é👨‍👩‍👧ক্ষ').length);
  });

  it('counts words like a word processor', () => {
    expect(analyzeText('well-known e-mail don\'t').words).toBe(3);
    expect(analyzeText('— – ... !!!').words).toBe(0);
    expect(analyzeText('3.14 is pi').words).toBe(3);
    expect(analyzeText('বাংলা ভাষা সুন্দর').words).toBe(3);
    expect(analyzeText('').words).toBe(0);
    expect(analyzeText('   \n  ').words).toBe(0);
  });

  it('counts sentences with the Bangla danda', () => {
    expect(analyzeText('আমি ভালো আছি। তুমি কেমন আছো? ঠিক আছে!').sentences).toBe(3);
    expect(analyzeText('3.14 is pi. Yes.').sentences).toBe(2);
  });

  it('ranks top words, optionally without stop words', () => {
    const text = 'The cat and the hat and the bat. Cat!';
    const all = analyzeText(text, { topN: 3 });
    expect(all.topWords.map((w) => [w.word, w.count])).toEqual([['the', 3], ['and', 2], ['cat', 2]]);
    const filtered = analyzeText(text, { topN: 3, ignoreStopWords: true });
    expect(filtered.topWords.map((w) => [w.word, w.count])).toEqual([['cat', 2], ['bat', 1], ['hat', 1]]);
    expect(all.topWords[0]?.percent).toBeCloseTo((3 / 9) * 100, 5);
  });

  it('computes reading and speaking time and formats durations', () => {
    const words = Array.from({ length: 400 }, () => 'word').join(' ');
    const s = analyzeText(words, { readingWpm: 200, speakingWpm: 100 });
    expect(s.readingSeconds).toBe(120);
    expect(s.speakingSeconds).toBe(240);
    expect(formatDuration(0)).toBe('0 sec');
    expect(formatDuration(45)).toBe('45 sec');
    expect(formatDuration(120)).toBe('2 min');
    expect(formatDuration(200)).toBe('3 min 20 sec');
    expect(formatDuration(3900)).toBe('1 h 5 min');
    expect(formatDuration(7200)).toBe('2 h');
  });

  it('is safe on empty text', () => {
    const s = analyzeText('');
    expect(s).toMatchObject({ characters: 0, words: 0, sentences: 0, paragraphs: 0, lines: 0, bytes: 0, uniqueWords: 0, averageWordLength: 0, topWords: [] });
  });
});

describe('whitespace cleaner', () => {
  it('trims trailing whitespace by default and reports it', () => {
    const r = cleanWhitespace('a  \nb\t\n c');
    expect(r.text).toBe('a\nb\n c');
    expect(r.report).toEqual([{ key: 'trailing', count: 2 }]);
  });

  it('collapses spaces but can keep indentation', () => {
    expect(cleanWhitespace('a   b    c', { collapse: true }).text).toBe('a b c');
    expect(cleanWhitespace('    a   b', { collapse: true, keepIndent: true }).text).toBe('    a b');
    expect(cleanWhitespace('    a   b', { collapse: true, keepIndent: false }).text).toBe(' a b');
    expect(cleanWhitespace('  a  ', { leading: true, trailing: true }).text).toBe('a');
  });

  it('handles tabs', () => {
    expect(cleanWhitespace('a\tb', { tabs: 'spaces', tabSize: 2 }).text).toBe('a  b');
    expect(cleanWhitespace('a\tb', { tabs: 'remove' }).text).toBe('ab');
    expect(cleanWhitespace('a\tb', { tabs: 'keep' }).text).toBe('a\tb');
  });

  it('collapses or removes blank lines', () => {
    expect(cleanWhitespace('a\n\n\n\nb\n  \nc', { blankLines: 'collapse' }).text).toBe('a\n\nb\n\nc');
    const removed = cleanWhitespace('a\n\n\nb\n \nc', { blankLines: 'remove' });
    expect(removed.text).toBe('a\nb\nc');
    expect(removed.report.find((r) => r.key === 'blankLines')?.count).toBe(3);
  });

  it('normalises invisible characters, but keeps joiners unless asked', () => {
    const text = 'a b​c﻿d\u0007e';
    const r = cleanWhitespace(text);
    expect(r.text).toBe('a bcde');
    expect(r.report.map((x) => x.key).sort()).toEqual(['controls', 'unicodeSpaces', 'zeroWidth']);
    const bangla = 'র‍্যাব';
    expect(cleanWhitespace(bangla).text).toBe(bangla);
    expect(cleanWhitespace(bangla, { joiners: true }).text).toBe('র্যাব');
  });

  it('converts line endings and joins lines', () => {
    expect(cleanWhitespace('a\r\nb\rc\nd', { lineEndings: 'lf' }).text).toBe('a\nb\nc\nd');
    expect(cleanWhitespace('a\nb', { lineEndings: 'crlf' }).text).toBe('a\r\nb');
    expect(cleanWhitespace('a\r\nb\r\n', { lineEndings: 'keep' }).text).toBe('a\r\nb\r\n');
    expect(cleanWhitespace('a\n b \n\nc', { joinLines: true }).text).toBe('a b c');
  });

  it('trims the ends of the document', () => {
    expect(cleanWhitespace('\n\n  hello \n\n', { trimEnds: true }).text).toBe('hello');
    expect(cleanWhitespace('   \n  ', { trimEnds: true }).text).toBe('');
  });

  it('does nothing harmful to clean text and to empty text', () => {
    expect(cleanWhitespace('clean text\nsecond line', DEFAULT_WHITESPACE).report).toEqual([]);
    expect(cleanWhitespace('').text).toBe('');
  });
});

describe('diff', () => {
  it('compares lines with numbers and counts', () => {
    const d = computeDiff('a\nb\nc\n', 'a\nx\nc\nd\n', { mode: 'lines' });
    expect(d).not.toBeNull();
    expect(d?.rows).toEqual([
      { kind: 'same', oldNo: 1, newNo: 1, text: 'a' },
      { kind: 'del', oldNo: 2, text: 'b' },
      { kind: 'add', newNo: 2, text: 'x' },
      { kind: 'same', oldNo: 3, newNo: 3, text: 'c' },
      { kind: 'add', newNo: 4, text: 'd' }
    ]);
    expect([d?.added, d?.removed, d?.unchanged, d?.identical]).toEqual([2, 1, 2, false]);
  });

  it('ignores a missing final newline, CRLF differences and optional case/whitespace', () => {
    expect(computeDiff('a\nb', 'a\nb\n', { mode: 'lines' })?.identical).toBe(true);
    expect(computeDiff('a\r\nb\r\n', 'a\nb\n', { mode: 'lines' })?.identical).toBe(true);
    expect(computeDiff('Hello', 'hello', { mode: 'lines' })?.identical).toBe(false);
    expect(computeDiff('Hello', 'hello', { mode: 'lines', ignoreCase: true })?.identical).toBe(true);
    expect(computeDiff('a  b', 'a b', { mode: 'lines', ignoreWhitespace: true })?.identical).toBe(true);
    expect(computeDiff('', '', { mode: 'lines' })?.identical).toBe(true);
    expect(computeDiff('', 'x\ny', { mode: 'lines' })).toMatchObject({ added: 2, removed: 0 });
  });

  it('compares words and characters', () => {
    const w = computeDiff('hello big world', 'hello small world', { mode: 'words' });
    expect(w?.parts.filter((p) => p.kind !== 'same').map((p) => [p.kind, p.text])).toEqual([['del', 'big'], ['add', 'small']]);
    expect([w?.added, w?.removed]).toEqual([1, 1]);
    const c = computeDiff('kitten', 'sitting', { mode: 'chars' });
    expect(c?.added).toBe(3);
    expect(c?.removed).toBe(2);
    expect(c?.rows).toEqual([]);
  });

  it('builds a unified patch', () => {
    const patch = unifiedPatch('a\nb\n', 'a\nc\n', { original: 'x.txt', modified: 'y.txt' }, 1);
    expect(patch).toContain('--- x.txt');
    expect(patch).toContain('+++ y.txt');
    expect(patch).toContain('-b');
    expect(patch).toContain('+c');
  });

  it('gives up on a patch that takes longer than the time limit instead of blocking', () => {
    const a = Array.from({ length: 6000 }, (_, i) => `a${i}`).join('\n');
    const b = Array.from({ length: 6000 }, (_, i) => `b${i}`).join('\n');
    expect(unifiedPatch(a, b, undefined, 3, 1)).toBeNull();
    expect(unifiedPatch('x\n', 'y\n')).toContain('+y');
  });

  it('pairs removed and added runs side by side', () => {
    const d = computeDiff('a\nb\nc\nd\n', 'a\nx\ny\nd\n', { mode: 'lines' });
    const sbs = toSideBySide(d?.rows ?? []);
    expect(sbs.map((r) => [r.left?.text ?? null, r.right?.text ?? null])).toEqual([['a', 'a'], ['b', 'x'], ['c', 'y'], ['d', 'd']]);
    const uneven = toSideBySide(computeDiff('a\nb\n', 'a\n', { mode: 'lines' })?.rows ?? []);
    expect(uneven.map((r) => [r.left?.text ?? null, r.right?.text ?? null])).toEqual([['a', 'a'], ['b', null]]);
  });
});

describe('line-by-line comparison', () => {
  it('compares rows by position', () => {
    const r = compareRows('a\nb\nc', 'a\nB\nc\nd');
    expect([r.same, r.different, r.missing]).toEqual([2, 1, 1]);
    expect(r.rows[1]).toEqual({ n: 2, a: 'b', b: 'B', equal: false });
    expect(r.rows[3]).toEqual({ n: 4, a: null, b: 'd', equal: false });
    expect(compareRows('a\nB', 'A\nb', { ignoreCase: true }).same).toBe(2);
    expect(compareRows(' a ', 'a', { trim: true }).same).toBe(1);
    expect(compareRows('', '').rows).toEqual([]);
  });

  it('compares lists as sets', () => {
    const r = compareLists('apple\nbanana\ncherry\napple\n', 'banana\ndate\nCherry');
    expect(r.both).toEqual(['banana']);
    expect(r.onlyA).toEqual(['apple', 'cherry']);
    expect(r.onlyB).toEqual(['date', 'Cherry']);
    expect([r.uniqueA, r.uniqueB, r.duplicatesA, r.duplicatesB]).toEqual([3, 3, 1, 0]);
    const folded = compareLists('apple\nbanana\ncherry', 'banana\ndate\nCherry', { ignoreCase: true });
    expect(folded.both).toEqual(['banana', 'cherry']);
    expect(folded.onlyB).toEqual(['date']);
    expect(compareLists('x\n\n y ', 'y', { trim: true }).both).toEqual(['y']);
    expect(compareLists('a\n\n', 'b', { ignoreEmpty: false }).onlyA).toEqual(['a', '']);
  });
});
