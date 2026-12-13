/**
 * HTML character references. The named set is the complete HTML 4.01 list (252 names) plus `apos`; `lang`/`rang` use the HTML Standard's
 * code points. HTML5 defines about 2,000 further names; they are not decoded here and are left untouched in the output.
 */

const LATIN1 =
  'nbsp iexcl cent pound curren yen brvbar sect uml copy ordf laquo not shy reg macr deg plusmn sup2 sup3 acute micro para middot cedil sup1 ordm raquo frac14 frac12 frac34 iquest Agrave Aacute Acirc Atilde Auml Aring AElig Ccedil Egrave Eacute Ecirc Euml Igrave Iacute Icirc Iuml ETH Ntilde Ograve Oacute Ocirc Otilde Ouml times Oslash Ugrave Uacute Ucirc Uuml Yacute THORN szlig agrave aacute acirc atilde auml aring aelig ccedil egrave eacute ecirc euml igrave iacute icirc iuml eth ntilde ograve oacute ocirc otilde ouml divide oslash ugrave uacute ucirc uuml yacute thorn yuml'.split(' ');

const OTHER: Record<string, number> = {
  quot: 34, amp: 38, apos: 39, lt: 60, gt: 62, OElig: 338, oelig: 339, Scaron: 352, scaron: 353, Yuml: 376, fnof: 402, circ: 710, tilde: 732,
  Alpha: 913, Beta: 914, Gamma: 915, Delta: 916, Epsilon: 917, Zeta: 918, Eta: 919, Theta: 920, Iota: 921, Kappa: 922, Lambda: 923, Mu: 924, Nu: 925, Xi: 926, Omicron: 927, Pi: 928, Rho: 929, Sigma: 931, Tau: 932, Upsilon: 933, Phi: 934, Chi: 935, Psi: 936, Omega: 937,
  alpha: 945, beta: 946, gamma: 947, delta: 948, epsilon: 949, zeta: 950, eta: 951, theta: 952, iota: 953, kappa: 954, lambda: 955, mu: 956, nu: 957, xi: 958, omicron: 959, pi: 960, rho: 961, sigmaf: 962, sigma: 963, tau: 964, upsilon: 965, phi: 966, chi: 967, psi: 968, omega: 969, thetasym: 977, upsih: 978, piv: 982,
  ensp: 8194, emsp: 8195, thinsp: 8201, zwnj: 8204, zwj: 8205, lrm: 8206, rlm: 8207, ndash: 8211, mdash: 8212, lsquo: 8216, rsquo: 8217, sbquo: 8218, ldquo: 8220, rdquo: 8221, bdquo: 8222,
  dagger: 8224, Dagger: 8225, bull: 8226, hellip: 8230, permil: 8240, prime: 8242, Prime: 8243, lsaquo: 8249, rsaquo: 8250, oline: 8254, frasl: 8260, euro: 8364, image: 8465, weierp: 8472, real: 8476, trade: 8482, alefsym: 8501,
  larr: 8592, uarr: 8593, rarr: 8594, darr: 8595, harr: 8596, crarr: 8629, lArr: 8656, uArr: 8657, rArr: 8658, dArr: 8659, hArr: 8660,
  forall: 8704, part: 8706, exist: 8707, empty: 8709, nabla: 8711, isin: 8712, notin: 8713, ni: 8715, prod: 8719, sum: 8721, minus: 8722, lowast: 8727, radic: 8730, prop: 8733, infin: 8734, ang: 8736, and: 8743, or: 8744, cap: 8745, cup: 8746, int: 8747,
  there4: 8756, sim: 8764, cong: 8773, asymp: 8776, ne: 8800, equiv: 8801, le: 8804, ge: 8805, sub: 8834, sup: 8835, nsub: 8836, sube: 8838, supe: 8839, oplus: 8853, otimes: 8855, perp: 8869, sdot: 8901,
  lceil: 8968, rceil: 8969, lfloor: 8970, rfloor: 8971, lang: 0x27e8, rang: 0x27e9, loz: 9674, spades: 9824, clubs: 9827, hearts: 9829, diams: 9830
};

export const NAMED_ENTITIES: ReadonlyMap<string, string> = new Map<string, string>([
  ...LATIN1.map((name, i): [string, string] => [name, String.fromCharCode(160 + i)]),
  ...Object.entries(OTHER).map(([name, cp]): [string, string] => [name, String.fromCodePoint(cp)])
]);

const NAME_BY_CHAR: ReadonlyMap<string, string> = (() => {
  const map = new Map<string, string>();
  for (const [name, ch] of NAMED_ENTITIES) if (!map.has(ch) && name !== 'apos') map.set(ch, name);
  return map;
})();

export type EntityEncodeMode = 'basic' | 'named' | 'decimal' | 'hex';

const BASIC: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

/**
 * basic   — only & < > " ' are replaced (what is needed to show text safely inside HTML text and quoted attributes)
 * named   — basic + every non-ASCII character that has a name (&eacute;), others as decimal references
 * decimal — basic + every non-ASCII character as &#233;
 * hex     — basic + every non-ASCII character as &#xE9;
 * `everything` also encodes ASCII letters, digits and spaces (decimal or hex according to the mode; named falls back to decimal).
 */
export function encodeEntitiesCounted(input: string, mode: EntityEncodeMode, everything = false): { text: string; references: number } {
  let out = '';
  let references = 0;
  for (const ch of input) {
    const cp = ch.codePointAt(0) as number;
    const basic = BASIC[ch];
    if (basic) {
      out += basic;
      references++;
    } else if (mode === 'basic' || ch === '\n' || ch === '\r' || ch === '\t') out += ch;
    else if (cp < 128 && !everything) out += ch;
    // U+0080–U+009F cannot be written as a numeric reference: HTML reads &#x80; as "€" (Windows-1252), so they stay literal
    else if (cp >= 0x80 && cp <= 0x9f) out += ch;
    else {
      references++;
      if (mode === 'named' && NAME_BY_CHAR.has(ch)) out += `&${NAME_BY_CHAR.get(ch)};`;
      else if (mode === 'hex') out += `&#x${cp.toString(16).toUpperCase()};`;
      else out += `&#${cp};`;
    }
  }
  return { text: out, references };
}

export function encodeEntities(input: string, mode: EntityEncodeMode, everything = false): string {
  return encodeEntitiesCounted(input, mode, everything).text;
}

/** Replacement for the C1 range (0x80–0x9F) per the HTML Standard: these are read as Windows-1252. */
const WINDOWS_1252: Record<number, number> = {
  0x80: 0x20ac, 0x82: 0x201a, 0x83: 0x0192, 0x84: 0x201e, 0x85: 0x2026, 0x86: 0x2020, 0x87: 0x2021, 0x88: 0x02c6, 0x89: 0x2030, 0x8a: 0x0160, 0x8b: 0x2039, 0x8c: 0x0152,
  0x8e: 0x017d, 0x91: 0x2018, 0x92: 0x2019, 0x93: 0x201c, 0x94: 0x201d, 0x95: 0x2022, 0x96: 0x2013, 0x97: 0x2014, 0x98: 0x02dc, 0x99: 0x2122, 0x9a: 0x0161, 0x9b: 0x203a,
  0x9c: 0x0153, 0x9e: 0x017e, 0x9f: 0x0178
};

export interface EntityDecodeResult {
  text: string;
  /** Number of references that were replaced. */
  replaced: number;
  /** Named references that are not in the supported table (left unchanged). */
  unknown: string[];
  /** Numeric references that are invalid (null, surrogate, beyond U+10FFFF) and became U+FFFD. */
  invalid: string[];
}

/** Decodes `&name;`, `&#123;` and `&#x7B;`. A reference must end with a semicolon. */
export function decodeEntities(input: string): EntityDecodeResult {
  const unknown = new Set<string>();
  const invalid: string[] = [];
  let replaced = 0;
  const text = input.replace(/&(?:#(\d{1,8})|#[xX]([0-9a-fA-F]{1,8})|([A-Za-z][A-Za-z0-9]{1,31}));/g, (match, dec: string | undefined, hexa: string | undefined, name: string | undefined) => {
    if (name !== undefined) {
      const ch = NAMED_ENTITIES.get(name);
      if (ch === undefined) {
        unknown.add(match);
        return match;
      }
      replaced++;
      return ch;
    }
    let cp = dec !== undefined ? parseInt(dec, 10) : parseInt(hexa as string, 16);
    replaced++;
    if (cp === 0 || cp > 0x10ffff || (cp >= 0xd800 && cp <= 0xdfff)) {
      invalid.push(match);
      return '�';
    }
    if (cp >= 0x80 && cp <= 0x9f && WINDOWS_1252[cp] !== undefined) cp = WINDOWS_1252[cp] as number;
    return String.fromCodePoint(cp);
  });
  return { text, replaced, unknown: [...unknown], invalid };
}
