/**
 * Builds the text that goes into a QR code for the common kinds of content: plain text or a link, Wi-Fi, email, phone, SMS, a map
 * location and a contact card. Each builder checks its input and returns a specific error, or the text plus notes worth showing.
 * Formats follow the IETF specifications where one exists (mailto, tel, sms, geo, vCard); the Wi-Fi format is the de-facto
 * `WIFI:` syntax described by the ZXing project.
 */

export type PayloadKind = 'text' | 'wifi' | 'email' | 'phone' | 'sms' | 'geo' | 'vcard';
export const PAYLOAD_KINDS: readonly PayloadKind[] = ['text', 'wifi', 'email', 'phone', 'sms', 'geo', 'vcard'];

export interface TextFields {
  text: string;
}
export type WifiSecurity = 'WPA' | 'WEP' | 'nopass';
export interface WifiFields {
  ssid: string;
  password: string;
  security: WifiSecurity;
  hidden: boolean;
}
export interface EmailFields {
  to: string;
  subject: string;
  body: string;
}
export interface PhoneFields {
  number: string;
}
export interface SmsFields {
  number: string;
  message: string;
}
export interface GeoFields {
  latitude: string;
  longitude: string;
}
export interface VcardFields {
  firstName: string;
  lastName: string;
  organization: string;
  jobTitle: string;
  phone: string;
  email: string;
  website: string;
  street: string;
  city: string;
  region: string;
  postalCode: string;
  country: string;
  note: string;
}

export interface PayloadFields {
  text: TextFields;
  wifi: WifiFields;
  email: EmailFields;
  phone: PhoneFields;
  sms: SmsFields;
  geo: GeoFields;
  vcard: VcardFields;
}

export const defaultFields: PayloadFields = {
  text: { text: 'https://developer.imrantech.cyou' },
  wifi: { ssid: '', password: '', security: 'WPA', hidden: false },
  email: { to: '', subject: '', body: '' },
  phone: { number: '' },
  sms: { number: '', message: '' },
  geo: { latitude: '', longitude: '' },
  vcard: { firstName: '', lastName: '', organization: '', jobTitle: '', phone: '', email: '', website: '', street: '', city: '', region: '', postalCode: '', country: '', note: '' }
};

export type PayloadResult = { ok: true; text: string; notes: string[] } | { ok: false; error: string };

const fail = (error: string): PayloadResult => ({ ok: false, error });
const utf8Length = (s: string): number => new TextEncoder().encode(s).length;

/* ------------------------------------------------------------------------------------------------ text */

const BARE_DOMAIN = /^(?:www\.)?[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)+(?::\d+)?(?:[/?#]\S*)?$/i;

function buildText(f: TextFields): PayloadResult {
  if (f.text === '') return fail('Type the text or the link to put in the code.');
  if (f.text.trim() === '') return fail('The text is only spaces. Type the text or the link to put in the code.');
  const notes: string[] = [];
  if (BARE_DOMAIN.test(f.text)) notes.push('This looks like a web address without https:// in front. Many scanners show such text as plain text instead of opening it as a link. Add https:// to make it a link.');
  if (f.text !== f.text.trim()) notes.push('The text starts or ends with a space or a line break. It is stored in the code as typed, and some scanners then fail to open it as a link.');
  return { ok: true, text: f.text, notes };
}

/* ------------------------------------------------------------------------------------------------ Wi-Fi */

/** The characters \ ; , : and " are written with a backslash in front, as in the MECARD encoding the Wi-Fi format borrows. */
export const wifiEscape = (value: string): string => value.replace(/([\\;,:"])/g, '\\$1');

function buildWifi(f: WifiFields): PayloadResult {
  if (f.ssid === '') return fail('Enter the Wi-Fi network name (SSID).');
  if (utf8Length(f.ssid) > 32) return fail(`A Wi-Fi network name can be at most 32 bytes long; this one is ${utf8Length(f.ssid)} bytes (letters outside the English alphabet take 2 to 4 bytes each).`);
  const notes: string[] = [];
  let text = `WIFI:T:${f.security};S:${wifiEscape(f.ssid)};`;
  if (f.security !== 'nopass') {
    if (f.password === '') return fail('Enter the Wi-Fi password, or choose “No password” for an open network.');
    if (f.security === 'WPA') {
      const hex64 = /^[0-9a-fA-F]{64}$/.test(f.password);
      const length = Array.from(f.password).length;
      if (!hex64 && (length < 8 || length > 63)) notes.push(`A WPA password is 8 to 63 characters long (or 64 hexadecimal digits); this one has ${length}. Phones may refuse to join with it.`);
    } else {
      notes.push('WEP is obsolete and can be broken in minutes. Use WPA2 or WPA3 on the router if you can.');
    }
    text += `P:${wifiEscape(f.password)};`;
  }
  if (f.hidden) text += 'H:true;';
  text += ';';
  if (f.security === 'WPA') notes.push('The code says “WPA”, which phones also accept for WPA2 and WPA3 networks that allow WPA2. The format has no separate WPA3 value.');
  if (f.security === 'nopass') notes.push('Anyone who scans this code can join an open network. Share it only where that is fine.');
  else notes.push('Anyone who sees this code can read the password from it. Do not publish it where the wrong people can see it.');
  return { ok: true, text, notes };
}

/* ------------------------------------------------------------------------------------------------ email */

const EMAIL = /^[^\s@,;<>()[\]\\"]+@[^\s@,;<>()[\]\\"]+\.[^\s@,;<>()[\]\\"]{2,}$/;

/** RFC 6068: a line break in the body is %0D%0A. */
const encodeMailto = (s: string): string => encodeURIComponent(s.replace(/\r\n|\r|\n/g, '\r\n'));

function buildEmail(f: EmailFields): PayloadResult {
  const recipients = f.to.split(/[,;\n]/).map((x) => x.trim()).filter((x) => x !== '');
  if (recipients.length === 0) return fail('Enter the address the email should go to.');
  for (const r of recipients) if (!EMAIL.test(r)) return fail(`“${r.length > 60 ? `${r.slice(0, 57)}…` : r}” does not look like an email address. It should be written like name@example.com.`);
  const to = recipients.map((r) => encodeURIComponent(r).replace(/%40/g, '@').replace(/%2B/g, '+')).join(',');
  const fields: string[] = [];
  if (f.subject !== '') fields.push(`subject=${encodeMailto(f.subject)}`);
  if (f.body !== '') fields.push(`body=${encodeMailto(f.body)}`);
  return { ok: true, text: `mailto:${to}${fields.length ? `?${fields.join('&')}` : ''}`, notes: [] };
}

/* ------------------------------------------------------------------------------------------------ phone and SMS */

type Phone = { ok: true; number: string; international: boolean } | { ok: false; error: string };

function cleanPhone(raw: string): Phone {
  const s = raw.trim();
  if (s === '') return { ok: false, error: 'Enter a phone number.' };
  if (!/^\+?[\d\s().-]+$/.test(s)) return { ok: false, error: 'A phone number can contain digits, spaces, dashes, dots and brackets, with a + only at the very start.' };
  const digits = s.replace(/\D/g, '');
  const international = s.startsWith('+');
  if (digits.length < 3) return { ok: false, error: 'A phone number needs at least 3 digits.' };
  if (international && digits.length > 15) return { ok: false, error: `An international number has at most 15 digits after the +; this one has ${digits.length}.` };
  if (digits.length > 20) return { ok: false, error: `This number has ${digits.length} digits, which is more than any phone number.` };
  return { ok: true, number: `${international ? '+' : ''}${digits}`, international };
}

const COUNTRY_NOTE = 'The number has no country code, so it only works for people in the same country. Start with + and the country code (for example +880 for Bangladesh) to make it work from anywhere.';

function buildPhone(f: PhoneFields): PayloadResult {
  const p = cleanPhone(f.number);
  if (!p.ok) return fail(p.error);
  return { ok: true, text: `tel:${p.number}`, notes: p.international ? [] : [COUNTRY_NOTE] };
}

function buildSms(f: SmsFields): PayloadResult {
  const p = cleanPhone(f.number);
  if (!p.ok) return fail(p.error);
  const notes: string[] = p.international ? [] : [COUNTRY_NOTE];
  const length = Array.from(f.message).length;
  const unicode = /[^\u0000-\u007f]/.test(f.message);
  if (length > (unicode ? 70 : 160)) notes.push(`This message has ${length} characters. A single SMS holds 160 characters, or 70 if the message has letters outside the basic Latin set (such as Bangla); longer messages are sent in several parts.`);
  return { ok: true, text: `sms:${p.number}${f.message !== '' ? `?body=${encodeURIComponent(f.message)}` : ''}`, notes };
}

/* ------------------------------------------------------------------------------------------------ geo */

function coordinate(label: string, raw: string, limit: number): { ok: true; value: string } | { ok: false; error: string } {
  const s = raw.trim();
  if (s === '') return { ok: false, error: `Enter the ${label}.` };
  if (!/^[+-]?(?:\d+\.?\d*|\.\d+)$/.test(s)) return { ok: false, error: `The ${label} “${s.length > 30 ? `${s.slice(0, 27)}…` : s}” is not a number. Use decimal degrees such as 23.8103 (no degree signs, no N/S/E/W).` };
  const n = Number(s);
  if (Math.abs(n) > limit) return { ok: false, error: `The ${label} must be between -${limit} and ${limit}; ${s} is outside that range.` };
  return { ok: true, value: String(n === 0 ? 0 : n) };
}

function buildGeo(f: GeoFields): PayloadResult {
  const lat = coordinate('latitude', f.latitude, 90);
  if (!lat.ok) return fail(lat.error);
  const lng = coordinate('longitude', f.longitude, 180);
  if (!lng.ok) return fail(lng.error);
  return { ok: true, text: `geo:${lat.value},${lng.value}`, notes: ['Phones open this in their default maps app. A few scanners do not understand geo: codes; a map link (https://maps…) as plain text works everywhere.'] };
}

/* ------------------------------------------------------------------------------------------------ vCard */

/** vCard 3.0 text values: backslash, comma, semicolon and line breaks are escaped. */
export const vcardEscape = (s: string): string => s.replace(/\\/g, '\\\\').replace(/\r\n|\r|\n/g, '\\n').replace(/;/g, '\\;').replace(/,/g, '\\,');

function buildVcard(f: VcardFields): PayloadResult {
  const first = f.firstName.trim();
  const last = f.lastName.trim();
  const org = f.organization.trim();
  if (first === '' && last === '' && org === '') return fail('Enter a name or an organization for the contact.');
  const lines = ['BEGIN:VCARD', 'VERSION:3.0'];
  lines.push(`N:${vcardEscape(last)};${vcardEscape(first)};;;`);
  lines.push(`FN:${vcardEscape([first, last].filter(Boolean).join(' ') || org)}`);
  if (org) lines.push(`ORG:${vcardEscape(org)}`);
  if (f.jobTitle.trim()) lines.push(`TITLE:${vcardEscape(f.jobTitle.trim())}`);
  const notes: string[] = [];
  if (f.phone.trim() !== '') {
    const p = cleanPhone(f.phone);
    if (!p.ok) return fail(`Phone: ${p.error}`);
    lines.push(`TEL;TYPE=CELL:${p.number}`);
    if (!p.international) notes.push(COUNTRY_NOTE);
  }
  if (f.email.trim() !== '') {
    if (!EMAIL.test(f.email.trim())) return fail(`“${f.email.trim()}” does not look like an email address. It should be written like name@example.com.`);
    lines.push(`EMAIL;TYPE=INTERNET:${vcardEscape(f.email.trim())}`);
  }
  if (f.website.trim() !== '') {
    const site = f.website.trim().replace(/[\r\n]+/g, '');
    if (!/^[a-z][a-z0-9+.-]*:/i.test(site)) notes.push('The website has no https:// in front. Contact apps may not treat it as a link. Add https:// in front.');
    lines.push(`URL:${site}`);
  }
  const address = [f.street, f.city, f.region, f.postalCode, f.country].map((x) => x.trim());
  if (address.some((x) => x !== '')) lines.push(`ADR;TYPE=WORK:;;${address.map(vcardEscape).join(';')}`);
  if (f.note.trim() !== '') lines.push(`NOTE:${vcardEscape(f.note.trim())}`);
  lines.push('END:VCARD');
  notes.push('A contact card holds a lot of text, so the code becomes dense. Keep only the fields you need, or print it large.');
  return { ok: true, text: lines.join('\r\n'), notes };
}

/* ------------------------------------------------------------------------------------------------ entry point */

export function buildPayload<K extends PayloadKind>(kind: K, fields: PayloadFields[K]): PayloadResult {
  switch (kind) {
    case 'text':
      return buildText(fields as TextFields);
    case 'wifi':
      return buildWifi(fields as WifiFields);
    case 'email':
      return buildEmail(fields as EmailFields);
    case 'phone':
      return buildPhone(fields as PhoneFields);
    case 'sms':
      return buildSms(fields as SmsFields);
    case 'geo':
      return buildGeo(fields as GeoFields);
    case 'vcard':
      return buildVcard(fields as VcardFields);
    default:
      return fail('Unknown kind of content.');
  }
}
