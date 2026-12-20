import { defineConfig, globalIgnores } from 'eslint/config';
import nextVitals from 'eslint-config-next/core-web-vitals';
import nextTs from 'eslint-config-next/typescript';

export default defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    // Tool previews show user-provided files as blob:/data: URLs (favicon, SVG, image previews). next/image cannot optimise those,
    // so a plain <img> is the correct element there. Nothing else is relaxed.
    files: ['src/tools/**/*.{ts,tsx}', 'src/components/ui/**/*.{ts,tsx}'],
    rules: { '@next/next/no-img-element': 'off' }
  },
  globalIgnores(['.next/**', '.next-*/**', 'out/**', 'build/**', 'coverage/**', 'next-env.d.ts', 'public/**', 'scripts/**', '.tsbuild/**', '.harness/**'])
]);
