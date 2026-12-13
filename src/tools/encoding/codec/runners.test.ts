import { describe, expect, it } from 'vitest';
import { compareDigest, sha256 } from '@/lib/codec/sha256';
import { findLoneSurrogate, frameAt, positionAt } from '@/lib/text-position';
import { runBase64Encode, runEntityDecode, runEntityEncode, runUrlDecode, runUrlEncode } from './runners';

const text = (s: string) => new TextEncoder().encode(s);

function ok(r: ReturnType<typeof runUrlEncode>) {
  if (!r.ok) throw new Error(`expected success, got error: ${JSON.stringify(r.error)}`);
  return r;
}
const noteTexts = (r: ReturnType<typeof runUrlEncode>) => (r.ok ? (r.notes ?? []).map((n) => (typeof n.text === 'string' ? n.text : n.text.en)) : []);

describe('text-position helpers', () => {
  it('maps indexes to line and column (1-based)', () => {
    expect(positionAt('ab\ncd', 0)).toEqual({ line: 1, column: 1 });
    expect(positionAt('ab\ncd', 2)).toEqual({ line: 1, column: 3 });
    expect(positionAt('ab\ncd', 3)).toEqual({ line: 2, column: 1 });
    expect(positionAt('ab\ncd', 4)).toEqual({ line: 2, column: 2 });
    expect(positionAt('ab\ncd', 99)).toEqual({ line: 2, column: 3 });
    expect(positionAt('', 0)).toEqual({ line: 1, column: 1 });
  });

  it('draws a caret under the error', () => {
    expect(frameAt('one\ntwo %zz', 8)).toBe('2 | two %zz\n  |     ^');
    const long = 'x'.repeat(200) + 'BAD' + 'y'.repeat(200);
    const frame = frameAt(long, 200);
    expect(frame.split('\n')[0]).toContain('BAD');
    expect(frame.split('\n')[0]).toMatch(/^1 \| …/);
    const [line, caret] = frame.split('\n') as [string, string];
    expect(caret.indexOf('^')).toBe(line.indexOf('BAD'));
  });

  it('finds unpaired surrogates only', () => {
    expect(findLoneSurrogate('abc')).toBe(-1);
    expect(findLoneSurrogate('a😀b')).toBe(-1);
    expect(findLoneSurrogate('a\ud83db')).toBe(1);
    expect(findLoneSurrogate('a\ude00')).toBe(1);
  });
});

describe('Base64 encoder runner', () => {
  it('applies alphabet, padding and line options', () => {
    expect(ok(runBase64Encode('foobar', {})).output).toBe('Zm9vYmFy');
    expect(ok(runBase64Encode('f', { padding: false })).output).toBe('Zg');
    expect(ok(runBase64Encode('f', { padding: true })).output).toBe('Zg==');
    expect(ok(runBase64Encode('???>>>', { alphabet: 'url', padding: false })).output).toBe('Pz8_Pj4-');
    expect(ok(runBase64Encode('???>>>', { alphabet: 'standard' })).output).toBe('Pz8/Pj4+');
    expect(ok(runBase64Encode('a'.repeat(100), { lines: '76' })).output.split('\n').map((l) => l.length)).toEqual([76, 60]);
    expect(ok(runBase64Encode('a'.repeat(100), { lines: '64' })).output.split('\n')[0]).toHaveLength(64);
  });

  it('warns about a trailing line break and about unpaired surrogates', () => {
    expect(noteTexts(runBase64Encode('abc\n', {})).join(' ')).toContain('ends with a line break');
    expect(noteTexts(runBase64Encode('abc', {}))).toEqual([]);
    const lone = runBase64Encode('a\ud83d', {});
    expect(noteTexts(lone).join(' ')).toContain('unpaired surrogate at position 2');
  });

  it('reports the size change', () => {
    const r = ok(runBase64Encode('abc', {}));
    expect(r.stats?.map((s) => s.value)).toEqual(['3 B', '4 chars', '+33%']);
  });
});

describe('URL runners', () => {
  it('encode: modes, strict, per line', () => {
    expect(ok(runUrlEncode('a b&c', { mode: 'component' })).output).toBe('a%20b%26c');
    expect(ok(runUrlEncode('a b&c', { mode: 'form' })).output).toBe('a+b%26c');
    expect(ok(runUrlEncode('https://x.com/a b?q=é', { mode: 'uri' })).output).toBe('https://x.com/a%20b?q=%C3%A9');
    expect(ok(runUrlEncode("it's (ok)", { mode: 'component', strict: true })).output).toBe('it%27s%20%28ok%29');
    expect(ok(runUrlEncode('a b\nc d\r\ne&f', { mode: 'component', perLine: true })).output).toBe('a%20b\nc%20d\ne%26f');
    expect(ok(runUrlEncode('a b\nc', { mode: 'component' })).output).toBe('a%20b%0Ac');
    expect(ok(runUrlEncode('x', { mode: 'nonsense' })).output).toBe('x');
  });

  it('encode: statistics and the list of changed characters', () => {
    const r = ok(runUrlEncode('a b&é', { mode: 'component' }));
    expect(r.stats?.map((s) => s.value)).toEqual(['5', '3', '14']);
    expect(noteTexts(r).join(' ')).toContain('space → %20, & → %26, é → %C3%A9');
    expect(noteTexts(ok(runUrlEncode('plain', {})))).toEqual([]);
  });

  it('encode: warns when a whole URL is encoded in Component mode only', () => {
    expect(noteTexts(ok(runUrlEncode('https://example.com/a b', { mode: 'component' }))).join(' ')).toContain('complete URL');
    expect(noteTexts(ok(runUrlEncode('https://example.com/a b', { mode: 'uri' }))).join(' ')).not.toContain('complete URL');
  });

  it('encode: an unpaired surrogate is an error with position', () => {
    const r = runUrlEncode('ab\nc\ud83d', {});
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.error).toMatchObject({ line: 2, column: 2 });
      expect(r.error.message).toContain('U+D83D');
    }
    const perLine = runUrlEncode('ok\nbad\ud83d', { perLine: true });
    expect(!perLine.ok && perLine.error).toMatchObject({ line: 2, column: 4 });
  });

  it('decode: plus handling, per line and notes', () => {
    expect(ok(runUrlDecode('a%20b+c', {})).output).toBe('a b+c');
    expect(ok(runUrlDecode('a%20b+c', { plus: true })).output).toBe('a b c');
    expect(ok(runUrlDecode('a%20b\nc%26d', { perLine: true })).output).toBe('a b\nc&d');
    expect(noteTexts(ok(runUrlDecode('q=hello+world&x=1', {}))).join(' ')).toContain('looks like a query string');
    expect(noteTexts(ok(runUrlDecode('q=hello+world&x=1', { plus: true })))).toEqual([]);
    expect(noteTexts(ok(runUrlDecode('%2520', {}))).join(' ')).toContain('encoded more than once');
  });

  it('decode: errors carry line and column', () => {
    const r = runUrlDecode('fine\nbad %zz here', {});
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toMatchObject({ line: 2, column: 5 });
    const bytes = runUrlDecode('caf%E9', {});
    expect(!bytes.ok && bytes.error.message).toContain('not valid UTF-8');
  });
});

describe('HTML entity runners', () => {
  it('encode in every style, with counts', () => {
    const basic = ok(runEntityEncode('<b>"Tom" & \'Jerry\'</b> café', { mode: 'basic' }));
    expect(basic.output).toBe('&lt;b&gt;&quot;Tom&quot; &amp; &#39;Jerry&#39;&lt;/b&gt; café');
    expect(basic.stats?.[1]?.value).toBe('9');
    expect(ok(runEntityEncode('café ✓', { mode: 'named' })).output).toBe('caf&eacute; &#10003;');
    expect(ok(runEntityEncode('café ✓', { mode: 'decimal' })).output).toBe('caf&#233; &#10003;');
    expect(ok(runEntityEncode('café ✓', { mode: 'hex' })).output).toBe('caf&#xE9; &#x2713;');
    expect(ok(runEntityEncode('ab', { mode: 'decimal', everything: true })).output).toBe('&#97;&#98;');
    expect(ok(runEntityEncode('x', { mode: 'bogus' })).output).toBe('x');
  });

  it('encode: an unpaired surrogate is an error', () => {
    const r = runEntityEncode('ok\n\ude00', { mode: 'basic' });
    expect(!r.ok && r.error).toMatchObject({ line: 2, column: 1 });
  });

  it('decode: counts, notes and untouched leftovers', () => {
    const r = ok(runEntityDecode('&lt;p&gt;caf&eacute; &#169; &#x1F600;&lt;/p&gt;'));
    expect(r.output).toBe('<p>café © 😀</p>');
    expect(r.stats?.[0]?.value).toBe('7');
    expect(noteTexts(r)).toEqual([]);

    const bad = ok(runEntityDecode('&foo; &#0; &amp &copy 2026 &#65'));
    expect(bad.output).toBe('&foo; � &amp &copy 2026 &#65');
    const joined = noteTexts(bad).join(' | ');
    expect(joined).toContain('1 unknown reference left unchanged: &foo;');
    expect(joined).toContain('1 numeric reference is not a valid character (&#0;)');
    expect(joined).toContain('3 references have no closing');
  });

  it('decode and encode are inverse operations', () => {
    const sample = '<a href="x?a=1&b=2">Tom & Jerry’s café — 5 € ✓ 😀</a>';
    for (const mode of ['basic', 'named', 'decimal', 'hex']) {
      const encoded = ok(runEntityEncode(sample, { mode }));
      expect(ok(runEntityDecode(encoded.output)).output).toBe(sample);
    }
  });
});

describe('digest comparison', () => {
  const digest = sha256(text('abc'));
  const hex = 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad';
  const b64 = 'ungWv48Bz+pBQUDeXa4iI7ADYaOWF3qctBD/YfIAFa0=';

  it('accepts hex in any case, with prefixes and separators', () => {
    expect(compareDigest(hex, digest)).toBe('match');
    expect(compareDigest(hex.toUpperCase(), digest)).toBe('match');
    expect(compareDigest(`  sha256:${hex}\n`, digest)).toBe('match');
    expect(compareDigest(`SHA-256 = ${hex}`, digest)).toBe('match');
    expect(compareDigest(hex.match(/../g)!.join(':'), digest)).toBe('match');
    expect(compareDigest(`${hex.slice(0, 63)}0`, digest)).toBe('mismatch');
  });

  it('accepts Base64, URL-safe Base64 and missing padding', () => {
    expect(compareDigest(b64, digest)).toBe('match');
    expect(compareDigest(b64.replace(/=+$/, ''), digest)).toBe('match');
    expect(compareDigest(b64.replace(/\+/g, '-').replace(/\//g, '_'), digest)).toBe('match');
    expect(compareDigest(`A${b64.slice(1)}`, digest)).toBe('mismatch');
  });

  it('rejects things that are not a SHA-256 value, and ignores empty input', () => {
    expect(compareDigest('', digest)).toBe('none');
    expect(compareDigest('   ', digest)).toBe('none');
    expect(compareDigest('abc', digest)).toBe('invalid');
    expect(compareDigest(hex.slice(0, 40), digest)).toBe('invalid');
  });
});
