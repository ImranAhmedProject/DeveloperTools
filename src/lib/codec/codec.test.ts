import { createHash, createHmac, randomBytes } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { base64ToBytes, bytesToBase64, bytesToHexPreview, bytesToUtf8, encodeTextToBase64, sniffImageMime, wrapLines } from './base64';
import { NAMED_ENTITIES, decodeEntities, encodeEntities } from './entities';
import { Sha256, hexToBytes, hmacSha256, sha256, toHex } from './sha256';
import { changedCharacters, decodeUrl, encodeUrl } from './url';

const text = (s: string) => new TextEncoder().encode(s);

/** Small deterministic PRNG so failures are reproducible. */
function prng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

describe('base64', () => {
  const vectors: Array<[string, string]> = [
    ['', ''],
    ['f', 'Zg=='],
    ['fo', 'Zm8='],
    ['foo', 'Zm9v'],
    ['foob', 'Zm9vYg=='],
    ['fooba', 'Zm9vYmE='],
    ['foobar', 'Zm9vYmFy']
  ];

  it.each(vectors)('RFC 4648 vector %j → %j (both directions)', (plain, encoded) => {
    expect(encodeTextToBase64(plain)).toBe(encoded);
    const decoded = base64ToBytes(encoded);
    expect(decoded.ok).toBe(true);
    if (decoded.ok) expect(bytesToUtf8(decoded.bytes)).toBe(plain);
  });

  it('options: URL-safe alphabet, no padding, line wrapping', () => {
    const bytes = Uint8Array.of(0xfb, 0xff, 0xfe);
    expect(bytesToBase64(bytes)).toBe('+//+');
    expect(bytesToBase64(bytes, { urlSafe: true })).toBe('-__-');
    expect(bytesToBase64(text('f'), { padding: false })).toBe('Zg');
    expect(bytesToBase64(text('foobar'), { lineLength: 4 })).toBe('Zm9v\nYmFy');
    expect(wrapLines('abcdef', 4)).toBe('abcd\nef');
    expect(wrapLines('abc', 0)).toBe('abc');
  });

  it('encodes Unicode as UTF-8 and round-trips it', () => {
    const sample = 'héllo 世界 😀';
    const encoded = encodeTextToBase64(sample);
    expect(encoded).toBe(Buffer.from(sample, 'utf8').toString('base64'));
    const decoded = base64ToBytes(encoded);
    expect(decoded.ok && bytesToUtf8(decoded.bytes)).toBe(sample);
  });

  it('decoder accepts missing padding, whitespace, both alphabets and reports which alphabet was seen', () => {
    const noPad = base64ToBytes('Zm9vYg');
    expect(noPad.ok && bytesToUtf8(noPad.bytes)).toBe('foob');
    expect(noPad.ok && noPad.hadPadding).toBe(false);
    const wrapped = base64ToBytes('Zm9v\r\nYmFy  ');
    expect(wrapped.ok && bytesToUtf8(wrapped.bytes)).toBe('foobar');
    const url = base64ToBytes('-__-');
    expect(url.ok && Array.from(url.bytes)).toEqual([0xfb, 0xff, 0xfe]);
    expect(url.ok && url.alphabet).toBe('url');
    const std = base64ToBytes('+//+');
    expect(std.ok && std.alphabet).toBe('standard');
    const padded = base64ToBytes('Zg==');
    expect(padded.ok && padded.hadPadding).toBe(true);
  });

  it('understands data: URIs and returns the MIME type', () => {
    const r = base64ToBytes('data:text/plain;charset=utf-8;base64,Zm9v');
    expect(r.ok && r.mime).toBe('text/plain');
    expect(r.ok && bytesToUtf8(r.bytes)).toBe('foo');
    const noType = base64ToBytes('data:;base64,Zm9v');
    expect(noType.ok && noType.mime).toBe('text/plain');
  });

  it('reports specific errors with positions', () => {
    const bad = base64ToBytes('Zm9v!');
    expect(bad.ok).toBe(false);
    if (!bad.ok) {
      expect(bad.error.message).toContain('"!"');
      expect(bad.error.message).toContain('position 5');
      expect(bad.error.index).toBe(4);
    }
    const afterPad = base64ToBytes('Zg=x');
    expect(!afterPad.ok && afterPad.error.message).toContain('after the "=" padding');
    const impossible = base64ToBytes('Zm9vY');
    expect(!impossible.ok && impossible.error.message).toContain('cannot be valid');
    const wrongPad = base64ToBytes('Zm8==');
    expect(!wrongPad.ok && wrongPad.error.message).toContain('padding is wrong');
    const tooMuchPad = base64ToBytes('Zg===');
    expect(tooMuchPad.ok).toBe(false);
    const unicode = base64ToBytes('Zm9v€');
    expect(!unicode.ok && unicode.error.message).toContain('U+20AC');
  });

  it('matches Node for random bytes in every length, both alphabets', () => {
    const rnd = prng(7);
    for (let len = 0; len <= 80; len++) {
      const bytes = Uint8Array.from({ length: len }, () => Math.floor(rnd() * 256));
      const buf = Buffer.from(bytes);
      expect(bytesToBase64(bytes)).toBe(buf.toString('base64'));
      expect(bytesToBase64(bytes, { urlSafe: true, padding: false })).toBe(buf.toString('base64url'));
      for (const variant of [buf.toString('base64'), buf.toString('base64url')]) {
        const r = base64ToBytes(variant);
        expect(r.ok && Buffer.from(r.bytes).equals(buf)).toBe(true);
      }
    }
  });

  it('strict UTF-8 detection, image sniffing and hex preview', () => {
    expect(bytesToUtf8(Uint8Array.of(0xff, 0xfe))).toBeNull();
    expect(bytesToUtf8(text('ok'))).toBe('ok');
    expect(sniffImageMime(Uint8Array.of(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0))).toBe('image/png');
    expect(sniffImageMime(Uint8Array.of(0xff, 0xd8, 0xff, 0xe0))).toBe('image/jpeg');
    expect(sniffImageMime(text('GIF89a'))).toBe('image/gif');
    expect(sniffImageMime(text('RIFF\0\0\0\0WEBP'))).toBe('image/webp');
    expect(sniffImageMime(text('hello'))).toBeNull();
    expect(bytesToHexPreview(Uint8Array.of(1, 2, 255))).toBe('01 02 ff');
    expect(bytesToHexPreview(new Uint8Array(70), 4)).toBe('00 00 00 00 … (66 more bytes)');
  });
});

describe('url codec', () => {
  it('component mode matches encodeURIComponent for every code point', () => {
    for (let cp = 0; cp < 0x3000; cp++) {
      if (cp >= 0xd800 && cp <= 0xdfff) continue;
      const s = String.fromCodePoint(cp);
      expect(encodeUrl(s, 'component').text).toBe(encodeURIComponent(s));
      expect(encodeUrl(s, 'uri').text).toBe(encodeURI(s));
    }
    for (const s of ['a b&c=d/é', '😀 emoji', 'https://example.com/path?x=1&y=ü#frag']) {
      expect(encodeUrl(s, 'component').text).toBe(encodeURIComponent(s));
      expect(encodeUrl(s, 'uri').text).toBe(encodeURI(s));
    }
  });

  it('known answers', () => {
    expect(encodeUrl('a b&c=d/é', 'component').text).toBe('a%20b%26c%3Dd%2F%C3%A9');
    expect(encodeUrl('https://x.com/a b?q=é', 'uri').text).toBe('https://x.com/a%20b?q=%C3%A9');
    expect(encodeUrl('a b&c~d', 'form').text).toBe('a+b%26c%7Ed');
    expect(encodeUrl("!'()*", 'component').text).toBe("!'()*");
    expect(encodeUrl("!'()*", 'component', { strict: true }).text).toBe('%21%27%28%29%2A');
    expect(encodeUrl('*-._', 'form').text).toBe('*-._');
  });

  it('refuses a lone surrogate with its position', () => {
    const r = encodeUrl('ab\ud83d', 'component');
    expect(r.ok).toBe(false);
    expect(r.error?.index).toBe(2);
    expect(r.error?.message).toContain('U+D83D');
    expect(encodeUrl('😀', 'component').ok).toBe(true);
  });

  it('decodes percent sequences as UTF-8, with optional plus-as-space', () => {
    expect(decodeUrl('a%20b%26c%3Dd%2F%C3%A9')).toEqual({ ok: true, text: 'a b&c=d/é' });
    expect(decodeUrl('%F0%9F%98%80 ok')).toEqual({ ok: true, text: '😀 ok' });
    expect(decodeUrl('a+b%2Bc')).toEqual({ ok: true, text: 'a+b+c' });
    expect(decodeUrl('a+b%2Bc', { plusAsSpace: true })).toEqual({ ok: true, text: 'a b+c' });
    expect(decodeUrl('%e4%bd%a0')).toEqual({ ok: true, text: '你' });
  });

  it('reports malformed and non-UTF-8 sequences', () => {
    const percent = decodeUrl('100%');
    expect(percent.ok).toBe(false);
    expect(percent.error?.message).toContain('position 4');
    expect(percent.error?.hint).toContain('%25');
    const hex = decodeUrl('a%zzb');
    expect(hex.ok).toBe(false);
    expect(hex.error?.index).toBe(1);
    const latin1 = decodeUrl('caf%E9');
    expect(latin1.ok).toBe(false);
    expect(latin1.error?.message).toContain('not valid UTF-8');
    expect(latin1.error?.hint).toContain('Latin-1');
    expect(decodeUrl('%C3').ok).toBe(false);
  });

  it('round-trips random strings in every mode', () => {
    const rnd = prng(11);
    const pool = [...'abcXYZ019 +&=?/#:;@!$\'()*,~[]{}<>"%\\|^`-_.é世😀\n\t'];
    for (let i = 0; i < 300; i++) {
      const s = Array.from({ length: Math.floor(rnd() * 24) }, () => pool[Math.floor(rnd() * pool.length)]).join('');
      for (const mode of ['component', 'uri', 'form'] as const) {
        const encoded = encodeUrl(s, mode).text;
        expect(decodeUrl(encoded, { plusAsSpace: mode === 'form' }).text).toBe(s);
      }
    }
  });

  it('lists the characters that changed', () => {
    expect(changedCharacters('a b a&', 'component')).toEqual([
      { char: ' ', encoded: '%20' },
      { char: '&', encoded: '%26' }
    ]);
    expect(changedCharacters('plain', 'component')).toEqual([]);
  });
});

describe('html entities', () => {
  it('has the complete HTML 4.01 set (252 names) plus apos', () => {
    expect(NAMED_ENTITIES.size).toBe(253);
    expect(NAMED_ENTITIES.get('copy')).toBe('©');
    expect(NAMED_ENTITIES.get('nbsp')).toBe(' ');
    expect(NAMED_ENTITIES.get('yuml')).toBe('ÿ');
    expect(NAMED_ENTITIES.get('euro')).toBe('€');
    expect(NAMED_ENTITIES.get('hearts')).toBe('♥');
    expect(NAMED_ENTITIES.get('lang')).toBe('⟨');
    expect(NAMED_ENTITIES.get('Omega')).toBe('Ω');
  });

  it('encodes in each mode', () => {
    expect(encodeEntities('<a href="x">Tom & Jerry\'s</a>', 'basic')).toBe('&lt;a href=&quot;x&quot;&gt;Tom &amp; Jerry&#39;s&lt;/a&gt;');
    expect(encodeEntities('café © 2026 € <b>', 'named')).toBe('caf&eacute; &copy; 2026 &euro; &lt;b&gt;');
    expect(encodeEntities('café 😀', 'named')).toBe('caf&eacute; &#128512;');
    expect(encodeEntities('é', 'decimal')).toBe('&#233;');
    expect(encodeEntities('é 😀', 'hex')).toBe('&#xE9; &#x1F600;');
    expect(encodeEntities('é', 'basic')).toBe('é');
    expect(encodeEntities('Hi', 'decimal', true)).toBe('&#72;&#105;');
    expect(encodeEntities('a\nb\tc', 'decimal', true)).toBe('&#97;\n&#98;\t&#99;');
    expect(encodeEntities(' ', 'named')).toBe('&nbsp;');
  });

  it('decodes named, decimal and hexadecimal references once, not recursively', () => {
    const r = decodeEntities('&lt;p&gt;caf&eacute; &#169; &#x1F600; &amp;amp; &#X41;');
    expect(r.text).toBe('<p>café © 😀 &amp; A');
    expect(r.replaced).toBe(7);
    expect(r.unknown).toEqual([]);
    expect(r.invalid).toEqual([]);
  });

  it('follows the HTML rules for numeric edge cases', () => {
    expect(decodeEntities('&#128;').text).toBe('€');
    expect(decodeEntities('&#x99;').text).toBe('™');
    expect(decodeEntities('&#0;').text).toBe('�');
    expect(decodeEntities('&#xD800;').text).toBe('�');
    expect(decodeEntities('&#1114112;').text).toBe('�');
    expect(decodeEntities('&#0;&#xD800;').invalid).toEqual(['&#0;', '&#xD800;']);
    expect(decodeEntities('&#65;').text).toBe('A');
  });

  it('leaves unknown names, and references without a semicolon, untouched', () => {
    const r = decodeEntities('&foo; &bar; &foo; &amp &#65 &copy');
    expect(r.text).toBe('&foo; &bar; &foo; &amp &#65 &copy');
    expect(r.unknown).toEqual(['&foo;', '&bar;']);
    expect(r.replaced).toBe(0);
  });

  it('round-trips arbitrary text through every mode', () => {
    const rnd = prng(3);
    for (const mode of ['basic', 'named', 'decimal', 'hex'] as const) {
      for (let round = 0; round < 40; round++) {
        let s = '';
        for (let i = 0; i < 60; i++) {
          let cp = Math.floor(rnd() * 0x30000) + 1;
          if (cp >= 0xd800 && cp <= 0xdfff) cp = 0x41;
          s += String.fromCodePoint(cp);
        }
        s += '<>&"\' \u0085\u009f \n';
        for (const everything of [false, true]) {
          expect(decodeEntities(encodeEntities(s, mode, everything)).text).toBe(s);
        }
      }
    }
  });
});

describe('sha256', () => {
  const hex = (s: string) => toHex(sha256(text(s)));

  it('matches the FIPS 180-4 / NIST vectors', () => {
    expect(hex('')).toBe('e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855');
    expect(hex('abc')).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
    expect(hex('abcdbcdecdefdefgefghfghighijhijkijkljklmklmnlmnomnopnopq')).toBe('248d6a61d20638b8e5c026930c3e6039a33ce45964ff2167f6ecedd419db06c1');
    expect(toHex(sha256(new Uint8Array(1_000_000).fill(97)))).toBe('cdc76e5c9914fb9281a1c7e284d73e67f1809a48a497200e046d39ccc7112cd0');
  });

  it('agrees with node:crypto for every length across the padding boundaries and for chunked updates', () => {
    const rnd = prng(99);
    for (let len = 0; len <= 300; len++) {
      const bytes = Uint8Array.from({ length: len }, () => Math.floor(rnd() * 256));
      const expected = createHash('sha256').update(bytes).digest('hex');
      expect(toHex(sha256(bytes))).toBe(expected);
      const h = new Sha256();
      for (let i = 0; i < len; ) {
        const step = 1 + Math.floor(rnd() * 70);
        h.update(bytes.subarray(i, i + step));
        i += step;
      }
      expect(toHex(h.digest())).toBe(expected);
    }
    const big = randomBytes(200_000);
    expect(toHex(sha256(big))).toBe(createHash('sha256').update(big).digest('hex'));
  });

  it('digest() is repeatable and update() after digest() is rejected', () => {
    const h = new Sha256().update(text('abc'));
    const first = toHex(h.digest());
    expect(toHex(h.digest())).toBe(first);
    expect(() => h.update(text('x'))).toThrow();
  });

  it('HMAC matches RFC 4231 and node:crypto', () => {
    expect(toHex(hmacSha256(new Uint8Array(20).fill(0x0b), text('Hi There')))).toBe('b0344c61d8db38535ca8afceaf0bf12b881dc200c9833da726e9376c2e32cff7');
    expect(toHex(hmacSha256(text('Jefe'), text('what do ya want for nothing?')))).toBe('5bdcc146bf60754e6a042426089575c75a003f089d2739839dec58b964ec3843');
    expect(toHex(hmacSha256(new Uint8Array(131).fill(0xaa), text('Test Using Larger Than Block-Size Key - Hash Key First')))).toBe('60e431591ee0b67f0d8a26aacbf5b77f8e0bc6213728c5140546040f0ee37f54');
    const rnd = prng(5);
    for (const keyLength of [0, 1, 31, 32, 63, 64, 65, 200]) {
      const key = Uint8Array.from({ length: keyLength }, () => Math.floor(rnd() * 256));
      const message = Uint8Array.from({ length: 77 }, () => Math.floor(rnd() * 256));
      expect(toHex(hmacSha256(key, message))).toBe(createHmac('sha256', key).update(message).digest('hex'));
    }
  });

  it('hex helpers', () => {
    expect(toHex(Uint8Array.of(0, 15, 255))).toBe('000fff');
    expect(toHex(Uint8Array.of(0, 15, 255), true)).toBe('000FFF');
    expect(Array.from(hexToBytes('00 0f:FF') ?? [])).toEqual([0, 15, 255]);
    expect(hexToBytes('abc')).toBeNull();
    expect(hexToBytes('zz')).toBeNull();
    expect(hexToBytes('')?.length).toBe(0);
  });
});
