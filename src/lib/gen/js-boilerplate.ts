/**
 * JavaScript starter-file builder. Each template is written once, in a plain canonical style, and the quotes, semicolons and indentation the
 * person asked for are applied by Prettier (see `formatJs`), so every combination is valid code and no style rule is re-implemented by hand.
 * Anything a visitor types is either checked against a strict pattern or written with JSON.stringify, so it can only ever land inside a
 * string literal. Pure functions apart from the lazy Prettier load; unit-tested in js-boilerplate.test.ts, which also runs the generated
 * programs (a local HTTP server, child processes, timers) and type-checks them with TypeScript's checkJs.
 */
import { formatCode } from '@/lib/code/format';
import type { Problem } from '@/lib/web/problems';
import { hasErrors } from '@/lib/web/problems';

export type JsKind = 'dom-script' | 'custom-element' | 'fetch-json' | 'debounce-throttle' | 'node-cli' | 'node-http-server' | 'node-test';
export type ModuleSystem = 'esm' | 'cjs';
export type HostChoice = 'local' | 'all';
export type Indent = '2' | '4' | 'tab';

export interface JsConfig {
  kind: JsKind;
  /** ES modules or CommonJS. Only the kinds that run in Node (or are shared code) use it. */
  module: ModuleSystem;
  /** Explanatory comments and JSDoc descriptions. */
  comments: boolean;
  /** Adds "use strict" to classic scripts and CommonJS files (ES modules are always strict). */
  strict: boolean;
  /** Adds // @ts-check, which makes editors type-check the file from its JSDoc types. */
  tsCheck: boolean;
  /** dom-script: the CSS selector of the element to set up. */
  selector: string;
  /** custom-element: the tag name. */
  tag: string;
  /** fetch-json: default time limit in milliseconds, and default number of retries. Kept as text so a number box can hold a half-typed value. */
  timeoutMs: string;
  retries: string;
  /** node-cli: the command name, and whether to add a #! line. */
  cliName: string;
  shebang: boolean;
  /** node-http-server: default port and which network interfaces to listen on. */
  port: string;
  host: HostChoice;
}

export const DEFAULT_JS: JsConfig = {
  kind: 'dom-script',
  module: 'esm',
  comments: true,
  strict: true,
  tsCheck: false,
  selector: '#app',
  tag: 'click-counter',
  timeoutMs: '8000',
  retries: '2',
  cliName: 'greet',
  shebang: true,
  port: '3000',
  host: 'local'
};

export interface JsStyle {
  semi: boolean;
  quotes: 'double' | 'single';
  indent: Indent;
}

export const DEFAULT_STYLE: JsStyle = { semi: true, quotes: 'double', indent: '2' };

export interface KindInfo {
  kind: JsKind;
  group: 'browser' | 'node' | 'shared';
  /** True when the person chooses between ES modules and CommonJS. */
  usesModule: boolean;
}

export const KINDS: readonly KindInfo[] = [
  { kind: 'dom-script', group: 'browser', usesModule: false },
  { kind: 'custom-element', group: 'browser', usesModule: false },
  { kind: 'fetch-json', group: 'shared', usesModule: true },
  { kind: 'debounce-throttle', group: 'shared', usesModule: true },
  { kind: 'node-cli', group: 'node', usesModule: true },
  { kind: 'node-http-server', group: 'node', usesModule: true },
  { kind: 'node-test', group: 'node', usesModule: true }
];

export const kindInfo = (kind: JsKind): KindInfo => KINDS.find((k) => k.kind === kind) ?? (KINDS[0] as KindInfo);

/* ------------------------------------------------------------------------------------------------ validation */

/** Names the HTML standard keeps for itself (they contain a hyphen but are not custom elements). */
export const RESERVED_ELEMENT_NAMES: readonly string[] = ['annotation-xml', 'color-profile', 'font-face', 'font-face-src', 'font-face-uri', 'font-face-format', 'font-face-name', 'missing-glyph'];

export function tagProblem(tag: string): string | null {
  if (tag === '') return 'Enter a name for the element, for example click-counter.';
  if (tag !== tag.toLowerCase()) return 'A custom element name must be written in lower case.';
  if (!/^[a-z]/.test(tag)) return 'A custom element name must start with a letter.';
  if (!tag.includes('-')) return 'A custom element name needs a hyphen, for example click-counter. That is how browsers tell it from the built-in elements.';
  if (!/^[a-z][a-z0-9]*(?:-[a-z0-9]+)+$/.test(tag)) return 'Use only lower-case letters, digits and single hyphens, with no hyphen at the end.';
  if (RESERVED_ELEMENT_NAMES.includes(tag)) return `“${tag}” is a name the HTML standard keeps for itself. Choose another.`;
  if (tag.length > 60) return 'Keep the name to 60 characters or fewer.';
  return null;
}

export function selectorProblem(value: string): string | null {
  if (value.trim() === '') return 'Enter a CSS selector, for example #app.';
  if (value.length > 100) return 'Keep the selector to 100 characters or fewer.';
  if (/[\u0000-\u001f\u007f\u2028\u2029]/.test(value)) return 'A selector cannot contain line breaks or other control characters.';
  return null;
}

export function cliNameProblem(name: string): string | null {
  if (name === '') return 'Enter a name for the command, for example greet.';
  if (!/^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/.test(name)) return 'Use lower-case letters, digits and single hyphens, starting with a letter, for example my-tool.';
  if (name.length > 40) return 'Keep the name to 40 characters or fewer.';
  return null;
}

export function wholeNumberProblem(label: string, raw: string, min: number, max: number): string | null {
  const text = raw.trim();
  const range = `${label} must be a whole number from ${min.toLocaleString('en')} to ${max.toLocaleString('en')}.`;
  if (!/^\d{1,7}$/.test(text)) return range;
  const n = Number(text);
  return n < min || n > max ? range : null;
}

/** The checks that need a browser (CSS selector syntax) are passed in, so this module stays pure. */
export interface BuildEnvironment {
  selectorIsValid?: (selector: string) => boolean;
}

/* ------------------------------------------------------------------------------------------------ building blocks */

type Line = string | null | false | undefined;

/** Joins the lines that are text and skips the ones that are not (a switched-off comment is null). An empty string is a blank line. */
const L = (...items: Line[]): string => items.filter((x): x is string => typeof x === 'string').join('\n');

const pascal = (tag: string): string =>
  tag
    .split('-')
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join('');

interface Parts {
  /** A JSDoc block: the description is kept when comments are on, the @tags when comments or ts-check are on. Null when nothing remains. */
  doc: (description: string[], tags?: string[]) => string | null;
  /** A one-line // comment, or null when comments are off. */
  note: (text: string) => string | null;
  /** A one-line JSDoc type, such as /** @type {X} *\/. Null unless comments or ts-check are on. */
  type: (tag: string) => string | null;
  /** Import lines for the chosen module system. */
  imports: (items: Array<{ from: string; name?: string; named?: string[] }>) => string;
  /** The export statement for the chosen module system. */
  exports: (names: string[]) => string;
  esm: boolean;
}

function makeParts(c: JsConfig): Parts {
  const prose = c.comments;
  const types = c.comments || c.tsCheck;
  const esm = c.module === 'esm';
  return {
    esm,
    doc(description, tags = []) {
      const body = [...(prose ? description : []), ...(prose && description.length > 0 && tags.length > 0 && types ? [''] : []), ...(types ? tags : [])];
      if (body.length === 0) return null;
      return ['/**', ...body.map((l) => (l === '' ? ' *' : ` * ${l}`)), ' */'].join('\n');
    },
    note: (text) => (prose ? `// ${text}` : null),
    type: (tag) => (types ? `/** ${tag} */` : null),
    imports(items) {
      return items
        .map((i) => {
          if (esm) {
            if (i.named && i.name) return `import ${i.name}, { ${i.named.join(', ')} } from ${JSON.stringify(i.from)};`;
            if (i.named) return `import { ${i.named.join(', ')} } from ${JSON.stringify(i.from)};`;
            return `import ${i.name} from ${JSON.stringify(i.from)};`;
          }
          if (i.named) return `const { ${i.named.join(', ')} } = require(${JSON.stringify(i.from)});`;
          return `const ${i.name} = require(${JSON.stringify(i.from)});`;
        })
        .join('\n');
    },
    exports: (names) => (esm ? `export { ${names.join(', ')} };` : `module.exports = { ${names.join(', ')} };`)
  };
}

/* ------------------------------------------------------------------------------------------------ templates */

function domScript(c: JsConfig, p: Parts): string {
  const selector = JSON.stringify(c.selector.trim());
  return L(
    p.doc(['Sets up the element that matches SELECTOR as soon as the page has been read.']),
    '(() => {',
    `const SELECTOR = ${selector};`,
    '',
    p.doc(['Builds the interactive part. Replace the body with your own code.'], ['@param {Element} root']),
    'function enhance(root) {',
    'let count = 0;',
    'const button = document.createElement("button");',
    'button.type = "button";',
    '',
    'const render = () => {',
    'button.textContent = "Clicks: " + count;',
    '};',
    '',
    'button.addEventListener("click", () => {',
    'count += 1;',
    'render();',
    '});',
    '',
    'render();',
    'root.append(button);',
    '}',
    '',
    'function init() {',
    'const root = document.querySelector(SELECTOR);',
    'if (!root) {',
    'console.warn("No element matches " + SELECTOR + ", so nothing was set up.");',
    'return;',
    '}',
    'enhance(root);',
    '}',
    '',
    p.note('A script in the head runs before the page exists, so it has to wait. A deferred script, or one at the end of the body, can start right away.'),
    'if (document.readyState === "loading") {',
    'document.addEventListener("DOMContentLoaded", init, { once: true });',
    '} else {',
    'init();',
    '}',
    '})();'
  );
}

function customElement(c: JsConfig, p: Parts): string {
  const tag = JSON.stringify(c.tag);
  const cls = `${pascal(c.tag)}Element`;
  return L(
    p.note('The wrapper keeps the class out of the global scope. Without it, loading this script twice would fail with "already declared".'),
    '(() => {',
    p.doc([`<${c.tag}> shows a button that counts its clicks. It keeps its markup and styles in a shadow root, so the page's CSS cannot reach into it.`, '', 'Attribute: start (a whole number, default 0).', 'Property:  count (read and write).', 'Event:     count-change, with the new count in event.detail.count.']),
    `class ${cls} extends HTMLElement {`,
    'static observedAttributes = ["start"];',
    '',
    p.type('@type {HTMLButtonElement}'),
    '#button = document.createElement("button");',
    '#count = 0;',
    '',
    'constructor() {',
    'super();',
    p.note('A constructor must not read attributes or children: they may not exist yet. Build the shadow tree here and fill it in later.'),
    'const root = this.attachShadow({ mode: "open" });',
    'const style = document.createElement("style");',
    'style.textContent = ":host { display: inline-block; } button { font: inherit; padding: 0.4em 0.8em; }";',
    '',
    'this.#button.type = "button";',
    'this.#button.addEventListener("click", () => {',
    'this.#count += 1;',
    'this.#render();',
    'this.dispatchEvent(new CustomEvent("count-change", { detail: { count: this.#count }, bubbles: true, composed: true }));',
    '});',
    '',
    'root.append(style, this.#button);',
    'this.#render();',
    '}',
    '',
    p.doc([], ['@returns {number}']),
    'get count() {',
    'return this.#count;',
    '}',
    '',
    p.doc([], ['@param {number} value']),
    'set count(value) {',
    'this.#count = Number.isFinite(value) ? Math.trunc(value) : 0;',
    'this.#render();',
    '}',
    '',
    p.note('Called for the start attribute when the element is created and whenever the attribute changes.'),
    p.doc([], ['@param {string} name', '@param {string | null} oldValue', '@param {string | null} newValue']),
    'attributeChangedCallback(name, oldValue, newValue) {',
    'if (name === "start") {',
    'this.count = Number.parseInt(newValue ?? "0", 10);',
    '}',
    '}',
    '',
    '#render() {',
    'this.#button.textContent = "Clicks: " + this.#count;',
    '}',
    '}',
    '',
    `if (!customElements.get(${tag})) {`,
    `customElements.define(${tag}, ${cls});`,
    '}',
    '})();'
  );
}

function fetchJson(c: JsConfig, p: Parts): string {
  return L(
    p.doc(['Thrown when the server answers with a status outside 200 to 299.']),
    'class HttpError extends Error {',
    p.doc([], ['@param {Response} response', '@param {unknown} body']),
    'constructor(response, body) {',
    'super("HTTP " + response.status + (response.statusText ? " " + response.statusText : ""));',
    'this.name = "HttpError";',
    'this.status = response.status;',
    'this.body = body;',
    '}',
    '}',
    '',
    `const DEFAULT_TIMEOUT_MS = ${Number(c.timeoutMs.trim())};`,
    `const DEFAULT_RETRIES = ${Number(c.retries.trim())};`,
    'const RETRY_DELAY_MS = 250;',
    '',
    p.doc([], ['@param {number} ms']),
    'const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));',
    '',
    p.doc(['Is this failure worth another try? Network failures, timeouts and server errors (5xx) are. A 4xx answer or a bad body is not.'], ['@param {unknown} error']),
    'function isRetryable(error) {',
    'if (error instanceof HttpError) return error.status >= 500;',
    'if (error instanceof TypeError) return true;',
    'return error instanceof Error && error.name === "TimeoutError";',
    '}',
    '',
    p.doc(['One attempt: send the request, read the body, check the status.'], ['@param {string | URL} url', '@param {RequestInit} init', '@param {number} timeout', '@param {AbortSignal | null | undefined} callerSignal']),
    'async function requestOnce(url, init, timeout, callerSignal) {',
    'const controller = new AbortController();',
    'const abortFromCaller = () => controller.abort(callerSignal?.reason);',
    'if (callerSignal) {',
    'if (callerSignal.aborted) abortFromCaller();',
    'else callerSignal.addEventListener("abort", abortFromCaller, { once: true });',
    '}',
    'const timer = setTimeout(() => {',
    'controller.abort(new DOMException("The request took longer than " + timeout + " ms.", "TimeoutError"));',
    '}, timeout);',
    '',
    'try {',
    'const response = await fetch(url, { ...init, signal: controller.signal });',
    'const text = await response.text();',
    '',
    'let body = null;',
    'if (text !== "") {',
    'try {',
    'body = JSON.parse(text);',
    '} catch (cause) {',
    'if (response.ok) throw new Error("The response was not valid JSON.", { cause });',
    p.note('Error pages are often HTML, so keep the raw text.'),
    'body = text;',
    '}',
    '}',
    '',
    'if (!response.ok) throw new HttpError(response, body);',
    'return body;',
    '} finally {',
    'clearTimeout(timer);',
    'callerSignal?.removeEventListener("abort", abortFromCaller);',
    '}',
    '}',
    '',
    p.doc(
      [
        'Fetches a URL and returns the parsed JSON (null when the body is empty).',
        'The time limit covers the whole exchange, including reading the body.',
        'Only GET and HEAD requests are retried, with a growing pause between tries.',
        '',
        'Rejects with HttpError (a non-2xx answer), a TimeoutError, the abort reason of the caller, or an Error for a body that is not JSON.'
      ],
      ['@param {string | URL} url', '@param {RequestInit & { timeout?: number, retries?: number }} [options] Standard fetch options, plus timeout (ms) and retries.', '@returns {Promise<any>}']
    ),
    'async function fetchJson(url, options = {}) {',
    'const { timeout = DEFAULT_TIMEOUT_MS, retries = DEFAULT_RETRIES, signal, ...init } = options;',
    'const method = (init.method ?? "GET").toUpperCase();',
    'const maxAttempts = method === "GET" || method === "HEAD" ? retries + 1 : 1;',
    '',
    'for (let attempt = 1; ; attempt += 1) {',
    'try {',
    'return await requestOnce(url, init, timeout, signal);',
    '} catch (error) {',
    'const cancelledByCaller = signal?.aborted === true;',
    'if (cancelledByCaller || attempt >= maxAttempts || !isRetryable(error)) throw error;',
    'await sleep(RETRY_DELAY_MS * 2 ** (attempt - 1));',
    '}',
    '}',
    '}',
    '',
    p.exports(['HttpError', 'fetchJson'])
  );
}

function debounceThrottle(_c: JsConfig, p: Parts): string {
  return L(
    p.doc(
      [
        'Calls fn once, wait milliseconds after the last call. Use it for things that should happen when the user stops: searching while typing, saving a draft, recalculating a layout.',
        'Only the latest arguments are used. The returned function has cancel() and flush(). `this` is not forwarded, so use arrow functions.'
      ],
      ['@template {(...args: any[]) => void} F', '@param {F} fn', '@param {number} wait Milliseconds.', '@returns {((...args: Parameters<F>) => void) & { cancel: () => void, flush: () => void }}']
    ),
    'function debounce(fn, wait) {',
    p.type('@type {ReturnType<typeof setTimeout> | undefined}'),
    'let timer;',
    p.type('@type {Parameters<F> | undefined}'),
    'let latestArgs;',
    '',
    'const run = () => {',
    'timer = undefined;',
    'const args = latestArgs;',
    'latestArgs = undefined;',
    'if (args) fn(...args);',
    '};',
    '',
    p.doc([], ['@param {Parameters<F>} args']),
    'const debounced = (...args) => {',
    'latestArgs = args;',
    'clearTimeout(timer);',
    'timer = setTimeout(run, wait);',
    '};',
    '',
    p.note('Forget a pending call.'),
    'debounced.cancel = () => {',
    'clearTimeout(timer);',
    'timer = undefined;',
    'latestArgs = undefined;',
    '};',
    '',
    p.note('Run a pending call now.'),
    'debounced.flush = () => {',
    'if (timer === undefined) return;',
    'clearTimeout(timer);',
    'run();',
    '};',
    '',
    'return debounced;',
    '}',
    '',
    p.doc(
      [
        'Calls fn at most once every wait milliseconds. The first call runs at once; calls that arrive during the wait are folded into one last call, with the latest arguments, when the wait is over. Use it for things that should keep happening while the user acts: scroll and resize handlers, drag movements.',
        'The returned function has cancel(). `this` is not forwarded, so use arrow functions.'
      ],
      ['@template {(...args: any[]) => void} F', '@param {F} fn', '@param {number} wait Milliseconds.', '@returns {((...args: Parameters<F>) => void) & { cancel: () => void }}']
    ),
    'function throttle(fn, wait) {',
    p.type('@type {ReturnType<typeof setTimeout> | undefined}'),
    'let timer;',
    p.type('@type {Parameters<F> | undefined}'),
    'let waitingArgs;',
    '',
    'const startWait = () => {',
    'timer = setTimeout(() => {',
    'timer = undefined;',
    'if (!waitingArgs) return;',
    'const args = waitingArgs;',
    'waitingArgs = undefined;',
    'fn(...args);',
    p.note('The call that closes a wait opens the next one, so calls are always at least wait apart.'),
    'startWait();',
    '}, wait);',
    '};',
    '',
    p.doc([], ['@param {Parameters<F>} args']),
    'const throttled = (...args) => {',
    'if (timer === undefined) {',
    'fn(...args);',
    'startWait();',
    '} else {',
    'waitingArgs = args;',
    '}',
    '};',
    '',
    'throttled.cancel = () => {',
    'clearTimeout(timer);',
    'timer = undefined;',
    'waitingArgs = undefined;',
    '};',
    '',
    'return throttled;',
    '}',
    '',
    p.exports(['debounce', 'throttle'])
  );
}

function nodeCli(c: JsConfig, p: Parts): string {
  const name = JSON.stringify(c.cliName);
  const usage = [`Usage: ${c.cliName} [options] <name>...`, '', 'Prints a greeting for each name.', '', 'Options:', '  -s, --shout        print the greeting in capitals', '  -n, --times <n>    repeat each greeting n times (default 1)', '  -h, --help         show this help'];
  return L(
    p.imports([{ from: 'node:util', named: ['parseArgs'] }]),
    '',
    `const NAME = ${name};`,
    `const USAGE = [`,
    ...usage.map((line) => `${JSON.stringify(line)},`),
    '].join("\\n");',
    '',
    p.doc(['Runs the command and returns the exit code: 0 for success, 2 when the command was used wrongly.'], ['@param {string[]} argv The arguments after the script name.', '@returns {number}']),
    'function main(argv) {',
    'let parsed;',
    'try {',
    'parsed = parseArgs({',
    'args: argv,',
    'allowPositionals: true,',
    'options: {',
    'help: { type: "boolean", short: "h" },',
    'shout: { type: "boolean", short: "s" },',
    'times: { type: "string", short: "n", default: "1" },',
    '},',
    '});',
    '} catch (error) {',
    p.note('parseArgs throws on unknown options and missing values.'),
    'console.error(NAME + ": " + (error instanceof Error ? error.message : String(error)));',
    'console.error("Try \'" + NAME + " --help\'.");',
    'return 2;',
    '}',
    '',
    'const { values, positionals } = parsed;',
    'if (values.help) {',
    'console.log(USAGE);',
    'return 0;',
    '}',
    '',
    'const times = Number(values.times);',
    'if (!Number.isInteger(times) || times < 1) {',
    'console.error(NAME + ": --times needs a whole number of 1 or more.");',
    'return 2;',
    '}',
    'if (positionals.length === 0) {',
    'console.error(NAME + ": give at least one name.");',
    'console.error("Try \'" + NAME + " --help\'.");',
    'return 2;',
    '}',
    '',
    p.note('Replace this loop with what your command really does.'),
    'for (const person of positionals) {',
    'const greeting = "Hello, " + person + "!";',
    'for (let i = 0; i < times; i += 1) {',
    'console.log(values.shout ? greeting.toUpperCase() : greeting);',
    '}',
    '}',
    'return 0;',
    '}',
    '',
    p.note('Set exitCode instead of calling process.exit(), so that output still being written is not cut off.'),
    'try {',
    'process.exitCode = main(process.argv.slice(2));',
    '} catch (error) {',
    'console.error(NAME + ": " + (error instanceof Error ? error.message : String(error)));',
    'process.exitCode = 1;',
    '}'
  );
}

function nodeHttpServer(c: JsConfig, p: Parts): string {
  const host = c.host === 'all' ? '0.0.0.0' : '127.0.0.1';
  return L(
    p.imports([{ from: 'node:http', name: 'http' }]),
    '',
    `const DEFAULT_PORT = ${Number(c.port.trim())};`,
    `const HOST = ${JSON.stringify(host)};`,
    '',
    p.note('PORT=8080 node server picks another port; PORT=0 lets the system choose a free one.'),
    'const port = Number(process.env.PORT ?? DEFAULT_PORT);',
    'if (!Number.isInteger(port) || port < 0 || port > 65535) {',
    'console.error("PORT must be a whole number from 0 to 65535, but it is " + process.env.PORT + ".");',
    'process.exit(1);',
    '}',
    '',
    p.doc(['Sends a JSON answer.'], ['@param {import("node:http").ServerResponse} res', '@param {number} status', '@param {unknown} body', '@param {Record<string, string>} [headers]']),
    'function sendJson(res, status, body, headers = {}) {',
    'const payload = JSON.stringify(body);',
    'res.writeHead(status, {',
    '"Content-Type": "application/json; charset=utf-8",',
    '"Content-Length": Buffer.byteLength(payload),',
    '...headers,',
    '});',
    'res.end(payload);',
    '}',
    '',
    p.note('Add your routes here.'),
    'const server = http.createServer((req, res) => {',
    'let pathname;',
    'try {',
    p.note('Only the path is needed, so a fixed base is enough to parse the request URL.'),
    'pathname = new URL(req.url ?? "/", "http://localhost").pathname;',
    '} catch {',
    'sendJson(res, 400, { error: "Bad request" });',
    'return;',
    '}',
    '',
    'if (req.method !== "GET" && req.method !== "HEAD") {',
    'sendJson(res, 405, { error: "Method not allowed" }, { Allow: "GET, HEAD" });',
    'return;',
    '}',
    '',
    'if (pathname === "/") {',
    'sendJson(res, 200, { message: "Hello from the server" });',
    '} else if (pathname === "/health") {',
    'sendJson(res, 200, { status: "ok", uptime: process.uptime() });',
    '} else {',
    'sendJson(res, 404, { error: "Not found" });',
    '}',
    '});',
    '',
    'server.on("error", (error) => {',
    p.note('For example EADDRINUSE: the port is taken.'),
    'console.error("Server error: " + error.message);',
    'process.exit(1);',
    '});',
    '',
    'server.listen(port, HOST, () => {',
    'const address = server.address();',
    'if (address && typeof address === "object") {',
    'console.log("Listening on http://" + address.address + ":" + address.port);',
    '}',
    '});',
    '',
    p.doc(['Stops accepting connections, lets running requests finish, and exits. Gives up after ten seconds.'], ['@param {string} signal']),
    'function shutdown(signal) {',
    'console.log("Received " + signal + ", shutting down.");',
    'server.close((error) => process.exit(error ? 1 : 0));',
    'server.closeIdleConnections();',
    'setTimeout(() => {',
    'console.error("Connections did not close in time, exiting anyway.");',
    'process.exit(1);',
    '}, 10_000).unref();',
    '}',
    '',
    'process.on("SIGINT", () => shutdown("SIGINT"));',
    'process.on("SIGTERM", () => shutdown("SIGTERM"));'
  );
}

function nodeTest(_c: JsConfig, p: Parts): string {
  return L(
    p.imports([
      { from: 'node:test', named: ['describe', 'it', 'before', 'after'] },
      { from: 'node:assert/strict', name: 'assert' }
    ]),
    '',
    p.note('Replace this with the code you want to test, for example: import { add } from "./add.js";'),
    p.doc([], ['@param {number} a', '@param {number} b']),
    'function add(a, b) {',
    'return a + b;',
    '}',
    '',
    'describe("add", () => {',
    'it("adds two numbers", () => {',
    'assert.equal(add(2, 3), 5);',
    '});',
    '',
    'it("handles negative numbers", () => {',
    'assert.equal(add(-2, 3), 1);',
    '});',
    '});',
    '',
    'describe("async code", () => {',
    p.type('@type {{ ready: boolean } | undefined}'),
    'let resource;',
    '',
    p.note('before and after run once around the tests of this group; beforeEach and afterEach run around every test.'),
    'before(() => {',
    'resource = { ready: true };',
    '});',
    '',
    'after(() => {',
    'resource = undefined;',
    '});',
    '',
    'it("resolves with a value", async () => {',
    'const value = await Promise.resolve(42);',
    'assert.equal(value, 42);',
    '});',
    '',
    'it("rejects with the expected error", async () => {',
    'await assert.rejects(Promise.reject(new TypeError("nope")), { name: "TypeError", message: "nope" });',
    '});',
    '',
    'it("can use what before prepared", () => {',
    'assert.equal(resource?.ready, true);',
    '});',
    '});',
    '',
    'it("throws on invalid input", () => {',
    'assert.throws(() => JSON.parse("{"), SyntaxError);',
    '});',
    '',
    p.note('it.todo("something to write later"); and it.skip("not now", () => {}); are also available.')
  );
}

/* ------------------------------------------------------------------------------------------------ building */

export interface JsBuild {
  /** The file in a plain canonical style. Pass it to formatJs to get the person's quotes, semicolons and indentation. */
  source: string;
  problems: Problem[];
  ok: boolean;
  fileName: string;
  /** Short instructions for using the file, with the language to show them in. */
  usage: string;
  usageLanguage: 'html' | 'javascript' | 'bash';
}

/** What to show in the usage box for a #id, .class or tag selector, or a comment for any other selector. */
export function markupForSelector(selector: string): string {
  const s = selector.trim();
  const id = /^#([A-Za-z_][\w-]*)$/.exec(s);
  if (id) return `<div id="${id[1]}"></div>`;
  const cls = /^\.([A-Za-z_][\w-]*)$/.exec(s);
  if (cls) return `<div class="${cls[1]}"></div>`;
  const tag = /^([a-z][a-z0-9-]*)$/.exec(s);
  if (tag) return `<${tag[1]}></${tag[1]}>`;
  return '<!-- an element that matches your selector -->';
}

function extension(c: JsConfig): string {
  if (!kindInfo(c.kind).usesModule) return 'js';
  if (c.module === 'cjs') return 'cjs';
  return c.kind === 'fetch-json' || c.kind === 'debounce-throttle' ? 'js' : 'mjs';
}

function fileNameFor(c: JsConfig): string {
  const ext = extension(c);
  switch (c.kind) {
    case 'dom-script':
      return 'app.js';
    case 'custom-element':
      return `${c.tag}.js`;
    case 'fetch-json':
      return `fetch-json.${ext}`;
    case 'debounce-throttle':
      return `timing.${ext}`;
    case 'node-cli':
      return `${c.cliName}.${ext}`;
    case 'node-http-server':
      return `server.${ext}`;
    case 'node-test':
      return `example.test.${ext}`;
  }
}

function usageFor(c: JsConfig, fileName: string): Pick<JsBuild, 'usage' | 'usageLanguage'> {
  const esm = c.module === 'esm';
  switch (c.kind) {
    case 'dom-script':
      return { usageLanguage: 'html', usage: [markupForSelector(c.selector), `<script src="${fileName}" defer></script>`].join('\n') };
    case 'custom-element':
      return { usageLanguage: 'html', usage: [`<${c.tag} start="3"></${c.tag}>`, `<script src="${fileName}" defer></script>`].join('\n') };
    case 'fetch-json': {
      const body = ['try {', '  const items = await fetchJson("https://example.com/api/items", { timeout: 5000 });', '  console.log(items);', '} catch (error) {', '  if (error instanceof HttpError) console.error("The server answered", error.status);', '  else if (error instanceof Error && error.name === "TimeoutError") console.error("Too slow");', '  else throw error;', '}'];
      if (esm) return { usageLanguage: 'javascript', usage: [`import { fetchJson, HttpError } from "./${fileName}";`, '', ...body].join('\n') };
      return { usageLanguage: 'javascript', usage: [`const { fetchJson, HttpError } = require("./${fileName}");`, '', 'async function main() {', ...body.map((l) => `  ${l}`), '}', '', 'main();'].join('\n') };
    }
    case 'debounce-throttle':
      return {
        usageLanguage: 'javascript',
        usage: [esm ? `import { debounce, throttle } from "./${fileName}";` : `const { debounce, throttle } = require("./${fileName}");`, '', 'const search = debounce((text) => console.log("search for", text), 300);', 'const onScroll = throttle(() => console.log("scrolled"), 100);', '', 'search("a");', 'search("ab"); // only this one runs, 300 ms later', 'onScroll();'].join('\n')
      };
    case 'node-cli': {
      const lines = [`node ${fileName} --help`, `node ${fileName} --shout --times 2 Ada Grace`];
      if (c.shebang) lines.push('', '# On macOS and Linux, make it directly executable:', `chmod +x ${fileName}`, `./${fileName} Ada`);
      return { usageLanguage: 'bash', usage: lines.join('\n') };
    }
    case 'node-http-server': {
      const port = Number(c.port.trim());
      const origin = c.host === 'all' ? 'http://localhost' : 'http://127.0.0.1';
      const lines = port === 0 ? [`node ${fileName}`, '# Port 0 lets the system choose a free port. Use the one printed after "Listening on":', `curl ${origin}:PORT/health`] : [`node ${fileName}`, `curl ${origin}:${port}/health`];
      return { usageLanguage: 'bash', usage: [...lines, '', '# Another port:', `PORT=8080 node ${fileName}`].join('\n') };
    }
    case 'node-test':
      return { usageLanguage: 'bash', usage: ['node --test', '', '# or only this file:', `node --test ${fileName}`].join('\n') };
  }
}

/** The fields that can hold a value the file cannot be built from. */
export type FieldName = 'selector' | 'tag' | 'timeoutMs' | 'retries' | 'cliName' | 'port';

/** What is wrong with each field that the chosen template uses, in English. Empty when every field is fine. */
export function fieldProblems(c: JsConfig, env: BuildEnvironment = {}): Partial<Record<FieldName, string>> {
  const out: Partial<Record<FieldName, string>> = {};
  switch (c.kind) {
    case 'dom-script': {
      const bad = selectorProblem(c.selector);
      if (bad) out.selector = bad;
      else if (env.selectorIsValid && !env.selectorIsValid(c.selector.trim())) out.selector = `“${c.selector.trim()}” is not a valid CSS selector. Examples: #app, .card, main, [data-widget].`;
      break;
    }
    case 'custom-element': {
      const bad = tagProblem(c.tag);
      if (bad) out.tag = bad;
      break;
    }
    case 'fetch-json': {
      const t = wholeNumberProblem('The time limit', c.timeoutMs, 100, 120_000);
      if (t) out.timeoutMs = t;
      const r = wholeNumberProblem('The number of retries', c.retries, 0, 5);
      if (r) out.retries = r;
      break;
    }
    case 'node-cli': {
      const bad = cliNameProblem(c.cliName);
      if (bad) out.cliName = bad;
      break;
    }
    case 'node-http-server': {
      const bad = wholeNumberProblem('The port', c.port, 0, 65_535);
      if (bad) out.port = bad;
      break;
    }
    default:
      break;
  }
  return out;
}

export function buildJs(config: JsConfig, env: BuildEnvironment = {}): JsBuild {
  const c = config;
  const problems: Problem[] = [];
  const info = kindInfo(c.kind);
  for (const message of Object.values(fieldProblems(c, env))) problems.push({ level: 'error', message });
  if (c.kind === 'node-http-server' && c.host === 'all') {
    problems.push({ level: 'warning', message: 'The server will listen on all network interfaces, so anyone who can reach this machine can reach the server. Use it inside a container or behind a firewall; keep “this computer only” while you develop.' });
  }

  if (info.usesModule && c.module === 'esm' && (c.kind === 'fetch-json' || c.kind === 'debounce-throttle')) {
    problems.push({ level: 'info', message: 'Save it as a .js file for the browser. In Node, use a .mjs file name or set "type": "module" in package.json.' });
  }
  if (info.usesModule && c.module === 'esm' && info.group === 'node') {
    problems.push({ level: 'info', message: 'The .mjs file name makes Node read the file as an ES module. Rename it to .js if your package.json already says "type": "module".' });
  }
  if (info.usesModule && c.module === 'cjs' && info.group === 'node') {
    problems.push({ level: 'info', message: 'The .cjs file name makes Node read the file as CommonJS. Rename it to .js if your project is CommonJS already.' });
  }

  const fileName = fileNameFor(c);
  const { usage, usageLanguage } = usageFor(c, fileName);

  if (hasErrors(problems)) return { source: '', problems, ok: false, fileName, usage, usageLanguage };

  const p = makeParts(c);
  const body = (() => {
    switch (c.kind) {
      case 'dom-script':
        return domScript(c, p);
      case 'custom-element':
        return customElement(c, p);
      case 'fetch-json':
        return fetchJson(c, p);
      case 'debounce-throttle':
        return debounceThrottle(c, p);
      case 'node-cli':
        return nodeCli(c, p);
      case 'node-http-server':
        return nodeHttpServer(c, p);
      case 'node-test':
        return nodeTest(c, p);
    }
  })();

  const strictApplies = c.strict && (info.usesModule ? c.module === 'cjs' : true);
  const head = L(c.kind === 'node-cli' && c.shebang ? '#!/usr/bin/env node' : null, c.tsCheck ? '// @ts-check' : null, strictApplies ? '"use strict";' : null);
  const source = `${head === '' ? '' : `${head}\n\n`}${body}\n`;
  return { source, problems, ok: true, fileName, usage, usageLanguage };
}

/* ------------------------------------------------------------------------------------------------ formatting */

export type JsFormatted = { ok: true; code: string } | { ok: false; message: string };

/** Applies the person's quotes, semicolons and indentation with Prettier (loaded on first use, in the browser only). */
export async function formatJs(source: string, style: JsStyle): Promise<JsFormatted> {
  const result = await formatCode('javascript', source, {
    indent: style.indent,
    singleQuote: style.quotes === 'single',
    semi: style.semi,
    printWidth: 80,
    trailingComma: 'all',
    arrowParens: 'always',
    bracketSpacing: true,
    quoteProps: 'as-needed',
    embedded: false
  });
  return result.ok ? { ok: true, code: result.output } : { ok: false, message: result.message };
}
