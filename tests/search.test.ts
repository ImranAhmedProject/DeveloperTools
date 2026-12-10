import { describe, expect, it } from 'vitest';
import { buildSearchIndex } from '@/lib/search/build';
import { countByType, highlightRanges, makeSnippet, normalizeText, search, tokenize, withinOneEdit } from '@/lib/search/engine';
import type { SearchRecord, SearchType } from '@/lib/search/types';

const rec = (type: SearchType, key: string, title: string, desc = '', keywords = '', category = '', content = ''): SearchRecord => ({
  id: `${type}:${key}`,
  type,
  title,
  url: `/x/${key}`,
  desc,
  keywords,
  category: category || undefined,
  content: content || undefined
});

const INDEX: SearchRecord[] = [
  rec('tool', 'json-formatter', 'JSON Formatter', 'Format and beautify JSON', 'pretty print indent', 'Text & Data Tools'),
  rec('tool', 'json-validator', 'JSON Validator', 'Check whether JSON is valid', 'lint syntax', 'Text & Data Tools'),
  rec('tool', 'base64-encoder', 'Base64 Encoder', 'Encode text to Base64', 'b64 encode', 'Encoding'),
  rec('tool', 'regex-tester', 'Regex Tester', 'Test regular expressions', 'regexp pattern', 'Validation'),
  rec('doc', 'js', 'JavaScript', 'Language guide', 'js ecmascript', 'Web Development', 'Mentions JSON parse and stringify'),
  rec('cheatsheet', 'regex', 'Regex Cheatsheet', 'Regular expression syntax', 'regexp', ''),
  rec('snippet', 'js-debounce', 'Debounce function', 'Delay repeated calls', 'timer', 'Utilities', 'function debounce(fn, ms)'),
  rec('resource', 'mdn', 'MDN Web Docs', 'Reference for web technologies', 'html css javascript', 'Official docs'),
  rec('tool', 'cafe', 'Café Résumé Tool', 'Accent test'),
  rec('tool', 'bn-format', 'জেসন ফরম্যাটার', 'জেসন ফরম্যাট করুন', 'json')
];

const ids = (hits: ReturnType<typeof search>) => hits.map((h) => h.record.id);

describe('normalising and tokenising', () => {
  it('lower-cases and strips Latin accents', () => {
    expect(normalizeText('Résumé CAFÉ')).toBe('resume cafe');
  });
  it('keeps Bangla letters and vowel signs intact', () => {
    expect(tokenize('জেসন ফরম্যাটার!')).toEqual(['জেসন', 'ফরম্যাটার']);
  });
  it('splits on punctuation and removes duplicates', () => {
    expect(tokenize('node.js, node  js/JS')).toEqual(['node', 'js']);
  });
});

describe('ranking', () => {
  const LEVELS: SearchRecord[] = [
    rec('tool', 'content', 'Zeta one', 'nothing', '', '', 'blah alpha blah'),
    rec('tool', 'desc', 'Zeta two', 'has alpha here'),
    rec('tool', 'kw', 'Zeta three', 'nothing', 'alpha'),
    rec('tool', 'sub', 'Zeta betalphax', 'nothing'),
    rec('tool', 'prefix', 'Zeta alphabet', 'nothing'),
    rec('tool', 'exact', 'Zeta alpha', 'nothing')
  ];
  it('orders: exact title word > title prefix > title substring > keyword > description > content', () => {
    expect(ids(search(LEVELS, 'alpha'))).toEqual(['tool:exact', 'tool:prefix', 'tool:sub', 'tool:kw', 'tool:desc', 'tool:content']);
  });
  it('puts title matches before body matches', () => {
    const r = ids(search(INDEX, 'json'));
    expect(r.slice(0, 2)).toEqual(['tool:json-formatter', 'tool:json-validator']);
    expect(r).toContain('doc:js');
    expect(r.indexOf('doc:js')).toBeGreaterThan(1);
  });
  it('is stable: equal scores keep type order, then index order', () => {
    expect(ids(search(INDEX, 'regex')).slice(0, 2)).toEqual(['tool:regex-tester', 'cheatsheet:regex']);
  });
  it('matches a whole title best', () => {
    expect(ids(search(INDEX, 'json formatter'))[0]).toBe('tool:json-formatter');
  });
});

describe('matching', () => {
  it('requires every word (AND)', () => {
    expect(ids(search(INDEX, 'json validator'))).toEqual(['tool:json-validator']);
    expect(search(INDEX, 'json banana')).toEqual([]);
  });
  it('matches prefixes while typing', () => {
    expect(ids(search(INDEX, 'jso'))[0]).toBe('tool:json-formatter');
    expect(ids(search(INDEX, 'bas'))).toContain('tool:base64-encoder');
  });
  it('ignores accents in both directions', () => {
    expect(ids(search(INDEX, 'resume'))).toEqual(['tool:cafe']);
    expect(ids(search(INDEX, 'Café Résumé'))).toEqual(['tool:cafe']);
  });
  it('finds Bangla text', () => {
    expect(ids(search(INDEX, 'ফরম্যাটার'))).toEqual(['tool:bn-format']);
    expect(ids(search(INDEX, 'জেসন'))).toEqual(['tool:bn-format']);
  });
  it('uses keywords and categories', () => {
    expect(ids(search(INDEX, 'regexp'))).toContain('tool:regex-tester');
    expect(ids(search(INDEX, 'validation'))).toContain('tool:regex-tester');
  });
  it('finds text in the body', () => {
    expect(ids(search(INDEX, 'stringify'))).toEqual(['doc:js']);
  });
  it('does not match single letters inside words', () => {
    expect(search(INDEX, 'z')).toEqual([]);
  });
});

describe('typo tolerance', () => {
  it('finds a word with one missing letter', () => {
    expect(ids(search(INDEX, 'formater'))).toEqual(['tool:json-formatter']);
  });
  it('finds a swapped pair of letters', () => {
    expect(ids(search(INDEX, 'regxe'))).toContain('tool:regex-tester');
  });
  it('is used only when nothing matches exactly', () => {
    expect(ids(search(INDEX, 'format'))).not.toContain('tool:regex-tester');
  });
  it('does not guess for short words', () => {
    expect(search(INDEX, 'jsn')).toEqual([]);
  });
  it('withinOneEdit covers insert, delete, replace and swap', () => {
    expect(withinOneEdit('abcd', 'abcd')).toBe(true);
    expect(withinOneEdit('abcd', 'abd')).toBe(true);
    expect(withinOneEdit('abd', 'abcd')).toBe(true);
    expect(withinOneEdit('abcd', 'abxd')).toBe(true);
    expect(withinOneEdit('abcd', 'abdc')).toBe(true);
    expect(withinOneEdit('abcd', 'axyd')).toBe(false);
    expect(withinOneEdit('abcd', 'a')).toBe(false);
  });
});

describe('options', () => {
  it('returns nothing for an empty or symbol-only query', () => {
    expect(search(INDEX, '')).toEqual([]);
    expect(search(INDEX, '   ')).toEqual([]);
    expect(search(INDEX, '!!!')).toEqual([]);
  });
  it('filters by type', () => {
    expect(ids(search(INDEX, 'json', { types: ['doc'] }))).toEqual(['doc:js']);
    expect(search(INDEX, 'json', { types: ['snippet'] })).toEqual([]);
    expect(ids(search(INDEX, 'regex', { types: [] })).length).toBe(2);
  });
  it('limits the number of results', () => {
    expect(search(INDEX, 'json', { limit: 1 })).toHaveLength(1);
  });
  it('counts hits per type', () => {
    const counts = countByType(search(INDEX, 'json'));
    expect(counts.tool).toBe(3);
    expect(counts.doc).toBe(1);
    expect(counts.snippet).toBe(0);
  });
});

describe('highlighting', () => {
  it('returns title ranges into the original string', () => {
    expect(search(INDEX, 'json')[0]?.titleRanges).toEqual([[0, 4]]);
    expect(search(INDEX, 'formatter json')[0]?.titleRanges).toEqual([[0, 4], [5, 14]]);
  });
  it('maps accented titles back correctly', () => {
    expect(highlightRanges('Café Résumé', 'resume')).toEqual([[5, 11]]);
  });
  it('merges overlapping ranges', () => {
    expect(highlightRanges('JSON', 'js json')).toEqual([[0, 4]]);
  });
  it('builds an excerpt around the first match', () => {
    const text = `${'word '.repeat(30)}needle in the middle ${'tail '.repeat(30)}`;
    const s = makeSnippet(text, 'needle');
    expect(s).not.toBeNull();
    expect(s?.text.startsWith('… ')).toBe(true);
    expect(s?.text.endsWith(' …')).toBe(true);
    const [a, b] = s?.ranges[0] ?? [0, 0];
    expect(s?.text.slice(a, b)).toBe('needle');
  });
  it('returns null when the text does not contain the query', () => {
    expect(makeSnippet('nothing here', 'needle')).toBeNull();
    expect(makeSnippet(undefined, 'needle')).toBeNull();
  });
});

describe('buildSearchIndex (real registries)', () => {
  for (const locale of ['en', 'bn'] as const) {
    it(`builds a consistent ${locale} index`, () => {
      const index = buildSearchIndex(locale);
      expect(new Set(index.map((r) => r.id)).size).toBe(index.length);
      for (const r of index) {
        expect(r.title.length, r.id).toBeGreaterThan(0);
        expect(r.url.startsWith(locale === 'bn' ? '/bn' : '/'), r.id).toBe(true);
        if (locale === 'en') expect(r.url.startsWith('/bn'), r.id).toBe(false);
      }
      // the three JSON tools are registered, so searching for them works end to end
      expect(ids(search(index, 'json formatter'))[0]).toBe('tool:json-formatter');
    });
  }
});
