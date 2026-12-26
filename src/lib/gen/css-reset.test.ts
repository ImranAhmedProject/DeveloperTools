import { describe, expect, it } from 'vitest';
import { findUnbalanced } from '@/lib/code/balance';
import { formatCode } from '@/lib/code/format';
import { buildReset, compactCss, countTopLevelRules, DEFAULT_RESET, layerNameProblem, matchingPreset, parseLineHeight, PRESETS, TOGGLE_IDS, TOGGLES, type ResetConfig, type ToggleId } from './css-reset';

const none = (): ResetConfig => ({ ...PRESETS.minimal, boxSizing: false, margins: false, comments: false });
const only = (id: ToggleId, extra: Partial<ResetConfig> = {}): ResetConfig => ({ ...none(), [id]: true, ...extra });
const css = (c: ResetConfig): string => {
  const r = buildReset(c);
  expect(r.problems.filter((p) => p.level === 'error')).toEqual([]);
  return r.css;
};

describe('presets', () => {
  it('minimal is exactly sizing and margins', () => {
    expect(buildReset({ ...PRESETS.minimal, comments: false }).css).toBe('*,\n*::before,\n*::after {\n  box-sizing: border-box;\n}\n\n* {\n  margin: 0;\n}\n');
  });

  it('modern, with comments, is exactly this text', () => {
    const expected = `/* Padding and border are included in an element’s width and height. */
*,
*::before,
*::after {
  box-sizing: border-box;
}

/* Start without default margins. */
* {
  margin: 0;
}

/* Remove bullets only from lists that say role="list" (keeps list semantics in Safari with VoiceOver). */
ul[role='list'],
ol[role='list'] {
  list-style: none;
  padding: 0;
}

/* Keep text size when a phone is rotated. */
html {
  -webkit-text-size-adjust: 100%;
  text-size-adjust: 100%;
}

/* A line height that scales with the font size. */
body {
  line-height: 1.5;
}

/* Media never overflows its container and has no baseline gap. */
img,
picture,
video,
canvas,
svg {
  display: block;
  max-width: 100%;
}

/* Keep the aspect ratio when a width limit shrinks the image. */
img,
video {
  height: auto;
}

/* Form controls use the font of the page. */
input,
button,
textarea,
select {
  font: inherit;
}

/* Long words wrap instead of overflowing. */
p,
h1,
h2,
h3,
h4,
h5,
h6 {
  overflow-wrap: break-word;
}

/* Nicer line breaks (ignored where text-wrap is not supported). */
p {
  text-wrap: pretty;
}

h1,
h2,
h3,
h4,
h5,
h6 {
  text-wrap: balance;
}

/* The hidden attribute wins over display values set by your own CSS (hidden="until-found" is left alone). */
[hidden]:not([hidden="until-found" i]) {
  display: none !important;
}
`;
    const r = buildReset(DEFAULT_RESET);
    expect(r.css).toBe(expected);
    expect(r.ok).toBe(true);
    expect(r.rules).toBe(12);
  });

  it('every preset is recognised, and an edited one is not', () => {
    for (const id of Object.keys(PRESETS) as Array<keyof typeof PRESETS>) expect(matchingPreset(PRESETS[id])).toBe(id);
    expect(matchingPreset({ ...PRESETS.modern, tables: true })).toBeNull();
    expect(matchingPreset({ ...PRESETS.modern, lists: 'all' })).toBeNull();
    // output options do not change which preset it is
    expect(matchingPreset({ ...PRESETS.modern, layer: true, minify: true, comments: false, lineHeight: '1.7' })).toBe('modern');
  });

  it('describes every switch in both languages', () => {
    expect(TOGGLES.map((t) => t.id)).toEqual([...TOGGLE_IDS]);
    expect(new Set(TOGGLE_IDS).size).toBe(TOGGLE_IDS.length);
    for (const t of TOGGLES) {
      expect(t.title.en.length).toBeGreaterThan(3);
      expect(t.title.bn.length).toBeGreaterThan(3);
      expect(t.why.en.length).toBeGreaterThan(20);
      expect(t.why.bn.length).toBeGreaterThan(10);
      if (t.caution) expect(t.caution.bn.length).toBeGreaterThan(10);
    }
  });
});

describe('each switch writes its own rule', () => {
  const expectations: Array<[ToggleId, RegExp[], Partial<ResetConfig>?]> = [
    ['boxSizing', [/^\*,\n\*::before,\n\*::after \{\n {2}box-sizing: border-box;\n\}\n$/]],
    ['margins', [/^\* \{\n {2}margin: 0;\n\}\n$/]],
    ['body', [/^body \{\n {2}line-height: 1\.5;\n\}\n$/]],
    ['fullHeight', [/^body \{\n {2}min-height: 100vh;\n\}\n$/]],
    ['textSizeAdjust', [/-webkit-text-size-adjust: 100%;\n {2}text-size-adjust: 100%;/]],
    ['media', [/display: block;\n {2}max-width: 100%;/, /img,\nvideo \{\n {2}height: auto;/]],
    ['formFonts', [/input,\nbutton,\ntextarea,\nselect \{\n {2}font: inherit;/]],
    ['textWrap', [/overflow-wrap: break-word;/, /p \{\n {2}text-wrap: pretty;/, /text-wrap: balance;/]],
    ['headings', [/font-size: inherit;\n {2}font-weight: inherit;/]],
    ['tables', [/table \{\n {2}border-collapse: collapse;\n {2}border-spacing: 0;/]],
    ['links', [/^a \{\n {2}color: inherit;\n\}\n$/]],
    ['hidden', [/^\[hidden\]:not\(\[hidden="until-found" i\]\) \{\n {2}display: none !important;\n\}\n$/]],
    ['isolation', [/^#root,\n#__next \{\n {2}isolation: isolate;\n\}\n$/]],
    ['reducedMotion', [/^@media \(prefers-reduced-motion: reduce\) \{\n {2}\*,\n {2}\*::before,\n {2}\*::after \{\n {4}animation-duration: 0\.01ms !important;/, /scroll-behavior: auto !important;/]],
    ['smoothing', [/-webkit-font-smoothing: antialiased;\n {2}-moz-osx-font-smoothing: grayscale;/]]
  ];

  for (const [id, patterns, extra] of expectations) {
    it(id, () => {
      const out = css(only(id, extra ?? {}));
      for (const p of patterns) expect(out).toMatch(p);
      // and nothing else: switching it off again leaves nothing to write
      const off = buildReset({ ...only(id), [id]: false });
      expect(off.ok).toBe(false);
    });
  }

  it('covers every switch', () => {
    expect(expectations.map((e) => e[0]).sort()).toEqual([...TOGGLE_IDS].sort());
  });

  it('the line height is the one that was asked for', () => {
    expect(css(only('body', { lineHeight: '1.65' }))).toContain('line-height: 1.65;');
    expect(css(only('body', { lineHeight: ' 2 ' }))).toContain('line-height: 2;');
    expect(css(only('body', { lineHeight: '1.50' }))).toContain('line-height: 1.5;');
  });
});

describe('lists', () => {
  it('keep writes nothing', () => {
    expect(css({ ...only('boxSizing'), lists: 'keep' })).not.toMatch(/list-style/);
  });
  it('role only touches lists that say role="list"', () => {
    expect(css({ ...only('boxSizing'), lists: 'role' })).toContain("ul[role='list'],\nol[role='list'] {\n  list-style: none;\n  padding: 0;\n}");
  });
  it('all touches every list and says why that can matter for screen readers', () => {
    const r = buildReset({ ...only('boxSizing'), lists: 'all' });
    expect(r.css).toContain('ul,\nol {\n  list-style: none;\n  padding: 0;\n}');
    expect(r.problems.some((p) => p.level === 'info' && /VoiceOver/.test(p.message) && /role="list"/.test(p.message))).toBe(true);
  });
  it('a list rule alone is enough to write a file', () => {
    expect(buildReset({ ...none(), lists: 'role' }).ok).toBe(true);
  });
});

describe('comments', () => {
  it('one comment per block, above it, and none when switched off', () => {
    const withComments = buildReset({ ...PRESETS.classic, comments: true }).css;
    const without = buildReset({ ...PRESETS.classic, comments: false }).css;
    expect(without).not.toMatch(/\/\*/);
    expect(withComments).toMatch(/^\/\* /);
    const commentCount = (withComments.match(/\/\*/g) ?? []).length;
    // every block except the second text-wrap rule and the img/video height rule have their own comment; all of them have a comment
    expect(commentCount).toBeGreaterThanOrEqual(countTopLevelRules(without) - 3);
    expect(commentCount).toBeLessThanOrEqual(countTopLevelRules(without));
    // the comments never contain a way out of the comment
    for (const m of withComments.matchAll(/\/\*([\s\S]*?)\*\//g)) expect(m[1]).not.toContain('*/');
  });
});

describe('layer', () => {
  it('wraps everything, indents every line and stays balanced', () => {
    const r = buildReset({ ...PRESETS.modern, layer: true, layerName: 'reset', comments: false });
    expect(r.css.startsWith('@layer reset {\n  *,\n  *::before,\n  *::after {\n    box-sizing: border-box;\n  }\n')).toBe(true);
    expect(r.css.endsWith('\n}\n')).toBe(true);
    for (const line of r.css.trimEnd().split('\n').slice(1, -1)) expect(line === '' || line.startsWith('  ')).toBe(true);
    expect(findUnbalanced(r.css, false)).toBeNull();
    expect(countTopLevelRules(r.css)).toBe(1);
    expect(r.rules).toBe(countTopLevelRules(buildReset({ ...PRESETS.modern, comments: false }).css));
  });

  it('accepts dotted names and trims spaces', () => {
    expect(buildReset({ ...PRESETS.minimal, layer: true, layerName: ' base.reset ' }).css).toMatch(/^@layer base\.reset \{/);
    expect(layerNameProblem('a.b.c')).toBeNull();
    expect(layerNameProblem('reset-1_x')).toBeNull();
    expect(layerNameProblem('-reset')).toBeNull();
  });

  it('explains every invalid name', () => {
    expect(layerNameProblem('')).toMatch(/empty/);
    expect(layerNameProblem('   ')).toMatch(/empty/);
    expect(layerNameProblem('1reset')).toMatch(/not a valid layer name/);
    expect(layerNameProblem('my reset')).toMatch(/not a valid layer name/);
    expect(layerNameProblem('reset{}')).toMatch(/not a valid layer name/);
    expect(layerNameProblem('a;b')).toMatch(/not a valid layer name/);
    expect(layerNameProblem('reset.')).toMatch(/empty part/);
    expect(layerNameProblem('.reset')).toMatch(/empty part/);
    expect(layerNameProblem('a..b')).toMatch(/empty part/);
    expect(layerNameProblem('inherit')).toMatch(/reserved/);
    expect(layerNameProblem('base.Revert-Layer')).toMatch(/reserved/);
    expect(layerNameProblem('x'.repeat(61))).toMatch(/longer than 60/);
    expect(layerNameProblem('é')).toMatch(/not a valid layer name/);
  });

  it('refuses an invalid layer name instead of writing broken CSS', () => {
    for (const name of ['', 'a b', '}', 'x{', '1', 'a/*b']) {
      const r = buildReset({ ...PRESETS.modern, layer: true, layerName: name });
      expect(r.ok).toBe(false);
      expect(r.css).toBe('');
      expect(r.problems[0]?.level).toBe('error');
    }
  });

  it('ignores the name when the layer is off', () => {
    expect(buildReset({ ...PRESETS.minimal, layer: false, layerName: '}{' }).ok).toBe(true);
  });

  it('notes why the hidden rule still wins inside a layer', () => {
    const r = buildReset({ ...only('hidden'), layer: true });
    expect(r.problems.some((p) => /important rule beats important rules outside/.test(p.message))).toBe(true);
  });
});

describe('line height', () => {
  it('accepts plain numbers from 1 to 3 and normalises them', () => {
    expect(parseLineHeight('1.5')).toBe('1.5');
    expect(parseLineHeight('1')).toBe('1');
    expect(parseLineHeight('3')).toBe('3');
    expect(parseLineHeight('3.0')).toBe('3');
    expect(parseLineHeight(' 1.45 ')).toBe('1.45');
    expect(parseLineHeight('1.23456')).toBe('1.235');
  });
  it('rejects everything else', () => {
    for (const bad of ['', ' ', 'abc', '0', '0.9', '3.01', '4', '-1', '1,5', '1.5px', '150%', '1.5em', '.5', '1.', '1e1', 'NaN', 'Infinity', '1.5;color:red', '1.5 !important']) {
      expect(parseLineHeight(bad), JSON.stringify(bad)).toBeNull();
    }
  });
  it('is an error that explains the unit, but only when the body rule is on', () => {
    const bad = buildReset({ ...only('body'), lineHeight: '24px' });
    expect(bad.ok).toBe(false);
    expect(bad.problems[0]?.message).toMatch(/plain number between 1 and 3/);
    expect(bad.problems[0]?.message).toMatch(/scales with each element/);
    expect(buildReset({ ...PRESETS.minimal, lineHeight: '24px' }).ok).toBe(true);
  });
  it('cannot be used to inject CSS', () => {
    const r = buildReset({ ...only('body'), lineHeight: '1.5;}body{display:none' });
    expect(r.ok).toBe(false);
    expect(r.css).not.toMatch(/display:none/);
  });
});

describe('nothing selected', () => {
  it('is an error that says what to do', () => {
    const r = buildReset(none());
    expect(r.ok).toBe(false);
    expect(r.css).toBe('');
    expect(r.rules).toBe(0);
    expect(r.problems).toEqual([{ level: 'error', message: expect.stringMatching(/Nothing is switched on/) }]);
  });
});

describe('warnings and notes', () => {
  it('warns that links no longer look like links', () => {
    expect(buildReset(only('links')).problems.some((p) => p.level === 'warning' && /no longer look like links/.test(p.message))).toBe(true);
  });
  it('says the reduced-motion rule only touches CSS', () => {
    expect(buildReset(only('reducedMotion')).problems.some((p) => /does not stop animations that JavaScript runs/.test(p.message))).toBe(true);
  });
  it('says when headings keep their margins', () => {
    expect(buildReset(only('headings')).problems.some((p) => /keep their default margins/.test(p.message))).toBe(true);
    expect(buildReset({ ...only('headings'), margins: true }).problems.some((p) => /keep their default margins/.test(p.message))).toBe(false);
  });
  it('the modern preset has nothing to warn about', () => {
    expect(buildReset(PRESETS.modern).problems).toEqual([]);
  });
});

describe('minified output', () => {
  it('is one line per file and says the same thing as the readable text', async () => {
    for (const id of ['minimal', 'modern', 'classic'] as const) {
      for (const layer of [false, true]) {
        const base: ResetConfig = { ...PRESETS[id], comments: false, layer };
        const readable = buildReset(base);
        const minified = buildReset({ ...base, minify: true });
        expect(minified.ok).toBe(true);
        expect(minified.css.trimEnd()).not.toMatch(/\n/);
        expect(minified.css.length).toBeLessThan(readable.css.length);
        expect(minified.rules).toBe(readable.rules);
        expect(findUnbalanced(minified.css, false)).toBeNull();
        // an independent reading of both: Prettier parses each and prints the same style sheet
        const a = await formatCode('css', readable.css);
        const b = await formatCode('css', minified.css);
        expect(a.ok && b.ok, `${id} ${layer}`).toBe(true);
        if (a.ok && b.ok) {
          expect(a.output.length).toBeGreaterThan(50);
          // Prettier keeps the blank lines between rules that it finds in the source; they are the only difference
          const squash = (text: string): string => text.replace(/\n{2,}/g, '\n');
          expect(squash(b.output)).toBe(squash(a.output));
        }
      }
    }
  });

  it('drops comments entirely', () => {
    const r = buildReset({ ...PRESETS.modern, comments: true, minify: true });
    expect(r.css).not.toMatch(/\/\*/);
    expect(r.readable).toMatch(/\/\*/);
  });

  it('is as small as it can be without changing the meaning', () => {
    const min = buildReset({ ...PRESETS.modern, comments: false, minify: true }).css;
    expect(min).toBe(
      "*,*::before,*::after{box-sizing:border-box}*{margin:0}ul[role='list'],ol[role='list']{list-style:none;padding:0}html{-webkit-text-size-adjust:100%;text-size-adjust:100%}body{line-height:1.5}img,picture,video,canvas,svg{display:block;max-width:100%}img,video{height:auto}input,button,textarea,select{font:inherit}p,h1,h2,h3,h4,h5,h6{overflow-wrap:break-word}p{text-wrap:pretty}h1,h2,h3,h4,h5,h6{text-wrap:balance}[hidden]:not([hidden=\"until-found\" i]){display:none!important}\n"
    );
  });

  it('keeps the space the attribute selector needs, and the one inside @media', () => {
    const min = buildReset({ ...only('hidden'), minify: true }).css;
    expect(min).toContain('"until-found" i]');
    const motion = buildReset({ ...only('reducedMotion'), minify: true }).css;
    expect(motion).toBe('@media (prefers-reduced-motion:reduce){*,*::before,*::after{animation-duration:0.01ms!important;animation-iteration-count:1!important;transition-duration:0.01ms!important;scroll-behavior:auto!important}}\n');
  });

  it('the layer name and its brace stay apart', () => {
    expect(buildReset({ ...only('margins'), layer: true, layerName: 'reset', minify: true }).css).toBe('@layer reset{*{margin:0}}\n');
  });
});

describe('compactCss', () => {
  it('drops comments and white space', () => {
    expect(compactCss('/* a */ a , b {\n  color : red ;\n  margin:0 auto;\n}\n')).toBe('a,b{color :red;margin:0 auto}');
  });
  it('copies strings exactly, including braces, semicolons, comment marks and escaped quotes', () => {
    expect(compactCss('a::after { content: "a  {;}  /* x */ \\" b" ; }')).toBe('a::after{content:"a  {;}  /* x */ \\" b"}');
    expect(compactCss("a { content: 'x  y' }")).toBe("a{content:'x  y'}");
  });
  it('keeps the spaces that separate values and selectors', () => {
    expect(compactCss('a b > c { margin: 1px  2px  3px 4px; width: calc(1px + 2px) }')).toBe('a b > c{margin:1px 2px 3px 4px;width:calc(1px + 2px)}');
    expect(compactCss('.a .b{x:y}')).toBe('.a .b{x:y}');
  });
  it('does not remove the space before a colon in a selector', () => {
    expect(compactCss('a :hover { x: y }')).toBe('a :hover{x:y}');
  });
  it('removes the space before !important and only the last semicolon', () => {
    expect(compactCss('a { x: y !important; z: w !important; }')).toBe('a{x:y!important;z:w!important}');
  });
  it('handles an unterminated comment and an unterminated string without hanging', () => {
    expect(compactCss('a{x:y}/* never closed')).toBe('a{x:y}');
    expect(compactCss('a{content:"never closed')).toBe('a{content:"never closed');
  });
});

describe('every output is valid CSS', () => {
  it('parses with Prettier for all switch combinations of one list mode', async () => {
    // a sample of combinations: every switch alone, every pair, and the three presets with every output option
    const configs: ResetConfig[] = [];
    for (const id of TOGGLE_IDS) configs.push(only(id));
    for (let i = 0; i < TOGGLE_IDS.length; i++) for (let j = i + 1; j < TOGGLE_IDS.length; j++) configs.push({ ...only(TOGGLE_IDS[i] as ToggleId), [TOGGLE_IDS[j] as ToggleId]: true });
    for (const id of Object.keys(PRESETS) as Array<keyof typeof PRESETS>) for (const layer of [false, true]) for (const comments of [false, true]) for (const minify of [false, true]) configs.push({ ...PRESETS[id], layer, comments, minify });
    expect(configs.length).toBeGreaterThan(130);
    for (const c of configs) {
      const r = buildReset(c);
      expect(r.ok).toBe(true);
      expect(findUnbalanced(r.css, false)).toBeNull();
      const f = await formatCode('css', r.css);
      expect(f.ok, JSON.stringify(c)).toBe(true);
      expect(r.css.endsWith('\n')).toBe(true);
      expect(r.css).not.toMatch(/\r/);
    }
  });

  it('every one of the 2^15 switch combinations is balanced and counts its own rules', () => {
    for (let mask = 1; mask < 1 << TOGGLE_IDS.length; mask++) {
      const c: ResetConfig = { ...none(), lists: mask % 3 === 0 ? 'role' : mask % 3 === 1 ? 'all' : 'keep' };
      TOGGLE_IDS.forEach((id, i) => {
        c[id] = (mask & (1 << i)) !== 0;
      });
      const r = buildReset(c);
      expect(r.ok).toBe(true);
      expect(findUnbalanced(r.css, false)).toBeNull();
      expect(r.rules).toBe(countTopLevelRules(r.css));
    }
  });
});

describe('countTopLevelRules', () => {
  it('counts blocks, not braces, and skips comments and strings', () => {
    expect(countTopLevelRules('a{b:c}d{e:f}')).toBe(2);
    expect(countTopLevelRules('@media (x){a{b:c}d{e:f}}')).toBe(1);
    expect(countTopLevelRules('/* { */ a{content:"}{"}')).toBe(1);
    expect(countTopLevelRules("a{content:'\\'{'}")).toBe(1);
    expect(countTopLevelRules('')).toBe(0);
  });
});
