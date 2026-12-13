import { describe, expect, it } from 'vitest';
import { csvRowsToJson, detectDelimiter, jsonToCsv, readCsv, type CsvToJsonOptions, type JsonToCsvOptions } from './csv';

const read = (text: string, o: Partial<{ delimiter: ',' | ';' | '\t' | '|' | 'auto'; skipEmpty: boolean; trim: boolean }> = {}) => {
  const r = readCsv(text, { delimiter: 'auto', skipEmpty: true, trim: false, ...o });
  if (!r.ok) throw new Error(`${r.error.message} @${r.error.line}:${r.error.column}`);
  return r;
};
const toJson = (text: string, o: Partial<CsvToJsonOptions> = {}, r: Partial<{ delimiter: ',' | ';' | '\t' | '|' | 'auto'; trim: boolean }> = {}) =>
  csvRowsToJson(read(text, r).rows, { header: true, infer: true, emptyAs: 'string', indent: 0, ...o });
const csvOf = (json: string, o: Partial<JsonToCsvOptions> = {}) => {
  const r = jsonToCsv(json, { delimiter: ',', quoteAll: false, eol: '\n', flatten: true, arrays: 'json', header: true, bom: false, guard: false, ...o });
  if (!r.ok) throw new Error(r.error.message);
  return r;
};

describe('readCsv', () => {
  it('reads plain records with LF, CRLF and CR line endings and ignores the final newline', () => {
    for (const eol of ['\n', '\r\n', '\r']) expect(read(`a,b${eol}1,2${eol}3,4${eol}`).rows).toEqual([['a', 'b'], ['1', '2'], ['3', '4']]);
    expect(read('a,b\n1,2').rows).toEqual([['a', 'b'], ['1', '2']]);
  });

  it('handles quoted fields: separators, doubled quotes and line breaks inside', () => {
    const r = read('name,note\n"Smith, John","He said ""hi"""\n"two\nlines",x\n');
    expect(r.rows).toEqual([['name', 'note'], ['Smith, John', 'He said "hi"'], ['two\nlines', 'x']]);
  });

  it('keeps empty fields, a trailing delimiter and quoted empty strings', () => {
    expect(read('a,,c\n,,\n"",x,').rows).toEqual([['a', '', 'c'], ['', '', ''], ['', 'x', '']].filter((_, i) => i !== 1));
    expect(read('a,,c\n,,\n"",x,', { skipEmpty: false }).rows).toEqual([['a', '', 'c'], ['', '', ''], ['', 'x', '']]);
  });

  it('skips blank lines when asked, and not otherwise', () => {
    expect(read('a,b\n\n1,2\n\n').rows).toEqual([['a', 'b'], ['1', '2']]);
    expect(read('a,b\n\n1,2', { skipEmpty: false }).rows).toEqual([['a', 'b'], [''], ['1', '2']]);
  });

  it('strips a byte order mark and can trim fields', () => {
    expect(read('﻿a,b\n 1 , 2 ').rows).toEqual([['a', 'b'], [' 1 ', ' 2 ']]);
    expect(read('a,b\n 1 , 2 ', { trim: true }).rows[1]).toEqual(['1', '2']);
  });

  it('accepts a quote in the middle of an unquoted field', () => {
    expect(read('size\n5" pipe').rows).toEqual([['size'], ['5" pipe']]);
  });

  it('reports a quoted field that never closes at the place it opened', () => {
    const r = readCsv('a,b\n1,"oops\n2,3\n', { delimiter: 'auto', skipEmpty: true, trim: false });
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.error.message).toBe('A quoted field is never closed');
      expect([r.error.line, r.error.column]).toEqual([2, 3]);
      expect(r.error.hint).toMatch(/closing quote/);
    }
  });

  it('reports text glued to a closing quote', () => {
    const r = readCsv('a,b\n"x"y,2', { delimiter: ',', skipEmpty: true, trim: false });
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.error.message).toMatch(/Unexpected “y” right after a closing quote/);
      expect([r.error.line, r.error.column]).toEqual([2, 4]);
    }
  });

  it('returns no rows for empty input', () => {
    expect(read('').rows).toEqual([]);
    expect(read('﻿').rows).toEqual([]);
  });

  it('reads a large file quickly', () => {
    const text = Array.from({ length: 100000 }, (_, i) => `${i},"name ${i}",${i * 2},true`).join('\n');
    const t0 = performance.now();
    const r = read(text);
    expect(r.rows).toHaveLength(100000);
    expect(performance.now() - t0).toBeLessThan(1500);
  });
});

describe('detectDelimiter', () => {
  it('finds comma, semicolon, tab and pipe', () => {
    expect(detectDelimiter('a,b,c\n1,2,3\n4,5,6')).toBe(',');
    expect(detectDelimiter('a;b;c\n1;2;3\n4;5;6')).toBe(';');
    expect(detectDelimiter('a\tb\tc\n1\t2\t3\n4\t5\t6')).toBe('\t');
    expect(detectDelimiter('a|b|c\n1|2|3')).toBe('|');
  });

  it('prefers the delimiter that gives the same number of fields on every line', () => {
    // Commas appear in the text, semicolons are the real separator.
    expect(detectDelimiter('name;note\nAnn;"likes a, b, c"\nBob;"x, y"\nCy;none')).toBe(';');
    // European numbers use commas inside semicolon-separated rows.
    expect(detectDelimiter('item;price\nTea;1,50\nCoffee;2,25')).toBe(';');
  });

  it('falls back to a comma for single-column or empty input', () => {
    expect(detectDelimiter('just\nwords\nhere')).toBe(',');
    expect(detectDelimiter('')).toBe(',');
  });

  it('is used by readCsv in auto mode', () => {
    expect(read('a;b\n1;2').delimiter).toBe(';');
    expect(read('a;b\n1;2', { delimiter: ',' }).rows).toEqual([['a;b'], ['1;2']]);
  });
});

describe('CSV → JSON', () => {
  it('makes an array of objects with typed values', () => {
    const r = toJson('id,name,price,active,note\n1,Ann,9.90,true,\n2,"Bob, Jr.",10,FALSE,hi');
    expect(r.json).toBe('[{"id":1,"name":"Ann","price":9.90,"active":true,"note":""},{"id":2,"name":"Bob, Jr.","price":10,"active":false,"note":"hi"}]');
    expect([r.records, r.columns]).toEqual([2, 5]);
  });

  it('keeps values that only look like numbers as text', () => {
    const r = toJson('zip,phone,big,sci,neg,plus\n02134,+8801711,12345678901234567890,1e3,-0.5,+5');
    expect(r.json).toBe('[{"zip":"02134","phone":"+8801711","big":"12345678901234567890","sci":1e3,"neg":-0.5,"plus":"+5"}]');
    expect(r.notes.some((n) => /more than 15 significant digits/.test(n.text))).toBe(true);
  });

  it('can leave every value as text, and write empty values as null', () => {
    expect(toJson('a,b\n1,\n', { infer: false, emptyAs: 'null' }).json).toBe('[{"a":"1","b":null}]');
    expect(toJson('a,b\n1,\n', { infer: true, emptyAs: 'null' }).json).toBe('[{"a":1,"b":null}]');
  });

  it('keeps the column order even when names look like integers', () => {
    expect(toJson('2024,2023,b,1\n1,2,3,4').json).toBe('[{"2024":1,"2023":2,"b":3,"1":4}]');
  });

  it('makes repeated and empty column names unique and says so', () => {
    const r = toJson('a,a,,a\n1,2,3,4');
    expect(r.json).toBe('[{"a":1,"a_2":2,"column_3":3,"a_3":4}]');
    expect(r.notes.map((n) => n.text).join(' ')).toMatch(/repeated column name/);
    expect(r.notes.map((n) => n.text).join(' ')).toMatch(/empty column name/);
  });

  it('copes with rows shorter or longer than the header', () => {
    const r = toJson('a,b\n1\n1,2,3', { emptyAs: 'null' });
    expect(r.json).toBe('[{"a":1,"b":null},{"a":1,"b":2,"column_3":3}]');
    expect(r.notes.filter((n) => n.kind === 'warning')).toHaveLength(2);
  });

  it('can produce an array of arrays (no header row)', () => {
    expect(toJson('a,b\n1,x', { header: false }).json).toBe('[["a","b"],[1,"x"]]');
  });

  it('indents with 2 spaces, 4 spaces or a tab', () => {
    expect(toJson('a\n1', { indent: 2 }).json).toBe('[\n  {\n    "a": 1\n  }\n]');
    expect(toJson('a\n1', { indent: '\t' }).json).toBe('[\n\t{\n\t\t"a": 1\n\t}\n]');
  });

  it('escapes quotes, backslashes, control characters and keeps Bangla text', () => {
    expect(toJson('k,v\nq,"say ""hi"" \\ \t"\nb,বাংলা').json).toBe('[{"k":"q","v":"say \\"hi\\" \\\\ \\t"},{"k":"b","v":"বাংলা"}]');
  });

  it('handles only a header row', () => {
    expect(toJson('a,b\n').json).toBe('[]');
  });
});

describe('JSON → CSV', () => {
  it('writes a header and one row per object, with the union of keys in first-seen order', () => {
    const r = csvOf('[{"id":1,"name":"Ann"},{"id":2,"email":"b@x.io","name":"Bob"}]');
    expect(r.csv).toBe('id,name,email\n1,Ann,\n2,Bob,b@x.io');
    expect([r.rows, r.columns]).toEqual([2, 3]);
  });

  it('quotes fields that need it and doubles quotes', () => {
    expect(csvOf('[{"a":"x,y","b":"say \\"hi\\"","c":"two\\nlines","d":" pad "}]').csv).toBe('a,b,c,d\n"x,y","say ""hi""","two\nlines"," pad "');
  });

  it('keeps numbers exactly as written and writes null as an empty cell', () => {
    expect(csvOf('[{"n":12345678901234567890,"d":1.50,"e":1e3,"z":null,"t":true,"f":false}]').csv).toBe('n,d,e,z,t,f\n12345678901234567890,1.50,1e3,,true,false');
  });

  it('flattens nested objects into dotted columns, or keeps them as JSON', () => {
    const json = '[{"id":1,"address":{"city":"Dhaka","geo":{"lat":23.8}}}]';
    expect(csvOf(json).csv).toBe('id,address.city,address.geo.lat\n1,Dhaka,23.8');
    expect(csvOf(json, { flatten: false }).csv).toBe('id,address\n1,"{""city"":""Dhaka"",""geo"":{""lat"":23.8}}"');
  });

  it('writes arrays as JSON, joined text or numbered columns', () => {
    const json = '[{"id":1,"tags":["a","b"]},{"id":2,"tags":[]}]';
    expect(csvOf(json).csv).toBe('id,tags\n1,"[""a"",""b""]"\n2,[]');
    expect(csvOf(json, { arrays: 'join' }).csv).toBe('id,tags\n1,a; b\n2,[]');
    expect(csvOf(json, { arrays: 'index' }).csv).toBe('id,tags.0,tags.1,tags\n1,a,b,\n2,,,[]');
  });

  it('accepts a single object, an array of arrays and an array of plain values', () => {
    expect(csvOf('{"a":1,"b":"x"}').csv).toBe('a,b\n1,x');
    expect(csvOf('[["a","b"],[1,2],[3]]').csv).toBe('a,b\n1,2\n3');
    expect(csvOf('[1,"two",null]').csv).toBe('value\n1\ntwo\n');
  });

  it('supports other delimiters, CRLF, quoting everything, no header and a BOM', () => {
    const json = '[{"a":"x;y","b":2}]';
    expect(csvOf(json, { delimiter: ';' }).csv).toBe('a;b\n"x;y";2');
    expect(csvOf(json, { eol: '\r\n' }).csv).toBe('a,b\r\nx;y,2');
    expect(csvOf(json, { quoteAll: true }).csv).toBe('"a","b"\n"x;y","2"');
    expect(csvOf(json, { header: false }).csv).toBe('x;y,2');
    expect(csvOf(json, { bom: true }).csv.charCodeAt(0)).toBe(0xfeff);
  });

  it('protects text cells that a spreadsheet would run as formulas, but not numbers', () => {
    const json = '[{"cmd":"=HYPERLINK(\\"http://x\\")","n":-5,"t":"-5","at":"@SUM(A1)","ok":"fine"}]';
    const open = csvOf(json);
    expect(open.csv).toContain('=HYPERLINK');
    expect(open.notes.find((n) => n.kind === 'warning')?.text).toMatch(/^3 text cells start with = \+ - or @/);
    expect(csvOf('[{"a":"fine","b":5}]').notes).toEqual([]);
    const safe = csvOf(json, { guard: true });
    expect(safe.notes.some((n) => n.kind === 'warning')).toBe(false);
    expect(safe.csv).toBe('cmd,n,t,at,ok\n"\'=HYPERLINK(""http://x"")",-5,\'-5,\'@SUM(A1),fine');
    expect(safe.notes[0]?.text).toMatch(/3 cells were prefixed/);
  });

  it('warns when two keys produce the same column', () => {
    const r = csvOf('[{"a.b":1,"a":{"b":2}}]');
    expect(r.csv).toBe('a.b\n2');
    expect(r.notes[0]?.kind).toBe('warning');
  });

  it('gives clear errors for unsuitable JSON', () => {
    const bad = (text: string) => {
      const r = jsonToCsv(text, { delimiter: ',', quoteAll: false, eol: '\n', flatten: true, arrays: 'json', header: true, bom: false, guard: false });
      if (r.ok) throw new Error('expected an error');
      return r.error;
    };
    expect(bad('42').message).toMatch(/single value/);
    expect(bad('[]').message).toMatch(/empty/);
    expect(bad('[{"a":1},[2]]').message).toMatch(/mixes objects, arrays and plain values/);
    const syntax = bad('[{"a":1,}]');
    expect(syntax.line).toBe(1);
    expect(syntax.message).toBeTruthy();
  });

  it('round-trips through CSV → JSON → CSV for plain tables', () => {
    const csv = 'id,name,price\n1,Ann,9.90\n2,"Bob, Jr.",10';
    const json = toJson(csv).json;
    expect(csvOf(json).csv).toBe(csv);
  });

  it('ignores empty records instead of inventing an empty column', () => {
    expect(csvOf('[{"a":1},{}]').csv).toBe('a\n1\n');
  });
});
