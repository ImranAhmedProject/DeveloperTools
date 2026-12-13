/** Percent-encoding (RFC 3986) in three flavours that browsers and servers really use. */

export type UrlEncodeMode = 'component' | 'uri' | 'form';

const encoder = new TextEncoder();
const hex = (b: number): string => '%' + b.toString(16).toUpperCase().padStart(2, '0');

/** Characters that encodeURI leaves alone besides letters and digits (identical to JavaScript's encodeURI, so "[" and "]" are encoded). */
const URI_SAFE = new Set("-_.!~*'();/?:@&=+$,#".split(''));
/** Characters that encodeURIComponent leaves alone besides letters and digits. */
const COMPONENT_SAFE = new Set("-_.!~*'()".split(''));
/** application/x-www-form-urlencoded (WHATWG URL Standard) leaves only these. */
const FORM_SAFE = new Set('*-._'.split(''));

export interface UrlEncodeResult {
  ok: boolean;
  text: string;
  /** Present when the input contains a lone UTF-16 surrogate, which cannot be encoded as UTF-8. */
  error?: { message: string; hint: string; index: number };
}

export function encodeUrl(input: string, mode: UrlEncodeMode, { strict = false }: { strict?: boolean } = {}): UrlEncodeResult {
  const safe = mode === 'uri' ? URI_SAFE : mode === 'form' ? FORM_SAFE : COMPONENT_SAFE;
  let out = '';
  for (let i = 0; i < input.length; ) {
    const cp = input.codePointAt(i) as number;
    const ch = String.fromCodePoint(cp);
    const width = ch.length;
    if (cp >= 0xd800 && cp <= 0xdfff) {
      return { ok: false, text: out, error: { message: `The text contains an unpaired surrogate (U+${cp.toString(16).toUpperCase()}) at index ${i}, which has no UTF-8 form.`, hint: 'Remove the broken character; it usually comes from cutting an emoji in half.', index: i } };
    }
    const isAlnum = (cp >= 48 && cp <= 57) || (cp >= 65 && cp <= 90) || (cp >= 97 && cp <= 122);
    if (mode === 'form' && ch === ' ') out += '+';
    else if (isAlnum || (safe.has(ch) && !(strict && mode !== 'form' && "!'()*".includes(ch)))) out += ch;
    else for (const b of encoder.encode(ch)) out += hex(b);
    i += width;
  }
  return { ok: true, text: out };
}

export interface UrlDecodeResult {
  ok: boolean;
  text: string;
  error?: { message: string; hint: string; index: number };
}

/** Decodes %XX sequences as UTF-8. Reports the exact position of a malformed sequence instead of throwing. */
export function decodeUrl(input: string, { plusAsSpace = false }: { plusAsSpace?: boolean } = {}): UrlDecodeResult {
  let out = '';
  let i = 0;
  while (i < input.length) {
    const ch = input[i] as string;
    if (ch === '+' && plusAsSpace) {
      out += ' ';
      i++;
      continue;
    }
    if (ch !== '%') {
      out += ch;
      i++;
      continue;
    }
    // collect a run of consecutive %XX sequences and decode it as UTF-8 together
    const start = i;
    const bytes: number[] = [];
    while (input[i] === '%') {
      const digits = input.slice(i + 1, i + 3);
      if (!/^[0-9a-fA-F]{2}$/.test(digits)) {
        return { ok: false, text: out, error: { message: `Malformed percent sequence "${input.slice(i, i + 3)}" at position ${i + 1}.`, hint: '"%" must be followed by exactly two hexadecimal digits. If you meant a literal percent sign, write it as %25.', index: i } };
      }
      bytes.push(parseInt(digits, 16));
      i += 3;
    }
    try {
      out += new TextDecoder('utf-8', { fatal: true }).decode(Uint8Array.from(bytes));
    } catch {
      return { ok: false, text: out, error: { message: `The sequence ${input.slice(start, i)} at position ${start + 1} is not valid UTF-8.`, hint: 'The text may have been encoded with another character set (for example Latin-1). Decode it with that charset instead.', index: start } };
    }
  }
  return { ok: true, text: out };
}

/** One row per changed character, for the "what changed" table. */
export function changedCharacters(original: string, mode: UrlEncodeMode): Array<{ char: string; encoded: string }> {
  const seen = new Map<string, string>();
  for (const ch of original) {
    if (seen.has(ch)) continue;
    const r = encodeUrl(ch, mode);
    if (r.ok && r.text !== ch) seen.set(ch, r.text);
  }
  return [...seen].map(([char, encoded]) => ({ char, encoded }));
}
