import { describe, expect, it } from 'vitest';
import { codeFrame, jsonStats, minifyJson, parseJson, printJson, repairJson } from './index';

const ok = (text: string) => {
  const r = parseJson(text);
  if (!r.ok) throw new Error(`expected valid JSON, got: ${r.error.message}`);
  return r;
};
const fail = (text: string) => {
  const r = parseJson(text);
  if (r.ok) throw new Error('expected a parse error');
  return r.error;
};

describe('parseJson', () => {
  it('accepts every JSON value type at the top level', () => {
    for (const t of ['{}', '[]', '"x"', '0', '-1.5e+10', 'true', 'false', 'null', '  [1, 2 , 3]  ', '\ufeff{"a":1}']) expect(parseJson(t).ok).toBe(true);
  });

  it('agrees with JSON.parse on valid and invalid documents', () => {
    const docs = ['{"a":[1,2,{"b":null}],"c":"\\u00e9\\n"}', '[01]', '[1,]', '{"a":}', '{"a" 1}', '[1 2]', '{a:1}', "{'a':1}", '"\\x"', '[.5]', '[1.]', '[-]', '[1e]', 'nul', '{"a":1,}', '[', '{"a":1', '"abc', '1 2', '[true,false,null]'];
    for (const d of docs) {
      let expected = true;
      try {
        JSON.parse(d);
      } catch {
        expected = false;
      }
      expect(parseJson(d).ok, d).toBe(expected);
    }
  });

  it('reports line and column of the error', () => {
    const e = fail('{\n  "a": 1,\n  "b": ,\n}');
    expect(e.line).toBe(3);
    expect(e.column).toBe(8);
  });

  it('explains common mistakes with a specific message and hint', () => {
    expect(fail('{"a":1,}').message).toMatch(/trailing comma/i);
    expect(fail('[1,2,]').message).toMatch(/trailing comma/i);
    expect(fail("{'a':1}").message).toMatch(/double quotes/i);
    expect(fail('{a:1}').message).toMatch(/double quotes/i);
    expect(fail('{"a":1 // x\n}').message).toMatch(/comments/i);
    expect(fail('[undefined]').message).toMatch(/undefined/);
    expect(fail('[NaN]').message).toMatch(/NaN/);
    expect(fail('[True]').message).toMatch(/lower-case/);
    expect(fail('{"a":1 "b":2}').hint).toMatch(/comma/i);
    expect(fail('[01]').message).toMatch(/leading zero/i);
    expect(fail('"a\nb"').message).toMatch(/line break/i);
    expect(fail('"\\q"').message).toMatch(/escape/i);
    expect(fail('').message).toMatch(/empty/i);
    expect(fail('{"a":1} {"b":2}').message).toMatch(/after the end/i);
    expect(fail('{"a":1').message).toMatch(/never closed/i);
    expect(fail('[1,2').message).toMatch(/never closed/i);
    expect(fail('"abc').message).toMatch(/never closed/i);
  });

  it('points an unclosed container at its opening bracket', () => {
    const e = fail('{\n  "a": [1, 2\n');
    expect(e.message).toMatch(/array is never closed/);
    expect(e.line).toBe(2);
    expect(e.column).toBe(8);
  });

  it('warns about duplicate keys but still parses', () => {
    const r = ok('{"a":1,"b":2,"a":3}');
    expect(r.warnings).toHaveLength(1);
    expect(r.warnings[0]?.message).toMatch(/Duplicate key “a”/);
    expect(r.warnings[0]?.line).toBe(1);
  });

  it('rejects absurd nesting without crashing', () => {
    const e = fail('['.repeat(1500) + ']'.repeat(1500));
    expect(e.message).toMatch(/deeper than/);
  });
});

describe('printJson / minifyJson', () => {
  it('formats with 2 spaces, 4 spaces or tabs', () => {
    const { node } = ok('{"a":[1,2],"b":{"c":null},"d":[],"e":{}}');
    expect(printJson(node, { indent: 2 })).toBe('{\n  "a": [\n    1,\n    2\n  ],\n  "b": {\n    "c": null\n  },\n  "d": [],\n  "e": {}\n}');
    expect(printJson(node, { indent: 4 })).toContain('\n    "a": [\n        1,');
    expect(printJson(node, { indent: '\t' })).toContain('\n\t"a": [\n\t\t1,');
  });

  it('preserves numbers and escapes exactly', () => {
    const src = '{"big":12345678901234567890,"f":1.50,"e":1E+3,"neg":-0,"s":"caf\\u00e9 \\/ \\n"}';
    const { node } = ok(src);
    expect(minifyJson(node)).toBe(src);
    const pretty = printJson(node, { indent: 2 });
    expect(pretty).toContain('12345678901234567890');
    expect(pretty).toContain('1.50');
    expect(pretty).toContain('1E+3');
    expect(pretty).toContain('"caf\\u00e9 \\/ \\n"');
  });

  it('round-trips: minify(print(x)) === minify(x)', () => {
    const src = '{"z":[true,false,null,{"y":"x"}],"a":{"b":[[],{}]},"n":[1,2.5,-3e2]}';
    const { node } = ok(src);
    const again = ok(printJson(node, { indent: 2 })).node;
    expect(minifyJson(again)).toBe(minifyJson(node));
  });

  it('sorts keys at every level, stably and by code point', () => {
    const { node } = ok('{"b":1,"a":{"d":1,"c":2},"B":3,"a":4}');
    expect(minifyJson(node, true)).toBe('{"B":3,"a":{"c":2,"d":1},"a":4,"b":1}');
  });

  it('minify removes all insignificant whitespace but keeps whitespace inside strings', () => {
    const { node } = ok('{ "a" : [ 1 , 2 ] ,\n "b" : "x  y" }');
    expect(minifyJson(node)).toBe('{"a":[1,2],"b":"x  y"}');
  });
});

describe('jsonStats', () => {
  it('counts values, keys and depth', () => {
    const { node } = ok('{"a":[1,"x",true,null,{"b":2}],"c":false}');
    expect(jsonStats(node)).toEqual({ rootType: 'object', depth: 3, objects: 2, arrays: 1, keys: 3, strings: 1, numbers: 2, booleans: 2, nulls: 1 });
  });
});

describe('codeFrame', () => {
  it('shows the line with a caret under the column', () => {
    const text = '{\n  "a": 1,\n  "b": ,\n}';
    const frame = codeFrame(text, { line: 3, column: 8 });
    expect(frame).toBe('2 |   "a": 1,\n3 |   "b": ,\n  |        ^\n4 | }');
  });
});

describe('repairJson', () => {
  it('fixes comments, trailing commas, single quotes, unquoted keys and JS values', () => {
    const messy = `{
  // user
  name: 'Imran',
  "tags": ['a', "b",], /* list */
  age: undefined,
  nested: { ok: true, },
}`;
    const r = repairJson(messy);
    const parsed = parseJson(r.text);
    expect(parsed.ok).toBe(true);
    expect(JSON.parse(r.text)).toEqual({ name: 'Imran', tags: ['a', 'b'], age: null, nested: { ok: true } });
    expect(r.changes).toEqual(expect.arrayContaining(['Removed comments', 'Removed trailing commas', 'Converted single-quoted strings to double quotes', 'Put property names in double quotes', 'Replaced undefined / NaN / Infinity with null']));
  });

  it('does not touch valid JSON, including URLs and comment-like text inside strings', () => {
    const valid = '{"url":"https://example.com/a//b","c":"/* not a comment */","d":"it\'s, ok"}';
    const r = repairJson(valid);
    expect(r.text).toBe(valid);
    expect(r.changes).toEqual([]);
  });

  it('escapes double quotes inside converted single-quoted strings', () => {
    expect(JSON.parse(repairJson(`{'a': 'say "hi"', 'b': 'it\\'s'}`).text)).toEqual({ a: 'say "hi"', b: "it's" });
  });
});
