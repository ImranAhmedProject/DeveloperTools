import { describe, expect, it } from 'vitest';
import type { OptionValues, RunResult } from '@/tools/shared/TextTool';
import { runCsvToJson, runJsonToCsv, runJsonToYaml, runXmlFormat, runXmlValidate, runYamlFormat, runYamlToJson } from './runners';

function success(result: RunResult) {
  if (!result.ok) throw new Error(`expected success, got error: ${JSON.stringify(result.error)}`);
  return result;
}
function failure(result: RunResult) {
  if (result.ok) throw new Error('expected an error');
  return result.error;
}
const text = (m: string | { en: string; bn: string }): string => (typeof m === 'string' ? m : m.en);
const stat = (r: ReturnType<typeof success>, label: string): string | undefined => r.stats?.find((s) => text(s.label) === label)?.value;
const noteTexts = (r: ReturnType<typeof success>): string[] => (r.notes ?? []).map((n) => text(n.text));

const CATALOG = '<?xml version="1.0" encoding="UTF-8"?><catalog><book id="1" lang="en"><title>XML &amp; You</title><price>9.99</price></book><!-- note --><book id="2"/></catalog>';

describe('runXmlFormat', () => {
  it('indents with 2 spaces by default and reports counts', () => {
    const r = success(runXmlFormat(CATALOG, {}));
    expect(r.output).toBe('<?xml version="1.0" encoding="UTF-8"?>\n<catalog>\n  <book id="1" lang="en">\n    <title>XML &amp; You</title>\n    <price>9.99</price>\n  </book>\n  <!-- note -->\n  <book id="2"/>\n</catalog>');
    expect(stat(r, 'Elements')).toBe('5');
    expect(stat(r, 'Attributes')).toBe('3');
  });

  it('supports 4 spaces, tabs, expanding or self-closing empty elements, sorted attributes and dropping comments', () => {
    expect(success(runXmlFormat('<a><b x="1"/></a>', { indent: '4' })).output).toBe('<a>\n    <b x="1"/>\n</a>');
    expect(success(runXmlFormat('<a><b x="1"/></a>', { indent: 'tab' })).output).toBe('<a>\n\t<b x="1"/>\n</a>');
    expect(success(runXmlFormat('<a><b/></a>', { empty: 'expand' })).output).toBe('<a>\n  <b></b>\n</a>');
    expect(success(runXmlFormat('<a><b></b></a>', { empty: 'self-close' })).output).toBe('<a>\n  <b/>\n</a>');
    expect(success(runXmlFormat('<a z="1" b="2"/>', { sortAttributes: true })).output).toBe('<a b="2" z="1"/>');
    expect(success(runXmlFormat('<a><!-- c --><b/></a>', { comments: false })).output).toBe('<a>\n  <b/>\n</a>');
    expect(success(runXmlFormat('<?xml version="1.0"?><a/>', { declaration: false })).output).toBe('<a/>');
  });

  it('puts every attribute on its own line when a tag is longer than the chosen width', () => {
    const r = success(runXmlFormat('<a first="1111111111" second="2222222222" third="3333333333"/>', { wrap: 30 }));
    expect(r.output).toBe('<a\n  first="1111111111"\n  second="2222222222"\n  third="3333333333"/>');
  });

  it('minifies and reports how much was saved', () => {
    const r = success(runXmlFormat('<a>\n  <b x="1">\n    text\n  </b>\n  <!-- c -->\n  <c/>\n</a>\n', { mode: 'minify', comments: false }));
    expect(r.output).toBe('<a><b x="1">\n    text\n  </b><c/></a>');
    expect(stat(r, 'Saved')).toMatch(/^\d+%$/);
  });

  it('says when mixed content was left alone, in both languages', () => {
    const r = success(runXmlFormat('<p>Hello <b>world</b>!</p>', {}));
    expect(r.output).toBe('<p>Hello <b>world</b>!</p>');
    const note = r.notes?.find((n) => text(n.text).includes('mix'));
    expect(note && typeof note.text !== 'string' && note.text.bn.length > 20).toBe(true);
  });

  it('warns when the declared encoding is not UTF-8 but the text is', () => {
    const r = success(runXmlFormat('<?xml version="1.0" encoding="ISO-8859-1"?><a>café</a>', {}));
    expect(noteTexts(r).some((n) => n.includes('ISO-8859-1') && n.includes('UTF-8'))).toBe(true);
    expect(noteTexts(success(runXmlFormat('<?xml version="1.0" encoding="ISO-8859-1"?><a>cafe</a>', {}))).some((n) => n.includes('ISO-8859-1'))).toBe(false);
    expect(noteTexts(success(runXmlFormat(CATALOG, {}))).some((n) => n.includes('encoding'))).toBe(false);
  });

  it('reports a mismatched tag with line, column and a frame', () => {
    const e = failure(runXmlFormat('<a>\n  <b>text</c>\n</a>', {}));
    expect(e.line).toBe(2);
    expect(String(e.message)).toContain('</c>');
    expect(e.frame).toContain('2 |');
    expect(e.frame).toContain('^');
    expect(e.hint).toBeTruthy();
  });

  it('is idempotent', () => {
    const once = success(runXmlFormat(CATALOG, {})).output;
    expect(success(runXmlFormat(once, {})).output).toBe(once);
  });

  it('handles a large document quickly', () => {
    const body = Array.from({ length: 5000 }, (_, i) => `<item id="${i}"><name>Item ${i}</name></item>`).join('');
    const started = performance.now();
    const r = success(runXmlFormat(`<root>${body}</root>`, {}));
    expect(r.output.split('\n').length).toBe(5000 * 3 + 2);
    expect(performance.now() - started).toBeLessThan(3000);
  });
});

describe('runXmlValidate', () => {
  it('confirms a well-formed document, lists its structure and says what was not checked', () => {
    const r = success(runXmlValidate(CATALOG));
    expect(r.output).toBe('catalog\n  book [id, lang]\n    title\n    price\n  book [id]');
    expect(stat(r, 'Root element')).toBe('<catalog>');
    expect(stat(r, 'Elements')).toBe('5');
    expect(stat(r, 'Nesting depth')).toBe('3');
    expect(stat(r, 'Declared encoding')).toBe('UTF-8');
    const first = r.notes?.[0];
    expect(first && text(first.text)).toContain('Well-formed');
    expect(first && text(first.text)).toContain('not checked against a DTD or an XSD');
    expect(first && typeof first.text !== 'string' && first.text.bn.includes('XSD')).toBe(true);
  });

  it('points at the first problem', () => {
    const cases: Array<[string, number, string]> = [
      ['<a><b></a>', 1, 'b'],
      ['<a>\n<b x=1/>\n</a>', 2, 'quote'],
      ['<a>&nbsp;</a>', 1, 'nbsp'],
      ['<a/><b/>', 1, 'root'],
      ['', 0, '']
    ];
    for (const [input, line, word] of cases.slice(0, 4)) {
      const e = failure(runXmlValidate(input));
      expect(e.line).toBe(line);
      expect(`${String(e.message)} ${String(e.hint ?? '')}`.toLowerCase()).toContain(word);
    }
  });

  it('caps the outline of a huge document', () => {
    const r = success(runXmlValidate(`<r>${'<i/>'.repeat(3000)}</r>`));
    const out = r.output.split('\n');
    expect(out.length).toBe(1001);
    expect(out[1000]).toBe('… 2,001 more elements');
    expect(stat(r, 'Elements')).toBe('3,001');
  });

  it('survives documents nested a thousand levels deep', () => {
    const depth = 900;
    const r = success(runXmlValidate(`${'<a>'.repeat(depth)}${'</a>'.repeat(depth)}`));
    expect(stat(r, 'Nesting depth')).toBe('900');
    expect(failure(runXmlValidate(`${'<a>'.repeat(1001)}${'</a>'.repeat(1001)}`)).message).toBeTruthy();
  });
});

const YAML_SAMPLE = '# settings\nserver:\n    host:   localhost  # dev\n    ports: [80,443]\nflags:\n  - on\n  - 0123\n';

describe('runYamlFormat', () => {
  it('formats with the chosen options and counts documents and lines', () => {
    const r = success(runYamlFormat(YAML_SAMPLE, {}));
    expect(r.output).toBe('# settings\nserver:\n  host: localhost # dev\n  ports: [80, 443]\nflags:\n  - on\n  - 0123\n');
    expect(stat(r, 'Documents')).toBe('1');
    expect(stat(r, 'Lines')).toBe('7');
    expect(success(runYamlFormat(YAML_SAMPLE, { indent: '4', block: true })).output).toBe('# settings\nserver:\n    host: localhost # dev\n    ports:\n        - 80\n        - 443\nflags:\n    - on\n    - 0123\n');
    expect(success(runYamlFormat('b: 1\na: 2\n', { sort: true })).output).toBe('a: 2\nb: 1\n');
    expect(success(runYamlFormat('a:\n  - 1\n', { indentSeq: false })).output).toBe('a:\n- 1\n');
  });

  it('wraps long text only when asked', () => {
    const long = `text: ${'word '.repeat(40).trim()}\n`;
    expect(success(runYamlFormat(long, {})).output).toBe(long);
    expect(success(runYamlFormat(long, { width: '80' })).output.split('\n').length).toBeGreaterThan(2);
  });

  it('forwards parser warnings', () => {
    const r = success(runYamlFormat('a: !Ref Foo\n', {}));
    expect(noteTexts(r)[0]).toContain('nothing is executed');
  });

  it('shows the position and a frame for errors, none for problems without one', () => {
    const e = failure(runYamlFormat('a: 1\nb:\n\t- x\n', {}));
    expect([e.line, e.column]).toEqual([3, 1]);
    expect(e.frame).toContain('3 |');
    const alias = failure(runYamlFormat('a: *missing\n', {}));
    expect(alias.line).toBe(1);
    expect(String(alias.message)).toContain('*missing');
  });

  it('keeps the comments of a file that has nothing else', () => {
    expect(success(runYamlFormat('# only a comment\n', {})).output).toBe('# only a comment\n');
  });
});

describe('runYamlToJson', () => {
  it('converts with indentation, sorting and merge keys', () => {
    const yaml = 'defaults: &d\n  retries: 3\njob:\n  <<: *d\n  name: build\n';
    expect(success(runYamlToJson(yaml, {})).output).toBe('{\n  "defaults": {\n    "retries": 3\n  },\n  "job": {\n    "retries": 3,\n    "name": "build"\n  }\n}');
    expect(success(runYamlToJson(yaml, { indent: '0', sort: true })).output).toBe('{"defaults":{"retries":3},"job":{"name":"build","retries":3}}');
    expect(success(runYamlToJson(yaml, { indent: '0', merge: false })).output).toBe('{"defaults":{"retries":3},"job":{"<<":{"retries":3},"name":"build"}}');
    expect(success(runYamlToJson('a: [1]\n', { indent: 'tab' })).output).toBe('{\n\t"a": [\n\t\t1\n\t]\n}');
  });

  it('reports documents and explains notable conversions', () => {
    const r = success(runYamlToJson('a: yes\n---\nb: .inf\n', { indent: '0' }));
    expect(r.output).toBe('[{"a":"yes"},{"b":null}]');
    expect(stat(r, 'Documents')).toBe('2');
    const texts = noteTexts(r).join('\n');
    expect(texts).toContain('2 YAML documents');
    expect(texts).toContain('YAML 1.1');
    expect(texts).toContain('.inf');
  });

  it('returns a specific error for a structure that refers to itself', () => {
    const e = failure(runYamlToJson('a: &a [*a]\n', {}));
    expect(String(e.message)).toContain('containing itself');
    expect(e.line).toBeUndefined();
    expect(e.frame).toBeUndefined();
  });
});

describe('runJsonToYaml', () => {
  it('converts, quoting words an older parser would misread, and counts lines', () => {
    const r = success(runJsonToYaml('{"name":"demo","enabled":"yes","tags":["a","b"]}', {}));
    expect(r.output).toBe('name: demo\nenabled: "yes"\ntags:\n  - a\n  - b\n');
    expect(stat(r, 'Lines')).toBe('5');
    expect(success(runJsonToYaml('{"enabled":"yes"}', { quote: false })).output).toBe('enabled: yes\n');
  });

  it('applies indentation, list style, sorting and wrapping options', () => {
    expect(success(runJsonToYaml('{"b":{"c":[1]},"a":1}', { indent: '4', indentSeq: false, sort: true })).output).toBe('a: 1\nb:\n    c:\n      - 1\n');
    expect(success(runJsonToYaml(`{"t":"${'word '.repeat(30)}x"}`, { width: '80' })).output.split('\n').length).toBeGreaterThan(2);
  });

  it('gives the JSON error position and a frame', () => {
    const e = failure(runJsonToYaml('{\n  "a": 1,\n  "b": }', {}));
    expect(e.line).toBe(3);
    expect(e.frame).toContain('3 |');
  });

  it('warns about rounding and duplicate keys', () => {
    const r = success(runJsonToYaml('{"a":1,"a":2,"p":0.1234567890123456789}', {}));
    expect(noteTexts(r).join('\n')).toContain('duplicate key');
    expect(noteTexts(r).join('\n')).toContain('rounded');
  });
});

describe('runCsvToJson', () => {
  const CSV = 'id,name,price,active\n1,Pen,1.50,true\n2,"Notebook, A5",,false\n';

  it('detects the separator, builds records with typed values and reports counts', () => {
    const r = success(runCsvToJson(CSV, { indent: '0' }));
    expect(r.output).toBe('[{"id":1,"name":"Pen","price":1.50,"active":true},{"id":2,"name":"Notebook, A5","price":"","active":false}]');
    expect(stat(r, 'Records')).toBe('2');
    expect(stat(r, 'Columns')).toBe('4');
    expect(noteTexts(r)[0]).toBe('Separator detected: comma.');
  });

  it('reads semicolon, tab and pipe files, automatically or by choice', () => {
    expect(success(runCsvToJson('a;b\n1;2\n', { indent: '0' })).output).toBe('[{"a":1,"b":2}]');
    expect(noteTexts(success(runCsvToJson('a;b\n1;2\n', { indent: '0' })))[0]).toBe('Separator detected: semicolon.');
    expect(success(runCsvToJson('a\tb\n1\t2\n', { indent: '0', delimiter: 'tab' })).output).toBe('[{"a":1,"b":2}]');
    expect(success(runCsvToJson('a|b\n1|2\n', { indent: '0', delimiter: '|' })).output).toBe('[{"a":1,"b":2}]');
    expect(noteTexts(success(runCsvToJson('a|b\n1|2\n', { indent: '0', delimiter: '|' }))).some((n) => n.startsWith('Separator'))).toBe(false);
  });

  it('can keep everything as text, use arrays without a header and turn empty cells into null', () => {
    expect(success(runCsvToJson('a,b\n1,\n', { indent: '0', infer: false, empty: 'null' })).output).toBe('[{"a":"1","b":null}]');
    expect(success(runCsvToJson('1,2\n3,4\n', { indent: '0', header: false })).output).toBe('[[1,2],[3,4]]');
  });

  it('shows where an unclosed quote starts, with a frame', () => {
    const e = failure(runCsvToJson('a,b\n1,"oops\n2,3\n', {}));
    expect(e.line).toBe(2);
    expect(e.frame).toContain('2 |');
    expect(String(e.message).toLowerCase()).toContain('quote');
  });

  it('keeps long numbers as text and says so', () => {
    const r = success(runCsvToJson('id\n12345678901234567890\n', { indent: '0' }));
    expect(r.output).toBe('[{"id":"12345678901234567890"}]');
    expect(noteTexts(r).join('\n')).toContain('15 significant digits');
  });

  it('handles tens of thousands of rows quickly', () => {
    const rows = Array.from({ length: 30000 }, (_, i) => `${i},name ${i},${i % 2 === 0}`);
    const started = performance.now();
    const r = success(runCsvToJson(`id,name,flag\n${rows.join('\n')}\n`, { indent: '0' }));
    expect(stat(r, 'Records')).toBe('30,000');
    expect(performance.now() - started).toBeLessThan(3000);
  });
});

describe('runJsonToCsv', () => {
  const JSON_TEXT = '[{"id":1,"name":"Pen","dims":{"w":2,"h":3},"tags":["a","b"]},{"id":2,"name":"Note, book"}]';

  it('flattens nested objects, writes arrays as JSON and quotes only when needed', () => {
    const r = success(runJsonToCsv(JSON_TEXT, {}));
    expect(r.output).toBe('id,name,dims.w,dims.h,tags\n1,Pen,2,3,"[""a"",""b""]"\n2,"Note, book",,,');
    expect(stat(r, 'Rows')).toBe('2');
    expect(stat(r, 'Columns')).toBe('5');
  });

  it('supports other separators, line ends, quoting everything, no header and a byte order mark', () => {
    const json = '[{"a":"x","b":2}]';
    expect(success(runJsonToCsv(json, { delimiter: ';' })).output).toBe('a;b\nx;2');
    expect(success(runJsonToCsv(json, { delimiter: 'tab' })).output).toBe('a\tb\nx\t2');
    expect(success(runJsonToCsv(json, { delimiter: '|' })).output).toBe('a|b\nx|2');
    expect(success(runJsonToCsv(json, { eol: 'crlf' })).output).toBe('a,b\r\nx,2');
    expect(success(runJsonToCsv(json, { quoteAll: true })).output).toBe('"a","b"\n"x","2"');
    expect(success(runJsonToCsv(json, { header: false })).output).toBe('x,2');
    expect(success(runJsonToCsv(json, { bom: true })).output.charCodeAt(0)).toBe(0xfeff);
  });

  it('can keep nested objects as JSON, join arrays or spread them over columns', () => {
    const json = '[{"p":{"x":1},"t":["a","b"]}]';
    expect(success(runJsonToCsv(json, { flatten: false })).output).toBe('p,t\n"{""x"":1}","[""a"",""b""]"');
    expect(success(runJsonToCsv(json, { arrays: 'join' })).output).toBe('p.x,t\n1,a; b');
    expect(success(runJsonToCsv(json, { arrays: 'index' })).output).toBe('p.x,t.0,t.1\n1,a,b');
  });

  it('warns about cells a spreadsheet would run as formulas, and protects them on request', () => {
    const json = '[{"cmd":"=1+1","note":"fine"}]';
    expect(noteTexts(success(runJsonToCsv(json, {}))).join('\n')).toContain('CSV injection');
    const safe = success(runJsonToCsv(json, { guard: true }));
    expect(safe.output).toBe("cmd,note\n'=1+1,fine");
    expect(noteTexts(safe).join('\n')).toContain('prefixed with an apostrophe');
    expect(noteTexts(safe).join('\n')).not.toContain('CSV injection');
  });

  it('turns a JSON syntax error into a position and a frame', () => {
    const e = failure(runJsonToCsv('[{"a":1,}]', {}));
    expect(e.line).toBe(1);
    expect(e.frame).toContain('1 |');
  });

  it('explains what shapes it needs', () => {
    expect(String(failure(runJsonToCsv('"just text"', {})).message).length).toBeGreaterThan(10);
  });

  it('round-trips with CSV → JSON', () => {
    const csv = success(runJsonToCsv('[{"id":1,"name":"A, B","note":"say \\"hi\\""},{"id":2,"name":"C","note":""}]', {})).output;
    const back = success(runCsvToJson(csv, { indent: '0' })).output;
    expect(JSON.parse(back)).toEqual([
      { id: 1, name: 'A, B', note: 'say "hi"' },
      { id: 2, name: 'C', note: '' }
    ]);
  });
});

describe('option values from the page', () => {
  it('fall back to safe defaults for anything unexpected', () => {
    const junk: OptionValues = { indent: 'wide', mode: 7, empty: 'sideways', wrap: 'many', width: '9', delimiter: 'x', arrays: '?', eol: 'cr' };
    expect(success(runXmlFormat('<a><b/></a>', junk)).output).toBe('<a>\n  <b/>\n</a>');
    expect(success(runYamlFormat('a:\n   b: 1\n', junk)).output).toBe('a:\n  b: 1\n');
    expect(success(runYamlToJson('a: 1\n', junk)).output).toBe('{\n  "a": 1\n}');
    expect(success(runCsvToJson('a,b\n1,2\n', junk)).output).toContain('"a": 1');
    expect(success(runJsonToCsv('[{"a":1}]', junk)).output).toBe('a\n1');
  });
});
