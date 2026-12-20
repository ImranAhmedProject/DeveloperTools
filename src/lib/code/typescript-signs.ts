/** True when the code has typical TypeScript-only syntax (type annotations, interfaces, enums …). A hint for error messages, not a parser. */
const TS_SIGNS = /(?:\b(?:interface|enum|namespace|declare|implements|readonly)\s+\w|\b(?:let|const|var)\s+\w+\s*:\s*\w|\)\s*:\s*(?:void|string|number|boolean|any|unknown|never|Promise<)|<\w+(?:\s*,\s*\w+)*>\s*\(|\bas\s+(?:const|string|number|any|unknown)\b|\w\?\s*:\s*\w)/;

export const looksLikeTypeScript = (source: string): boolean => TS_SIGNS.test(source);
