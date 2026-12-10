/**
 * The complete, fixed list of tool slugs (= URL: /tools/<slug>). A tool that is not listed here cannot be registered, and a typo in a
 * `related` list is a compile error. tests/registry.test.ts checks that every slug has metadata AND a loader.
 */
export const TOOL_SLUGS = [
  // A · Text & Data
  'json-formatter', 'json-validator', 'json-minifier', 'xml-formatter', 'xml-validator', 'yaml-formatter', 'json-to-yaml', 'yaml-to-json',
  'csv-to-json', 'json-to-csv', 'markdown-editor', 'text-case-converter', 'word-counter', 'whitespace-cleaner', 'text-diff-checker', 'line-by-line-compare',
  // B · Encoding & Decoding
  'base64-encoder', 'base64-decoder', 'url-encoder', 'url-decoder', 'html-entity-encoder', 'html-entity-decoder', 'jwt-decoder', 'unicode-converter',
  'binary-converter', 'hex-converter', 'sha256-generator', 'uuid-generator', 'unix-timestamp-converter',
  // C · HTML, CSS & Frontend
  'html-formatter', 'css-formatter', 'javascript-formatter', 'html-minifier', 'css-minifier', 'javascript-minifier', 'css-gradient-generator',
  'css-box-shadow-generator', 'css-border-radius-generator', 'css-flexbox-playground', 'css-grid-playground', 'css-clamp-calculator', 'px-to-rem', 'rem-to-px',
  'color-picker', 'hex-to-rgb', 'rgb-to-hex', 'hsl-color-converter', 'svg-viewer', 'svg-optimizer', 'meta-tag-generator', 'favicon-generator', 'open-graph-generator',
  // D · Developer Generators (uuid-generator is listed under B and also appears here)
  'random-number-generator', 'random-string-generator', 'password-generator', 'qr-code-generator', 'lorem-ipsum-generator', 'css-snippet-generator',
  'robots-txt-generator', 'sitemap-generator', 'html-boilerplate-generator', 'css-reset-generator', 'javascript-boilerplate-generator',
  // E · Validation & Testing
  'regex-tester', 'json-schema-validator', 'url-validator', 'email-validator', 'html-previewer', 'css-playground', 'javascript-playground', 'code-diff-checker',
  'password-strength-analyzer',
  // F · API & Web Development Utilities
  'http-status-codes', 'http-headers-reference', 'mime-types-reference', 'url-parser', 'query-string-parser', 'rest-api-tester', 'request-header-inspector',
  'browser-info-viewer', 'user-agent-parser', 'cookie-guide'
] as const;

export type ToolSlug = (typeof TOOL_SLUGS)[number];
