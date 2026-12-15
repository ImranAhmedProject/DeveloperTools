/**
 * Unix time ↔ calendar dates.
 *
 * - An instant is held as a whole number of nanoseconds since 1970-01-01T00:00:00Z (a BigInt), so seconds, milliseconds,
 *   microseconds and nanoseconds can all be shown exactly.
 * - A JavaScript `Date` can only hold ±8.64e15 ms (years −271821 to 275760), so that is the range of this tool.
 * - Time zone rules come from the browser (`Intl`), nothing is downloaded and nothing is sent anywhere.
 * - Leap seconds do not exist in Unix time: every day has exactly 86,400 seconds.
 */

export type UnitId = 's' | 'ms' | 'us' | 'ns';
export type UnitChoice = 'auto' | UnitId;

export const UNIT_IDS: readonly UnitId[] = ['s', 'ms', 'us', 'ns'];
export const UNIT_NS: Record<UnitId, bigint> = { s: 1_000_000_000n, ms: 1_000_000n, us: 1_000n, ns: 1n };
export const UNIT_NAME: Record<UnitId, string> = { s: 'seconds', ms: 'milliseconds', us: 'microseconds', ns: 'nanoseconds' };
/** How many digits after the decimal point a value in this unit can have before it is finer than a nanosecond. */
const UNIT_FRACTION_DIGITS: Record<UnitId, number> = { s: 9, ms: 6, us: 3, ns: 0 };
/** Fraction digits shown in an ISO 8601 string for a value given in this unit (the precision the input had). */
const UNIT_ISO_DIGITS: Record<UnitId, Precision> = { s: 0, ms: 3, us: 6, ns: 9 };

export type Precision = 0 | 3 | 6 | 9;

export const MAX_MS = 8_640_000_000_000_000;
const DAY = 86_400_000;
/** Two days short of the Date limit, so that shifting an instant into any time zone (at most ±26 hours) stays inside the range. */
const MAX_NS = BigInt(MAX_MS - 2 * DAY) * 1_000_000n;
const MAX_DIGITS = 30;

export const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'] as const;
export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'] as const;

export interface Failure {
  ok: false;
  message: string;
  hint?: string;
}
const fail = (message: string, hint?: string): Failure => (hint === undefined ? { ok: false, message } : { ok: false, message, hint });

export interface Note {
  kind: 'info' | 'warning';
  text: string;
}

/* ------------------------------------------------------------------------------------------------ BigInt helpers */

export function floorDiv(a: bigint, b: bigint): bigint {
  const q = a / b;
  return a % b !== 0n && a < 0n !== b < 0n ? q - 1n : q;
}
export function mod(a: bigint, b: bigint): bigint {
  return a - floorDiv(a, b) * b;
}
/** Whole milliseconds since the epoch, rounded down. */
export function msOf(ns: bigint): number {
  return Number(floorDiv(ns, 1_000_000n));
}
/** The epoch value in the given unit as an exact decimal string, without trailing zeros (for example `1700000000.123`). */
export function toUnit(ns: bigint, unit: UnitId): string {
  const scale = UNIT_NS[unit];
  const negative = ns < 0n;
  const abs = negative ? -ns : ns;
  const whole = abs / scale;
  const rest = abs % scale;
  let text = whole.toString();
  if (rest !== 0n) text += `.${rest.toString().padStart(UNIT_FRACTION_DIGITS[unit], '0').replace(/0+$/, '')}`;
  return (negative ? '-' : '') + text;
}
/** The smallest precision (0, 3, 6 or 9 digits after the seconds) that shows the instant exactly. */
export function precisionFor(ns: bigint): Precision {
  const rest = mod(ns, 1_000_000_000n);
  if (rest === 0n) return 0;
  if (rest % 1_000_000n === 0n) return 3;
  if (rest % 1_000n === 0n) return 6;
  return 9;
}

/* ------------------------------------------------------------------------------------------------ timestamps */

export function detectUnit(integerDigits: string): UnitId {
  const length = integerDigits.replace(/^0+(?=\d)/, '').length;
  if (length <= 11) return 's';
  if (length <= 14) return 'ms';
  if (length <= 17) return 'us';
  return 'ns';
}

export interface TimestampParse {
  ok: true;
  ns: bigint;
  unit: UnitId;
  /** True when the unit was worked out from the number of digits. */
  auto: boolean;
  /** Digits dropped because they are finer than a nanosecond. */
  truncated: boolean;
  integerDigits: number;
}

const NUMBER = /^([+-])?(\d+)(?:\.(\d+))?$/;

/** Reads a Unix timestamp such as `1700000000`, `1700000000123`, `1700000000.123` or `-86400`. */
export function parseTimestamp(raw: string, choice: UnitChoice): TimestampParse | Failure {
  let text = raw.trim().replace(/_/g, '');
  if (/^[+-]?\d{1,3}(,\d{3})+(\.\d+)?$/.test(text)) text = text.replace(/,/g, '');
  const match = NUMBER.exec(text);
  if (!match) {
    if (/^[+-]?(\d+\.?\d*|\.\d+)[eE][+-]?\d+$/.test(text)) return fail('Write the number out in full, without an exponent (e).', 'For example 1700000000 instead of 1.7e9.');
    return fail('That is not a number.', 'Use digits only, with an optional sign and decimal point, for example 1700000000 or 1700000000.123.');
  }
  const negative = match[1] === '-';
  const integer = match[2] as string;
  const fraction = match[3] ?? '';
  if (integer.replace(/^0+/, '').length > MAX_DIGITS) return fail(`That number has more than ${MAX_DIGITS} digits.`, 'No date a browser can show is that far from 1970.');
  const unit: UnitId = choice === 'auto' ? detectUnit(integer) : choice;
  const digits = UNIT_FRACTION_DIGITS[unit];
  let ns = BigInt(integer.replace(/^0+(?=\d)/, '')) * UNIT_NS[unit];
  const kept = fraction.slice(0, digits).padEnd(digits, '0');
  if (digits > 0) ns += BigInt(kept);
  const truncated = fraction.length > digits && /[1-9]/.test(fraction.slice(digits));
  if (negative) ns = -ns;
  if (ns > MAX_NS || ns < -MAX_NS) {
    return fail(
      'That is outside the dates a browser can represent (about year −271821 to 275760).',
      choice === 'auto' ? 'Check that this really is a Unix timestamp.' : `The unit is set to ${UNIT_NAME[unit]}. If the value is in a smaller unit, choose that unit or Auto.`
    );
  }
  return { ok: true, ns, unit, auto: choice === 'auto', truncated, integerDigits: integer.replace(/^0+(?=\d)/, '').length };
}

/* ------------------------------------------------------------------------------------------------ calendar maths (UTC) */

/** `Date.UTC`, except that years 0 to 99 are really years 0 to 99. */
export function utcFromParts(year: number, month: number, day: number, hour = 0, minute = 0, second = 0, ms = 0): number {
  const d = new Date(0);
  d.setUTCFullYear(year, month - 1, day);
  d.setUTCHours(hour, minute, second, ms);
  return d.getTime();
}

export interface Wall {
  year: number;
  month: number; // 1–12
  day: number;
  hour: number;
  minute: number;
  second: number;
  /** 0 = Sunday */
  weekday: number;
}
export function utcParts(ms: number): Wall {
  const d = new Date(ms);
  return { year: d.getUTCFullYear(), month: d.getUTCMonth() + 1, day: d.getUTCDate(), hour: d.getUTCHours(), minute: d.getUTCMinutes(), second: d.getUTCSeconds(), weekday: d.getUTCDay() };
}

export function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}
export function daysInMonth(year: number, month: number): number {
  if (month === 2) return isLeapYear(year) ? 29 : 28;
  return [4, 6, 9, 11].includes(month) ? 30 : 31;
}
export function dayOfYear(year: number, month: number, day: number): number {
  return Math.round((utcFromParts(year, month, day) - utcFromParts(year, 1, 1)) / DAY) + 1;
}
/** ISO 8601 week number: weeks start on Monday and week 1 is the one with the year's first Thursday. */
export function isoWeek(year: number, month: number, day: number): { year: number; week: number } {
  const date = utcFromParts(year, month, day);
  const weekday = (new Date(date).getUTCDay() + 6) % 7; // Monday = 0
  const thursday = date - weekday * DAY + 3 * DAY;
  const isoYear = new Date(thursday).getUTCFullYear();
  const jan4 = utcFromParts(isoYear, 1, 4);
  const firstThursday = jan4 - ((new Date(jan4).getUTCDay() + 6) % 7) * DAY + 3 * DAY;
  return { year: isoYear, week: 1 + Math.round((thursday - firstThursday) / (7 * DAY)) };
}

/* ------------------------------------------------------------------------------------------------ time zones */

const FALLBACK_ZONES = [
  'UTC', 'Africa/Cairo', 'Africa/Johannesburg', 'Africa/Lagos', 'Africa/Nairobi', 'America/Anchorage', 'America/Argentina/Buenos_Aires', 'America/Bogota',
  'America/Chicago', 'America/Denver', 'America/Halifax', 'America/Los_Angeles', 'America/Mexico_City', 'America/New_York', 'America/Sao_Paulo', 'America/Toronto',
  'Asia/Bangkok', 'Asia/Dhaka', 'Asia/Dubai', 'Asia/Hong_Kong', 'Asia/Jakarta', 'Asia/Karachi', 'Asia/Kathmandu', 'Asia/Kolkata', 'Asia/Manila', 'Asia/Seoul',
  'Asia/Shanghai', 'Asia/Singapore', 'Asia/Tehran', 'Asia/Tokyo', 'Atlantic/Reykjavik', 'Australia/Adelaide', 'Australia/Lord_Howe', 'Australia/Perth',
  'Australia/Sydney', 'Europe/Amsterdam', 'Europe/Berlin', 'Europe/Istanbul', 'Europe/London', 'Europe/Madrid', 'Europe/Moscow', 'Europe/Paris', 'Pacific/Auckland', 'Pacific/Honolulu'
];

const validZones = new Map<string, boolean>();
export function isValidZone(zone: string): boolean {
  const known = validZones.get(zone);
  if (known !== undefined) return known;
  let valid = true;
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: zone });
  } catch {
    valid = false;
  }
  validZones.set(zone, valid);
  return valid;
}

/** Every IANA time zone the browser knows, with `UTC` first. */
export function listZones(): string[] {
  try {
    const supported = (Intl as unknown as { supportedValuesOf?: (key: string) => string[] }).supportedValuesOf;
    const zones = supported ? supported('timeZone') : [];
    if (zones.length > 0) return ['UTC', ...zones.filter((z) => z !== 'UTC')];
  } catch {
    /* fall through to the short list */
  }
  return FALLBACK_ZONES.filter(isValidZone);
}

/** The browser's own time zone, or `UTC` when it will not say. */
export function localZone(): string {
  try {
    const zone = new Intl.DateTimeFormat().resolvedOptions().timeZone;
    return zone && isValidZone(zone) ? zone : 'UTC';
  } catch {
    return 'UTC';
  }
}

const formatters = new Map<string, Intl.DateTimeFormat>();
function formatter(zone: string): Intl.DateTimeFormat {
  let f = formatters.get(zone);
  if (!f) {
    f = new Intl.DateTimeFormat('en-US', { timeZone: zone, hourCycle: 'h23', era: 'short', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric' });
    formatters.set(zone, f);
  }
  return f;
}

/** The zone's offset from UTC, in seconds, at the given instant (east of Greenwich is positive). */
export function offsetSeconds(zone: string, ms: number): number {
  if (zone === 'UTC') return 0;
  ms = Math.max(-MAX_MS, Math.min(MAX_MS, ms)); // stay inside what a Date can hold, so a date near the end of the range cannot throw
  const parts = formatter(zone).formatToParts(new Date(ms));
  const get = (type: string): number => Number(parts.find((p) => p.type === type)?.value);
  let year = get('year');
  if (/^b/i.test(parts.find((p) => p.type === 'era')?.value ?? '')) year = 1 - year;
  const hour = get('hour') % 24;
  const wall = utcFromParts(year, get('month'), get('day'), hour, get('minute'), get('second'));
  return Math.round((wall - Math.floor(ms / 1000) * 1000) / 1000);
}

export interface WallResolution {
  /** The instant, in whole milliseconds. */
  ms: number;
  /** `gap`: the clock time never happened (clocks jumped forward). `overlap`: it happened twice (clocks went back). */
  kind: 'exact' | 'gap' | 'overlap';
  /** For an overlap: the second occurrence. */
  other?: number;
  /** The zone's offset at the returned instant, in seconds. */
  offsetSec: number;
}

/** Turns a wall-clock time in a zone (given as if it were UTC, in ms) into an instant, taking daylight saving changes into account. */
export function wallToInstant(zone: string, wallMs: number): WallResolution {
  if (zone === 'UTC') return { ms: wallMs, kind: 'exact', offsetSec: 0 };
  const candidates = new Set<number>([offsetSeconds(zone, wallMs - DAY), offsetSeconds(zone, wallMs + DAY)]);
  const valid: { ms: number; offsetSec: number }[] = [];
  for (const offsetSec of candidates) {
    const ms = wallMs - offsetSec * 1000;
    if (offsetSeconds(zone, ms) === offsetSec) valid.push({ ms, offsetSec });
  }
  valid.sort((a, b) => a.ms - b.ms);
  const first = valid[0];
  const second = valid[1];
  if (first && second) return { ms: first.ms, kind: 'overlap', other: second.ms, offsetSec: first.offsetSec };
  if (first) return { ms: first.ms, kind: 'exact', offsetSec: first.offsetSec };
  // The clock time was skipped: use the offset that applied before the change, which moves the time forward by the length of the gap.
  const before = offsetSeconds(zone, wallMs - DAY);
  const ms = wallMs - before * 1000;
  return { ms, kind: 'gap', offsetSec: offsetSeconds(zone, ms) };
}

export interface ZoneInfo {
  zone: string;
  offsetSec: number;
  /** For example `+06:00`. */
  offset: string;
  /** For example `GMT+6` or `EST`, as the browser spells it. */
  abbreviation: string;
  /** For example `Bangladesh Standard Time`. */
  name: string;
  /** True while daylight saving time is in force. */
  dst: boolean;
}

const nameFormatters = new Map<string, Intl.DateTimeFormat>();
function zoneName(zone: string, ms: number, style: 'short' | 'long'): string {
  try {
    const key = `${zone}|${style}`;
    let f = nameFormatters.get(key);
    if (!f) {
      f = new Intl.DateTimeFormat('en-US', { timeZone: zone, timeZoneName: style });
      nameFormatters.set(key, f);
    }
    return f.formatToParts(new Date(Math.max(-MAX_MS, Math.min(MAX_MS, ms)))).find((p) => p.type === 'timeZoneName')?.value ?? zone;
  } catch {
    return zone;
  }
}

export function zoneInfo(zone: string, ms: number): ZoneInfo {
  const offsetSec = offsetSeconds(zone, ms);
  const year = utcParts(ms).year;
  // Near the ends of the range, January 1st or July 1st may fall outside what a Date can hold: use the limit itself then.
  const at = (month: number): number => {
    const t = utcFromParts(year, month, 1);
    return Number.isNaN(t) ? (ms < 0 ? -MAX_MS : MAX_MS) : t;
  };
  const january = offsetSeconds(zone, at(1));
  const july = offsetSeconds(zone, at(7));
  return {
    zone,
    offsetSec,
    offset: formatOffset(offsetSec),
    abbreviation: zone === 'UTC' ? 'UTC' : zoneName(zone, ms, 'short'),
    name: zone === 'UTC' ? 'Coordinated Universal Time' : zoneName(zone, ms, 'long'),
    dst: january !== july && offsetSec === Math.max(january, july)
  };
}

/* ------------------------------------------------------------------------------------------------ formatting */

const pad = (n: number, width = 2): string => String(Math.abs(n)).padStart(width, '0');

export function formatYear(year: number): string {
  return year >= 0 && year <= 9999 ? pad(year, 4) : `${year < 0 ? '-' : '+'}${pad(year, 6)}`;
}
export function formatOffset(offsetSec: number, colon = true): string {
  const a = Math.abs(offsetSec);
  const seconds = a % 60;
  const body = `${pad(Math.floor(a / 3600))}${colon ? ':' : ''}${pad(Math.floor((a % 3600) / 60))}`;
  return `${offsetSec < 0 ? '-' : '+'}${body}${seconds ? `${colon ? ':' : ''}${pad(seconds)}` : ''}`;
}

function fractionText(ns: bigint, precision: Precision): string {
  if (precision === 0) return '';
  return `.${mod(ns, 1_000_000_000n).toString().padStart(9, '0').slice(0, precision)}`;
}

/** ISO 8601 / RFC 3339, for example `2023-11-14T22:13:20.123Z` or `2023-11-15T04:13:20+06:00`. */
export function isoString(ns: bigint, offsetSec: number, precision: Precision, useZ = true): string {
  const w = utcParts(msOf(ns) + offsetSec * 1000);
  const date = `${formatYear(w.year)}-${pad(w.month)}-${pad(w.day)}`;
  const time = `${pad(w.hour)}:${pad(w.minute)}:${pad(w.second)}${fractionText(ns, precision)}`;
  return `${date}T${time}${offsetSec === 0 && useZ ? 'Z' : formatOffset(offsetSec)}`;
}

/** RFC 2822 / RFC 5322, for example `Wed, 15 Nov 2023 04:13:20 +0600`. */
export function rfc2822String(ms: number, offsetSec: number): string {
  const w = utcParts(ms + offsetSec * 1000);
  return `${(WEEKDAYS[w.weekday] as string).slice(0, 3)}, ${pad(w.day)} ${(MONTHS[w.month - 1] as string).slice(0, 3)} ${formatYear(w.year)} ${pad(w.hour)}:${pad(w.minute)}:${pad(w.second)} ${formatOffset(offsetSec, false)}`;
}
/** The HTTP date used in headers such as `Date` and `Last-Modified`, always in GMT. */
export function httpDateString(ms: number): string {
  return `${rfc2822String(ms, 0).slice(0, -5)}GMT`;
}

/** For example `Wednesday, 15 November 2023, 04:13:20`. */
export function humanString(ms: number, offsetSec: number): string {
  const w = utcParts(ms + offsetSec * 1000);
  return `${WEEKDAYS[w.weekday]}, ${w.day} ${MONTHS[w.month - 1]} ${formatYear(w.year)}, ${pad(w.hour)}:${pad(w.minute)}:${pad(w.second)}`;
}

export type RelativeLocale = 'en' | 'bn';
const EN_UNITS: Record<Intl.RelativeTimeFormatUnit, [string, string]> = {
  second: ['second', 'seconds'], seconds: ['second', 'seconds'], minute: ['minute', 'minutes'], minutes: ['minute', 'minutes'], hour: ['hour', 'hours'], hours: ['hour', 'hours'],
  day: ['day', 'days'], days: ['day', 'days'], week: ['week', 'weeks'], weeks: ['week', 'weeks'], month: ['month', 'months'], months: ['month', 'months'],
  quarter: ['quarter', 'quarters'], quarters: ['quarter', 'quarters'], year: ['year', 'years'], years: ['year', 'years']
};

/** "3 days ago", "in 2 hours" … from the distance between the two times. */
export function relativeText(targetMs: number, nowMs: number, locale: RelativeLocale = 'en'): string {
  const diff = targetMs - nowMs;
  const abs = Math.abs(diff);
  let unit: Intl.RelativeTimeFormatUnit;
  let value: number;
  if (abs < 45_000) [unit, value] = ['second', diff / 1000];
  else if (abs < 45 * 60_000) [unit, value] = ['minute', diff / 60_000];
  else if (abs < 22 * 3_600_000) [unit, value] = ['hour', diff / 3_600_000];
  else if (abs < 26 * DAY) [unit, value] = ['day', diff / DAY];
  else if (abs < 320 * DAY) [unit, value] = ['month', diff / (DAY * 30.4375)];
  else [unit, value] = ['year', diff / (DAY * 365.25)];
  const rounded = Math.round(value);
  if (locale === 'bn') {
    try {
      return new Intl.RelativeTimeFormat('bn', { numeric: 'auto' }).format(rounded, unit);
    } catch {
      /* fall back to English */
    }
  }
  if (rounded === 0) return unit === 'second' ? 'just now' : `this ${EN_UNITS[unit][0]}`;
  const [one, many] = EN_UNITS[unit];
  const n = Math.abs(rounded);
  const phrase = `${n} ${n === 1 ? one : many}`;
  return rounded < 0 ? `${phrase} ago` : `in ${phrase}`;
}

/* ------------------------------------------------------------------------------------------------ date text → instant */

export interface DateParse {
  ok: true;
  ns: bigint;
  /** The offset written in the text, or null when the text had none and the selected zone was used. */
  writtenOffsetSec: number | null;
  precision: Precision;
  form: 'iso' | 'rfc2822' | 'now';
  /** How a clock time without an offset was resolved in the selected zone. */
  resolution?: WallResolution;
  notes: Note[];
}

const ISO_DATE =
  /^([+-]\d{6}|\d{4})[-/](\d{1,2})[-/](\d{1,2})(?:(?:T|\s+)(\d{1,2}):(\d{2})(?::(\d{2})(?:[.,](\d{1,9}))?)?)?\s*(Z|UTC|GMT|UT|[+-]\d{2}(?::?\d{2})?)?$/i;
const MONTH_NAMES = 'jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec';
const RFC_DATE = new RegExp(
  `^(?:(mon|tue|wed|thu|fri|sat|sun)[a-z]*,?\\s+)?(\\d{1,2})[\\s-]+(${MONTH_NAMES})[a-z]*[\\s-]+(\\d{2,4})\\s+(\\d{1,2}):(\\d{2})(?::(\\d{2}))?\\s*(GMT|UTC|UT|Z|EST|EDT|CST|CDT|MST|MDT|PST|PDT|[+-]\\d{4})?$`,
  'i'
);
const NAMED_OFFSETS: Record<string, number> = { Z: 0, UT: 0, UTC: 0, GMT: 0, EST: -5, EDT: -4, CST: -6, CDT: -5, MST: -7, MDT: -6, PST: -8, PDT: -7 };

function offsetFromText(text: string): number | null | Failure {
  const named = NAMED_OFFSETS[text.toUpperCase()];
  if (named !== undefined) return named * 3600;
  const m = /^([+-])(\d{2}):?(\d{2})?$/.exec(text);
  if (!m) return null;
  const hours = Number(m[2]);
  const minutes = Number(m[3] ?? '0');
  if (hours > 23 || minutes > 59) return fail(`“${text}” is not a valid offset from UTC.`, 'Offsets run from −23:59 to +23:59, for example +06:00.');
  return (hours * 3600 + minutes * 60) * (m[1] === '-' ? -1 : 1);
}

function checkFields(y: number, mo: number, d: number, h: number, mi: number, s: number): Failure | null {
  if (mo < 1 || mo > 12) return fail(`The month ${mo} does not exist.`, 'Months run from 1 to 12.');
  if (d < 1 || d > daysInMonth(y, mo)) return fail(`${MONTHS[mo - 1]} ${y} does not have a day ${d}.`, `It has ${daysInMonth(y, mo)} days.`);
  if (h > 23) return fail(`The hour ${h} does not exist.`, 'Hours run from 0 to 23. Write midnight as 00:00 of the next day.');
  if (mi > 59) return fail(`The minute ${mi} does not exist.`, 'Minutes run from 0 to 59.');
  if (s > 59) return fail(`The second ${s} does not exist in Unix time.`, 'Unix time has no leap seconds. Use 59, or the next minute.');
  if (y > 275_760 || y < -271_821) return fail('That year is outside the dates a browser can represent (−271821 to 275760).');
  return null;
}

/** Reads a date and time written as ISO 8601 / RFC 3339 (`2023-11-14T22:13:20Z`, `2023-11-14 22:13`, `2023-11-14`) or as RFC 2822 / an HTTP date (`Tue, 14 Nov 2023 22:13:20 GMT`). */
export function parseDateText(raw: string, zone: string, nowMs: number): DateParse | Failure {
  const text = raw.trim().replace(/\s+/g, ' ');
  const notes: Note[] = [];
  if (!isValidZone(zone)) return fail(`“${zone}” is not a time zone this browser knows.`, 'Use an IANA name such as Asia/Dhaka, Europe/London or America/New_York.');
  if (/^now$/i.test(text)) return { ok: true, ns: BigInt(nowMs) * 1_000_000n, writtenOffsetSec: null, precision: 3, form: 'now', notes };

  let y: number, mo: number, d: number, h = 0, mi = 0, s = 0, fraction = '', zoneText: string | undefined, hasTime: boolean, form: 'iso' | 'rfc2822';
  const iso = ISO_DATE.exec(text);
  const rfc = iso ? null : RFC_DATE.exec(text);
  if (iso) {
    form = 'iso';
    y = Number(iso[1]);
    mo = Number(iso[2]);
    d = Number(iso[3]);
    hasTime = iso[4] !== undefined;
    h = Number(iso[4] ?? 0);
    mi = Number(iso[5] ?? 0);
    s = Number(iso[6] ?? 0);
    fraction = iso[7] ?? '';
    zoneText = iso[8];
  } else if (rfc) {
    form = 'rfc2822';
    const month = MONTH_NAMES.split('|').indexOf((rfc[3] as string).toLowerCase()) + 1;
    y = Number(rfc[4]);
    if ((rfc[4] as string).length <= 3) y += y < 50 ? 2000 : 1900; // RFC 5322: two-digit years 00–49 are 20xx, 50–99 are 19xx
    mo = month;
    d = Number(rfc[2]);
    hasTime = true;
    h = Number(rfc[5]);
    mi = Number(rfc[6]);
    s = Number(rfc[7] ?? 0);
    zoneText = rfc[8];
    const problem = checkFields(y, mo, d, h, mi, s);
    if (problem) return problem;
    const weekday = rfc[1]?.toLowerCase();
    if (weekday) {
      const actual = (WEEKDAYS[new Date(utcFromParts(y, mo, d)).getUTCDay()] as string).slice(0, 3).toLowerCase();
      if (actual !== weekday.slice(0, 3)) notes.push({ kind: 'warning', text: `The text says ${weekday}, but ${d} ${MONTHS[mo - 1]} ${y} is a ${WEEKDAYS[new Date(utcFromParts(y, mo, d)).getUTCDay()]}. The date was used and the weekday ignored.` });
    }
  } else {
    return fail('This is not a date or timestamp I can read.', 'Try 2023-11-14T22:13:20Z, 2023-11-14 22:13:20, Tue, 14 Nov 2023 22:13:20 GMT, a Unix timestamp such as 1700000000, or the word now.');
  }
  const problem = checkFields(y, mo, d, h, mi, s);
  if (problem) return problem;

  const wallMs = utcFromParts(y, mo, d, h, mi, s);
  const fractionNs = fraction === '' ? 0n : BigInt(fraction.padEnd(9, '0'));
  const precision: Precision = fraction.length === 0 ? 0 : fraction.length <= 3 ? 3 : fraction.length <= 6 ? 6 : 9;

  let ms: number;
  let writtenOffsetSec: number | null = null;
  let resolution: WallResolution | undefined;
  if (zoneText !== undefined) {
    const offset = offsetFromText(zoneText);
    if (offset !== null && typeof offset === 'object') return offset;
    writtenOffsetSec = offset;
    ms = wallMs - (offset as number) * 1000;
  } else {
    resolution = wallToInstant(zone, wallMs);
    ms = resolution.ms;
    const where = zone === 'UTC' ? 'UTC' : `${zone} (UTC${formatOffset(resolution.offsetSec)})`;
    notes.push({ kind: 'info', text: hasTime || form === 'rfc2822' ? `The text has no time zone, so it was read as a clock time in ${where}.` : `The text has no time of day or time zone, so it was read as midnight at the start of the day in ${where}.` });
    if (resolution.kind === 'gap') notes.push({ kind: 'warning', text: `That clock time never happened in ${zone}: clocks jumped forward. It was moved forward to the same moment after the change.` });
    if (resolution.kind === 'overlap') notes.push({ kind: 'warning', text: `That clock time happened twice in ${zone}, because clocks went back. The first occurrence is shown; the second one is ${isoString(BigInt(resolution.other as number) * 1_000_000n, resolution.offsetSec - (resolution.other as number - resolution.ms) / 1000, 0)}.` });
  }
  const ns = BigInt(ms) * 1_000_000n + fractionNs;
  if (ns > MAX_NS || ns < -MAX_NS) return fail('That is outside the dates a browser can represent (about year −271821 to 275760).');
  return resolution
    ? { ok: true, ns, writtenOffsetSec, precision, form, resolution, notes }
    : { ok: true, ns, writtenOffsetSec, precision, form, notes };
}

/* ------------------------------------------------------------------------------------------------ one entry point for the UI */

export interface Interpreted {
  ok: true;
  /** What the input was taken to be. */
  kind: 'timestamp' | 'date' | 'now';
  ns: bigint;
  /** The unit of a timestamp, otherwise null. */
  unit: UnitId | null;
  precision: Precision;
  notes: Note[];
}

const LOOKS_NUMERIC = /^[+-]?[\d_,]*\.?\d[\d_,]*(?:[eE][+-]?\d+)?$/;

/** Decides whether a line is a Unix timestamp or a date, and converts it. */
export function interpret(raw: string, options: { unit: UnitChoice; zone: string; nowMs: number }): Interpreted | Failure {
  const text = raw.trim();
  if (text === '') return fail('Enter a Unix timestamp or a date.');
  if (!isValidZone(options.zone)) return fail(`“${options.zone}” is not a time zone this browser knows.`, 'Use an IANA name such as Asia/Dhaka, Europe/London or America/New_York.');
  if (LOOKS_NUMERIC.test(text)) {
    const parsed = parseTimestamp(text, options.unit);
    if (!parsed.ok) return parsed;
    const notes: Note[] = [];
    const year = utcParts(msOf(parsed.ns)).year;
    if (parsed.auto) {
      notes.push({ kind: 'info', text: `Read as ${UNIT_NAME[parsed.unit]}, because the number has ${parsed.integerDigits} digit${parsed.integerDigits === 1 ? '' : 's'}.` });
    } else if (year > 2286 || year < 1900) {
      notes.push({ kind: 'warning', text: `With the unit set to ${UNIT_NAME[parsed.unit]} this is the year ${year}. If you meant a more recent date, set Unit to Auto or to a smaller unit.` });
    }
    if (parsed.truncated) notes.push({ kind: 'warning', text: 'Digits finer than a nanosecond were dropped.' });
    return { ok: true, kind: 'timestamp', ns: parsed.ns, unit: parsed.unit, precision: Math.max(precisionFor(parsed.ns), UNIT_ISO_DIGITS[parsed.unit]) as Precision, notes };
  }
  const parsed = parseDateText(text, options.zone, options.nowMs);
  if (!parsed.ok) return parsed;
  return { ok: true, kind: parsed.form === 'now' ? 'now' : 'date', ns: parsed.ns, unit: null, precision: parsed.precision, notes: parsed.notes };
}

/* ------------------------------------------------------------------------------------------------ everything about one instant */

export interface Breakdown {
  unix: Record<UnitId, string>;
  isoUtc: string;
  isoZone: string;
  rfc2822: string;
  http: string;
  zone: ZoneInfo;
  weekday: string;
  dayOfYear: number;
  isoWeek: string;
  leapYear: boolean;
  /** The calendar date and clock time in the zone, as `YYYY-MM-DD HH:mm:ss`. */
  wall: string;
  /** For example `Wednesday, 15 November 2023, 04:13:20`. */
  human: string;
}

export function breakdown(ns: bigint, zone: string, precision: Precision): Breakdown {
  const ms = msOf(ns);
  const info = zoneInfo(zone, ms);
  const w = utcParts(ms + info.offsetSec * 1000);
  const week = isoWeek(w.year, w.month, w.day);
  return {
    unix: { s: toUnit(ns, 's'), ms: toUnit(ns, 'ms'), us: toUnit(ns, 'us'), ns: toUnit(ns, 'ns') },
    isoUtc: isoString(ns, 0, precision),
    isoZone: isoString(ns, info.offsetSec, precision, zone === 'UTC'),
    rfc2822: rfc2822String(ms, info.offsetSec),
    http: httpDateString(ms),
    zone: info,
    weekday: WEEKDAYS[w.weekday] as string,
    dayOfYear: dayOfYear(w.year, w.month, w.day),
    isoWeek: `${formatYear(week.year)}-W${pad(week.week)}`,
    leapYear: isLeapYear(w.year),
    wall: `${formatYear(w.year)}-${pad(w.month)}-${pad(w.day)} ${pad(w.hour)}:${pad(w.minute)}:${pad(w.second)}`,
    human: humanString(ms, info.offsetSec)
  };
}

/* ------------------------------------------------------------------------------------------------ many lines at once */

export type BatchTarget = 'iso-utc' | 'iso-zone' | 'rfc2822' | 'http' | 'unix-s' | 'unix-ms' | 'unix-us' | 'unix-ns' | 'human';
export const BATCH_TARGETS: readonly BatchTarget[] = ['iso-utc', 'iso-zone', 'rfc2822', 'http', 'unix-s', 'unix-ms', 'unix-us', 'unix-ns', 'human'];
export const MAX_BATCH_LINES = 5000;

export interface BatchResult {
  /** One line per input line, in the same order (blank stays blank). */
  output: string;
  converted: number;
  failed: { line: number; message: string }[];
  /** Lines after the limit that were not converted. */
  skipped: number;
}

/** Converts one timestamp or date per line. Output line N belongs to input line N, so the two can be compared side by side. */
export function convertLines(text: string, o: { unit: UnitChoice; zone: string; nowMs: number; target: BatchTarget; keepInput: boolean }): BatchResult {
  const lines = text.split(/\r\n|\r|\n/);
  while (lines.length > 0 && (lines[lines.length - 1] as string).trim() === '') lines.pop();
  const out: string[] = [];
  const failed: BatchResult['failed'] = [];
  let converted = 0;
  const shown = Math.min(lines.length, MAX_BATCH_LINES);
  for (let i = 0; i < shown; i++) {
    const raw = (lines[i] as string).trim();
    if (raw === '') {
      out.push('');
      continue;
    }
    const r = interpret(raw, o);
    if (!r.ok) {
      failed.push({ line: i + 1, message: r.message });
      out.push(o.keepInput ? `${raw}\t⚠ ${r.message}` : `⚠ ${r.message}`);
      continue;
    }
    const ms = msOf(r.ns);
    const offsetSec = o.target === 'iso-zone' || o.target === 'rfc2822' || o.target === 'human' ? offsetSeconds(o.zone, ms) : 0;
    let value: string;
    switch (o.target) {
      case 'iso-utc': value = isoString(r.ns, 0, r.precision); break;
      case 'iso-zone': value = isoString(r.ns, offsetSec, r.precision, o.zone === 'UTC'); break;
      case 'rfc2822': value = rfc2822String(ms, offsetSec); break;
      case 'http': value = httpDateString(ms); break;
      case 'human': value = humanString(ms, offsetSec); break;
      case 'unix-s': value = toUnit(r.ns, 's'); break;
      case 'unix-ms': value = toUnit(r.ns, 'ms'); break;
      case 'unix-us': value = toUnit(r.ns, 'us'); break;
      case 'unix-ns': value = toUnit(r.ns, 'ns'); break;
    }
    converted++;
    out.push(o.keepInput ? `${raw}\t${value}` : value);
  }
  return { output: out.join('\n'), converted, failed, skipped: lines.length - shown };
}
