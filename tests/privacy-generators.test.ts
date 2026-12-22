import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

/**
 * The master brief: "Do not store generated passwords or send them to external services."
 * These are static checks on the files that make and show passwords. They cannot prove the absence of every leak, but they fail loudly if
 * someone adds storage, cookies, network calls or the address bar to the password tool, and the browser tests watch the network as well.
 */
const FILES = ['src/tools/generators/random/PasswordGenerator.tsx', 'src/lib/random/password.ts'];
const FORBIDDEN: Array<[RegExp, string]> = [
  [/localStorage/, 'localStorage'],
  [/sessionStorage/, 'sessionStorage'],
  [/indexedDB/i, 'IndexedDB'],
  [/document\.cookie/, 'cookies'],
  [/\bfetch\s*\(/, 'fetch()'],
  [/XMLHttpRequest/, 'XMLHttpRequest'],
  [/sendBeacon/, 'sendBeacon'],
  [/WebSocket/, 'WebSocket'],
  [/EventSource/, 'EventSource'],
  [/history\.(push|replace)State/, 'history state'],
  [/location\.(hash|search|href)\s*=/, 'address bar writes'],
  [/@\/lib\/storage/, 'the shared storage helper'],
  [/console\.(log|info|debug|warn|error)/, 'console output']
];

describe('the password generator keeps passwords private', () => {
  for (const file of FILES) {
    it(`${file} has no storage, network or logging code`, () => {
      const source = readFileSync(file, 'utf8');
      for (const [pattern, name] of FORBIDDEN) expect(source, `${file} must not use ${name}`).not.toMatch(pattern);
    });
  }

  it('the password library imports only the random helpers', () => {
    const source = readFileSync('src/lib/random/password.ts', 'utf8');
    const imports = [...source.matchAll(/from '([^']+)'/g)].map((m) => m[1]);
    expect(imports.sort()).toEqual(['./random', './strings']);
  });

  it('the password screen imports no module that stores or sends data', () => {
    const source = readFileSync('src/tools/generators/random/PasswordGenerator.tsx', 'utf8');
    const imports = [...source.matchAll(/from '([^']+)'/g)].map((m) => m[1] as string);
    for (const name of imports) expect(name, name).toMatch(/^(react|@\/components\/ui\/|@\/i18n\/LocaleProvider|@\/lib\/random\/)/);
  });
});
