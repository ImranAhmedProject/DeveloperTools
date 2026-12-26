import { spawn, spawnSync, type ChildProcess } from 'node:child_process';
import { chmodSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import http from 'node:http';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { createContext, runInContext, runInNewContext } from 'node:vm';
import ts from 'typescript';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { buildJs, cliNameProblem, DEFAULT_JS, DEFAULT_STYLE, fieldProblems, formatJs, KINDS, markupForSelector, selectorProblem, tagProblem, wholeNumberProblem, type JsConfig, type JsStyle } from './js-boilerplate';

const cfg = (patch: Partial<JsConfig> = {}): JsConfig => ({ ...DEFAULT_JS, ...patch });
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

const STYLES: JsStyle[] = [
  DEFAULT_STYLE,
  { semi: false, quotes: 'single', indent: 'tab' },
  { semi: true, quotes: 'single', indent: '4' },
  { semi: false, quotes: 'double', indent: '2' }
];

/** Every kind, with both module systems where the person gets to choose. */
const COMBOS: JsConfig[] = KINDS.flatMap((k) => (k.usesModule ? (['esm', 'cjs'] as const) : (['esm'] as const)).map((module) => cfg({ kind: k.kind, module })));

async function generate(config: JsConfig, style: JsStyle = DEFAULT_STYLE) {
  const built = buildJs(config);
  if (!built.ok) throw new Error(`build failed: ${built.problems.map((p) => p.message).join(' ')}`);
  const formatted = await formatJs(built.source, style);
  if (!formatted.ok) throw new Error(`format failed for ${config.kind}/${config.module}: ${formatted.message}`);
  return { ...built, code: formatted.code };
}

let work = '';
beforeAll(() => {
  work = mkdtempSync(path.join(tmpdir(), 'jsbp-'));
});
afterAll(() => {
  rmSync(work, { recursive: true, force: true });
});

let counter = 0;
/** Writes a file into a fresh folder; ES module files get a package.json that says so, like a real project would have. */
function place(fileName: string, code: string, esm: boolean): string {
  const dir = path.join(work, `case-${counter++}`);
  mkdirSync(dir, { recursive: true });
  if (esm) writeFileSync(path.join(dir, 'package.json'), '{"type":"module"}');
  const file = path.join(dir, fileName);
  writeFileSync(file, code);
  return file;
}

/**
 * Loads a generated file that only exports things (no imports) so that its behaviour can be tested in this process. A CommonJS file is
 * required as it is. An ES module file is rewritten to the equivalent module.exports line first, because vite-node cannot import() a
 * file in a temporary folder; that the ES module version really loads through import() is tested separately, in a child process.
 */
function loadExports(g: { fileName: string; code: string }, esm: boolean): Record<string, unknown> {
  if (!esm) {
    const file = place(g.fileName, g.code, false);
    return createRequire(file)(file) as Record<string, unknown>;
  }
  const rewritten = g.code.replace(/^export \{([^}]*)\};?$/m, 'module.exports = {$1};');
  expect(rewritten, 'the export line was found').not.toBe(g.code);
  const file = place('as-commonjs.cjs', rewritten, false);
  return createRequire(file)(file) as Record<string, unknown>;
}

function run(file: string, args: string[] = [], env: Record<string, string> = {}) {
  const r = spawnSync(process.execPath, [file, ...args], { encoding: 'utf8', env: { ...process.env, ...env }, timeout: 20_000 });
  return { code: r.status, out: r.stdout, err: r.stderr };
}

/* ------------------------------------------------------------------------------------------------ validation */

describe('validation', () => {
  it('accepts good custom element names and says what is wrong with bad ones', () => {
    for (const ok of ['click-counter', 'x-1', 'my-element-2', 'a-b', 'a1-b2-c3']) expect(tagProblem(ok), ok).toBeNull();
    expect(tagProblem('')).toMatch(/Enter a name/);
    expect(tagProblem('Click-Counter')).toMatch(/lower case/);
    expect(tagProblem('counter')).toMatch(/needs a hyphen/);
    expect(tagProblem('1-x')).toMatch(/start with a letter/);
    expect(tagProblem('click_counter')).toMatch(/needs a hyphen/);
    expect(tagProblem('x--y')).toMatch(/single hyphens/);
    expect(tagProblem('x-')).toMatch(/single hyphens/);
    expect(tagProblem('-x-y')).toMatch(/start with a letter/);
    expect(tagProblem('x-y z')).toMatch(/single hyphens/);
    expect(tagProblem('x-y"><script>')).toMatch(/single hyphens/);
    for (const reserved of ['annotation-xml', 'color-profile', 'font-face', 'font-face-src', 'font-face-uri', 'font-face-format', 'font-face-name', 'missing-glyph']) expect(tagProblem(reserved), reserved).toMatch(/keeps for itself/);
    expect(tagProblem(`a-${'b'.repeat(60)}`)).toMatch(/60 characters/);
  });

  it('checks selectors, command names and numbers', () => {
    expect(selectorProblem('#app')).toBeNull();
    expect(selectorProblem('[data-x="y"] > .z')).toBeNull();
    expect(selectorProblem('')).toMatch(/Enter a CSS selector/);
    expect(selectorProblem('   ')).toMatch(/Enter a CSS selector/);
    expect(selectorProblem('a'.repeat(101))).toMatch(/100 characters/);
    expect(selectorProblem('a\nb')).toMatch(/control characters/);
    expect(selectorProblem('a\u2028b')).toMatch(/control characters/);

    for (const ok of ['greet', 'my-tool', 'a1-b2']) expect(cliNameProblem(ok), ok).toBeNull();
    for (const bad of ['', 'Greet', 'my_tool', '1tool', 'my--tool', 'tool-', 'my tool', 'x'.repeat(41), '$(rm -rf)', '"; process.exit(1); "']) expect(cliNameProblem(bad), bad).not.toBeNull();

    expect(wholeNumberProblem('The port', '8080', 0, 65535)).toBeNull();
    expect(wholeNumberProblem('The port', ' 0 ', 0, 65535)).toBeNull();
    for (const bad of ['', 'abc', '-1', '1.5', '1e3', '65536', '99999999', '0x10']) expect(wholeNumberProblem('The port', bad, 0, 65535), bad).toMatch(/The port must be a whole number from 0 to 65,535\./);
  });

  it('refuses a build with a bad value and says why, without writing any code', () => {
    const cases: Array<[Partial<JsConfig>, RegExp]> = [
      [{ kind: 'dom-script', selector: '' }, /Enter a CSS selector/],
      [{ kind: 'custom-element', tag: 'counter' }, /needs a hyphen/],
      [{ kind: 'fetch-json', timeoutMs: '5' }, /time limit must be a whole number from 100 to 120,000/],
      [{ kind: 'fetch-json', retries: '9' }, /retries must be a whole number from 0 to 5/],
      [{ kind: 'node-cli', cliName: 'My Tool' }, /lower-case letters/],
      [{ kind: 'node-http-server', port: '70000' }, /port must be a whole number from 0 to 65,535/]
    ];
    for (const [patch, expected] of cases) {
      const b = buildJs(cfg(patch));
      expect(b.ok).toBe(false);
      expect(b.source).toBe('');
      expect(b.problems.some((p) => p.level === 'error' && expected.test(p.message)), JSON.stringify(patch)).toBe(true);
    }
  });

  it('names the field each problem belongs to, and only for the fields the chosen template uses', () => {
    expect(fieldProblems(cfg({}))).toEqual({});
    expect(Object.keys(fieldProblems(cfg({ kind: 'dom-script', selector: '' })))).toEqual(['selector']);
    expect(Object.keys(fieldProblems(cfg({ kind: 'custom-element', tag: 'x' })))).toEqual(['tag']);
    expect(Object.keys(fieldProblems(cfg({ kind: 'fetch-json', timeoutMs: '', retries: 'x' })))).toEqual(['timeoutMs', 'retries']);
    expect(Object.keys(fieldProblems(cfg({ kind: 'node-cli', cliName: '' })))).toEqual(['cliName']);
    expect(Object.keys(fieldProblems(cfg({ kind: 'node-http-server', port: '-1' })))).toEqual(['port']);
    // A bad value in a field the template does not use is not a problem: the field is not on screen and not in the file.
    expect(fieldProblems(cfg({ kind: 'debounce-throttle', selector: '', tag: 'x', port: 'x', cliName: '' }))).toEqual({});
    expect(fieldProblems(cfg({ kind: 'node-test', selector: '', tag: 'x', port: 'x', cliName: '' }))).toEqual({});
    // The messages are the same ones buildJs reports.
    const config = cfg({ kind: 'fetch-json', timeoutMs: '1', retries: '99' });
    expect(buildJs(config).problems.filter((p) => p.level === 'error').map((p) => p.message)).toEqual(Object.values(fieldProblems(config)));
  });

  it('uses the browser’s own selector check when it is given one', () => {
    const b = buildJs(cfg({ selector: 'div[' }), { selectorIsValid: () => false });
    expect(b.ok).toBe(false);
    expect(b.problems[0]?.message).toMatch(/“div\[” is not a valid CSS selector/);
    expect(buildJs(cfg({ selector: '#a' }), { selectorIsValid: () => true }).ok).toBe(true);
  });

  it('warns about listening on every network interface', () => {
    const b = buildJs(cfg({ kind: 'node-http-server', host: 'all' }));
    expect(b.ok).toBe(true);
    expect(b.problems.some((p) => p.level === 'warning' && /all network interfaces/.test(p.message))).toBe(true);
    expect(buildJs(cfg({ kind: 'node-http-server', host: 'local' })).problems.some((p) => p.level === 'warning')).toBe(false);
  });

  it('writes the markup that goes with a selector, and never repeats an odd selector in HTML', () => {
    expect(markupForSelector('#app')).toBe('<div id="app"></div>');
    expect(markupForSelector('.card')).toBe('<div class="card"></div>');
    expect(markupForSelector('main')).toBe('<main></main>');
    expect(markupForSelector('[data-x]')).toBe('<!-- an element that matches your selector -->');
    expect(markupForSelector('#a"><script>alert(1)</script>')).toBe('<!-- an element that matches your selector -->');
    expect(markupForSelector('div > p')).toBe('<!-- an element that matches your selector -->');
  });
});

/* ------------------------------------------------------------------------------------------------ shape of the output */

describe('file names and usage', () => {
  it('names each file for what it is and for the module system', () => {
    const name = (patch: Partial<JsConfig>) => buildJs(cfg(patch)).fileName;
    expect(name({ kind: 'dom-script' })).toBe('app.js');
    expect(name({ kind: 'custom-element', tag: 'my-widget' })).toBe('my-widget.js');
    expect(name({ kind: 'fetch-json', module: 'esm' })).toBe('fetch-json.js');
    expect(name({ kind: 'fetch-json', module: 'cjs' })).toBe('fetch-json.cjs');
    expect(name({ kind: 'debounce-throttle', module: 'esm' })).toBe('timing.js');
    expect(name({ kind: 'node-cli', module: 'esm', cliName: 'tool' })).toBe('tool.mjs');
    expect(name({ kind: 'node-cli', module: 'cjs', cliName: 'tool' })).toBe('tool.cjs');
    expect(name({ kind: 'node-http-server', module: 'esm' })).toBe('server.mjs');
    expect(name({ kind: 'node-test', module: 'cjs' })).toBe('example.test.cjs');
  });

  it('tells how to use the file, with the right file name in it', () => {
    expect(buildJs(cfg({ kind: 'dom-script', selector: '#root' })).usage).toBe('<div id="root"></div>\n<script src="app.js" defer></script>');
    expect(buildJs(cfg({ kind: 'custom-element', tag: 'my-widget' })).usage).toBe('<my-widget start="3"></my-widget>\n<script src="my-widget.js" defer></script>');
    expect(buildJs(cfg({ kind: 'fetch-json', module: 'esm' })).usage).toMatch(/^import \{ fetchJson, HttpError \} from "\.\/fetch-json\.js";/);
    expect(buildJs(cfg({ kind: 'fetch-json', module: 'cjs' })).usage).toMatch(/^const \{ fetchJson, HttpError \} = require\("\.\/fetch-json\.cjs"\);/);
    expect(buildJs(cfg({ kind: 'node-cli', cliName: 'tool', shebang: true })).usage).toContain('chmod +x tool.mjs');
    expect(buildJs(cfg({ kind: 'node-cli', cliName: 'tool', shebang: false })).usage).not.toContain('chmod');
    expect(buildJs(cfg({ kind: 'node-http-server', port: '4000', host: 'local' })).usage).toContain('curl http://127.0.0.1:4000/health');
    expect(buildJs(cfg({ kind: 'node-http-server', port: '4000', host: 'all' })).usage).toContain('curl http://localhost:4000/health');
    // Port 0 means "any free port", so the curl line must not claim a port that does not exist.
    const anyPort = buildJs(cfg({ kind: 'node-http-server', port: '0' })).usage;
    expect(anyPort).not.toMatch(/:0\//);
    expect(anyPort).toContain('curl http://127.0.0.1:PORT/health');
    expect(anyPort).toContain('Listening on');
    expect(buildJs(cfg({ kind: 'node-test', module: 'cjs' })).usage).toContain('node --test example.test.cjs');
    expect(buildJs(cfg({ kind: 'dom-script' })).usageLanguage).toBe('html');
    expect(buildJs(cfg({ kind: 'node-cli' })).usageLanguage).toBe('bash');
    expect(buildJs(cfg({ kind: 'debounce-throttle' })).usageLanguage).toBe('javascript');
  });

  it('puts the #! line first, then ts-check, then "use strict", and only where they apply', async () => {
    const cli = await generate(cfg({ kind: 'node-cli', module: 'cjs', shebang: true, tsCheck: true, strict: true }));
    expect(cli.code.split('\n').slice(0, 5)).toEqual(['#!/usr/bin/env node', '// @ts-check', '"use strict";', '', 'const { parseArgs } = require("node:util");']);

    const noShebang = await generate(cfg({ kind: 'node-cli', module: 'cjs', shebang: false, tsCheck: false, strict: true }));
    expect(noShebang.code.startsWith('"use strict";\n')).toBe(true);

    const esm = await generate(cfg({ kind: 'node-cli', module: 'esm', shebang: true, strict: true }));
    expect(esm.code).not.toMatch(/use strict/);
    expect(esm.code.split('\n')[0]).toBe('#!/usr/bin/env node');
    expect(esm.code).toMatch(/^import \{ parseArgs \} from "node:util";$/m);
    expect(esm.code).not.toMatch(/require\(/);

    const noStrict = await generate(cfg({ kind: 'dom-script', strict: false }));
    expect(noStrict.code).not.toMatch(/use strict/);
    const withStrict = await generate(cfg({ kind: 'dom-script', strict: true }));
    expect(withStrict.code.startsWith('"use strict";\n')).toBe(true);

    for (const c of COMBOS.filter((x) => x.module === 'cjs')) {
      const g = await generate(c);
      expect(g.code, c.kind).not.toMatch(/^import /m);
      expect(g.code, c.kind).toMatch(/require\(|module\.exports/);
    }
    for (const c of COMBOS.filter((x) => x.module === 'esm' && KINDS.find((k) => k.kind === x.kind)?.usesModule)) {
      const g = await generate(c);
      expect(g.code, c.kind).not.toMatch(/require\(|module\.exports/);
    }
  });

  it('keeps the explanations when comments are on and drops them when they are off, but keeps the types a ts-check file needs', async () => {
    for (const c of COMBOS) {
      const bare = await generate({ ...c, comments: false, tsCheck: false });
      expect(bare.code, c.kind).not.toMatch(/\/\*\*/);
      expect(bare.code, c.kind).not.toMatch(/^\s*\/\/(?! @ts-check)/m);
      const typed = await generate({ ...c, comments: false, tsCheck: true });
      expect(typed.code, c.kind).toContain('// @ts-check');
      if (c.kind !== 'dom-script') expect(typed.code, c.kind).toMatch(/@param|@type|@returns/);
      expect(typed.code.length, c.kind).toBeGreaterThan(bare.code.length);
      const full = await generate({ ...c, comments: true, tsCheck: false });
      expect(full.code, c.kind).toMatch(/\/\*\*/);
      expect(full.code.length, c.kind).toBeGreaterThan(typed.code.length - 30);
    }
  });
});

/* ------------------------------------------------------------------------------------------------ style */

describe('quotes, semicolons and indentation', () => {
  it('formats every template in every style, and the result is already formatted', async () => {
    for (const c of COMBOS) {
      for (const style of STYLES) {
        const g = await generate(c, style);
        const again = await formatJs(g.code, style);
        expect(again.ok && again.code, `${c.kind}/${c.module} ${JSON.stringify(style)}`).toBe(g.code);
        expect(g.code.endsWith('\n') && !g.code.endsWith('\n\n')).toBe(true);
      }
    }
  }, 60_000);

  it('applies the chosen style', async () => {
    for (const c of COMBOS) {
      const semi = await generate(c, { semi: true, quotes: 'double', indent: '2' });
      const bare = await generate(c, { semi: false, quotes: 'single', indent: 'tab' });
      const four = await generate(c, { semi: true, quotes: 'double', indent: '4' });

      const code = (text: string) => text.split('\n').filter((l) => !/^\s*(\/\/|\/?\*)/.test(l));
      expect(code(semi.code).some((l) => l.endsWith(';')), c.kind).toBe(true);
      expect(code(bare.code).filter((l) => l.endsWith(';')), `${c.kind} should have no line ending in a semicolon`).toEqual([]);

      // No string literal in double quotes in the single-quote file, unless it holds a single quote itself.
      const strings = [...bare.code.matchAll(/"((?:[^"\\\n]|\\.)*)"/g)].filter((m) => !/^\s*\*|\/\//.test(bare.code.slice(bare.code.lastIndexOf('\n', m.index) + 1, m.index)));
      for (const m of strings) expect(m[1], `${c.kind}: "${m[1]}"`).toContain("'");

      expect(code(bare.code).some((l) => l.startsWith('\t')), c.kind).toBe(true);
      expect(code(bare.code).some((l) => /^ {2}\S/.test(l)), `${c.kind} tab file has two-space indents`).toBe(false);
      expect(code(four.code).some((l) => /^ {4}\S/.test(l)), c.kind).toBe(true);
      expect(code(four.code).some((l) => /^ {2}\S/.test(l) || /^ {6}\S/.test(l)), `${c.kind} four-space file has other indents`).toBe(false);
    }
  }, 60_000);

  it('protects the lines that would be misread without semicolons', async () => {
    const g = await generate(cfg({ kind: 'dom-script', strict: true }), { semi: false, quotes: 'double', indent: '2' });
    // "use strict" is followed by a line that starts with "(": Prettier puts a semicolon in front of it.
    expect(g.code).toMatch(/\n;\(\(\) => \{/);
  });
});

/* ------------------------------------------------------------------------------------------------ syntax and types, by Node and by TypeScript */

describe('the files are valid for the runtime they target', () => {
  it('passes node --check in every combination of the switches', async () => {
    let n = 0;
    for (const c of COMBOS) {
      for (const comments of [true, false]) {
        for (const tsCheck of [true, false]) {
          for (const strict of [true, false]) {
            for (const style of [STYLES[0] as JsStyle, STYLES[1] as JsStyle]) {
              const config = { ...c, comments, tsCheck, strict };
              const g = await generate(config, style);
              const file = place(g.fileName, g.code, config.module === 'esm' && g.fileName.endsWith('.js'));
              const r = spawnSync(process.execPath, ['--check', file], { encoding: 'utf8' });
              expect(r.status, `${c.kind}/${c.module} comments=${comments} ts=${tsCheck} strict=${strict}\n${r.stderr}`).toBe(0);
              n += 1;
            }
          }
        }
      }
    }
    expect(n).toBe(COMBOS.length * 16);
  }, 240_000);

  it('has no type errors under checkJs when ts-check is on', async () => {
    const root = path.join(process.cwd(), 'node_modules', '.cache');
    mkdirSync(root, { recursive: true });
    const dir = mkdtempSync(path.join(root, 'jsbp-types-'));
    try {
      mkdirSync(path.join(dir, 'esm'));
      mkdirSync(path.join(dir, 'cjs'));
      mkdirSync(path.join(dir, 'script'));
      writeFileSync(path.join(dir, 'esm', 'package.json'), '{"type":"module"}');
      const files: string[] = [];
      let i = 0;
      for (const c of COMBOS) {
        for (const comments of [true, false]) {
          const g = await generate({ ...c, comments, tsCheck: true, shebang: true });
          const info = KINDS.find((k) => k.kind === c.kind);
          const folder = !info?.usesModule ? 'script' : c.module === 'cjs' ? 'cjs' : 'esm';
          // Classic scripts get an empty export so that each one is checked in its own scope.
          const code = folder === 'script' ? `${g.code}\nexport {};\n` : g.code;
          const file = path.join(dir, folder, `${i++}-${g.fileName}`);
          writeFileSync(file, code);
          files.push(file);
        }
      }
      const options: ts.CompilerOptions = {
        allowJs: true,
        checkJs: true,
        noEmit: true,
        strict: true,
        target: ts.ScriptTarget.ES2022,
        module: ts.ModuleKind.NodeNext,
        moduleResolution: ts.ModuleResolutionKind.NodeNext,
        lib: ['lib.es2023.d.ts', 'lib.dom.d.ts', 'lib.dom.iterable.d.ts'],
        types: ['node'],
        skipLibCheck: true
      };
      const program = ts.createProgram(files, options);
      const diagnostics = ts.getPreEmitDiagnostics(program).map((d) => {
        const where = d.file && d.start !== undefined ? `${path.basename(d.file.fileName)}:${d.file.getLineAndCharacterOfPosition(d.start).line + 1}` : 'global';
        return `${where} TS${d.code} ${ts.flattenDiagnosticMessageText(d.messageText, '\n')}`;
      });
      expect(diagnostics).toEqual([]);
      expect(files.length).toBe(COMBOS.length * 2);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  }, 120_000);
});

/* ------------------------------------------------------------------------------------------------ browser templates, run with a stand-in document */

describe('browser script', () => {
  it('looks up the selector it was given, exactly as typed, whatever characters it holds', async () => {
    for (const selector of ['#app', '"); process.exit(1); //', "a'b\\c", '[data-x="1"] > .y', '${alert(1)}', '`x`', 'é.日本', '</script><script>x']) {
      const g = await generate(cfg({ kind: 'dom-script', selector }));
      let asked: string | undefined;
      let warned = '';
      const sandbox = {
        document: { readyState: 'complete', querySelector: (s: string) => ((asked = s), null), addEventListener() {} },
        console: { warn: (m: string) => (warned = m) },
        process: { exit: () => { throw new Error('the selector reached the code'); } }
      };
      runInNewContext(g.code, sandbox);
      expect(asked, selector).toBe(selector);
      expect(warned).toContain(selector);
    }
  });

  it('waits for the page when it is still loading, and starts at once when it is not', async () => {
    const g = await generate(cfg({ kind: 'dom-script' }));
    const events: string[] = [];
    let ready: (() => void) | undefined;
    const sandbox = {
      document: {
        readyState: 'loading',
        querySelector: () => (events.push('lookup'), null),
        addEventListener: (type: string, fn: () => void, opts: { once?: boolean }) => (events.push(`listen ${type} once=${opts.once}`), (ready = fn))
      },
      console: { warn() {} }
    };
    runInNewContext(g.code, sandbox);
    expect(events).toEqual(['listen DOMContentLoaded once=true']);
    ready?.();
    expect(events).toEqual(['listen DOMContentLoaded once=true', 'lookup']);

    const now: string[] = [];
    runInNewContext(g.code, { document: { readyState: 'interactive', querySelector: () => (now.push('lookup'), null), addEventListener: () => now.push('listen') }, console: { warn() {} } });
    expect(now).toEqual(['lookup']);
  });

  it('builds a working click counter in a minimal DOM', async () => {
    const g = await generate(cfg({ kind: 'dom-script' }));
    const listeners: Record<string, () => void> = {};
    const button = { type: '', textContent: '', addEventListener: (t: string, f: () => void) => (listeners[t] = f) };
    const appended: unknown[] = [];
    const root = { append: (x: unknown) => appended.push(x) };
    runInNewContext(g.code, { document: { readyState: 'complete', createElement: () => button, querySelector: () => root, addEventListener() {} }, console: { warn() {} } });
    expect(appended).toEqual([button]);
    expect(button.type).toBe('button');
    expect(button.textContent).toBe('Clicks: 0');
    listeners['click']?.();
    listeners['click']?.();
    expect(button.textContent).toBe('Clicks: 2');
  });
});

describe('custom element', () => {
  it('derives the class name from the tag and registers the tag exactly once', async () => {
    const g = await generate(cfg({ kind: 'custom-element', tag: 'web-socket' }));
    expect(g.code).toContain('class WebSocketElement extends HTMLElement');
    expect(g.code).toContain('customElements.define("web-socket", WebSocketElement)');
    expect(g.code).toContain('customElements.get("web-socket")');
    // The class is called …Element so that it can never shadow a built-in such as WebSocket.
    expect(g.code).not.toMatch(/class WebSocket extends/);
  });

  it('registers the tag once, and loading the very same script a second time does not throw', async () => {
    const g = await generate(cfg({ kind: 'custom-element', tag: 'my-box' }));
    const defined: string[] = [];
    const registry = new Map<string, unknown>();
    class FakeElement {
      attachShadow() {
        return { append() {} };
      }
      dispatchEvent() {
        return true;
      }
    }
    const document = { createElement: () => ({ addEventListener() {}, type: '', textContent: '' }) };
    const customElements = { get: (n: string) => registry.get(n), define: (n: string, c: unknown) => (defined.push(n), registry.set(n, c)) };
    // One global object for both runs, as in a page that includes the script twice (a duplicate tag, a hot reload). A classic script's
    // top-level class would be a global binding, and the second run would fail with "already declared".
    const page = createContext({ HTMLElement: FakeElement, document, customElements, CustomEvent: class {} });
    runInContext(g.code, page);
    expect(defined).toEqual(['my-box']);
    expect(() => runInContext(g.code, page)).not.toThrow();
    expect(defined).toEqual(['my-box']);
    // Nothing but the registration is left behind in the page's global scope.
    expect(Object.keys(page).sort()).toEqual(['CustomEvent', 'HTMLElement', 'customElements', 'document']);
    expect(runInContext('typeof MyBoxElement', page)).toBe('undefined');
  });
});

/* ------------------------------------------------------------------------------------------------ debounce and throttle */

describe('debounce and throttle', () => {
  async function load(system: 'esm' | 'cjs') {
    const g = await generate(cfg({ kind: 'debounce-throttle', module: system }));
    const m = loadExports(g, system === 'esm');
    expect(Object.keys(m).sort()).toEqual(['debounce', 'throttle']);
    return m as { debounce: (fn: (...a: number[]) => void, wait: number) => ((...a: number[]) => void) & { cancel(): void; flush(): void }; throttle: (fn: (...a: number[]) => void, wait: number) => ((...a: number[]) => void) & { cancel(): void } };
  }

  for (const system of ['esm', 'cjs'] as const) {
    it(`debounce calls once, after the quiet time, with the latest arguments (${system})`, async () => {
      const { debounce } = await load(system);
      const calls: number[][] = [];
      const d = debounce((...a) => calls.push(a), 60);
      d(1);
      d(2);
      await sleep(30);
      d(3);
      await sleep(30);
      expect(calls, 'still inside the quiet time').toEqual([]);
      await sleep(80);
      expect(calls).toEqual([[3]]);

      d(4);
      d.cancel();
      await sleep(100);
      expect(calls, 'cancel forgets the pending call').toEqual([[3]]);

      d(5);
      d.flush();
      expect(calls, 'flush runs it now').toEqual([[3], [5]]);
      await sleep(100);
      expect(calls.length, 'and it does not run again').toBe(2);
      d.flush();
      expect(calls.length, 'flush with nothing pending does nothing').toBe(2);
    }, 10_000);

    it(`throttle runs the first call at once, folds the rest into one last call, and keeps calls a wait apart (${system})`, async () => {
      const { throttle } = await load(system);
      const calls: Array<{ args: number[]; at: number }> = [];
      const t0 = Date.now();
      const t = throttle((...args) => calls.push({ args, at: Date.now() - t0 }), 80);
      t(1);
      t(2);
      t(3);
      expect(calls.map((c) => c.args), 'the first call is immediate').toEqual([[1]]);
      await sleep(40);
      expect(calls.length).toBe(1);
      await sleep(80);
      expect(calls.map((c) => c.args), 'one trailing call with the latest arguments').toEqual([[1], [3]]);

      t(4);
      expect(calls.length, 'a call right after the trailing one has to wait').toBe(2);
      await sleep(150);
      expect(calls.map((c) => c.args)).toEqual([[1], [3], [4]]);
      const gaps = calls.slice(1).map((c, i) => c.at - (calls[i]?.at ?? 0));
      for (const gap of gaps) expect(gap, `gaps ${gaps.join(', ')}`).toBeGreaterThanOrEqual(70);

      await sleep(120);
      t(5);
      expect(calls.at(-1)?.args, 'after a quiet time the next call is immediate again').toEqual([5]);
      t(6);
      t(7);
      t.cancel();
      await sleep(150);
      expect(calls.at(-1)?.args, 'cancel drops the trailing call').toEqual([5]);
      t(8);
      expect(calls.at(-1)?.args, 'and the function works again afterwards').toEqual([8]);
    }, 10_000);
  }
});

describe('ES module files', () => {
  it('load through a real import() and export exactly what the usage example imports', async () => {
    for (const [kind, names] of [['fetch-json', ['HttpError', 'fetchJson']], ['debounce-throttle', ['debounce', 'throttle']]] as const) {
      const g = await generate(cfg({ kind, module: 'esm' }));
      const file = place(g.fileName, g.code, true);
      const r = spawnSync(process.execPath, ['--input-type=module', '-e', 'const m = await import(process.argv[1]); console.log(Object.keys(m).sort().join(","));', pathToFileURL(file).href], { encoding: 'utf8' });
      expect(r.stderr, kind).toBe('');
      expect(r.stdout.trim(), kind).toBe(names.join(','));
      for (const name of names) expect(g.usage, `${kind} usage imports ${name}`).toMatch(new RegExp(`\\b${name}\\b`));
    }
  });
});

/* ------------------------------------------------------------------------------------------------ fetch helper, against a real local server */

describe('fetch helper', () => {
  let server: http.Server;
  let base = '';
  let flaky = 0;
  const attempts: Record<string, number> = {};
  const seen: Array<{ method: string; url: string; body: string; headers: http.IncomingHttpHeaders }> = [];

  beforeAll(async () => {
    server = http.createServer((req, res) => {
      const chunks: Buffer[] = [];
      req.on('data', (c: Buffer) => chunks.push(c));
      req.on('end', () => {
        const url = req.url ?? '/';
        seen.push({ method: req.method ?? '', url, body: Buffer.concat(chunks).toString('utf8'), headers: req.headers });
        attempts[url] = (attempts[url] ?? 0) + 1;
        const send = (status: number, body: string, type = 'application/json') => {
          res.writeHead(status, { 'Content-Type': type });
          res.end(body);
        };
        if (url === '/ok') return send(200, '{"a":1,"list":[1,2]}');
        if (url === '/empty') return send(204, '');
        if (url === '/missing') return send(404, '{"error":"nope"}');
        if (url === '/html500') return send(500, '<h1>boom</h1>', 'text/html');
        if (url === '/flaky') {
          flaky += 1;
          return flaky <= 2 ? send(503, '{"error":"busy"}') : send(200, '{"recovered":true}');
        }
        if (url === '/slow') return void setTimeout(() => send(200, '{"late":true}'), 1000);
        if (url === '/badjson') return send(200, 'this is not json', 'text/plain');
        if (url === '/echo') return send(200, JSON.stringify({ method: req.method, body: Buffer.concat(chunks).toString('utf8') }));
        send(404, '{}');
      });
    });
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    const address = server.address();
    base = typeof address === 'object' && address ? `http://127.0.0.1:${address.port}` : '';
  });
  afterAll(async () => {
    server.closeAllConnections();
    await new Promise<void>((resolve) => server.close(() => resolve()));
  });

  type FetchJson = (url: string, options?: RequestInit & { timeout?: number; retries?: number }) => Promise<unknown>;
  async function load(system: 'esm' | 'cjs', patch: Partial<JsConfig> = {}) {
    const g = await generate(cfg({ kind: 'fetch-json', module: system, ...patch }));
    const m = loadExports(g, system === 'esm');
    expect(Object.keys(m).sort()).toEqual(['HttpError', 'fetchJson']);
    return m as { fetchJson: FetchJson; HttpError: new (...a: never[]) => Error & { status: number; body: unknown } };
  }

  for (const system of ['esm', 'cjs'] as const) {
    it(`returns parsed JSON, null for an empty body, and HttpError for a bad status (${system})`, async () => {
      const { fetchJson, HttpError } = await load(system);
      for (const route of ['/missing', '/badjson']) attempts[route] = 0;
      expect(await fetchJson(`${base}/ok`)).toEqual({ a: 1, list: [1, 2] });
      expect(await fetchJson(`${base}/empty`)).toBeNull();

      const error = await fetchJson(`${base}/missing`).catch((e: unknown) => e);
      expect(error).toBeInstanceOf(HttpError);
      expect(error).toMatchObject({ name: 'HttpError', status: 404, body: { error: 'nope' }, message: 'HTTP 404 Not Found' });
      expect(attempts['/missing'], 'a 4xx answer is not retried').toBe(1);

      const html = await fetchJson(`${base}/html500`, { retries: 0 }).catch((e: unknown) => e);
      expect(html).toMatchObject({ status: 500, body: '<h1>boom</h1>' });

      const bad = (await fetchJson(`${base}/badjson`).catch((e: unknown) => e)) as Error;
      expect(bad).toBeInstanceOf(Error);
      expect(bad.message).toBe('The response was not valid JSON.');
      expect(bad.cause).toBeInstanceOf(SyntaxError);
      expect(attempts['/badjson'], 'a body that is not JSON is not retried').toBe(1);
    }, 20_000);
  }

  it('retries a server error with a growing pause, and gives the result of the last try', async () => {
    flaky = 0;
    attempts['/flaky'] = 0;
    const { fetchJson } = await load('esm', { retries: '2' });
    const t0 = Date.now();
    expect(await fetchJson(`${base}/flaky`)).toEqual({ recovered: true });
    const took = Date.now() - t0;
    expect(attempts['/flaky']).toBe(3);
    expect(took, 'waited 250 ms and then 500 ms').toBeGreaterThanOrEqual(700);

    flaky = 0;
    attempts['/flaky'] = 0;
    const one = await fetchJson(`${base}/flaky`, { retries: 1 }).catch((e: unknown) => e);
    expect(one).toMatchObject({ name: 'HttpError', status: 503, body: { error: 'busy' } });
    expect(attempts['/flaky']).toBe(2);
  }, 20_000);

  it('uses the time limit and retries that were typed into the tool as its defaults', async () => {
    const { fetchJson } = await load('esm', { timeoutMs: '150', retries: '0' });
    attempts['/slow'] = 0;
    const t0 = Date.now();
    const error = (await fetchJson(`${base}/slow`).catch((e: unknown) => e)) as Error;
    expect(error.name).toBe('TimeoutError');
    expect(error.message).toBe('The request took longer than 150 ms.');
    expect(Date.now() - t0).toBeLessThan(900);
    expect(attempts['/slow']).toBe(1);

    const roomy = await fetchJson(`${base}/slow`, { timeout: 3000 });
    expect(roomy, 'a timeout passed to one call wins').toEqual({ late: true });
  }, 20_000);

  it('retries a timeout, because the request never finished', async () => {
    const { fetchJson } = await load('esm', { timeoutMs: '120', retries: '1' });
    attempts['/slow'] = 0;
    const error = (await fetchJson(`${base}/slow`).catch((e: unknown) => e)) as Error;
    expect(error.name).toBe('TimeoutError');
    expect(attempts['/slow']).toBe(2);
  }, 20_000);

  it('does not retry a request that could change something, and sends method, headers and body', async () => {
    const { fetchJson } = await load('esm');
    seen.length = 0;
    const answer = await fetchJson(`${base}/echo`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Test': 'yes' }, body: '{"x":1}' });
    expect(answer).toEqual({ method: 'POST', body: '{"x":1}' });
    expect(seen[0]?.headers['x-test']).toBe('yes');

    attempts['/html500'] = 0;
    const failed = await fetchJson(`${base}/html500`, { method: 'POST' }).catch((e: unknown) => e);
    expect(failed).toMatchObject({ status: 500 });
    expect(attempts['/html500'], 'one POST, no retry').toBe(1);
  }, 20_000);

  it('passes the caller’s own abort straight through, without retrying', async () => {
    const { fetchJson } = await load('esm', { timeoutMs: '5000', retries: '3' });
    attempts['/slow'] = 0;
    const controller = new AbortController();
    setTimeout(() => controller.abort(new Error('changed my mind')), 80);
    const error = (await fetchJson(`${base}/slow`, { signal: controller.signal }).catch((e: unknown) => e)) as Error;
    expect(error.message).toBe('changed my mind');
    expect(attempts['/slow']).toBe(1);

    const already = AbortSignal.abort();
    const early = (await fetchJson(`${base}/ok`, { signal: already }).catch((e: unknown) => e)) as Error;
    expect(early.name).toBe('AbortError');
  }, 20_000);

  it('reports a refused connection as a network error, after the retries', async () => {
    const { fetchJson } = await load('esm', { retries: '1' });
    const t0 = Date.now();
    const error = (await fetchJson('http://127.0.0.1:1/', { timeout: 2000 }).catch((e: unknown) => e)) as Error;
    expect(error).toBeInstanceOf(TypeError);
    expect(Date.now() - t0, 'it did try again after a pause').toBeGreaterThanOrEqual(240);
  }, 20_000);
});

/* ------------------------------------------------------------------------------------------------ command line tool */

describe('command line tool', () => {
  for (const system of ['esm', 'cjs'] as const) {
    it(`prints help, greets, validates, and returns the right exit codes (${system})`, async () => {
      const g = await generate(cfg({ kind: 'node-cli', module: system, cliName: 'greet', shebang: true }));
      const file = place(g.fileName, g.code, false);

      const help = run(file, ['--help']);
      expect(help.code).toBe(0);
      expect(help.out).toBe(['Usage: greet [options] <name>...', '', 'Prints a greeting for each name.', '', 'Options:', '  -s, --shout        print the greeting in capitals', '  -n, --times <n>    repeat each greeting n times (default 1)', '  -h, --help         show this help', ''].join('\n'));
      expect(run(file, ['-h']).out).toBe(help.out);

      const plain = run(file, ['Ada', 'Grace']);
      expect(plain).toMatchObject({ code: 0, out: 'Hello, Ada!\nHello, Grace!\n', err: '' });
      expect(run(file, ['--shout', 'Ada']).out).toBe('HELLO, ADA!\n');
      expect(run(file, ['-s', '-n', '2', 'Ada']).out).toBe('HELLO, ADA!\nHELLO, ADA!\n');
      expect(run(file, ['--times=3', 'Ada']).out).toBe('Hello, Ada!\nHello, Ada!\nHello, Ada!\n');
      expect(run(file, ['--', '--shout']).out, 'after -- everything is a name').toBe('Hello, --shout!\n');

      const unknown = run(file, ['--nope', 'Ada']);
      expect(unknown.code).toBe(2);
      expect(unknown.out).toBe('');
      expect(unknown.err).toMatch(/^greet: Unknown option '--nope'/);
      expect(unknown.err).toContain("Try 'greet --help'.");

      for (const times of ['0', 'x', '1.5', '']) {
        const bad = run(file, ['--times', times, 'Ada']);
        expect(bad.code, `--times ${times}`).toBe(2);
        expect(bad.err, `--times ${times}`).toMatch(/--times needs a whole number of 1 or more\./);
      }
      const attached = run(file, ['--times=-1', 'Ada']);
      expect(attached.code).toBe(2);
      expect(attached.err).toMatch(/--times needs a whole number of 1 or more\./);
      const ambiguous = run(file, ['--times', '-1', 'Ada']);
      expect(ambiguous.code, 'parseArgs itself explains that -1 looks like an option').toBe(2);
      expect(ambiguous.err).toMatch(/argument is ambiguous/);
      const none = run(file, []);
      expect(none.code).toBe(2);
      expect(none.err).toContain('greet: give at least one name.');
      const missing = run(file, ['--times']);
      expect(missing.code).toBe(2);
      expect(missing.err).toMatch(/^greet: Option '-n, --times <value>' argument missing/);
    }, 60_000);
  }

  it('can be run directly thanks to the #! line, and uses the name it was given in its messages', async () => {
    const g = await generate(cfg({ kind: 'node-cli', module: 'esm', cliName: 'my-tool', shebang: true }));
    expect(g.code.startsWith('#!/usr/bin/env node\n')).toBe(true);
    const file = place(g.fileName, g.code, false);
    chmodSync(file, 0o755);
    const r = spawnSync(file, ['--nope'], { encoding: 'utf8' });
    expect(r.status).toBe(2);
    expect(r.stderr).toContain("Try 'my-tool --help'.");
    expect(spawnSync(file, ['--help'], { encoding: 'utf8' }).stdout).toMatch(/^Usage: my-tool \[options\] <name>\.\.\./);

    const without = await generate(cfg({ kind: 'node-cli', module: 'esm', shebang: false }));
    expect(without.code).not.toMatch(/^#!/);
  });
});

/* ------------------------------------------------------------------------------------------------ http server */

describe('http server', () => {
  const children: ChildProcess[] = [];
  afterAll(() => {
    for (const c of children) c.kill('SIGKILL');
  });

  function start(file: string, env: Record<string, string> = {}) {
    return new Promise<{ child: ChildProcess; base: string; stdout: () => string; stderr: () => string; exited: Promise<number | null> }>((resolve, reject) => {
      const child = spawn(process.execPath, [file], { env: { ...process.env, ...env } });
      children.push(child);
      let out = '';
      let err = '';
      const exited = new Promise<number | null>((r) => child.on('exit', (code) => r(code)));
      const timer = setTimeout(() => reject(new Error(`server did not start: ${out} ${err}`)), 8000);
      child.stdout.on('data', (d: Buffer) => {
        out += d.toString();
        const m = /Listening on (http:\/\/\S+)/.exec(out);
        if (m) {
          clearTimeout(timer);
          resolve({ child, base: m[1] as string, stdout: () => out, stderr: () => err, exited });
        }
      });
      child.stderr.on('data', (d: Buffer) => (err += d.toString()));
      child.on('exit', () => {
        clearTimeout(timer);
        reject(new Error(`server exited early: ${out} ${err}`));
      });
    });
  }

  for (const system of ['esm', 'cjs'] as const) {
    it(`serves its routes, refuses other methods, and shuts down cleanly on SIGTERM (${system})`, async () => {
      const g = await generate(cfg({ kind: 'node-http-server', module: system, port: '3456', host: 'local' }));
      const file = place(g.fileName, g.code, false);
      const s = await start(file, { PORT: '0' });
      try {
        expect(s.base).toMatch(/^http:\/\/127\.0\.0\.1:\d+$/);

        const root = await fetch(`${s.base}/`);
        expect(root.status).toBe(200);
        expect(root.headers.get('content-type')).toBe('application/json; charset=utf-8');
        expect(await root.json()).toEqual({ message: 'Hello from the server' });

        const health = await fetch(`${s.base}/health?x=1`);
        expect(health.status).toBe(200);
        const body = (await health.json()) as { status: string; uptime: number };
        expect(body.status).toBe('ok');
        expect(typeof body.uptime).toBe('number');

        const missing = await fetch(`${s.base}/nope`);
        expect(missing.status).toBe(404);
        expect(await missing.json()).toEqual({ error: 'Not found' });

        const post = await fetch(`${s.base}/`, { method: 'POST', body: 'x' });
        expect(post.status).toBe(405);
        expect(post.headers.get('allow')).toBe('GET, HEAD');

        const head = await fetch(`${s.base}/health`, { method: 'HEAD' });
        expect(head.status).toBe(200);
        expect(Number(head.headers.get('content-length'))).toBeGreaterThan(10);
        expect(await head.text()).toBe('');

        // Content-Length is the size in bytes, not in characters.
        const length = Number(root.headers.get('content-length'));
        expect(length).toBe(Buffer.byteLength(JSON.stringify({ message: 'Hello from the server' })));

        s.child.kill('SIGTERM');
        expect(await s.exited).toBe(0);
        expect(s.stdout()).toContain('Received SIGTERM, shutting down.');
      } finally {
        s.child.kill('SIGKILL');
      }
    }, 30_000);
  }

  it('uses the port that was typed into the tool when PORT is not set, and stops on SIGINT', async () => {
    const probe = http.createServer();
    await new Promise<void>((resolve) => probe.listen(0, '127.0.0.1', resolve));
    const free = (probe.address() as { port: number }).port;
    await new Promise<void>((resolve) => probe.close(() => resolve()));

    const g = await generate(cfg({ kind: 'node-http-server', module: 'esm', port: String(free) }));
    const file = place(g.fileName, g.code, false);
    const env = { ...process.env } as Record<string, string>;
    delete env['PORT'];
    const s = await start(file, env);
    try {
      expect(s.base).toBe(`http://127.0.0.1:${free}`);
      s.child.kill('SIGINT');
      expect(await s.exited).toBe(0);
    } finally {
      s.child.kill('SIGKILL');
    }
  }, 30_000);

  it('refuses a bad PORT and reports a port that is taken', async () => {
    const g = await generate(cfg({ kind: 'node-http-server', module: 'esm' }));
    const file = place(g.fileName, g.code, false);
    for (const bad of ['abc', '-1', '70000', '1.5']) {
      const r = run(file, [], { PORT: bad });
      expect(r.code, bad).toBe(1);
      expect(r.err, bad).toContain('PORT must be a whole number from 0 to 65535');
    }
    const first = await start(file, { PORT: '0' });
    try {
      const port = new URL(first.base).port;
      const second = run(file, [], { PORT: port });
      expect(second.code).toBe(1);
      expect(second.err).toMatch(/Server error: listen EADDRINUSE/);
    } finally {
      first.child.kill('SIGKILL');
    }
  }, 30_000);

  it('listens on every interface only when asked to', async () => {
    const g = await generate(cfg({ kind: 'node-http-server', module: 'esm', host: 'all' }));
    expect(g.code).toContain('"0.0.0.0"');
    const file = place(g.fileName, g.code, false);
    const s = await start(file, { PORT: '0' });
    try {
      expect(s.base).toMatch(/^http:\/\/0\.0\.0\.0:\d+$/);
    } finally {
      s.child.kill('SIGKILL');
    }
  }, 30_000);
});

/* ------------------------------------------------------------------------------------------------ test file */

describe('test file', () => {
  for (const system of ['esm', 'cjs'] as const) {
    it(`runs under node --test and passes (${system})`, async () => {
      const g = await generate(cfg({ kind: 'node-test', module: system }));
      const file = place(g.fileName, g.code, false);
      const r = spawnSync(process.execPath, ['--test', '--test-reporter=tap', file], { encoding: 'utf8', timeout: 30_000 });
      expect(r.status, r.stdout + r.stderr).toBe(0);
      expect(r.stdout).toMatch(/^# fail 0$/m);
      expect(r.stdout).toMatch(/ok \d+ - adds two numbers/);
      expect(r.stdout).toMatch(/ok \d+ - rejects with the expected error/);
      expect(r.stdout).toMatch(/ok \d+ - throws on invalid input/);
      const passed = Number(/^# pass (\d+)$/m.exec(r.stdout)?.[1]);
      expect(passed).toBeGreaterThanOrEqual(6);

      // The test has teeth: break the subject and it fails.
      const broken = place(g.fileName, g.code.replace('return a + b', 'return a - b'), false);
      const b = spawnSync(process.execPath, ['--test', broken], { encoding: 'utf8', timeout: 30_000 });
      expect(b.status).not.toBe(0);
    }, 60_000);
  }
});
