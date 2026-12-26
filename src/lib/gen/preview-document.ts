/**
 * Builds the small, self-contained HTML documents that the generators show in a sandboxed preview frame
 * (<iframe sandbox="" srcdoc="…">: no scripts, no forms, no network, its own empty origin). The Content-Security-Policy in the
 * document is a second lock: even if the frame attribute were ever removed, the page could only use inline styles and data: images.
 * Pure functions, unit-tested in preview-document.test.ts.
 */

const CSP = "default-src 'none'; style-src 'unsafe-inline'; img-src data:; font-src data:";

/** A style sheet must not be able to end the <style> element it sits in. */
export function safeStyleText(css: string): string {
  return css.replace(/<\/(style)/gi, '<\\/$1').replace(/<!--/g, '<\\!--');
}

export function escapeHtml(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

export interface PreviewDocumentOptions {
  /** Style sheets, in order. Each one goes into its own <style> element. */
  styles?: readonly string[];
  /** Markup of the page body. Must come from this site's own samples, never from visitors (visitor text goes through escapeHtml). */
  body: string;
  lang?: string;
  dir?: 'ltr' | 'rtl';
  /** Class names for <body>. */
  bodyClass?: string;
}

export function previewDocument({ styles = [], body, lang = 'en', dir = 'ltr', bodyClass }: PreviewDocumentOptions): string {
  const style = styles.map((s) => `<style>\n${safeStyleText(s)}\n</style>`).join('\n');
  const cls = bodyClass ? ` class="${escapeHtml(bodyClass)}"` : '';
  return `<!doctype html>
<html lang="${escapeHtml(lang)}" dir="${dir}">
<head>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="${CSP}">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light">
<title>Preview</title>
${style}
</head>
<body${cls}>
${body}
</body>
</html>`;
}

/** An inline SVG as a data: address, for <img src>. */
export function svgDataUri(svg: string): string {
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

const SAMPLE_IMAGE = svgDataUri(
  '<svg xmlns="http://www.w3.org/2000/svg" width="640" height="200" viewBox="0 0 640 200"><rect width="640" height="200" fill="#dbe7ff"/><circle cx="120" cy="100" r="60" fill="#5b8def"/><rect x="220" y="50" width="360" height="30" rx="6" fill="#5b8def"/><rect x="220" y="110" width="260" height="30" rx="6" fill="#9db9f5"/></svg>'
);

/**
 * The page that shows what a reset does. It contains one example of every kind of element that a reset touches, and its own CSS
 * (`RESET_SAMPLE_CSS`) is deliberately ordinary: it comes after the reset and uses a class that sets display: flex on a hidden box.
 */
export const RESET_SAMPLE_BODY = `<main class="demo">
<h1>Page title</h1>
<h2>Section heading</h2>
<p>A paragraph with a very long word that has no break opportunity: Supercalifragilisticexpialidocious_Supercalifragilisticexpialidocious_Supercalifragilisticexpialidocious, and a <a href="#sample">link</a>.</p>
<ul role="list" id="list-role"><li>List marked role="list"</li><li>Second item</li></ul>
<ul id="list-plain"><li>A plain list</li><li>Second item</li></ul>
<ol id="list-ordered"><li>First</li><li>Second</li></ol>
<div class="box" id="box">A box with width: 100%, padding and a border</div>
<img id="image" src="${SAMPLE_IMAGE}" width="640" height="200" alt="Sample picture, 640 by 200">
<table id="table"><thead><tr><th>Name</th><th>Role</th></tr></thead><tbody><tr><td>Ada</td><td>Engineer</td></tr><tr><td>Grace</td><td>Admiral</td></tr></tbody></table>
<form><p><input id="field" value="Text field"> <select id="select"><option>Select</option></select> <button type="button" id="button">Button</button></p><p><textarea id="area" rows="2">Text area</textarea></p></form>
<div class="flexbox" id="hidden-box" hidden>This box has the hidden attribute, and display: flex in the page’s own CSS.</div>
</main>`;

export const RESET_SAMPLE_CSS = `body { font-family: Georgia, 'Times New Roman', serif; font-size: 15px; color: #1b1b1b; background: #fff; }
.demo { padding: 10px; }
.box { width: 100%; padding: 12px; border: 4px solid #3a6fd8; background: #eef3ff; }
.flexbox { display: flex; padding: 8px; border: 2px dashed #c0392b; color: #c0392b; }
th, td { border: 1px solid #999; padding: 2px 6px; }`;
