import * as csstree from 'css-tree';
import { parse, parseFragment } from 'parse5';
import { describe, expect, it } from 'vitest';
import { findUnbalanced } from '@/lib/code/balance';
import { formatCode } from '@/lib/code/format';
import {
  buildSnippets,
  DEFAULT_CONFIG,
  defaultValues,
  fieldKey,
  fieldProblems,
  GROUPS,
  matchingPreset,
  normalizeParam,
  orderedSelection,
  type Param,
  paramProblem,
  PRESET_ORDER,
  PRESET_SELECTION,
  rawValues,
  SNIPPET_IDS,
  SNIPPETS,
  snippetById,
  type SnippetConfig,
  type SnippetEnvironment,
  type SnippetId
} from './css-snippets';

/* ------------------------------------------------------------------------------------------------------ helpers */

const config = (selected: readonly SnippetId[], values: SnippetConfig['values'] = {}, extra: Partial<SnippetConfig> = {}): SnippetConfig => ({ ...DEFAULT_CONFIG, selected, values, comments: false, ...extra });

/** Builds one snippet with comments off and returns its CSS; the build must have succeeded. */
const css = (id: SnippetId, values: Record<string, string> = {}, env: SnippetEnvironment = {}): string => {
  const r = buildSnippets(config([id], { [id]: values }), env);
  expect(r.problems.filter((p) => p.level === 'error'), `${id} ${JSON.stringify(values)}`).toEqual([]);
  expect(r.ok).toBe(true);
  return r.css;
};

const param = (id: SnippetId, paramId: string): Param => {
  const p = snippetById(id).params.find((x) => x.id === paramId);
  if (!p) throw new Error(`No parameter ${id}.${paramId}`);
  return p;
};

/** Reads CSS with css-tree and returns everything it finds wrong: parse errors, and every declaration that is not valid for its property. */
function grammarProblems(text: string): string[] {
  const problems: string[] = [];
  const ast = csstree.parse(text, { onParseError: (e) => problems.push(`parse error: ${e.message}`) });
  const vars = new Map<string, string>();
  csstree.walk(ast, {
    visit: 'Declaration',
    enter(node) {
      if (node.property.startsWith('--')) vars.set(node.property, csstree.generate(node.value).trim());
    }
  });
  csstree.walk(ast, {
    visit: 'Rule',
    enter(node) {
      if (node.prelude.type !== 'SelectorList') problems.push(`selector not understood: ${csstree.generate(node.prelude)}`);
    }
  });
  csstree.walk(ast, {
    visit: 'Atrule',
    enter(node) {
      if (!node.prelude) return;
      const m = csstree.lexer.matchAtrulePrelude(node.name, node.prelude);
      if (m.error) problems.push(`@${node.name} ${csstree.generate(node.prelude)}: ${m.error.message.split('\n')[0]}`);
    }
  });
  csstree.walk(ast, {
    visit: 'Declaration',
    enter(node) {
      if (node.property.startsWith('--')) return;
      let value = csstree.generate(node.value);
      // css-tree cannot match var(); the value is read as it will be once the variable is replaced by what it stands for
      value = value.replace(/var\(\s*(--[\w-]+)\s*(?:,\s*([^)]*))?\)/g, (_all, name: string, fallback: string | undefined) => vars.get(name) ?? fallback ?? '__UNRESOLVED__');
      if (value.includes('__UNRESOLVED__')) return;
      const m = csstree.lexer.matchProperty(node.property, csstree.parse(value, { context: 'value' }));
      if (m.error) problems.push(`${node.property}: ${value} → ${m.error.message.split('\n')[0]}`);
    }
  });
  return problems;
}

/** One build per value that a person can change, one at a time, plus the defaults: every kind of value written in every position. */
function variantsOf(id: SnippetId): Array<Record<string, string>> {
  const def = snippetById(id);
  const out: Array<Record<string, string>> = [{}];
  for (const p of def.params) {
    switch (p.kind) {
      case 'choice':
        for (const o of p.options) out.push({ [p.id]: o.value });
        break;
      case 'length':
        for (const unit of p.units) out.push({ [p.id]: `${unit === 'ms' ? 150 : unit === 's' ? 0.3 : 2.5}${unit}` });
        if (!p.positive) out.push({ [p.id]: '0' });
        break;
      case 'number':
        out.push({ [p.id]: String(p.min) }, { [p.id]: String(p.max) });
        break;
      case 'color':
        for (const c of ['#fff', '#12345678', 'rgb(0 0 0 / 50%)', 'rgba(10, 20, 30, 0.5)', 'hsl(210 50% 40%)', 'hwb(210 10% 10%)', 'oklch(60% 0.2 250)', 'transparent']) out.push({ [p.id]: c });
        break;
      case 'name':
        out.push({ [p.id]: 'x' }, { [p.id]: '_a-1' }, { [p.id]: 'A'.repeat(60) });
        break;
    }
  }
  return out;
}

/* ------------------------------------------------------------------------------------------------------ catalogue */

describe('catalogue', () => {
  it('has 19 snippets with unique ids in known groups, and every group is used', () => {
    expect(SNIPPETS).toHaveLength(19);
    expect(new Set(SNIPPET_IDS).size).toBe(19);
    const groups = new Set(GROUPS.map((x) => x.id));
    for (const s of SNIPPETS) expect(groups.has(s.group), s.id).toBe(true);
    for (const x of GROUPS) expect(SNIPPETS.some((s) => s.group === x.id), x.id).toBe(true);
  });

  it('keeps each group together, in the order the groups are listed', () => {
    const order = GROUPS.map((x) => x.id);
    const seen = SNIPPETS.map((s) => order.indexOf(s.group));
    expect(seen).toEqual([...seen].sort((a, b) => a - b));
  });

  it('has English and Bangla text for every title, description, label, hint and option', () => {
    const both = (text: { en: string; bn: string }, where: string) => {
      expect(text.en.trim().length, `${where} en`).toBeGreaterThan(2);
      expect(text.bn.trim().length, `${where} bn`).toBeGreaterThan(2);
    };
    for (const x of GROUPS) both(x.title, `group ${x.id}`);
    for (const s of SNIPPETS) {
      both(s.title, `${s.id} title`);
      both(s.description, `${s.id} description`);
      for (const p of s.params) {
        both(p.label, `${s.id}.${p.id} label`);
        if (p.hint) both(p.hint, `${s.id}.${p.id} hint`);
        if (p.kind === 'choice') for (const o of p.options) both(o.label, `${s.id}.${p.id}.${o.value}`);
      }
    }
  });

  it('keeps parameter ids unique within a snippet, and every default valid', () => {
    for (const s of SNIPPETS) {
      expect(new Set(s.params.map((p) => p.id)).size, s.id).toBe(s.params.length);
      for (const p of s.params) {
        expect(paramProblem(p, p.default), `${s.id}.${p.id}`).toBeNull();
        if (p.kind === 'choice') expect(p.options.map((o) => o.value)).toContain(p.default);
        expect(normalizeParam(p, p.default), `${s.id}.${p.id} default is already in its normal form`).toBe(p.default);
      }
    }
  });

  it('gives every snippet its own default class name, so choosing all of them never clashes', () => {
    const names = SNIPPETS.flatMap((s) => s.params.filter((p) => p.kind === 'name' && p.role === 'class').map((p) => p.default));
    expect(new Set(names).size).toBe(names.length);
  });

  it('builds all snippets with their defaults without a single error or warning', () => {
    const r = buildSnippets(config(SNIPPET_IDS));
    expect(r.ok).toBe(true);
    expect(r.problems).toEqual([]);
    expect(r.count).toBe(19);
  });

  it('defaultValues returns the default of each parameter', () => {
    expect(defaultValues('container')).toEqual({ name: 'container', max: '72rem', gutter: '1rem' });
    expect(defaultValues('text-wrap')).toEqual({});
  });
});

/* ------------------------------------------------------------------------------------------------------ exact text */

describe('what the snippets write', () => {
  it('skip link', () => {
    expect(css('skip-link')).toBe(`.skip-link {
  position: absolute;
  inset-block-start: 0;
  inset-inline-start: 0;
  z-index: 1000;
  padding: 0.75rem 1rem;
  background: #111827;
  color: #ffffff;
  transform: translateY(-100%);
}

.skip-link:focus {
  transform: translateY(0);
  outline: 3px solid #facc15;
  outline-offset: 2px;
}

#main:focus {
  outline: none;
}
`);
  });

  it('skip link follows the names and colours it is given', () => {
    const text = css('skip-link', { name: 'jump', target: 'content', background: 'rgb(0 0 0)', color: '#fff', ring: 'hsl(50 100% 50%)' });
    expect(text).toContain('.jump {');
    expect(text).toContain('.jump:focus {');
    expect(text).toContain('#content:focus {');
    expect(text).toContain('background: rgb(0 0 0);');
    expect(text).toContain('outline: 3px solid hsl(50 100% 50%);');
  });

  it('visually hidden, always and until focused', () => {
    expect(css('visually-hidden')).toBe(`.visually-hidden {
  position: absolute;
  width: 1px;
  height: 1px;
  margin: -1px;
  padding: 0;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
  border: 0;
}
`);
    expect(css('visually-hidden', { mode: 'focusable', name: 'sr-only' })).toContain('.sr-only:not(:focus):not(:active) {');
  });

  it('focus ring', () => {
    expect(css('focus-ring')).toBe(':focus-visible {\n  outline: 3px solid #2563eb;\n  outline-offset: 2px;\n}\n');
    expect(css('focus-ring', { width: '4px', offset: '0', color: '#c026d3' })).toBe(':focus-visible {\n  outline: 4px solid #c026d3;\n  outline-offset: 0;\n}\n');
  });

  it('motion timing', () => {
    expect(css('motion-token')).toBe(`:root {
  --motion-duration: 200ms;
}

@media (prefers-reduced-motion: reduce) {
  :root {
    --motion-duration: 0.01ms;
  }
}
`);
    expect(css('motion-token', { name: 'speed', duration: '.3S' })).toContain('--speed: 0.3s;');
  });

  it('container leaves out the subtraction when there is no gutter', () => {
    expect(css('container')).toBe('.container {\n  inline-size: min(100% - 2rem, 72rem);\n  margin-inline: auto;\n}\n');
    expect(css('container', { gutter: '1.25rem' })).toContain('min(100% - 2.5rem, 72rem)');
    expect(css('container', { gutter: '5%' })).toContain('min(100% - 10%, 72rem)');
    expect(css('container', { gutter: '.5REM' })).toContain('min(100% - 1rem, 72rem)');
    expect(css('container', { gutter: '0' })).toContain('inline-size: min(100%, 72rem);');
    expect(css('container', { gutter: '0rem' })).toContain('inline-size: min(100%, 72rem);');
  });

  it('centre, with and without the full height', () => {
    expect(css('center')).toBe('.center {\n  display: grid;\n  place-items: center;\n}\n');
    expect(css('center', { height: 'viewport' })).toBe('.center {\n  display: grid;\n  place-items: center;\n  min-block-size: 100vh;\n  min-block-size: 100dvh;\n}\n');
  });

  it('auto grid', () => {
    expect(css('auto-grid')).toBe('.auto-grid {\n  display: grid;\n  grid-template-columns: repeat(auto-fit, minmax(min(100%, 16rem), 1fr));\n  gap: 1rem;\n}\n');
    expect(css('auto-grid', { fit: 'auto-fill', min: '200px', gap: '8px' })).toContain('repeat(auto-fill, minmax(min(100%, 200px), 1fr))');
  });

  it('sticky footer', () => {
    expect(css('sticky-footer')).toBe('.page {\n  display: grid;\n  grid-template-rows: auto 1fr auto;\n  min-block-size: 100vh;\n  min-block-size: 100dvh;\n}\n');
  });

  it('stack names its custom property after the class', () => {
    expect(css('stack')).toBe('.stack > * + * {\n  margin-block-start: var(--stack-space, 1rem);\n}\n');
    expect(css('stack', { name: 'flow', space: '2rem' })).toBe('.flow > * + * {\n  margin-block-start: var(--flow-space, 2rem);\n}\n');
  });

  it('aspect ratio', () => {
    expect(css('aspect-ratio')).toBe(`.ratio {
  aspect-ratio: 16 / 9;
}

.ratio > img,
.ratio > video,
.ratio > iframe {
  display: block;
  inline-size: 100%;
  block-size: 100%;
  border: 0;
}

.ratio > img,
.ratio > video {
  object-fit: cover;
}
`);
    expect(css('aspect-ratio', { ratio: '1 / 1' })).toContain('aspect-ratio: 1 / 1;');
  });

  it('truncate, one line and several', () => {
    expect(css('truncate')).toBe('.truncate {\n  overflow: hidden;\n  text-overflow: ellipsis;\n  white-space: nowrap;\n}\n');
    expect(css('truncate', { lines: '3' })).toBe('.truncate {\n  display: -webkit-box;\n  -webkit-box-orient: vertical;\n  -webkit-line-clamp: 3;\n  overflow: hidden;\n}\n');
    expect(css('truncate', { lines: '10' })).toContain('-webkit-line-clamp: 10;');
  });

  it('text wrap', () => {
    expect(css('text-wrap')).toBe('h1,\nh2,\nh3,\nh4,\nh5,\nh6 {\n  text-wrap: balance;\n}\n\np {\n  text-wrap: pretty;\n}\n');
  });

  it('readable text adds the unit itself', () => {
    expect(css('readable-text')).toBe('.prose {\n  max-inline-size: 65ch;\n  line-height: 1.6;\n}\n');
    expect(css('readable-text', { measure: '72.5', lineHeight: '1.75' })).toBe('.prose {\n  max-inline-size: 72.5ch;\n  line-height: 1.75;\n}\n');
  });

  it('font stacks can leave the page font alone', () => {
    const withBody = css('font-stacks');
    expect(withBody).toContain('body {\n  font-family: var(--font-sans);\n}');
    expect(css('font-stacks', { body: 'serif' })).toContain('font-family: var(--font-serif);');
    const without = css('font-stacks', { body: 'none' });
    expect(without).not.toContain('body {');
    expect(without).toContain('code,\nkbd,\nsamp,\npre {\n  font-family: var(--font-mono);\n}');
  });

  it('light and dark colours, following the system', () => {
    expect(css('color-scheme')).toBe(`:root {
  color-scheme: light dark;
  --color-bg: #ffffff;
  --color-text: #111827;
}

@media (prefers-color-scheme: dark) {
  :root {
    --color-bg: #0f172a;
    --color-text: #e5e7eb;
  }
}

body {
  background: var(--color-bg);
  color: var(--color-text);
}
`);
  });

  it('light and dark colours with a data-theme switch', () => {
    expect(css('color-scheme', { switch: 'attribute' })).toBe(`:root {
  color-scheme: light dark;
  --color-bg: #ffffff;
  --color-text: #111827;
}

@media (prefers-color-scheme: dark) {
  :root:not([data-theme="light"]) {
    --color-bg: #0f172a;
    --color-text: #e5e7eb;
  }
}

:root[data-theme="light"] {
  color-scheme: light;
}

:root[data-theme="dark"] {
  color-scheme: dark;
  --color-bg: #0f172a;
  --color-text: #e5e7eb;
}

body {
  background: var(--color-bg);
  color: var(--color-text);
}
`);
  });

  it('smooth scrolling is only for visitors who have not asked for less motion', () => {
    expect(css('smooth-scroll')).toBe('html {\n  scroll-padding-block-start: 4rem;\n}\n\n@media (prefers-reduced-motion: no-preference) {\n  html {\n    scroll-behavior: smooth;\n  }\n}\n');
    expect(css('smooth-scroll', { offset: '0' })).toContain('scroll-padding-block-start: 0;');
  });

  it('print styles', () => {
    expect(css('print')).toBe(`@media print {
  .no-print {
    display: none !important;
  }

  a[href^="http"]::after {
    content: " (" attr(href) ")";
  }

  img,
  pre,
  blockquote,
  table {
    break-inside: avoid;
  }
}
`);
  });

  it('button and card', () => {
    const button = css('button');
    expect(button).toContain('.btn {\n  display: inline-flex;');
    expect(button).toContain('  background: #2563eb;\n  color: #ffffff;\n  font: inherit;\n  font-weight: 600;');
    expect(button).toContain('.btn:hover {\n  filter: brightness(0.92);\n}');
    expect(button).toContain('.btn:focus-visible {\n  outline: 3px solid #2563eb;\n  outline-offset: 2px;\n}');
    expect(button).toContain('.btn:disabled,\n.btn[aria-disabled="true"] {\n  filter: none;\n  opacity: 0.6;\n  cursor: not-allowed;\n}');
    expect(css('card')).toBe('.card {\n  padding: 1.25rem;\n  border: 1px solid #e5e7eb;\n  border-radius: 0.75rem;\n  background: #ffffff;\n  color: #111827;\n}\n');
  });

  it('the button disabled rule comes after hover, so it wins', () => {
    const button = css('button');
    expect(button.indexOf(':disabled')).toBeGreaterThan(button.indexOf(':hover'));
  });
});

/* ------------------------------------------------------------------------------------------------------ values */

describe('names', () => {
  const name = param('skip-link', 'name');
  it.each(['a', 'skip-link', '_x', '-x', 'A1_b-c', 'x'.repeat(60)])('accepts %s', (text) => expect(paramProblem(name, text)).toBeNull());
  it.each(['', '   ', '1a', 'a b', 'a.b', '.a', '#a', 'a;', 'a{', 'a}', 'a/*', 'a"b', "a'b", 'a\\b', 'é', 'বাংলা', '--x', 'a:hover', 'x'.repeat(61), 'a\nb', '<b>'])('refuses %j', (text) => {
    expect(paramProblem(name, text)).not.toBeNull();
  });
  it('names the thing it is checking', () => {
    expect(paramProblem(name, '')).toMatch(/class name is empty/);
    expect(paramProblem(param('skip-link', 'target'), '')).toMatch(/id is empty/);
    expect(paramProblem(param('motion-token', 'name'), '')).toMatch(/name is empty/);
  });
  it('trims the text it keeps', () => {
    expect(paramProblem(name, '  jump  ')).toBeNull();
    expect(normalizeParam(name, '  jump  ')).toBe('jump');
  });
});

describe('colours', () => {
  const color = param('skip-link', 'background');
  it.each(['#fff', '#FFFFFF', '#12345678', 'rgb(0 0 0 / 50%)', 'rgba(10, 20, 30, 0.5)', 'hsl(210, 50%, 40%)', 'hwb(210 10% 10%)', 'oklch(60% .2 250)', ' #123456 ', 'transparent'])('accepts %j', (text) => {
    expect(paramProblem(color, text)).toBeNull();
  });
  it.each([
    '',
    '   ',
    'tomato',
    'rebeccapurple',
    'var(--brand)',
    'red;}body{display:none',
    'red; background: url(x)',
    'url(//evil.example/x.png)',
    'url(x)',
    'image-set(x 1x)',
    'expression(1)',
    '#fff !important',
    '/* x */ red',
    '@import "x"',
    '"red"',
    "'red'",
    '\\72 ed',
    '<red>',
    'red\nbody{}',
    'rgb(0 0 0',
    'rgb(0 0 0))',
    'rgb(0 0 0)) (',
    'a'.repeat(81),
    '#ggg',
    '#12'
  ])('refuses %j when the browser cannot be asked', (text) => {
    expect(paramProblem(color, text)).not.toBeNull();
  });
  it('asks the browser about anything it cannot read itself', () => {
    const env: SnippetEnvironment = { colorIsValid: (v) => v === 'tomato' || v === 'var(--brand)' || v === 'color-mix(in srgb, red 50%, blue)' };
    expect(paramProblem(color, 'tomato', env)).toBeNull();
    expect(paramProblem(color, 'var(--brand)', env)).toBeNull();
    expect(paramProblem(color, 'color-mix(in srgb, red 50%, blue)', env)).toBeNull();
    expect(paramProblem(color, 'notacolour', env)).not.toBeNull();
    expect(paramProblem(color, 'tomato', {})).not.toBeNull();
  });
  it('never lets the browser vouch for something outside the character and function lists', () => {
    const yes: SnippetEnvironment = { colorIsValid: () => true };
    for (const text of ['red;}body{display:none', 'url(//evil.example/x.png)', 'image-set(x 1x)', 'expression(1)', 'rgb(0 0 0', '"red"', '/* x */', '@import', 'a\\b', 'var(--a, url(x))', 'a'.repeat(81)]) {
      expect(paramProblem(color, text, yes), text).not.toBeNull();
    }
  });
  it('collapses white space in what it keeps', () => {
    expect(normalizeParam(color, '  rgb(0   0\n0 /  50%) ')).toBe('rgb(0 0 0 / 50%)');
  });
  it('says what is accepted, and mentions names only when the browser can check them', () => {
    expect(paramProblem(color, 'tomato')).not.toMatch(/colour name/);
    expect(paramProblem(color, 'notacolour', { colorIsValid: () => false })).toMatch(/colour name/);
  });
});

describe('lengths', () => {
  const rem = param('container', 'max'); // rem, px, em, ch; greater than zero
  const gutter = param('container', 'gutter'); // rem, px, em, vw, %; zero allowed
  const time = param('motion-token', 'duration'); // ms, s; greater than zero
  it.each([
    ['1rem', '1rem'],
    ['1.5REM', '1.5rem'],
    ['.5rem', '0.5rem'],
    ['16 px', '16px'],
    ['72ch', '72ch'],
    ['  2em ', '2em'],
    ['0.250rem', '0.25rem'],
    ['100.000px', '100px']
  ])('reads %j as %j', (text, normal) => {
    expect(paramProblem(rem, text)).toBeNull();
    expect(normalizeParam(rem, text)).toBe(normal);
  });
  it.each(['', 'abc', '1', '-1rem', '1e3rem', '1rem;', '1rem}', 'calc(1rem)', '1vh', '1 2rem', '1,5rem', '99999rem', '251rem', '4001px', '201ch', '1.2345rem', '0'])('refuses %j for a maximum width', (text) => {
    expect(paramProblem(rem, text)).not.toBeNull();
  });
  it('allows zero where zero makes sense, with or without a unit', () => {
    expect(paramProblem(gutter, '0')).toBeNull();
    expect(paramProblem(gutter, '0rem')).toBeNull();
    expect(paramProblem(rem, '0rem')).toMatch(/greater than zero/);
    expect(paramProblem(time, '0ms')).toMatch(/greater than zero/);
  });
  it('allows the bounds exactly', () => {
    expect(paramProblem(rem, '250rem')).toBeNull();
    expect(paramProblem(rem, '4000px')).toBeNull();
    expect(paramProblem(gutter, '100%')).toBeNull();
    expect(paramProblem(gutter, '101%')).not.toBeNull();
    expect(paramProblem(time, '10s')).toBeNull();
    expect(paramProblem(time, '10001ms')).not.toBeNull();
  });
  it('tells which units are allowed', () => {
    expect(paramProblem(gutter, '1ms')).toMatch(/Allowed units: rem, px, em, vw, %/);
    expect(paramProblem(gutter, '12')).toMatch(/Add a unit/);
  });
});

describe('numbers and choices', () => {
  const lines = param('truncate', 'lines');
  const measure = param('readable-text', 'measure');
  const lineHeight = param('readable-text', 'lineHeight');
  it('whole numbers in range', () => {
    for (const ok of ['1', '2', '10', ' 3 ']) expect(paramProblem(lines, ok), ok).toBeNull();
    for (const bad of ['', '0', '11', '1.5', '-1', 'a', '1e1', '2 lines']) expect(paramProblem(lines, bad), bad).not.toBeNull();
  });
  it('plain numbers in range', () => {
    for (const ok of ['30', '65', '120', '72.5']) expect(paramProblem(measure, ok), ok).toBeNull();
    for (const bad of ['29', '121', '65ch', '', '.', '1e2']) expect(paramProblem(measure, bad), bad).not.toBeNull();
    for (const ok of ['1', '1.6', '3', '2.125']) expect(paramProblem(lineHeight, ok), ok).toBeNull();
    for (const bad of ['0.9', '3.1', '.5', '1.', 'x']) expect(paramProblem(lineHeight, bad), bad).not.toBeNull();
  });
  it('trims zeros in what it keeps', () => {
    expect(normalizeParam(lineHeight, '1.600')).toBe('1.6');
    expect(normalizeParam(lineHeight, '2')).toBe('2');
    expect(normalizeParam(lines, ' 03 ')).toBe('3');
  });
  it('a choice must be one of the options', () => {
    const fit = param('auto-grid', 'fit');
    expect(paramProblem(fit, 'auto-fit')).toBeNull();
    expect(paramProblem(fit, 'auto-fill')).toBeNull();
    for (const bad of ['', 'AUTO-FIT', 'auto-fit; x', 'repeat(1, 1fr)']) expect(paramProblem(fit, bad), bad).not.toBeNull();
  });
});

describe('hostile text is refused in every field', () => {
  const hostile = ['red;}body{display:none}', 'x}', 'a{', '"', "'", '\\', '/*', '*/', '<script>alert(1)</script>', 'url(javascript:alert(1))', 'expression(1)', '@import url(x)', '\n', ';', '{}', '1rem;}a{x:y', '1rem 2rem', 'auto-fit); x: y'];
  it('every parameter of every snippet refuses all of it', () => {
    for (const s of SNIPPETS) {
      for (const p of s.params) {
        for (const text of hostile) {
          expect(paramProblem(p, text), `${s.id}.${p.id} ${JSON.stringify(text)}`).not.toBeNull();
        }
      }
    }
  });
  it('a colour is refused even when the browser would say yes to it', () => {
    const yes: SnippetEnvironment = { colorIsValid: () => true };
    for (const s of SNIPPETS) {
      for (const p of s.params) {
        if (p.kind !== 'color') continue;
        // "1rem 2rem" is made of characters a colour may contain; only the browser can say it is not a colour, and a real browser does
        for (const text of hostile.filter((h) => h !== '1rem 2rem')) expect(paramProblem(p, text, yes), `${s.id}.${p.id} ${JSON.stringify(text)}`).not.toBeNull();
      }
    }
  });
  it('keywords that stand for a whole property are refused in colours, lengths, numbers and choices', () => {
    // the browser calls inherit a valid colour, but outline: 3px solid inherit would be dropped
    const yes: SnippetEnvironment = { colorIsValid: () => true };
    for (const s of SNIPPETS) {
      for (const p of s.params) {
        if (p.kind === 'name') continue; // a class called "inherit" is an ordinary class
        for (const text of ['inherit', 'initial', 'unset', 'revert', 'revert-layer', 'INHERIT']) expect(paramProblem(p, text, yes), `${s.id}.${p.id} ${text}`).not.toBeNull();
      }
    }
    expect(paramProblem(param('focus-ring', 'color'), 'inherit', { colorIsValid: () => true })).toMatch(/stands for the whole property/);
  });
  it('a class called inherit is fine, and so is currentcolor when the browser knows it', () => {
    expect(paramProblem(param('skip-link', 'name'), 'inherit')).toBeNull();
    expect(paramProblem(param('focus-ring', 'color'), 'currentcolor', { colorIsValid: (v) => v === 'currentcolor' })).toBeNull();
  });
  it('a build with one hostile value writes nothing', () => {
    for (const s of SNIPPETS) {
      for (const p of s.params) {
        const r = buildSnippets(config([s.id], { [s.id]: { [p.id]: 'red;}body{display:none}' } }));
        expect(r.ok, `${s.id}.${p.id}`).toBe(false);
        expect(r.css).toBe('');
        expect(r.markup).toBe('');
      }
    }
  });
});

/* ------------------------------------------------------------------------------------------------------ building */

describe('building', () => {
  it('refuses an empty selection', () => {
    const r = buildSnippets(config([]));
    expect(r.ok).toBe(false);
    expect(r.css).toBe('');
    expect(r.problems[0]?.message).toMatch(/Nothing is selected/);
  });

  it('writes snippets in catalogue order, whatever the order they were picked in', () => {
    const a = buildSnippets(config(['card', 'skip-link', 'container']));
    const b = buildSnippets(config(['container', 'card', 'skip-link']));
    expect(a.css).toBe(b.css);
    expect(a.css.indexOf('.skip-link')).toBeLessThan(a.css.indexOf('.container'));
    expect(a.css.indexOf('.container')).toBeLessThan(a.css.indexOf('.card'));
  });

  it('ignores unknown ids and repeats', () => {
    expect(orderedSelection(['card', 'nope', 'card', 'skip-link'])).toEqual(['skip-link', 'card']);
    expect(buildSnippets(config(['card', 'card', 'nope' as SnippetId])).css).toBe(css('card'));
  });

  it('is deterministic', () => {
    const c = config(SNIPPET_IDS, {}, { comments: true });
    expect(buildSnippets(c)).toEqual(buildSnippets(c));
  });

  it('each snippet is independent: alone, it is exactly its block inside the full output', () => {
    const all = buildSnippets(config(SNIPPET_IDS, {}, { comments: true }));
    for (const id of SNIPPET_IDS) {
      const alone = buildSnippets(config([id], {}, { comments: true }));
      expect(all.css, id).toContain(alone.css.trimEnd());
    }
  });

  it('counts snippets and top-level rules', () => {
    const r = buildSnippets(config(['skip-link', 'print', 'motion-token']));
    expect(r.count).toBe(3);
    expect(r.rules).toBe(3 + 1 + 2);
  });

  it('writes a comment above every snippet, and none when asked', () => {
    const on = buildSnippets(config(SNIPPET_IDS, {}, { comments: true })).css;
    const off = buildSnippets(config(SNIPPET_IDS, {}, { comments: false })).css;
    expect((on.match(/^\/\*/gm) ?? []).length).toBe(19);
    expect(off).not.toContain('/*');
    expect(findUnbalanced(on, false)).toBeNull();
    expect(on).toContain('/* Skip link: hidden above the page until it receives keyboard focus.\n   Put it first in <body>');
  });

  it('comments never end early or leak a value', () => {
    for (const id of SNIPPET_IDS) {
      for (const variant of variantsOf(id)) {
        const r = buildSnippets(config([id], { [id]: variant }, { comments: true }));
        if (!r.ok) continue;
        const comments = r.css.match(/\/\*[\s\S]*?\*\//g) ?? [];
        expect(comments.length, `${id} ${JSON.stringify(variant)}`).toBe(1);
        expect(r.css.replace(/\/\*[\s\S]*?\*\//g, '')).not.toContain('*/');
      }
    }
  });

  it('wraps everything in a layer when asked', () => {
    const r = buildSnippets(config(['container', 'print'], {}, { layer: true, layerName: 'utilities' }));
    expect(r.ok).toBe(true);
    expect(r.css.startsWith('@layer utilities {\n  .container {')).toBe(true);
    expect(r.css.endsWith('  }\n}\n')).toBe(true);
    expect(r.rules).toBe(2);
    expect(grammarProblems(r.css)).toEqual([]);
  });

  it('accepts a dotted layer name and trims it', () => {
    expect(buildSnippets(config(['center'], {}, { layer: true, layerName: ' base.layout ' })).css.startsWith('@layer base.layout {')).toBe(true);
  });

  it('refuses a bad layer name, but only when the layer is on', () => {
    for (const bad of ['', '1x', 'a b', 'inherit', 'a..b', 'a{', 'a;']) {
      expect(buildSnippets(config(['center'], {}, { layer: true, layerName: bad })).ok, bad).toBe(false);
      expect(buildSnippets(config(['center'], {}, { layer: false, layerName: bad })).ok, bad).toBe(true);
    }
  });

  it('says where the problem is when a field is wrong', () => {
    const r = buildSnippets(config(['container', 'card'], { container: { max: 'wide' }, card: { color: 'red;' } }));
    expect(r.ok).toBe(false);
    const errors = r.problems.filter((p) => p.level === 'error').map((p) => p.message);
    expect(errors).toHaveLength(2);
    expect(errors[0]).toMatch(/^Centred container: “wide” is not a length/);
    expect(errors[1]).toMatch(/^Card: /);
  });

  it('only looks at the snippets that are selected', () => {
    const bad = { container: { max: 'wide' } };
    expect(buildSnippets(config(['card'], bad)).ok).toBe(true);
    expect(Object.keys(fieldProblems(config(['card'], bad)))).toEqual([]);
    expect(Object.keys(fieldProblems(config(['container'], bad)))).toEqual([fieldKey('container', 'max')]);
  });

  it('rawValues falls back to the defaults, field by field', () => {
    expect(rawValues(snippetById('container'), { values: { container: { max: '60rem' } } })).toEqual({ name: 'container', max: '60rem', gutter: '1rem' });
  });

  it('warns when two snippets use the same class name', () => {
    const r = buildSnippets(config(['container', 'card'], { card: { name: 'container' } }));
    expect(r.ok).toBe(true);
    const warning = r.problems.find((p) => p.level === 'warning');
    expect(warning?.message).toMatch(/“container” is used by Centred container and Card/);
  });

  it('does not count a custom property name as a class name', () => {
    expect(buildSnippets(config(['motion-token', 'stack'], { stack: { name: 'motion-duration' } })).problems).toEqual([]);
  });
});

describe('advice', () => {
  it('warns about low contrast in text colours, with the ratio', () => {
    const r = buildSnippets(config(['button'], { button: { background: '#ffff00', color: '#ffffff' } }));
    expect(r.ok).toBe(true);
    const w = r.problems.filter((p) => p.level === 'warning');
    expect(w).toHaveLength(1);
    expect(w[0]?.message).toMatch(/The button text has a contrast of 1\.07:1\. WCAG \(level AA\) asks for at least 4\.5:1\./);
  });

  it('does not warn at exactly the pass mark and warns just under it', () => {
    // #767676 on white is the well-known 4.54:1 pass; #777777 is 4.48:1
    expect(buildSnippets(config(['card'], { card: { color: '#767676' } })).problems).toEqual([]);
    expect(buildSnippets(config(['card'], { card: { color: '#777777' } })).problems.map((p) => p.level)).toEqual(['warning']);
  });

  it('checks the light and the dark scheme separately', () => {
    const r = buildSnippets(config(['color-scheme'], { 'color-scheme': { lightText: '#cccccc', darkText: '#222222' } }));
    expect(r.problems.map((p) => p.message.split(' has a contrast')[0])).toEqual(['Light text on the light background', 'Dark-mode text on the dark background']);
  });

  it('checks the focus ring against the page background it is told about', () => {
    expect(buildSnippets(config(['focus-ring'])).problems).toEqual([]);
    const r = buildSnippets(config(['focus-ring'], { 'focus-ring': { color: '#ffe066', against: '#ffffff' } }));
    expect(r.problems[0]?.message).toMatch(/^The focus ring against the page background has a contrast of/);
    expect(r.problems[0]?.message).toMatch(/WCAG \(non-text contrast\) asks for at least 3:1/);
    // the background used for the check is never written into the CSS
    expect(r.css).not.toMatch(/#ffffff/);
  });

  it('checks the skip link ring against the link, not the page', () => {
    const r = buildSnippets(config(['skip-link'], { 'skip-link': { ring: '#111827' } }));
    expect(r.problems.map((p) => p.message)).toEqual([expect.stringMatching(/^The focus ring against the skip link background has a contrast of 1\.00:1/)]);
  });

  it('says once that a colour name or var() cannot be checked', () => {
    const env: SnippetEnvironment = { colorIsValid: (v) => v === 'tomato' || v === 'var(--brand)' };
    const r = buildSnippets(config(['button', 'card'], { button: { background: 'tomato' }, card: { color: 'var(--brand)' } }), env);
    expect(r.ok).toBe(true);
    expect(r.problems.filter((p) => p.level === 'info')).toHaveLength(1);
    expect(r.problems.filter((p) => p.level === 'warning')).toHaveLength(0);
  });

  it('says why the print hide rule behaves differently in a layer', () => {
    expect(buildSnippets(config(['print'])).problems).toEqual([]);
    expect(buildSnippets(config(['print'], {}, { layer: true })).problems.map((p) => p.level)).toEqual(['info']);
    expect(buildSnippets(config(['center'], {}, { layer: true })).problems).toEqual([]);
  });
});

/* ------------------------------------------------------------------------------------------------------ presets */

describe('presets', () => {
  it('lists five presets in a fixed order', () => {
    expect(PRESET_ORDER).toEqual(['accessibility', 'layout', 'starter', 'all', 'none']);
  });
  it('accessibility and layout are exactly their groups', () => {
    expect(PRESET_SELECTION.accessibility).toEqual(SNIPPETS.filter((s) => s.group === 'accessibility').map((s) => s.id));
    expect(PRESET_SELECTION.layout).toEqual(SNIPPETS.filter((s) => s.group === 'layout').map((s) => s.id));
    expect(PRESET_SELECTION.accessibility).toContain('skip-link');
    expect(PRESET_SELECTION.all).toHaveLength(19);
    expect(PRESET_SELECTION.none).toHaveLength(0);
  });
  it('every preset builds (except none)', () => {
    for (const id of PRESET_ORDER) {
      const r = buildSnippets(config(PRESET_SELECTION[id]));
      expect(r.ok, id).toBe(id !== 'none');
      expect(r.problems.filter((p) => p.level !== 'error'), id).toEqual([]);
    }
  });
  it('recognises a preset whatever the order of the ids', () => {
    expect(matchingPreset([...PRESET_SELECTION.starter].reverse())).toBe('starter');
    expect(matchingPreset(['card'])).toBeNull();
    expect(matchingPreset([])).toBe('none');
    expect(matchingPreset(SNIPPET_IDS)).toBe('all');
    expect(matchingPreset(DEFAULT_CONFIG.selected)).toBe('accessibility');
  });
  it('the starter kit only uses ids that exist', () => {
    for (const id of PRESET_SELECTION.starter) expect(SNIPPET_IDS).toContain(id);
  });
});

/* ------------------------------------------------------------------------------------------------------ grammar */

describe('every declaration is valid CSS', () => {
  it('css-tree rejects what it should (the check itself works)', () => {
    expect(grammarProblems('a { text-wrap: nonsense; }')).toHaveLength(1);
    expect(grammarProblems('a { inline-size: banana; }')).toHaveLength(1);
    expect(grammarProblems('a { colour: red; }')).toHaveLength(1);
    expect(grammarProblems('a { margin-block-start: var(--x, 1banana); }')).toHaveLength(1);
    // a media query with an unknown feature is still grammatical (general-enclosed); the browser test checks that each feature is known
    expect(grammarProblems('@media (nonsense) { a { color: red } }')).toEqual([]);
    expect(grammarProblems('a { color: red; }')).toEqual([]);
    expect(grammarProblems(':root { --c: #fff; } a { color: var(--c); }')).toEqual([]);
    expect(grammarProblems(':root { --c: banana; } a { color: var(--c); }')).toHaveLength(1);
  });

  it('every snippet, with every option and every kind of value in every field', () => {
    let checked = 0;
    for (const id of SNIPPET_IDS) {
      for (const variant of variantsOf(id)) {
        const r = buildSnippets(config([id], { [id]: variant }));
        expect(r.ok, `${id} ${JSON.stringify(variant)}: ${JSON.stringify(r.problems)}`).toBe(true);
        expect(grammarProblems(r.css), `${id} ${JSON.stringify(variant)}`).toEqual([]);
        expect(findUnbalanced(r.css, false)).toBeNull();
        checked++;
      }
    }
    expect(checked).toBeGreaterThan(200);
  });

  it('all snippets together, in a layer, with comments', () => {
    const r = buildSnippets(config(SNIPPET_IDS, {}, { layer: true, comments: true }));
    expect(grammarProblems(r.css)).toEqual([]);
  });

  it('is accepted by Prettier, readable or minified, for every snippet and a layer', async () => {
    for (const id of SNIPPET_IDS) {
      for (const minify of [false, true]) {
        for (const layer of [false, true]) {
          const r = buildSnippets(config([id], {}, { minify, layer, comments: true }));
          expect(findUnbalanced(r.css, false)).toBeNull();
          const f = await formatCode('css', r.css);
          expect(f.ok, `${id} ${minify} ${layer}`).toBe(true);
        }
      }
    }
  });
});

describe('minified output', () => {
  it('is one line and says the same thing as the readable text, for every snippet and all of them together', async () => {
    const groups: SnippetId[][] = [...SNIPPET_IDS.map((id) => [id]), [...SNIPPET_IDS]];
    for (const selected of groups) {
      for (const layer of [false, true]) {
        const base = config(selected, {}, { layer });
        const readable = buildSnippets(base);
        const minified = buildSnippets({ ...base, minify: true });
        expect(minified.ok).toBe(true);
        expect(minified.css.trimEnd()).not.toMatch(/\n/);
        expect(minified.css.length).toBeLessThan(readable.css.length);
        expect(minified.rules).toBe(readable.rules);
        const a = await formatCode('css', readable.css);
        const b = await formatCode('css', minified.css);
        expect(a.ok && b.ok, selected.join(',')).toBe(true);
        if (a.ok && b.ok) {
          const squash = (text: string): string => text.replace(/\n{2,}/g, '\n');
          expect(squash(b.output), selected.join(',')).toBe(squash(a.output));
        }
      }
    }
  });

  it('drops comments and keeps the readable text for the line count', () => {
    const r = buildSnippets(config(['skip-link'], {}, { comments: true, minify: true }));
    expect(r.css).not.toContain('/*');
    expect(r.readable).toContain('/*');
  });

  it('keeps the spaces that CSS needs and the string in the print rule', () => {
    const min = css('print').length; // readable
    const r = buildSnippets(config(['print', 'container', 'auto-grid', 'color-scheme'], {}, { minify: true }));
    expect(r.css).toContain('@media print{.no-print{display:none!important}a[href^="http"]::after{content:" (" attr(href) ")"}img,pre,blockquote,table{break-inside:avoid}}');
    expect(r.css).toContain('inline-size:min(100% - 2rem,72rem)');
    expect(r.css).toContain('repeat(auto-fit,minmax(min(100%,16rem),1fr))');
    expect(r.css).toContain('@media (prefers-color-scheme:dark)');
    expect(min).toBeGreaterThan(0);
  });
});

/* ------------------------------------------------------------------------------------------------------ markup */

describe('the HTML examples', () => {
  const documentExample = (text: string): boolean => /^<(html|head)\b/.test(text) || /<body\b/.test(text);

  it('are real HTML: they parse without errors', () => {
    for (const id of SNIPPET_IDS) {
      for (const variant of variantsOf(id).slice(0, 8)) {
        const r = buildSnippets(config([id], { [id]: variant }));
        if (!r.ok || r.markup === '') continue;
        const errors: string[] = [];
        if (documentExample(r.markup)) parse(`<!doctype html><title>x</title>${r.markup}`, { onParseError: (e) => errors.push(e.code) });
        else parseFragment(r.markup, { onParseError: (e) => errors.push(e.code) });
        // a fragment may not have an <html> element to hold what <head> needs, so only real syntax errors count here
        expect(errors.filter((c) => c !== 'missing-doctype'), `${id} ${JSON.stringify(variant)}`).toEqual([]);
      }
    }
  });

  it('use the same class names and ids as the CSS they go with', () => {
    for (const id of SNIPPET_IDS) {
      const def = snippetById(id);
      const values = defaultValues(id);
      // pick other names so a coincidence of defaults cannot hide a mistake
      const renamed: Record<string, string> = {};
      for (const p of def.params) if (p.kind === 'name' && p.role !== 'property') renamed[p.id] = `${p.role}-${id}-x`;
      Object.assign(values, renamed);
      const r = buildSnippets(config([id], { [id]: values }));
      expect(r.ok, id).toBe(true);
      for (const p of def.params) {
        if (p.kind !== 'name' || p.role === 'property') continue;
        const name = values[p.id] as string;
        if (p.role === 'class') {
          expect(r.css, `${id} css`).toContain(`.${name}`);
          if (r.markup !== '') expect(r.markup, `${id} markup`).toMatch(new RegExp(`class="${name}"`));
        } else {
          expect(r.css, `${id} css`).toContain(`#${name}`);
          expect(r.markup, `${id} markup`).toContain(`id="${name}"`);
          expect(r.markup, `${id} markup`).toContain(`href="#${name}"`);
        }
      }
    }
  });

  it('are written for the snippets that need markup, and only for them', () => {
    const without = SNIPPET_IDS.filter((id) => buildSnippets(config([id])).markup === '');
    expect(without).toEqual(['focus-ring', 'motion-token', 'text-wrap', 'font-stacks', 'smooth-scroll']);
  });

  it('start each example with a comment that names the snippet', () => {
    const r = buildSnippets(config(['skip-link', 'card']));
    expect(r.markup.startsWith('<!-- Skip link -->\n<body>')).toBe(true);
    expect(r.markup).toContain('\n\n<!-- Card -->\n<article class="card">');
    expect(r.markup.endsWith('</article>\n')).toBe(true);
  });

  it('say what the skip link needs: a target that can take focus', () => {
    const r = buildSnippets(config(['skip-link']));
    expect(r.markup).toContain('<main id="main" tabindex="-1">');
    expect(r.markup).toContain('<a class="skip-link" href="#main">Skip to main content</a>');
  });

  it('show how to switch the theme when the data-theme option is on', () => {
    const r = buildSnippets(config(['color-scheme'], { 'color-scheme': { switch: 'attribute' } }));
    expect(r.markup).toContain('data-theme="dark"');
    expect(buildSnippets(config(['color-scheme'])).markup).not.toContain('data-theme');
    expect(buildSnippets(config(['color-scheme'])).markup).toContain('<meta name="color-scheme" content="light dark">');
  });
});
