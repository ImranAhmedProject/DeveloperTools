import DOMPurify from 'dompurify';

/**
 * Makes HTML produced from user-written Markdown safe to show on the page. Browser only (it needs a DOM).
 *
 * What survives: ordinary text formatting, lists, tables, code, images (http/https and small data: images) and
 * links (http, https, mailto, tel). What is removed: scripts, styles, forms and form controls (except disabled task-list
 * checkboxes), iframes, objects, SVG/MathML, event-handler attributes, ids/names (DOM clobbering), `javascript:` links.
 * Every link opens in a new tab with rel="noopener noreferrer"; images are fetched without sending a Referer.
 */

type Purifier = ReturnType<typeof DOMPurify>;
let purifier: Purifier | null = null;

const SAFE_LINK = /^(?:https?:|mailto:|tel:)/i;
const SAFE_IMAGE = /^(?:https?:\/\/|data:image\/(?:png|gif|jpe?g|webp|avif);)/i;

function createPurifier(): Purifier | null {
  if (typeof window === 'undefined') return null;
  const instance = DOMPurify(window);
  if (!instance.isSupported) return null;

  instance.addHook('afterSanitizeAttributes', (node) => {
    const tag = node.nodeName;
    if (tag === 'A') {
      const href = node.getAttribute?.('href')?.trim() ?? '';
      if (SAFE_LINK.test(href)) {
        node.setAttribute('target', '_blank');
        node.setAttribute('rel', 'noopener noreferrer');
      } else {
        // In-page (#heading) and relative links would navigate away from the editor and lose the text, so they are inert here.
        node.removeAttribute('href');
        node.removeAttribute('target');
      }
    } else if (tag === 'IMG') {
      const src = node.getAttribute?.('src')?.trim() ?? '';
      if (!SAFE_IMAGE.test(src)) {
        // An image that can not be shown (relative or script URL) would only leave an empty box behind.
        node.parentNode?.removeChild(node);
        return;
      }
      node.setAttribute('referrerpolicy', 'no-referrer');
      node.setAttribute('loading', 'lazy');
      node.setAttribute('decoding', 'async');
    } else if (tag === 'INPUT') {
      if (node.getAttribute?.('type') !== 'checkbox') {
        node.parentNode?.removeChild(node);
        return;
      }
      for (const name of Array.from(node.getAttributeNames())) {
        if (name !== 'type' && name !== 'checked') node.removeAttribute(name);
      }
      node.setAttribute('disabled', '');
    }
  });
  return instance;
}

/** Returns sanitised HTML, or `null` when no DOM is available (server render) — never the unsanitised input. */
export function sanitizeMarkdownHtml(html: string): string | null {
  purifier ??= createPurifier();
  if (!purifier) return null;
  return purifier.sanitize(html, {
    USE_PROFILES: { html: true },
    FORBID_TAGS: ['style', 'form', 'button', 'textarea', 'select', 'option', 'optgroup', 'iframe', 'frame', 'frameset', 'object', 'embed', 'link', 'meta', 'base', 'template', 'dialog', 'noscript', 'script'],
    FORBID_ATTR: ['style', 'id', 'name', 'srcset', 'form', 'formaction', 'formmethod', 'formtarget', 'autofocus', 'srcdoc', 'ping', 'is'],
    ALLOW_DATA_ATTR: false
  });
}
