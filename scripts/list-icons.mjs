// Prints the icon names that may be used in data files and components (src/components/ui/Icon.tsx).
import { readFileSync } from 'node:fs';
const src = readFileSync(new URL('../src/components/ui/Icon.tsx', import.meta.url), 'utf8');
const body = src.slice(src.indexOf('const ICONS = {') + 15, src.indexOf('} satisfies Record'));
const names = [...body.matchAll(/(?:^|[\s,])'?([a-z][a-z0-9-]*)'?\s*:/g)].map((m) => m[1]);
console.log(names.join(' '));
