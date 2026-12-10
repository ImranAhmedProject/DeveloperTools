/**
 * A tiny, safe inline markup used in content data: `code`, **bold** and [label](url).
 * No raw HTML is ever interpreted — the result is a list of tokens that React renders as elements.
 */
export type InlineToken =
  | { type: 'text'; text: string }
  | { type: 'code'; text: string }
  | { type: 'bold'; text: string }
  | { type: 'link'; text: string; href: string; external: boolean };

const SAFE_HREF = /^(https?:\/\/|\/(?!\/)|#|mailto:)/i;

export function parseInline(input: string): InlineToken[] {
  const out: InlineToken[] = [];
  const re = /`([^`\n]+)`|\*\*([^*\n]+)\*\*|\[([^\]\n]+)\]\(([^)\s]+)\)/g;
  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(input))) {
    if (m.index > last) out.push({ type: 'text', text: input.slice(last, m.index) });
    if (m[1] !== undefined) out.push({ type: 'code', text: m[1] });
    else if (m[2] !== undefined) out.push({ type: 'bold', text: m[2] });
    else if (m[3] !== undefined && m[4] !== undefined) {
      const href = m[4];
      if (SAFE_HREF.test(href)) out.push({ type: 'link', text: m[3], href, external: /^https?:\/\//i.test(href) });
      else out.push({ type: 'text', text: m[0] });
    }
    last = m.index + m[0].length;
  }
  if (last < input.length) out.push({ type: 'text', text: input.slice(last) });
  return out;
}

/** Plain text of inline markup (for meta descriptions, search text and reading-time estimates). */
export function stripInline(input: string): string {
  return parseInline(input)
    .map((t) => t.text)
    .join('');
}
