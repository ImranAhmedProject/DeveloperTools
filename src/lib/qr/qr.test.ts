import jsQR from 'jsqr';
import { describe, expect, it } from 'vitest';
import { buildPayload, defaultFields, vcardEscape, wifiEscape, type PayloadFields, type PayloadKind } from './payloads';
import { BYTE_CAPACITY, checkColors, ECC_LEVELS, encodeQr, normalizeHex, pixelLayout, qrPath, qrSvg, totalModules, type Ecc, type QrSymbol } from './qr';

/** Paints the dark runs of `qrPath` into RGBA pixels (white page, black modules), the way a browser would, and returns them for jsQR. */
function rasterize(symbol: QrSymbol, margin: number, scale: number): { data: Uint8ClampedArray; width: number } {
  const total = totalModules(symbol, margin);
  const width = total * scale;
  const data = new Uint8ClampedArray(width * width * 4).fill(255);
  const runs = [...qrPath(symbol, margin).matchAll(/M(\d+) (\d+)h(\d+)v1h-(\d+)z/g)];
  for (const [, xs, ys, w1, w2] of runs) {
    expect(w1).toBe(w2);
    const [x, y, w] = [Number(xs), Number(ys), Number(w1)];
    for (let py = y * scale; py < (y + 1) * scale; py++) {
      for (let px = x * scale; px < (x + w) * scale; px++) {
        const i = (py * width + px) * 4;
        data[i] = data[i + 1] = data[i + 2] = 0;
      }
    }
  }
  return { data, width };
}

function decode(text: string, ecc: Ecc, margin = 4, scale = 4): string | null {
  const made = encodeQr(text, ecc);
  if (!made.ok) throw new Error(made.error);
  const { data, width } = rasterize(made.symbol, margin, scale);
  return jsQR(data, width, width)?.data ?? null;
}

describe('encodeQr', () => {
  it('reports the size, version and encoding mode', () => {
    const r = encodeQr('HELLO WORLD', 'M');
    if (!r.ok) throw new Error(r.error);
    expect(r.symbol.version).toBe(1);
    expect(r.symbol.size).toBe(21);
    expect(r.symbol.modules).toHaveLength(21 * 21);
    expect(r.symbol.modes).toEqual(['Alphanumeric']);
    expect(r.symbol.bytes).toBe(11);
    const digits = encodeQr('0123456789', 'L');
    if (!digits.ok) throw new Error(digits.error);
    expect(digits.symbol.modes).toEqual(['Numeric']);
    const mixed = encodeQr('hello', 'Q');
    if (!mixed.ok) throw new Error(mixed.error);
    expect(mixed.symbol.modes).toEqual(['Byte']);
  });

  it('needs something to encode', () => {
    expect(encodeQr('', 'M')).toEqual({ ok: false, error: 'There is nothing to put in the code yet.' });
  });

  it('fits exactly the documented number of bytes at each level, and explains when there is too much', () => {
    for (const ecc of ECC_LEVELS) {
      const cap = BYTE_CAPACITY[ecc];
      expect(encodeQr('a'.repeat(cap), ecc).ok, `${ecc} at ${cap}`).toBe(true);
      const over = encodeQr('a'.repeat(cap + 1), ecc);
      expect(over.ok, `${ecc} at ${cap + 1}`).toBe(false);
      if (!over.ok) {
        expect(over.error).toMatch(/Too much data/);
        expect(over.error).toContain(cap.toLocaleString('en'));
        expect(over.error.includes('lower error-correction level')).toBe(ecc !== 'L');
      }
    }
  });

  it('counts bytes, not characters, for non-English text', () => {
    const r = encodeQr('বাংলা', 'M');
    if (!r.ok) throw new Error(r.error);
    expect(r.symbol.bytes).toBe(15);
  });

  it('versions grow with the amount of data and reach 177 modules at version 40', () => {
    const big = encodeQr('a'.repeat(BYTE_CAPACITY.L), 'L');
    if (!big.ok) throw new Error(big.error);
    expect(big.symbol.version).toBe(40);
    expect(big.symbol.size).toBe(177);
  });
});

describe('what a scanner reads back (jsQR decodes the pixels drawn from our path)', () => {
  const samples: Array<[string, string]> = [
    ['a web link', 'https://developer.imrantech.cyou/tools/qr-code-generator?ref=qr'],
    ['digits only', '0123456789012345678901234567890123456789'],
    ['capital letters', 'HTTPS://EXAMPLE.COM/ABC-123 $%*+-./:'],
    ['Bangla text', 'বাংলাদেশ থেকে ইমরান'],
    ['emoji and accents', 'Café ☕ naïve 🙂 日本語'],
    ['long text', 'The quick brown fox jumps over the lazy dog. '.repeat(22)],
    ['a line break', 'line one\nline two\r\nline three']
  ];
  for (const [name, text] of samples) {
    for (const ecc of ECC_LEVELS) {
      it(`${name} at level ${ecc}`, () => {
        expect(decode(text, ecc)).toBe(text);
      });
    }
  }

  it('reads back every kind of content we build', () => {
    const filled: { [K in PayloadKind]: PayloadFields[K] } = {
      text: { text: 'https://example.com/a?b=c&d=e' },
      wifi: { ssid: 'Home;Net', password: 'p\\a:ss,word"1', security: 'WPA', hidden: true },
      email: { to: 'hello@example.com', subject: 'Hi there', body: 'Line 1\nLine 2 & more' },
      phone: { number: '+880 1712-345678' },
      sms: { number: '+8801712345678', message: 'ঠিক আছে 👍' },
      geo: { latitude: '23.8103', longitude: '90.4125' },
      vcard: { ...defaultFields.vcard, firstName: 'Imran', lastName: 'Ahmed', organization: 'ImranTech', email: 'imran@example.com', phone: '+8801712345678', website: 'https://www.imrantech.cyou/', city: 'Dhaka', country: 'Bangladesh', note: 'Line one\nLine two; with, punctuation' }
    };
    for (const kind of Object.keys(filled) as PayloadKind[]) {
      const p = buildPayload(kind, filled[kind] as never);
      if (!p.ok) throw new Error(`${kind}: ${p.error}`);
      expect(decode(p.text, 'M'), kind).toBe(p.text);
    }
  });

  it('still reads with a smaller quiet zone and at 1, 2 and 8 pixels per module', () => {
    expect(decode('quiet zone test', 'M', 2, 4)).toBe('quiet zone test');
    for (const scale of [1, 2, 8]) expect(decode('scale test 12345', 'Q', 4, scale)).toBe('scale test 12345');
  });
});

describe('drawing', () => {
  const symbol = (() => {
    const r = encodeQr('draw', 'L');
    if (!r.ok) throw new Error(r.error);
    return r.symbol;
  })();

  it('the path covers exactly the dark modules', () => {
    const margin = 3;
    const covered = new Set<string>();
    for (const [, xs, ys, w] of qrPath(symbol, margin).matchAll(/M(\d+) (\d+)h(\d+)v1h-\d+z/g)) {
      for (let i = 0; i < Number(w); i++) covered.add(`${Number(xs) + i},${ys}`);
    }
    let dark = 0;
    for (let y = 0; y < symbol.size; y++) {
      for (let x = 0; x < symbol.size; x++) {
        const isDark = symbol.modules[y * symbol.size + x] === 1;
        if (isDark) dark++;
        expect(covered.has(`${x + margin},${y + margin}`), `${x},${y}`).toBe(isDark);
      }
    }
    expect(covered.size).toBe(dark);
    expect(dark).toBeGreaterThan(100);
  });

  it('builds an SVG with a quiet zone, optional background and size', () => {
    const svg = qrSvg(symbol, { margin: 4, foreground: '#112233', background: '#ffffff', pixels: 290 });
    expect(svg).toMatch(/^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" viewBox="0 0 29 29" width="290" height="290" shape-rendering="crispEdges">/);
    expect(svg).toContain('<rect width="29" height="29" fill="#ffffff"/>');
    expect(svg).toContain('<path fill="#112233" d="M');
    const bare = qrSvg(symbol, { margin: 0, foreground: '#000000', background: null });
    expect(bare).toContain('viewBox="0 0 21 21"');
    expect(bare).not.toContain('<rect');
    expect(bare).not.toContain('width="');
    expect(qrSvg(symbol, { margin: 1, foreground: '#000000', background: null, title: 'A "quoted" <title> & more' })).toContain('role="img" aria-label="A &quot;quoted&quot; &lt;title&gt; &amp; more"');
  });

  it('picks whole pixels per module', () => {
    expect(pixelLayout(symbol, 4, 290)).toEqual({ scale: 10, total: 29, pixels: 290 });
    expect(pixelLayout(symbol, 4, 300)).toEqual({ scale: 10, total: 29, pixels: 290 });
    expect(pixelLayout(symbol, 4, 10)).toEqual({ scale: 1, total: 29, pixels: 29 });
  });
});

describe('colours', () => {
  it('normalizes hex colours', () => {
    expect(normalizeHex('#ABC')).toBe('#aabbcc');
    expect(normalizeHex('112233')).toBe('#112233');
    expect(normalizeHex(' #FFFFFF ')).toBe('#ffffff');
    for (const bad of ['', '#12', '#12345', '#1234567', 'red', '#gggggg', '#11223344']) expect(normalizeHex(bad)).toBeNull();
  });

  it('accepts dark on light, warns about light on dark, low contrast and transparency', () => {
    expect(checkColors('#000000', '#ffffff')).toEqual({ warnings: [], ratio: 21 });
    expect(checkColors('#1a365d', '#fffdf5').warnings).toEqual([]);
    expect(checkColors('#ffffff', '#000000').warnings.join(' ')).toMatch(/lighter than the background/);
    const low = checkColors('#aaaaaa', '#ffffff');
    expect(low.warnings.join(' ')).toMatch(/contrast is low \(2\.3 to 1\)/);
    expect(checkColors('#000000', null).warnings.join(' ')).toMatch(/transparent background/);
    expect(checkColors('nope', '#ffffff')).toEqual({ warnings: [], ratio: null });
  });
});

/* ------------------------------------------------------------------------------------------------ payloads */

const wifi = (patch: Partial<PayloadFields['wifi']>) => buildPayload('wifi', { ...defaultFields.wifi, ...patch });
const ok = (r: ReturnType<typeof buildPayload>): { text: string; notes: string[] } => {
  if (!r.ok) throw new Error(r.error);
  return r;
};
const error = (r: ReturnType<typeof buildPayload>): string => {
  if (r.ok) throw new Error(`expected an error, got ${r.text}`);
  return r.error;
};

describe('Wi-Fi payload', () => {
  it('writes the WIFI: format', () => {
    expect(ok(wifi({ ssid: 'Home', password: 'pass1234' })).text).toBe('WIFI:T:WPA;S:Home;P:pass1234;;');
    expect(ok(wifi({ ssid: 'Home', password: 'pass1234', hidden: true })).text).toBe('WIFI:T:WPA;S:Home;P:pass1234;H:true;;');
    expect(ok(wifi({ ssid: 'Cafe', security: 'nopass' })).text).toBe('WIFI:T:nopass;S:Cafe;;');
    expect(ok(wifi({ ssid: 'Cafe', security: 'nopass', password: 'ignored', hidden: true })).text).toBe('WIFI:T:nopass;S:Cafe;H:true;;');
    expect(ok(wifi({ ssid: 'Old', password: '12345', security: 'WEP' })).text).toBe('WIFI:T:WEP;S:Old;P:12345;;');
  });

  it('escapes the special characters with a backslash', () => {
    expect(wifiEscape('foo;bar\\baz')).toBe('foo\\;bar\\\\baz');
    expect(wifiEscape('a:b,c"d')).toBe('a\\:b\\,c\\"d');
    expect(ok(wifi({ ssid: 'My;Net', password: 'p:w,"\\' })).text).toBe('WIFI:T:WPA;S:My\\;Net;P:p\\:w\\,\\"\\\\;;');
    expect(wifiEscape('plain text 123')).toBe('plain text 123');
  });

  it('checks the input', () => {
    expect(error(wifi({ ssid: '', password: 'pass1234' }))).toMatch(/network name/);
    expect(error(wifi({ ssid: 'x'.repeat(33), password: 'pass1234' }))).toMatch(/at most 32 bytes.*33 bytes/);
    expect(ok(wifi({ ssid: 'x'.repeat(32), password: 'pass1234' })).text).toContain('S:' + 'x'.repeat(32));
    expect(error(wifi({ ssid: 'বাংলা-নেটওয়ার্ক', password: 'pass1234' }))).toMatch(/32 bytes/);
    expect(error(wifi({ ssid: 'Home', password: '' }))).toMatch(/Enter the Wi-Fi password/);
  });

  it('warns about weak or odd passwords and explains who can read the code', () => {
    expect(ok(wifi({ ssid: 'Home', password: 'short' })).notes.join(' ')).toMatch(/8 to 63 characters.*has 5/);
    expect(ok(wifi({ ssid: 'Home', password: 'g'.repeat(64) })).notes.join(' ')).toMatch(/8 to 63 characters.*has 64/);
    expect(ok(wifi({ ssid: 'Home', password: 'f'.repeat(64) })).notes.join(' ')).not.toMatch(/8 to 63/);
    expect(ok(wifi({ ssid: 'Home', password: '12345678' })).notes.join(' ')).toMatch(/can read the password/);
    expect(ok(wifi({ ssid: 'Old', password: '12345', security: 'WEP' })).notes.join(' ')).toMatch(/WEP is obsolete/);
    expect(ok(wifi({ ssid: 'Cafe', security: 'nopass' })).notes.join(' ')).toMatch(/open network/);
  });
});

describe('email, phone and SMS payloads', () => {
  it('writes mailto links (RFC 6068)', () => {
    expect(ok(buildPayload('email', { to: 'hello@example.com', subject: '', body: '' })).text).toBe('mailto:hello@example.com');
    expect(ok(buildPayload('email', { to: 'a@b.co', subject: 'Hello there', body: 'Line 1\nLine 2 & more' })).text).toBe('mailto:a@b.co?subject=Hello%20there&body=Line%201%0D%0ALine%202%20%26%20more');
    expect(ok(buildPayload('email', { to: 'a@b.co, c+tag@d.org;e@f.io', subject: '', body: 'x' })).text).toBe('mailto:a@b.co,c+tag@d.org,e@f.io?body=x');
    expect(ok(buildPayload('email', { to: 'a@b.co', subject: 'ঠিক আছে', body: '' })).text).toBe('mailto:a@b.co?subject=%E0%A6%A0%E0%A6%BF%E0%A6%95%20%E0%A6%86%E0%A6%9B%E0%A7%87');
  });

  it('checks email addresses', () => {
    expect(error(buildPayload('email', { to: '', subject: 's', body: '' }))).toMatch(/address the email should go to/);
    expect(error(buildPayload('email', { to: 'not-an-email', subject: '', body: '' }))).toMatch(/“not-an-email” does not look like an email address/);
    expect(error(buildPayload('email', { to: 'a@b.co, bad@', subject: '', body: '' }))).toMatch(/“bad@”/);
    expect(error(buildPayload('email', { to: 'a b@c.com', subject: '', body: '' }))).toMatch(/does not look like/);
  });

  it('writes tel links (RFC 3966) from tidy or messy numbers', () => {
    expect(ok(buildPayload('phone', { number: '+880 1712-345678' })).text).toBe('tel:+8801712345678');
    expect(ok(buildPayload('phone', { number: '(02) 555.1234' })).text).toBe('tel:025551234');
    expect(ok(buildPayload('phone', { number: '999' })).text).toBe('tel:999');
    expect(ok(buildPayload('phone', { number: '+8801712345678' })).notes).toEqual([]);
    expect(ok(buildPayload('phone', { number: '01712345678' })).notes.join(' ')).toMatch(/no country code.*\+880/);
  });

  it('checks phone numbers', () => {
    expect(error(buildPayload('phone', { number: '' }))).toBe('Enter a phone number.');
    expect(error(buildPayload('phone', { number: '01712-abc' }))).toMatch(/digits, spaces, dashes/);
    expect(error(buildPayload('phone', { number: '12' }))).toMatch(/at least 3 digits/);
    expect(error(buildPayload('phone', { number: '1+2345' }))).toMatch(/only at the very start/);
    expect(error(buildPayload('phone', { number: '+1234567890123456' }))).toMatch(/at most 15 digits.*has 16/);
    expect(error(buildPayload('phone', { number: '1'.repeat(21) }))).toMatch(/more than any phone number/);
  });

  it('writes sms links (RFC 5724) with a percent-encoded message', () => {
    expect(ok(buildPayload('sms', { number: '+15105550101', message: '' })).text).toBe('sms:+15105550101');
    expect(ok(buildPayload('sms', { number: '+1 510 555 0101', message: 'hello there' })).text).toBe('sms:+15105550101?body=hello%20there');
    expect(ok(buildPayload('sms', { number: '+1510', message: 'a&b=c?d' })).text).toBe('sms:+1510?body=a%26b%3Dc%3Fd');
  });

  it('warns when a message needs several SMS parts, with the shorter limit for Bangla', () => {
    expect(ok(buildPayload('sms', { number: '+8801', message: 'a'.repeat(160) })).notes).toEqual([]);
    expect(ok(buildPayload('sms', { number: '+8801', message: 'a'.repeat(161) })).notes.join(' ')).toMatch(/161 characters/);
    expect(ok(buildPayload('sms', { number: '+8801', message: 'আ'.repeat(70) })).notes).toEqual([]);
    expect(ok(buildPayload('sms', { number: '+8801', message: 'আ'.repeat(71) })).notes.join(' ')).toMatch(/71 characters.*70/);
  });
});

describe('location payload', () => {
  it('writes geo links (RFC 5870)', () => {
    expect(ok(buildPayload('geo', { latitude: '23.8103', longitude: '90.4125' })).text).toBe('geo:23.8103,90.4125');
    expect(ok(buildPayload('geo', { latitude: ' -33.8688 ', longitude: '+151.2093' })).text).toBe('geo:-33.8688,151.2093');
    expect(ok(buildPayload('geo', { latitude: '0.0', longitude: '-0' })).text).toBe('geo:0,0');
    expect(ok(buildPayload('geo', { latitude: '90', longitude: '-180' })).text).toBe('geo:90,-180');
    expect(ok(buildPayload('geo', { latitude: '40.7100000', longitude: '.5' })).text).toBe('geo:40.71,0.5');
  });

  it('checks the coordinates', () => {
    expect(error(buildPayload('geo', { latitude: '', longitude: '1' }))).toBe('Enter the latitude.');
    expect(error(buildPayload('geo', { latitude: '1', longitude: '' }))).toBe('Enter the longitude.');
    expect(error(buildPayload('geo', { latitude: '23.8N', longitude: '1' }))).toMatch(/latitude “23.8N” is not a number.*decimal degrees/);
    expect(error(buildPayload('geo', { latitude: '1e3', longitude: '1' }))).toMatch(/not a number/);
    expect(error(buildPayload('geo', { latitude: '90.5', longitude: '1' }))).toMatch(/latitude must be between -90 and 90/);
    expect(error(buildPayload('geo', { latitude: '1', longitude: '181' }))).toMatch(/longitude must be between -180 and 180/);
    expect(error(buildPayload('geo', { latitude: '23,8', longitude: '1' }))).toMatch(/not a number/);
  });
});

describe('contact card payload', () => {
  const card = (patch: Partial<PayloadFields['vcard']>) => buildPayload('vcard', { ...defaultFields.vcard, ...patch });

  it('writes vCard 3.0 with CRLF line ends', () => {
    const r = ok(card({ firstName: 'Imran', lastName: 'Ahmed', organization: 'ImranTech', jobTitle: 'Developer', phone: '+880 1712-345678', email: 'imran@example.com', website: 'https://www.imrantech.cyou/', street: '1 Main Rd', city: 'Dhaka', region: 'Dhaka', postalCode: '1200', country: 'Bangladesh', note: 'Hi' }));
    expect(r.text.split('\r\n')).toEqual([
      'BEGIN:VCARD',
      'VERSION:3.0',
      'N:Ahmed;Imran;;;',
      'FN:Imran Ahmed',
      'ORG:ImranTech',
      'TITLE:Developer',
      'TEL;TYPE=CELL:+8801712345678',
      'EMAIL;TYPE=INTERNET:imran@example.com',
      'URL:https://www.imrantech.cyou/',
      'ADR;TYPE=WORK:;;1 Main Rd;Dhaka;Dhaka;1200;Bangladesh',
      'NOTE:Hi',
      'END:VCARD'
    ]);
  });

  it('works with only a name, or only an organization', () => {
    expect(ok(card({ firstName: 'Imran' })).text).toBe('BEGIN:VCARD\r\nVERSION:3.0\r\nN:;Imran;;;\r\nFN:Imran\r\nEND:VCARD');
    expect(ok(card({ organization: 'ImranTech' })).text).toBe('BEGIN:VCARD\r\nVERSION:3.0\r\nN:;;;;\r\nFN:ImranTech\r\nORG:ImranTech\r\nEND:VCARD');
  });

  it('escapes commas, semicolons, backslashes and line breaks in text values', () => {
    expect(vcardEscape('a,b;c\\d\ne')).toBe('a\\,b\\;c\\\\d\\ne');
    expect(ok(card({ firstName: 'A;B', note: 'one\ntwo, three' })).text).toContain('NOTE:one\\ntwo\\, three');
    expect(ok(card({ firstName: 'A;B' })).text).toContain('N:;A\\;B;;;');
  });

  it('does not alter a website address', () => {
    expect(ok(card({ firstName: 'A', website: 'https://example.com/a,b;c?x=1' })).text).toContain('URL:https://example.com/a,b;c?x=1');
    expect(ok(card({ firstName: 'A', website: 'example.com' })).notes.join(' ')).toMatch(/no https:\/\//);
  });

  it('checks the input', () => {
    expect(error(card({}))).toMatch(/name or an organization/);
    expect(error(card({ firstName: 'A', email: 'nope' }))).toMatch(/“nope” does not look like an email/);
    expect(error(card({ firstName: 'A', phone: 'abc' }))).toMatch(/^Phone: /);
  });
});

describe('text payload', () => {
  const text = (t: string) => buildPayload('text', { text: t });
  it('keeps the text exactly as typed', () => {
    expect(ok(text('https://example.com/a b')).text).toBe('https://example.com/a b');
    expect(ok(text('Line 1\nLine 2')).text).toBe('Line 1\nLine 2');
  });
  it('asks for text', () => {
    expect(error(text(''))).toMatch(/Type the text/);
    expect(error(text('   \n'))).toMatch(/only spaces/);
  });
  it('points out a web address without https:// and stray spaces', () => {
    expect(ok(text('example.com')).notes.join(' ')).toMatch(/without https:\/\//);
    expect(ok(text('www.example.com/path?x=1')).notes.join(' ')).toMatch(/without https:\/\//);
    expect(ok(text('developer.imrantech.cyou:8080/a')).notes.join(' ')).toMatch(/without https:\/\//);
    expect(ok(text('https://example.com')).notes).toEqual([]);
    expect(ok(text('Hello world. See you.')).notes).toEqual([]);
    expect(ok(text('version 1.2.3')).notes).toEqual([]);
    expect(ok(text(' https://example.com')).notes.join(' ')).toMatch(/starts or ends with a space/);
  });
});
