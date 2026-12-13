import { describe, expect, it } from 'vitest';
import { formatYaml, jsonToYaml, YAML_MAX_VALUES, yamlToJson, type JsonToYamlOptions, type YamlFormatOptions, type YamlToJsonOptions } from './yaml';

const FMT: YamlFormatOptions = { indent: 2, indentSeq: true, sortKeys: false, lineWidth: 0, blockStyle: false };
const fmt = (input: string, o: Partial<YamlFormatOptions> = {}) => formatYaml(input, { ...FMT, ...o });
const text = (input: string, o: Partial<YamlFormatOptions> = {}): string => {
  const r = fmt(input, o);
  if (!r.ok) throw new Error(`format failed: ${r.error.message}`);
  return r.text;
};

const TOJ: YamlToJsonOptions = { indent: 2, sortKeys: false, merge: false };
const toJson = (input: string, o: Partial<YamlToJsonOptions> = {}) => yamlToJson(input, { ...TOJ, ...o });
const json = (input: string, o: Partial<YamlToJsonOptions> = {}): string => {
  const r = toJson(input, { indent: 0, ...o });
  if (!r.ok) throw new Error(`yamlToJson failed: ${r.error.message}`);
  return r.json;
};

const J2Y: JsonToYamlOptions = { indent: 2, indentSeq: true, sortKeys: false, lineWidth: 0, quoteAmbiguous: true };
const toYaml = (input: string, o: Partial<JsonToYamlOptions> = {}) => jsonToYaml(input, { ...J2Y, ...o });
const yaml = (input: string, o: Partial<JsonToYamlOptions> = {}): string => {
  const r = toYaml(input, o);
  if (!r.ok) throw new Error(`jsonToYaml failed: ${r.error.message}`);
  return r.text;
};

describe('formatYaml', () => {
  it('normalises spacing and indentation but keeps comments, anchors, aliases and block scalars', () => {
    const input = ['# header', 'name:    demo   # trailing', 'items:', '    - a', '    -   b: 1', '        c: [1,2,  3]', 'base: &b {x: 1,   y: 2}', 'child:', '  <<: *b', '  z: 3', 'text: |', '    line one', '    line two', 'folded: >', '    folded', '    text', 'empty:', ''].join('\n');
    expect(text(input)).toBe(['# header', 'name: demo # trailing', 'items:', '  - a', '  - b: 1', '    c: [1, 2, 3]', 'base: &b {x: 1, y: 2}', 'child:', '  <<: *b', '  z: 3', 'text: |', '  line one', '  line two', 'folded: >', '  folded text', 'empty:', ''].join('\n'));
  });

  it('is idempotent', () => {
    const input = '# c\na:    1\nb:\n    - x\n    - {y: 2,   z: [1,2]}\n\n\nc: |\n   keep\n    this\n';
    const once = text(input);
    expect(text(once)).toBe(once);
  });

  it('keeps a blank line between entries (several become one), also nested and before comments', () => {
    expect(text('a: 1\n\n\n\nb: 2\n')).toBe('a: 1\n\nb: 2\n');
    expect(text('top:\n  x: 1\n\n  y: 2\n\n# about z\nz: 3\n')).toBe('top:\n  x: 1\n\n  y: 2\n\n# about z\nz: 3\n');
    expect(text('- a\n\n- b\n')).toBe('- a\n\n- b\n');
  });

  it('writes flow collections without padding', () => {
    expect(text('a: { x: 1, y: [ 1, 2 ] }\n')).toBe('a: {x: 1, y: [1, 2]}\n');
  });

  it('can rewrite flow collections as blocks', () => {
    expect(text('a: [1, 2]\nb: {x: 1}\n', { blockStyle: true })).toBe('a:\n  - 1\n  - 2\nb:\n  x: 1\n');
  });

  it('indents with 2 or 4 spaces and can keep list dashes level with their key', () => {
    const input = 'a:\n  b:\n    - 1\n    - c: 2\n';
    expect(text(input, { indent: 4 })).toBe('a:\n    b:\n        - 1\n        - c: 2\n');
    expect(text(input, { indentSeq: false })).toBe('a:\n  b:\n  - 1\n  - c: 2\n');
  });

  it('sorts keys at every level when asked and keeps comments with their entries', () => {
    expect(text('b: 1\na:\n  d: 1\n  c: 2 # two\n', { sortKeys: true })).toBe('a:\n  c: 2 # two\n  d: 1\nb: 1\n');
  });

  describe('sorting a document that uses anchors and aliases', () => {
    const compose = 'version: "3.9"\nx-defaults: &defaults\n  restart: always\nservices:\n  web:\n    <<: *defaults\n    image: nginx\n  db:\n    <<: *defaults\n    image: postgres\n';

    it('keeps an entry that defines an anchor in front of the entries that use it', () => {
      const r = fmt(compose, { sortKeys: true });
      if (!r.ok) throw new Error(r.error.message);
      expect(r.text).toBe('x-defaults: &defaults\n  restart: always\nservices:\n  db:\n    <<: *defaults\n    image: postgres\n  web:\n    <<: *defaults\n    image: nginx\nversion: "3.9"\n');
      expect(r.notes.some((n) => n.kind === 'info' && /one mapping/.test(n.text) && /anchor/.test(n.text))).toBe(true);
      // the same data, whatever the order
      expect(json(r.text, { merge: true, sortKeys: true })).toBe(json(compose, { merge: true, sortKeys: true }));
      // and it formats again without change
      expect(text(r.text, { sortKeys: true })).toBe(r.text);
    });

    it('also works when the anchor is deeper down and the alias is in a sibling', () => {
      expect(text('b:\n  list: &l [1, 2]\na:\n  ref: *l\n', { sortKeys: true })).toBe('b:\n  list: &l [1, 2]\na:\n  ref: *l\n');
    });

    it('follows chains of anchors that build on each other', () => {
      const input = 'c: &c {v: 1}\nb: &b {<<: *c}\na: {<<: *b}\n';
      expect(text(input, { sortKeys: true })).toBe(input);
    });

    it('sorts everything else as usual and says nothing when no entry had to stay in place', () => {
      const r = fmt('a: &a 1\nb: *a\n', { sortKeys: true });
      if (!r.ok) throw new Error(r.error.message);
      expect(r.text).toBe('a: &a 1\nb: *a\n');
      expect(r.notes).toEqual([]);
    });

    it('leaves the order alone, with a warning, when sorting would make an alias point at another anchor of the same name', () => {
      const input = 'a: &x 1\nd: *x\nb: &x 2\nc: *x\n';
      const r = fmt(input, { sortKeys: true });
      if (!r.ok) throw new Error(r.error.message);
      expect(r.text).toBe(input);
      expect(r.notes.some((n) => n.kind === 'warning' && /defined more than once/.test(n.text))).toBe(true);
    });

    it('keeps a schema or editor-mode comment at the top, and a header followed by a blank line too', () => {
      expect(text('# yaml-language-server: $schema=https://example.com/s.json\nversion: 1\nname: x\n', { sortKeys: true })).toBe('# yaml-language-server: $schema=https://example.com/s.json\nname: x\nversion: 1\n');
      expect(text('# -*- mode: yaml -*-\n# about the version\nversion: 1\nname: x\n', { sortKeys: true })).toBe('# -*- mode: yaml -*-\n# about the version\nname: x\nversion: 1\n');
      expect(text('# header\n\nversion: 1\nname: x\n', { sortKeys: true })).toBe('# header\n\nname: x\nversion: 1\n');
    });

    it('moves an ordinary comment together with the entry it sits above', () => {
      expect(text('# about the version\nversion: 1\nname: x\n', { sortKeys: true })).toBe('name: x\n# about the version\nversion: 1\n');
    });

    it('stays fast with thousands of entries that use one anchor', () => {
      const rows = Array.from({ length: 3000 }, (_, i) => `  s${String(3000 - i).padStart(4, '0')}:\n    <<: *d\n    n: ${i}`).join('\n');
      const input = `x-d: &d\n  a: 1\nservices:\n${rows}\n`;
      const started = Date.now();
      const out = text(input, { sortKeys: true });
      expect(Date.now() - started).toBeLessThan(3000);
      expect(out.startsWith('x-d: &d\n  a: 1\nservices:\n  s0001:\n')).toBe(true);
    });
  });

  it('folds long text only when a line width is given', () => {
    const long = `desc: ${'word '.repeat(30).trim()}\n`;
    expect(text(long)).toBe(long);
    const folded = text(long, { lineWidth: 40 });
    expect(folded.split('\n').length).toBeGreaterThan(2);
    for (const line of folded.trimEnd().split('\n')) expect(line.length).toBeLessThanOrEqual(40);
  });

  it('keeps several documents and their separators', () => {
    expect(text('a: 1\n---\nb: 2\n')).toBe('a: 1\n---\nb: 2\n');
    expect(text('---\na: 1\n---\nb: 2\n')).toBe('---\na: 1\n---\nb: 2\n');
    const r = fmt('a: 1\n---\nb: 2\n---\nc: 3\n');
    expect(r.ok && r.documents).toBe(3);
  });

  it('never changes yes/no/on/off, which are plain text in YAML 1.2 but booleans in YAML 1.1', () => {
    expect(text('a: yes\nb: No\nc: on\nd: "off"\n')).toBe('a: yes\nb: No\nc: on\nd: "off"\n');
  });

  it('never changes how a number, boolean or null is written', () => {
    const input = 'a: 0123\nb: 12345678901234567890\nc: +5\nd: 1.10\ne: 3.14159265358979323846\nf: 0x1F\ng: 1e3\nh: .Inf\ni: ~\nj: True\nk: Null\nl: 5.\nm: -0.0\nn: 0o17\n';
    expect(text(input)).toBe(input);
    expect(text('x: &n 5\ny: *n\n1: one\n2.50: two\nlist: [007, 1_000, 08]\n')).toBe('x: &n 5\ny: *n\n1: one\n2.50: two\nlist: [007, 1_000, 08]\n');
    expect(text('b: "123"\nc: \'0123\'\n')).toBe('b: "123"\nc: \'0123\'\n');
    expect(text('a: !!str 123\n')).toBe('a: !!str "123"\n');
  });

  it('is not confused by text that looks like its own placeholders', () => {
    const input = 'a: __yamlfmt__0__yamlfmt__\nb: 1\nc: __yamlfmt___0__yamlfmt___\n';
    expect(text(input)).toBe(input);
  });

  it('keeps a %YAML 1.1 directive', () => {
    expect(text('%YAML 1.1\n---\na: yes\n')).toBe('%YAML 1.1\n---\na: yes\n');
  });

  it('keeps unknown tags as they are and only warns', () => {
    const r = fmt('a: !Ref Foo\nb: !!python/object:os.system x\n');
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.text).toBe('a: !Ref Foo\nb: !!python/object:os.system x\n');
    expect(r.notes.length).toBe(2);
    expect(r.notes[0]?.kind).toBe('warning');
    expect(r.notes[0]?.text).toContain('nothing is executed');
  });

  it('sorts keys by their written text, with numbers kept as written', () => {
    expect(text('b: 1\n10: x\n9: y\na: 2\n', { sortKeys: true })).toBe('10: x\n9: y\na: 2\nb: 1\n');
  });

  it('accepts a recursive alias (it is only a problem for JSON)', () => {
    expect(text('a: &a [*a]\n')).toBe('a: &a [*a]\n');
  });

  it('keeps the comments of a document that has nothing else', () => {
    expect(text('# one   \n\n\n# two\n')).toBe('# one\n\n\n# two\n');
    expect(text('---\n# only\n')).toContain('# only');
  });

  it('returns nothing for empty or whitespace-only input', () => {
    expect(text('')).toBe('');
    expect(text('  \n\n  ')).toBe('');
  });

  it('accepts a byte order mark and Windows line ends', () => {
    expect(text('\uFEFFa:   1\r\nb: 2\r\n')).toBe('a: 1\nb: 2\n');
  });

  it('handles a large document quickly', () => {
    const lines = Array.from({ length: 20000 }, (_, i) => `key${i}:   [${i},  ${i + 1}]`);
    const started = performance.now();
    const r = fmt(`${lines.join('\n')}\n`);
    expect(r.ok).toBe(true);
    expect(performance.now() - started).toBeLessThan(5000);
  });
});

describe('formatYaml errors', () => {
  const failure = (input: string) => {
    const r = fmt(input);
    if (r.ok) throw new Error('expected an error');
    return r.error;
  };

  it('points at a tab used as indentation', () => {
    const e = failure('a:\n\t- 1\n');
    expect(e.code).toBe('TAB_AS_INDENT');
    expect([e.line, e.column]).toEqual([2, 1]);
    expect(e.hint).toContain('spaces');
  });

  it('names the duplicate key and points at the second one', () => {
    const e = failure('a: 1\nb: 2\na: 3\n');
    expect(e.code).toBe('DUPLICATE_KEY');
    expect(e.message).toContain('“a”');
    expect([e.line, e.column]).toEqual([3, 1]);
  });

  it('puts the caret on the first visible character of a badly indented line', () => {
    const e = failure('a:\n  b: 1\n c: 2\n');
    expect(e.code).toBe('BAD_INDENT');
    expect([e.line, e.column]).toEqual([3, 2]);
  });

  it('reports a missing closing bracket', () => {
    const e = failure('a: [1, 2\nb: 3\n');
    expect(e.line).toBe(2);
    expect(e.hint).toBeTruthy();
  });

  it('points at the opening quote of unterminated text', () => {
    const double = failure('x: 1\na: "oops\nb: 3\nc: 4\n');
    expect([double.line, double.column]).toEqual([2, 4]);
    expect(double.message).toContain('double-quoted');
    const single = failure("a: 'oops\nb: 3\n");
    expect([single.line, single.column]).toEqual([1, 4]);
    expect(single.message).toContain('single-quoted');
    const inList = failure('list:\n  - "ok"\n  - "bad\n  - c\n');
    expect([inList.line, inList.column]).toEqual([3, 5]);
  });

  it('points at an alias whose anchor does not exist, or comes later', () => {
    const missing = failure('a: *nope\n');
    expect(missing.code).toBe('BAD_ALIAS');
    expect(missing.message).toContain('*nope');
    expect([missing.line, missing.column]).toEqual([1, 4]);
    const late = failure('a: *x\nb: &x 1\n');
    expect(late.code).toBe('BAD_ALIAS');
    expect([late.line, late.column]).toEqual([1, 4]);
  });

  it('finds duplicate keys in flow mappings and with different quoting, but not across documents or types', () => {
    expect(failure('{a: 1, a: 2}\n').code).toBe('DUPLICATE_KEY');
    expect(failure('a: 1\n"a": 2\n').code).toBe('DUPLICATE_KEY');
    expect(failure('x:\n  k: 1\n  k: 2\n').line).toBe(3);
    expect(fmt('a: 1\n---\na: 2\n').ok).toBe(true);
    expect(fmt('1: a\n"1": b\n').ok).toBe(true);
    expect(fmt('a: {k: 1}\nb: {k: 2}\n').ok).toBe(true);
  });

  it('checks a mapping with tens of thousands of keys in well under a second', () => {
    const lines = Array.from({ length: 50000 }, (_, i) => `key${i}: ${i}`);
    const started = performance.now();
    expect(fmt(`${lines.join('\n')}\n`).ok).toBe(true);
    expect(performance.now() - started).toBeLessThan(2500);
    const again = fmt(`${lines.join('\n')}\nkey49999: x\n`);
    expect(again.ok).toBe(false);
  });

  it('checks aliases of every document', () => {
    const e = failure('a: &x 1\nb: *x\n---\nc: *x\n');
    expect(e.code).toBe('BAD_ALIAS');
    expect(e.line).toBe(4);
  });

  it('does not throw on absurd nesting', () => {
    const r = fmt('['.repeat(100000) + ']'.repeat(100000));
    expect(typeof r.ok).toBe('boolean');
  });
});

describe('yamlToJson', () => {
  it('converts the YAML 1.2 types', () => {
    const r = json('a: 1\nb: 1.5\nc: true\nd: null\ne: ~\nf: "x"\ng: 2001-01-01\nh: 0x1F\ni: yes\nj: 0o17\nk: -3\nl: 1e3\n');
    expect(r).toBe('{"a":1,"b":1.5,"c":true,"d":null,"e":null,"f":"x","g":"2001-01-01","h":31,"i":"yes","j":15,"k":-3,"l":1e3}');
  });

  it('keeps integers beyond 2^53 exact', () => {
    expect(json('a: 12345678901234567890\nb: -9007199254740993\n')).toBe('{"a":12345678901234567890,"b":-9007199254740993}');
  });

  it('keeps every digit of a decimal number and writes it the way JSON allows', () => {
    expect(json('pi: 3.14159265358979323846\nsmall: 1.5e-10\nlead: .5\ntrail: 5.\nplus: +1.5\nbig: 1e400\nneg: -0.0\nplain: 2.50\n')).toBe('{"pi":3.14159265358979323846,"small":1.5e-10,"lead":0.5,"trail":5.0,"plus":1.5,"big":1e400,"neg":-0.0,"plain":2.50}');
    expect(json('1.5: a\n')).toBe('{"1.5":"a"}');
  });

  it('keeps the order of keys, including keys that look like integers', () => {
    expect(json('2: b\n1: a\nx: c\n')).toBe('{"2":"b","1":"a","x":"c"}');
  });

  it('resolves merge keys only when asked', () => {
    const input = 'b: &b {x: 1}\nc:\n  <<: *b\n  y: 2\n';
    expect(json(input)).toBe('{"b":{"x":1},"c":{"<<":{"x":1},"y":2}}');
    expect(json(input, { merge: true })).toBe('{"b":{"x":1},"c":{"x":1,"y":2}}');
  });

  it('writes several documents as an array and says so', () => {
    const r = toJson('a: 1\n---\nb: 2\n', { indent: 0 });
    expect(r.ok && r.json).toBe('[{"a":1},{"b":2}]');
    expect(r.ok && r.documents).toBe(2);
    expect(r.ok && r.notes.some((n) => n.kind === 'info' && n.text.includes('2 YAML documents'))).toBe(true);
  });

  it('turns empty or comment-only input into null', () => {
    for (const input of ['', '# nothing here\n', '---\n']) {
      const r = toJson(input, { indent: 0 });
      expect(r.ok && r.json).toBe('null');
    }
    const r = toJson('# nothing\n');
    expect(r.ok && r.notes.some((n) => n.text.includes('no data'))).toBe(true);
  });

  it('formats the output with the chosen indent, sorted when asked', () => {
    expect(json('b: 1\na: {d: 1, c: 2}\n', { sortKeys: true })).toBe('{"a":{"c":2,"d":1},"b":1}');
    const spaces = toJson('a: [1]\n', { indent: 4 });
    expect(spaces.ok && spaces.json).toBe('{\n    "a": [\n        1\n    ]\n}');
    const tabs = toJson('a: [1]\n', { indent: '\t' });
    expect(tabs.ok && tabs.json).toBe('{\n\t"a": [\n\t\t1\n\t]\n}');
  });

  it('writes .inf and .nan as null and says so', () => {
    const r = toJson('a: .inf\nb: -.inf\nc: .nan\nd: 1\n', { indent: 0 });
    expect(r.ok && r.json).toBe('{"a":null,"b":null,"c":null,"d":1}');
    expect(r.ok && r.notes.some((n) => n.kind === 'warning' && n.text.startsWith('3 values'))).toBe(true);
  });

  it('warns when keys collide after being turned into text', () => {
    const r = toJson('1: a\n"1": b\n', { indent: 0 });
    expect(r.ok && r.json).toBe('{"1":"b"}');
    expect(r.ok && r.notes.some((n) => n.text.includes('became identical'))).toBe(true);
  });

  it('writes list or mapping keys as JSON text and says so', () => {
    const r = toJson('? [a, b]\n: v\n', { indent: 0 });
    expect(r.ok && JSON.parse(r.json)).toEqual({ '["a","b"]': 'v' });
    expect(r.ok && r.notes.some((n) => n.text.includes('list or mapping'))).toBe(true);
  });

  it('refuses a structure that contains itself and gives no position', () => {
    const r = toJson('a: &a [*a]\n');
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.error.message).toContain('containing itself');
    expect(r.error.line).toBeUndefined();
  });

  it('refuses a “billion laughs” expansion quickly instead of freezing', () => {
    const levels = 'abcdefghijkl'.split('');
    const lines = levels.map((name, i) => (i === 0 ? `${name}: &${name} [x, x, x, x, x, x, x, x, x, x]` : `${name}: &${name} [${Array(10).fill(`*${levels[i - 1]}`).join(', ')}]`));
    const started = performance.now();
    const r = toJson(`${lines.join('\n')}\n`);
    expect(performance.now() - started).toBeLessThan(5000);
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.error.message).toContain(YAML_MAX_VALUES.toLocaleString('en-US'));
    expect(r.error.line).toBeUndefined();
  });

  it('still accepts many references to the same small anchor, as in real CI and compose files', () => {
    const entries = Array.from({ length: 400 }, (_, i) => `job${i}:\n  <<: *defaults\n  name: n${i}`);
    const r = toJson(`defaults: &defaults {retries: 3}\n${entries.join('\n')}\n`, { indent: 0, merge: true });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const data = JSON.parse(r.json) as Record<string, { retries: number; name: string }>;
    expect(Object.keys(data).length).toBe(401);
    expect(data.job399).toEqual({ retries: 3, name: 'n399' });
  });

  it('turns unknown tags into plain values with a warning', () => {
    const r = toJson('a: !Ref Foo\n', { indent: 0 });
    expect(r.ok && r.json).toBe('{"a":"Foo"}');
    expect(r.ok && r.notes[0]?.kind).toBe('warning');
  });

  it('writes !!binary as base64, !!set as a list and !!timestamp as ISO text', () => {
    const r = toJson('a: !!binary aGk=\nb: !!set {x, y}\nc: !!timestamp 2001-12-14t21:59:43.10-05:00\n', { indent: 0 });
    expect(r.ok && JSON.parse(r.json)).toEqual({ a: 'aGk=', b: ['x', 'y'], c: '2001-12-15T02:59:43.100Z' });
  });

  it('mentions that yes/no/on/off are text, counting plain values only', () => {
    const r = toJson('a: yes\nb: "no"\nc: on\nyes: 1\n', { indent: 0 });
    expect(r.ok && r.json).toBe('{"a":"yes","b":"no","c":"on","yes":1}');
    expect(r.ok && r.notes.find((n) => n.text.includes('YAML 1.1'))?.text.startsWith('2 plain values')).toBe(true);
  });

  it('follows a %YAML 1.1 directive', () => {
    const r = toJson('%YAML 1.1\n---\na: yes\nb: no\n', { indent: 0 });
    expect(r.ok && r.json).toBe('{"a":true,"b":false}');
    expect(r.ok && r.notes.some((n) => n.text.includes('YAML 1.1'))).toBe(false);
  });

  it('keeps Bangla and emoji text', () => {
    expect(json('নাম: ইমরান\nface: 😀\n')).toBe('{"নাম":"ইমরান","face":"😀"}');
  });

  it('reports YAML errors with a position', () => {
    const r = toJson('a:\n\t- 1\n');
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.error.line).toBe(2);
  });

  it('does not throw on absurd nesting', () => {
    const r = toJson('['.repeat(60000) + ']'.repeat(60000));
    expect(typeof r.ok).toBe('boolean');
  });
});

describe('jsonToYaml', () => {
  it('writes objects, lists and scalars', () => {
    expect(yaml('{"name":"demo","tags":["a","b"],"n":1,"f":1.5,"ok":true,"none":null,"nested":{"x":[],"y":{}}}')).toBe('name: demo\ntags:\n  - a\n  - b\n"n": 1\nf: 1.5\nok: true\nnone: null\nnested:\n  x: []\n  "y": {}\n');
  });

  it('writes lists of objects and nested lists', () => {
    expect(yaml('[{"a":1,"b":[1,2]},{"a":2,"b":[]}]')).toBe('- a: 1\n  b:\n    - 1\n    - 2\n- a: 2\n  b: []\n');
    expect(yaml('{"m":[[1,2],[3,4]]}')).toBe('m:\n  - - 1\n    - 2\n  - - 3\n    - 4\n');
  });

  it('writes root scalars, empty objects and empty lists', () => {
    expect(yaml('"hello"')).toBe('hello\n');
    expect(yaml('42')).toBe('42\n');
    expect(yaml('null')).toBe('null\n');
    expect(yaml('{}')).toBe('{}\n');
    expect(yaml('[]')).toBe('[]\n');
  });

  it('quotes strings that would otherwise change type', () => {
    expect(yaml('{"a":"true","b":"123","c":"null","d":"~","e":"","f":"0x1F","g":"1.5","h":".inf"}')).toBe('a: "true"\nb: "123"\nc: "null"\nd: "~"\ne: ""\nf: "0x1F"\ng: "1.5"\nh: ".inf"\n');
  });

  it('also protects against YAML 1.1 readers when asked, and leaves those words alone otherwise', () => {
    const input = '{"a":"yes","b":"No","c":"on","d":"OFF","e":"y","f":"n","g":"1:30","h":"2001-01-01","i":"2001-12-14 21:59:43.10 -5","j":"1_000","k":"<<","l":"=","m":"0b1_0","z":"fine","o":"yes please","p":"1_000 apples"}';
    expect(yaml(input)).toBe('a: "yes"\nb: "No"\nc: "on"\nd: "OFF"\ne: "y"\nf: "n"\ng: "1:30"\nh: "2001-01-01"\ni: "2001-12-14 21:59:43.10 -5"\nj: "1_000"\nk: "<<"\nl: "="\nm: "0b1_0"\nz: fine\no: yes please\np: 1_000 apples\n');
    expect(yaml('{"a":"yes","b":"1:30","c":"2001-01-01","d":"1_000"}', { quoteAmbiguous: false })).toBe('a: yes\nb: 1:30\nc: 2001-01-01\nd: 1_000\n');
  });

  it('quotes y and n keys too, so a YAML 1.1 reader does not turn them into booleans', () => {
    expect(yaml('{"y":1,"n":2,"x":3}')).toBe('"y": 1\n"n": 2\nx: 3\n');
  });

  it('escapes line separator characters instead of writing them raw', () => {
    const out = yaml('{"a":"x\\u2028y","b":"p\\u0085q"}');
    expect(out).not.toMatch(/[\u2028\u0085]/);
    expect(out).toContain('\\L');
    expect(out).toContain('\\N');
  });

  it('writes multi-line text as block scalars and quotes what needs it', () => {
    expect(yaml('{"text":"line one\\nline two\\n","t2":"a\\nb","lead":" x","colon":"a: b","hash":"# nope","dash":"- x","at":"@x","q":"it\'s","dq":"say \\"hi\\""}')).toBe(
      'text: |\n  line one\n  line two\nt2: |-\n  a\n  b\nlead: " x"\ncolon: "a: b"\nhash: "# nope"\ndash: "- x"\nat: "@x"\nq: it\'s\ndq: say "hi"\n'
    );
  });

  it('keeps Bangla, emoji and control characters', () => {
    expect(yaml('{"নাম":"ইমরান","emoji":"😀"}')).toBe('নাম: ইমরান\nemoji: 😀\n');
    expect(yaml('{"b":"nul\\u0000x"}')).toBe('b: "nul\\0x"\n');
  });

  it('writes integers of any size exactly', () => {
    const r = toYaml('{"big":12345678901234567890,"neg":-9007199254740993,"safe":9007199254740991}');
    expect(r.ok && r.text).toBe('big: 12345678901234567890\nneg: -9007199254740993\nsafe: 9007199254740991\n');
    expect(r.ok && r.notes).toEqual([]);
  });

  it('keeps 1.0 and 2.50 as floats, also when negative, and writes exponents as plain numbers', () => {
    expect(yaml('{"a":1.0,"b":2.50,"c":-5.0,"d":0.5,"e":-0.0,"f":1E+3,"g":100.00}')).toBe('a: 1.0\nb: 2.50\nc: -5.0\nd: 0.5\ne: -0.0\nf: 1000\ng: 100.00\n');
  });

  it('warns about numbers that cannot be held exactly by a 64-bit float, and leaves integers alone', () => {
    const r = toYaml('{"p":0.1234567890123456789,"e":1e999,"i":1}');
    expect(r.ok && r.text).toBe('p: 0.12345678901234568\ne: "1e999"\ni: 1\n');
    expect(r.ok && r.notes.map((n) => n.text)).toEqual(['1 decimal number has more precision than a 64-bit float holds and was rounded. Integers of any size are written exactly.', '1 number is outside the range of a 64-bit float (for example 1e999) and was written as quoted text.']);
  });

  it('keeps the last value of a duplicate key and says so', () => {
    const r = toYaml('{"a":1,"a":2}');
    expect(r.ok && r.text).toBe('a: 2\n');
    expect(r.ok && r.notes.some((n) => n.text.includes('duplicate key'))).toBe(true);
  });

  it('keeps the order of keys, or sorts them at every level', () => {
    expect(yaml('{"b":1,"a":{"d":1,"c":2}}')).toBe('b: 1\na:\n  d: 1\n  c: 2\n');
    expect(yaml('{"b":1,"a":{"d":1,"c":2}}', { sortKeys: true })).toBe('a:\n  c: 2\n  d: 1\nb: 1\n');
  });

  it('supports 4-space indentation and lists level with their key', () => {
    expect(yaml('{"a":{"b":[1,2]}}', { indent: 4 })).toBe('a:\n    b:\n        - 1\n        - 2\n');
    expect(yaml('{"a":{"b":[1,2]}}', { indentSeq: false })).toBe('a:\n  b:\n  - 1\n  - 2\n');
  });

  it('folds long text only when a line width is given', () => {
    const long = 'word '.repeat(40).trim();
    expect(yaml(`{"s":"${long}"}`)).toBe(`s: ${long}\n`);
    expect(yaml(`{"s":"${long}"}`, { lineWidth: 40 }).split('\n').length).toBeGreaterThan(3);
  });

  it('treats __proto__ as an ordinary key', () => {
    const out = yaml('{"__proto__":{"polluted":true}}');
    expect(out).toBe('__proto__:\n  polluted: true\n');
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  it('reports invalid JSON with a position', () => {
    const r = toYaml('{"a":}');
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect([r.error.line, r.error.column]).toEqual([1, 6]);
  });

  it('handles a large list quickly', () => {
    const items = Array.from({ length: 20000 }, (_, i) => `{"id":${i},"name":"item ${i}","tags":["a","b"]}`);
    const started = performance.now();
    const r = toYaml(`[${items.join(',')}]`);
    expect(r.ok).toBe(true);
    expect(performance.now() - started).toBeLessThan(8000);
  });
});

describe('round trips', () => {
  const samples = [
    '{"name":"demo","version":"1.0.0","private":true,"count":3,"ratio":0.25,"none":null,"list":[1,"two",{"three":3},[4,5]],"empty":{},"emptyList":[]}',
    '{"yes":"yes","no":"no","time":"1:30","date":"2001-01-01","num":"123","bool":"true","nul":"null","under":"1_000"}',
    '{"text":"line one\\nline two\\n","trailing":"x\\n\\n","spaces":"  padded  ","quote":"\\"quoted\\"","unicode":"নাম 😀 ü"}',
    '{"big":12345678901234567890,"neg":-9007199254740993}',
    '[1,[2,[3,[4]]],{"a":{"b":{"c":[]}}}]'
  ];

  it.each(samples)('JSON → YAML → JSON gives the same data (%#)', (original) => {
    const y = yaml(original);
    const back = json(y);
    expect(back).toBe(original);
  });

  it.each(samples)('survives 4-space indentation, aligned lists and folding (%#)', (original) => {
    const y = yaml(original, { indent: 4, indentSeq: false, lineWidth: 30 });
    expect(JSON.parse(json(y))).toEqual(JSON.parse(original));
  });

  it('formatting the result of a conversion changes nothing', () => {
    for (const original of samples) {
      const y = yaml(original);
      expect(text(y)).toBe(y);
    }
  });
});
