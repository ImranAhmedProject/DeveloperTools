#!/usr/bin/env node
/**
 * Type-checks only the files you name (plus everything they import) with the project's strict settings.
 * Faster, lighter on memory and free of noise from other people's unfinished files, compared with a full `tsc --noEmit`.
 *
 *   node scripts/typecheck-scope.mjs src/lib/csv src/tools/text-data/formats src/data/tools/text-data-formats.ts
 *
 * Directories are expanded to all .ts/.tsx files below them. Exit code 1 when there are errors.
 */
import { spawnSync } from 'node:child_process';
import { mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
const targets = process.argv.slice(2);
if (targets.length === 0) {
  console.error('usage: node scripts/typecheck-scope.mjs <file-or-dir> [more…]');
  process.exit(2);
}
const include = targets.flatMap((t) => (/\.(ts|tsx)$/.test(t) ? [`../${t}`] : [`../${t.replace(/\/$/, '')}/**/*.ts`, `../${t.replace(/\/$/, '')}/**/*.tsx`]));
mkdirSync(join(root, '.tsbuild'), { recursive: true });
const id = createHash('sha1').update(targets.join('|') + process.pid).digest('hex').slice(0, 8);
const cfg = join(root, '.tsbuild', `scope-${id}.json`);
writeFileSync(
  cfg,
  JSON.stringify({ extends: '../tsconfig.json', compilerOptions: { incremental: false, noEmit: true, plugins: [] }, include: [...include, '../src/**/*.d.ts', '../next-env.d.ts'].filter(Boolean), exclude: ['../node_modules'] }, null, 2)
);
const r = spawnSync(process.execPath, [join(root, 'node_modules/typescript/bin/tsc'), '-p', cfg, '--noEmit', '--pretty', 'false'], { cwd: root, encoding: 'utf8' });
rmSync(cfg, { force: true });
const out = `${r.stdout ?? ''}${r.stderr ?? ''}`.trim();
console.log(out === '' ? 'tsc: no errors' : out);
process.exit(r.status ?? 1);
