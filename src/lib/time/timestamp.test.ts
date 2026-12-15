import { describe, expect, it } from 'vitest';
import {
  breakdown, convertLines, dayOfYear, detectUnit, formatOffset, httpDateString, interpret, isValidZone, isoString, isoWeek, listZones, msOf, offsetSeconds, parseDateText, parseTimestamp,
  precisionFor, relativeText, rfc2822String, toUnit, utcFromParts, wallToInstant, zoneInfo, type DateParse, type Failure, type TimestampParse
} from './timestamp';

const ns = (ms: number): bigint => BigInt(ms) * 1_000_000n;
function ts(raw: string, unit: Parameters<typeof parseTimestamp>[1] = 'auto'): TimestampParse {
  const r = parseTimestamp(raw, unit);
  if (!r.ok) throw new Error(`expected a timestamp, got: ${r.message}`);
  return r;
}
function bad(r: { ok: boolean }): Failure {
  if (r.ok) throw new Error('expected a failure');
  return r as Failure;
}
function date(raw: string, zone = 'UTC', now = 0): DateParse {
  const r = parseDateText(raw, zone, now);
  if (!r.ok) throw new Error(`expected a date, got: ${r.message}`);
  return r;
}
const iso = (r: DateParse, offsetSec = 0, digits: 0 | 3 | 6 | 9 = 0): string => isoString(r.ns, offsetSec, digits);

describe('units', () => {
  it('detects seconds, milliseconds, microseconds and nanoseconds from the digit count', () => {
    expect(detectUnit('1700000000')).toBe('s');
    expect(detectUnit('99999999999')).toBe('s');
    expect(detectUnit('100000000000')).toBe('ms');
    expect(detectUnit('1700000000123')).toBe('ms');
    expect(detectUnit('99999999999999')).toBe('ms');
    expect(detectUnit('1700000000123456')).toBe('us');
    expect(detectUnit('1700000000123456789')).toBe('ns');
    expect(detectUnit('0')).toBe('s');
    expect(detectUnit('0000000001')).toBe('s');
  });

  it('parses each unit exactly', () => {
    expect(ts('1700000000').ns).toBe(1_700_000_000_000_000_000n);
    expect(ts('1700000000123').ns).toBe(1_700_000_000_123_000_000n);
    expect(ts('1700000000123456').ns).toBe(1_700_000_000_123_456_000n);
    expect(ts('1700000000123456789').ns).toBe(1_700_000_000_123_456_789n);
    expect(ts('1700000000123456789').unit).toBe('ns');
  });

  it('reads fractions, signs, separators and zero', () => {
    expect(ts('1700000000.5').ns).toBe(1_700_000_000_500_000_000n);
    expect(ts('1700000000.123456789').ns).toBe(1_700_000_000_123_456_789n);
    expect(ts('1700000000123.456').ns).toBe(1_700_000_000_123_456_000n);
    expect(ts('-1').ns).toBe(-1_000_000_000n);
    expect(ts('-1.5').ns).toBe(-1_500_000_000n);
    expect(ts('+86400').ns).toBe(86_400_000_000_000n);
    expect(ts('1_700_000_000').ns).toBe(1_700_000_000_000_000_000n);
    expect(ts('1,700,000,000').ns).toBe(1_700_000_000_000_000_000n);
    expect(ts('0').ns).toBe(0n);
    expect(ts('  1700000000\n').ns).toBe(1_700_000_000_000_000_000n);
  });

  it('lets the chosen unit override the digit count', () => {
    expect(ts('1700000000', 'ms').ns).toBe(1_700_000_000_000_000n);
    expect(ts('1700000000', 'ms').auto).toBe(false);
    expect(ts('5', 'ns').ns).toBe(5n);
    expect(ts('1.5', 'ms').ns).toBe(1_500_000n);
  });

  it('flags digits finer than a nanosecond', () => {
    expect(ts('1.1234567891').truncated).toBe(true);
    expect(ts('1.1234567890').truncated).toBe(false);
    expect(ts('5.5', 'ns').truncated).toBe(true);
  });

  it('explains what is wrong', () => {
    expect(bad(parseTimestamp('abc', 'auto')).message).toMatch(/not a number/);
    expect(bad(parseTimestamp('1.7e9', 'auto')).message).toMatch(/without an exponent/);
    expect(bad(parseTimestamp('12,34', 'auto')).message).toMatch(/not a number/);
    expect(bad(parseTimestamp('1'.repeat(40), 'auto')).message).toMatch(/more than 30 digits/);
    const far = bad(parseTimestamp('99999999999999999999', 's'));
    expect(far.message).toMatch(/outside the dates/);
    expect(far.hint).toMatch(/seconds/);
    expect(bad(parseTimestamp('99999999999999999999999', 'auto')).hint).toMatch(/really is a Unix timestamp/);
  });

  it('shows an instant in any unit, exactly', () => {
    const t = 1_700_000_000_123_456_789n;
    expect(toUnit(t, 's')).toBe('1700000000.123456789');
    expect(toUnit(t, 'ms')).toBe('1700000000123.456789');
    expect(toUnit(t, 'us')).toBe('1700000000123456.789');
    expect(toUnit(t, 'ns')).toBe('1700000000123456789');
    expect(toUnit(1_700_000_000_000_000_000n, 's')).toBe('1700000000');
    expect(toUnit(1_700_000_000_500_000_000n, 's')).toBe('1700000000.5');
    expect(toUnit(-1_500_000_000n, 's')).toBe('-1.5');
    expect(toUnit(-5n, 's')).toBe('-0.000000005');
    expect(toUnit(0n, 'ms')).toBe('0');
  });

  it('finds the shortest exact precision', () => {
    expect(precisionFor(0n)).toBe(0);
    expect(precisionFor(1_000_000_000n)).toBe(0);
    expect(precisionFor(1_500_000_000n)).toBe(3);
    expect(precisionFor(1_000_001_000n)).toBe(6);
    expect(precisionFor(1_000_000_001n)).toBe(9);
    expect(precisionFor(-1n)).toBe(9);
  });
});

describe('formatting an instant', () => {
  it('writes ISO 8601', () => {
    expect(isoString(1_700_000_000n * 1_000_000_000n, 0, 0)).toBe('2023-11-14T22:13:20Z');
    expect(isoString(ns(1_700_000_000_123), 0, 3)).toBe('2023-11-14T22:13:20.123Z');
    expect(isoString(1_700_000_000_123_456_789n, 0, 9)).toBe('2023-11-14T22:13:20.123456789Z');
    expect(isoString(1_700_000_000_123_456_789n, 0, 6)).toBe('2023-11-14T22:13:20.123456Z');
    expect(isoString(1_700_000_000n * 1_000_000_000n, 21_600, 0)).toBe('2023-11-15T04:13:20+06:00');
    expect(isoString(1_700_000_000n * 1_000_000_000n, -18_000, 0)).toBe('2023-11-14T17:13:20-05:00');
    expect(isoString(1_700_000_000n * 1_000_000_000n, 0, 0, false)).toBe('2023-11-14T22:13:20+00:00');
  });

  it('handles times before 1970 and very early or late years', () => {
    expect(isoString(-1_000_000_000n, 0, 0)).toBe('1969-12-31T23:59:59Z');
    expect(isoString(-1n, 0, 9)).toBe('1969-12-31T23:59:59.999999999Z');
    expect(isoString(ns(253_402_300_800_000), 0, 3)).toBe('+010000-01-01T00:00:00.000Z');
    expect(isoString(ns(-62_167_219_200_000), 0, 3)).toBe('0000-01-01T00:00:00.000Z');
    expect(isoString(ns(-62_198_755_200_000), 0, 3)).toBe('-000001-01-01T00:00:00.000Z');
    expect(isoString(ns(-62_135_596_800_000), 0, 3)).toBe('0001-01-01T00:00:00.000Z');
  });

  it('writes RFC 2822 and HTTP dates', () => {
    expect(rfc2822String(1_700_000_000_000, 0)).toBe('Tue, 14 Nov 2023 22:13:20 +0000');
    expect(rfc2822String(1_700_000_000_000, 21_600)).toBe('Wed, 15 Nov 2023 04:13:20 +0600');
    expect(httpDateString(1_700_000_000_000)).toBe('Tue, 14 Nov 2023 22:13:20 GMT');
    expect(httpDateString(784_111_777_000)).toBe('Sun, 06 Nov 1994 08:49:37 GMT'); // the example in RFC 9110
  });

  it('formats offsets', () => {
    expect(formatOffset(0)).toBe('+00:00');
    expect(formatOffset(19_800)).toBe('+05:30');
    expect(formatOffset(-12_600)).toBe('-03:30');
    expect(formatOffset(-18_000, false)).toBe('-0500');
    expect(formatOffset(3_208)).toBe('+00:53:28');
  });

  it('reports the same milliseconds that JavaScript does', () => {
    for (const t of [0, 1, -1, 1_700_000_000_123, -123_456_789_000, 253_402_300_799_999]) expect(msOf(ns(t))).toBe(t);
    expect(msOf(-1n)).toBe(-1); // −1 ns is inside the millisecond before the epoch
  });
});

describe('calendar helpers', () => {
  it('numbers ISO weeks', () => {
    expect(isoWeek(2021, 1, 3)).toEqual({ year: 2020, week: 53 });
    expect(isoWeek(2024, 12, 30)).toEqual({ year: 2025, week: 1 });
    expect(isoWeek(2023, 11, 14)).toEqual({ year: 2023, week: 46 });
    expect(isoWeek(2023, 1, 1)).toEqual({ year: 2022, week: 52 });
    expect(isoWeek(2026, 1, 1)).toEqual({ year: 2026, week: 1 });
  });
  it('numbers days of the year', () => {
    expect(dayOfYear(2023, 1, 1)).toBe(1);
    expect(dayOfYear(2023, 12, 31)).toBe(365);
    expect(dayOfYear(2024, 12, 31)).toBe(366);
    expect(dayOfYear(2024, 3, 1)).toBe(61);
  });
  it('builds dates in years below 100', () => {
    expect(new Date(utcFromParts(50, 6, 1)).getUTCFullYear()).toBe(50);
  });
});

describe('time zones', () => {
  it('knows fixed offsets', () => {
    expect(offsetSeconds('UTC', 0)).toBe(0);
    expect(offsetSeconds('Asia/Dhaka', 1_700_000_000_000)).toBe(21_600);
    expect(offsetSeconds('Asia/Kolkata', 1_700_000_000_000)).toBe(19_800);
    expect(offsetSeconds('Asia/Kathmandu', 1_700_000_000_000)).toBe(20_700);
  });
  it('follows daylight saving time', () => {
    expect(offsetSeconds('America/New_York', Date.UTC(2023, 0, 1))).toBe(-18_000);
    expect(offsetSeconds('America/New_York', Date.UTC(2023, 6, 1))).toBe(-14_400);
    expect(offsetSeconds('Europe/London', Date.UTC(2023, 0, 1))).toBe(0);
    expect(offsetSeconds('Europe/London', Date.UTC(2023, 6, 1))).toBe(3_600);
    expect(offsetSeconds('Australia/Sydney', Date.UTC(2023, 0, 1))).toBe(39_600);
    expect(offsetSeconds('Australia/Sydney', Date.UTC(2023, 6, 1))).toBe(36_000);
    expect(offsetSeconds('Australia/Lord_Howe', Date.UTC(2023, 0, 1))).toBe(39_600);
    expect(offsetSeconds('Australia/Lord_Howe', Date.UTC(2023, 6, 1))).toBe(37_800);
  });
  it('is exact in the second after a change', () => {
    const change = Date.UTC(2023, 2, 12, 7, 0, 0); // 02:00 EST → 03:00 EDT
    expect(offsetSeconds('America/New_York', change - 1000)).toBe(-18_000);
    expect(offsetSeconds('America/New_York', change)).toBe(-14_400);
  });
  it('describes a zone', () => {
    const dhaka = zoneInfo('Asia/Dhaka', 1_700_000_000_000);
    expect(dhaka.offset).toBe('+06:00');
    expect(dhaka.dst).toBe(false);
    expect(dhaka.name).toMatch(/Bangladesh/);
    const ny = zoneInfo('America/New_York', Date.UTC(2023, 6, 1));
    expect(ny.dst).toBe(true);
    expect(ny.abbreviation).toBe('EDT');
    expect(zoneInfo('America/New_York', Date.UTC(2023, 0, 1)).dst).toBe(false);
    expect(zoneInfo('Australia/Sydney', Date.UTC(2023, 0, 1)).dst).toBe(true);
    expect(zoneInfo('UTC', 0).name).toBe('Coordinated Universal Time');
  });
  it('lists and validates zones', () => {
    const zones = listZones();
    expect(zones[0]).toBe('UTC');
    expect(zones).toContain('Asia/Dhaka');
    expect(zones).toContain('America/New_York');
    expect(new Set(zones).size).toBe(zones.length);
    expect(isValidZone('Asia/Dhaka')).toBe(true);
    expect(isValidZone('Mars/Base')).toBe(false);
  });
});

describe('clock times in a zone', () => {
  const NY = 'America/New_York';
  it('resolves an ordinary time', () => {
    const r = wallToInstant(NY, Date.UTC(2023, 6, 1, 12, 0, 0));
    expect(r.kind).toBe('exact');
    expect(r.ms).toBe(Date.UTC(2023, 6, 1, 16, 0, 0));
    expect(r.offsetSec).toBe(-14_400);
    expect(wallToInstant('Asia/Dhaka', Date.UTC(2023, 10, 15, 4, 13, 20)).ms).toBe(Date.UTC(2023, 10, 14, 22, 13, 20));
    expect(wallToInstant('Asia/Kolkata', Date.UTC(2023, 0, 1, 5, 30, 0)).ms).toBe(Date.UTC(2023, 0, 1, 0, 0, 0));
  });
  it('detects a time that was skipped when clocks went forward', () => {
    const r = wallToInstant(NY, Date.UTC(2023, 2, 12, 2, 30, 0));
    expect(r.kind).toBe('gap');
    expect(r.ms).toBe(Date.UTC(2023, 2, 12, 7, 30, 0)); // 03:30 EDT
    expect(r.offsetSec).toBe(-14_400);
  });
  it('detects a time that happened twice when clocks went back', () => {
    const r = wallToInstant(NY, Date.UTC(2023, 10, 5, 1, 30, 0));
    expect(r.kind).toBe('overlap');
    expect(r.ms).toBe(Date.UTC(2023, 10, 5, 5, 30, 0)); // first: EDT
    expect(r.other).toBe(Date.UTC(2023, 10, 5, 6, 30, 0)); // second: EST
    expect(r.offsetSec).toBe(-14_400);
  });
  it('handles a half-hour daylight saving change', () => {
    const r = wallToInstant('Australia/Lord_Howe', Date.UTC(2023, 9, 1, 2, 15, 0)); // clocks go from 02:00 to 02:30
    expect(r.kind).toBe('gap');
    const after = wallToInstant('Australia/Lord_Howe', Date.UTC(2023, 9, 1, 3, 0, 0));
    expect(after.kind).toBe('exact');
    expect(after.offsetSec).toBe(39_600);
  });
});

describe('reading dates', () => {
  it('reads ISO 8601 with an explicit offset', () => {
    expect(iso(date('2023-11-14T22:13:20Z'))).toBe('2023-11-14T22:13:20Z');
    expect(iso(date('2023-11-14T22:13:20+00:00'))).toBe('2023-11-14T22:13:20Z');
    expect(iso(date('2023-11-15T04:13:20+06:00'))).toBe('2023-11-14T22:13:20Z');
    expect(iso(date('2023-11-14T17:13:20-0500'))).toBe('2023-11-14T22:13:20Z');
    expect(iso(date('2023-11-15T03:43:20+05:30'))).toBe('2023-11-14T22:13:20Z');
    expect(iso(date('2023-11-14 22:13:20 UTC'))).toBe('2023-11-14T22:13:20Z');
    expect(date('2023-11-14T22:13:20Z').writtenOffsetSec).toBe(0);
    expect(date('2023-11-15T04:13:20+06:00').writtenOffsetSec).toBe(21_600);
  });
  it('keeps fractions exactly', () => {
    expect(date('2023-11-14T22:13:20.123456789Z').ns).toBe(1_700_000_000_123_456_789n);
    expect(date('2023-11-14T22:13:20.5Z').ns).toBe(1_700_000_000_500_000_000n);
    expect(date('2023-11-14T22:13:20,25Z').ns).toBe(1_700_000_000_250_000_000n);
    expect(date('2023-11-14T22:13:20.123Z').precision).toBe(3);
    expect(date('2023-11-14T22:13:20.123456Z').precision).toBe(6);
    expect(date('2023-11-14T22:13:20Z').precision).toBe(0);
  });
  it('uses the selected zone when the text has none', () => {
    const r = date('2023-11-15 04:13:20', 'Asia/Dhaka');
    expect(r.ns).toBe(1_700_000_000_000_000_000n);
    expect(r.writtenOffsetSec).toBeNull();
    expect(r.notes[0]?.text).toMatch(/no time zone, so it was read as a clock time in Asia\/Dhaka \(UTC\+06:00\)/);
    expect(date('2023-11-14T22:13', 'UTC').ns).toBe(1_699_999_980_000_000_000n);
  });
  it('reads a bare date as midnight in the zone', () => {
    const r = date('2023-11-15', 'Asia/Dhaka');
    expect(iso(r)).toBe('2023-11-14T18:00:00Z');
    expect(r.notes[0]?.text).toMatch(/midnight/);
    expect(iso(date('2023/11/14'))).toBe('2023-11-14T00:00:00Z');
    expect(iso(date('2023-1-5'))).toBe('2023-01-05T00:00:00Z');
  });
  it('warns about the hour that does not exist or happens twice', () => {
    const gap = date('2023-03-12 02:30:00', 'America/New_York');
    expect(iso(gap)).toBe('2023-03-12T07:30:00Z');
    expect(gap.notes.some((n) => n.kind === 'warning' && /never happened/.test(n.text))).toBe(true);
    const overlap = date('2023-11-05 01:30:00', 'America/New_York');
    expect(iso(overlap)).toBe('2023-11-05T05:30:00Z');
    const warning = overlap.notes.find((n) => n.kind === 'warning');
    expect(warning?.text).toMatch(/happened twice/);
    expect(warning?.text).toContain('2023-11-05T01:30:00-05:00');
  });
  it('reads RFC 2822 and HTTP dates', () => {
    expect(iso(date('Tue, 14 Nov 2023 22:13:20 GMT'))).toBe('2023-11-14T22:13:20Z');
    expect(iso(date('Wed, 15 Nov 2023 04:13:20 +0600'))).toBe('2023-11-14T22:13:20Z');
    expect(iso(date('14 Nov 2023 22:13 UT'))).toBe('2023-11-14T22:13:00Z');
    expect(iso(date('Tue, 14 Nov 2023 17:13:20 EST'))).toBe('2023-11-14T22:13:20Z');
    expect(iso(date('Sun, 06 Nov 1994 08:49:37 GMT'))).toBe('1994-11-06T08:49:37Z');
    expect(iso(date('Sunday, 06-Nov-94 08:49:37 GMT'))).toBe('1994-11-06T08:49:37Z'); // the obsolete RFC 850 form
    expect(iso(date('6 Nov 49 00:00:00 GMT'))).toBe('2049-11-06T00:00:00Z');
    expect(iso(date('6 Nov 50 00:00:00 GMT'))).toBe('1950-11-06T00:00:00Z');
  });
  it('warns when the weekday does not match', () => {
    const r = date('Mon, 14 Nov 2023 22:13:20 GMT');
    expect(iso(r)).toBe('2023-11-14T22:13:20Z');
    expect(r.notes[0]?.text).toMatch(/is a Tuesday/);
  });
  it('reads now', () => {
    const r = date('now', 'UTC', 1_700_000_000_123);
    expect(r.ns).toBe(ns(1_700_000_000_123));
    expect(r.form).toBe('now');
  });
  it('rejects dates that do not exist, with the reason', () => {
    expect(bad(parseDateText('2023-02-30', 'UTC', 0)).message).toMatch(/February 2023 does not have a day 30/);
    expect(bad(parseDateText('2024-02-30', 'UTC', 0)).hint).toMatch(/29 days/);
    expect(bad(parseDateText('2023-13-01', 'UTC', 0)).message).toMatch(/month 13/);
    expect(bad(parseDateText('2023-11-14 24:00:00', 'UTC', 0)).message).toMatch(/hour 24/);
    expect(bad(parseDateText('2023-11-14 22:60', 'UTC', 0)).message).toMatch(/minute 60/);
    expect(bad(parseDateText('2016-12-31T23:59:60Z', 'UTC', 0)).hint).toMatch(/no leap seconds/);
    expect(bad(parseDateText('2023-11-14T22:13:20+25:00', 'UTC', 0)).message).toMatch(/not a valid offset/);
    expect(bad(parseDateText('+999999-01-01', 'UTC', 0)).message).toMatch(/outside the dates/);
    expect(bad(parseDateText('14/11/2023', 'UTC', 0)).message).toMatch(/not a date or timestamp/);
    expect(bad(parseDateText('November 14, 2023', 'UTC', 0)).hint).toMatch(/Try 2023-11-14T22:13:20Z/);
    expect(bad(parseDateText('2023-11-14', 'Mars/Base', 0)).message).toMatch(/not a time zone/);
  });
  it('reaches the edges of the range', () => {
    // the last three days before each limit are left out, so any time zone can still be shown
    expect(date('+275760-09-10T00:00:00Z').ns).toBe(ns(8_640_000_000_000_000 - 3 * 86_400_000));
    expect(date('-271821-04-23T00:00:00Z').ns).toBe(ns(-8_640_000_000_000_000 + 3 * 86_400_000));
    expect(bad(parseDateText('+275760-09-13T00:00:00Z', 'UTC', 0)).message).toMatch(/outside the dates/);
  });
});

describe('interpret (one entry for timestamps and dates)', () => {
  const o = { unit: 'auto' as const, zone: 'UTC', nowMs: 1_700_000_000_000 };
  it('sends numbers to the timestamp reader and everything else to the date reader', () => {
    const t = interpret('1700000000', o);
    expect(t.ok && t.kind).toBe('timestamp');
    const d = interpret('2023-11-14T22:13:20Z', o);
    expect(d.ok && d.kind).toBe('date');
    const n = interpret('now', o);
    expect(n.ok && n.kind).toBe('now');
    if (t.ok && d.ok) expect(t.ns).toBe(d.ns);
  });
  it('explains which unit it picked', () => {
    const t = interpret('1700000000123', o);
    expect(t.ok && t.notes[0]?.text).toMatch(/milliseconds, because the number has 13 digits/);
    expect(t.ok && t.precision).toBe(3);
    const u = interpret('1700000000123456', o);
    expect(u.ok && u.precision).toBe(6);
    const s = interpret('1', o);
    expect(s.ok && s.notes[0]?.text).toMatch(/1 digit\b/);
  });
  it('warns when a chosen unit gives a far-off date', () => {
    const r = interpret('1700000000000', { ...o, unit: 's' });
    expect(r.ok && r.notes.some((n) => n.kind === 'warning' && /the year 5\d{4}\b/.test(n.text))).toBe(true);
  });
  it('gives the precision of seconds with a fraction', () => {
    const r = interpret('1700000000.25', o);
    expect(r.ok && r.precision).toBe(3);
  });
  it('fails clearly', () => {
    expect(bad(interpret('', o)).message).toMatch(/Enter a Unix timestamp/);
    expect(bad(interpret('hello', o)).message).toMatch(/not a date or timestamp/);
    expect(bad(interpret('1700000000', { ...o, zone: 'Nope/Zone' })).message).toMatch(/not a time zone/);
    expect(bad(interpret('1.7e9', o)).message).toMatch(/exponent/);
  });
  it('round-trips every precision through the ISO text', () => {
    for (const raw of ['0', '1', '-1', '86399', '1700000000', '1700000000123', '1700000000123456', '1700000000123456789', '-1700000000123', '253402300799']) {
      const t = interpret(raw, o);
      if (!t.ok) throw new Error(raw);
      const text = isoString(t.ns, 0, t.precision);
      const back = interpret(text, o);
      expect(back.ok && back.ns, `${raw} → ${text}`).toBe(t.ns);
    }
  });
});

describe('breakdown', () => {
  it('describes an instant in a zone', () => {
    const b = breakdown(ns(1_700_000_000_123), 'Asia/Dhaka', 3);
    expect(b.isoUtc).toBe('2023-11-14T22:13:20.123Z');
    expect(b.isoZone).toBe('2023-11-15T04:13:20.123+06:00');
    expect(b.rfc2822).toBe('Wed, 15 Nov 2023 04:13:20 +0600');
    expect(b.http).toBe('Tue, 14 Nov 2023 22:13:20 GMT');
    expect(b.weekday).toBe('Wednesday');
    expect(b.dayOfYear).toBe(319);
    expect(b.isoWeek).toBe('2023-W46');
    expect(b.leapYear).toBe(false);
    expect(b.wall).toBe('2023-11-15 04:13:20');
    expect(b.human).toBe('Wednesday, 15 November 2023, 04:13:20');
    expect(b.unix).toEqual({ s: '1700000000.123', ms: '1700000000123', us: '1700000000123000', ns: '1700000000123000000' });
  });
  it('uses Z for UTC and +00:00 for other zones at offset zero', () => {
    expect(breakdown(ns(0), 'UTC', 0).isoZone).toBe('1970-01-01T00:00:00Z');
    expect(breakdown(ns(0), 'Europe/London', 0).isoZone).toBe('1970-01-01T01:00:00+01:00'); // Britain was on year-round summer time in 1970
    expect(breakdown(ns(Date.UTC(2023, 0, 1)), 'Europe/London', 0).isoZone).toBe('2023-01-01T00:00:00+00:00');
  });
  it('works at both ends of the range in every zone', () => {
    for (const zone of ['UTC', 'Pacific/Kiritimati', 'Pacific/Pago_Pago']) {
      for (const t of [8_640_000_000_000_000 - 2 * 86_400_000, -8_640_000_000_000_000 + 2 * 86_400_000]) {
        const b = breakdown(ns(t), zone, 0);
        expect(b.isoUtc).not.toMatch(/NaN/);
        expect(b.isoZone).not.toMatch(/NaN/);
      }
    }
  });
});

describe('relative time', () => {
  const now = Date.UTC(2023, 10, 14, 12, 0, 0);
  it('speaks plainly', () => {
    expect(relativeText(now, now)).toBe('just now');
    expect(relativeText(now - 10_000, now)).toBe('10 seconds ago');
    expect(relativeText(now - 60_000, now)).toBe('1 minute ago');
    expect(relativeText(now + 2 * 3_600_000, now)).toBe('in 2 hours');
    expect(relativeText(now - 3 * 86_400_000, now)).toBe('3 days ago');
    expect(relativeText(now + 86_400_000, now)).toBe('in 1 day');
    expect(relativeText(now - 100 * 86_400_000, now)).toBe('3 months ago');
    expect(relativeText(now - 3 * 365.25 * 86_400_000, now)).toBe('3 years ago');
    expect(relativeText(now + 10 * 365.25 * 86_400_000, now)).toBe('in 10 years');
  });
  it('can answer in Bangla', () => {
    const text = relativeText(now - 3 * 86_400_000, now, 'bn');
    expect(text).toMatch(/[ঀ-৿]/);
  });
});

describe('many lines at once', () => {
  const base = { unit: 'auto' as const, zone: 'Asia/Dhaka', nowMs: 1_700_000_000_000, keepInput: false };
  const text = '1700000000\n1700000000123\n\n2023-11-14T22:13:20Z\nTue, 14 Nov 2023 22:13:20 GMT\nnow\n';

  it('keeps one output line for each input line, blank lines included', () => {
    const r = convertLines(text, { ...base, target: 'iso-utc' });
    expect(r.output.split('\n')).toEqual(['2023-11-14T22:13:20Z', '2023-11-14T22:13:20.123Z', '', '2023-11-14T22:13:20Z', '2023-11-14T22:13:20Z', '2023-11-14T22:13:20.000Z']);
    expect(r.converted).toBe(5);
    expect(r.failed).toEqual([]);
  });
  it('converts to each target', () => {
    const one = (target: Parameters<typeof convertLines>[1]['target']): string => convertLines('1700000000', { ...base, target }).output;
    expect(one('iso-zone')).toBe('2023-11-15T04:13:20+06:00');
    expect(one('rfc2822')).toBe('Wed, 15 Nov 2023 04:13:20 +0600');
    expect(one('http')).toBe('Tue, 14 Nov 2023 22:13:20 GMT');
    expect(one('human')).toBe('Wednesday, 15 November 2023, 04:13:20');
    expect(one('unix-s')).toBe('1700000000');
    expect(one('unix-ms')).toBe('1700000000000');
    expect(one('unix-us')).toBe('1700000000000000');
    expect(one('unix-ns')).toBe('1700000000000000000');
  });
  it('reads dates in the selected zone', () => {
    expect(convertLines('2023-11-15 04:13:20', { ...base, target: 'unix-s' }).output).toBe('1700000000');
  });
  it('can keep the input beside the result, separated by a tab', () => {
    expect(convertLines('1700000000\n2023-11-14', { ...base, target: 'unix-s', keepInput: true }).output).toBe('1700000000\t1700000000\n2023-11-14\t1699898400');
  });
  it('reports failed lines by number and keeps going', () => {
    const r = convertLines('1700000000\nhello\n2023-02-30\n1700000001', { ...base, target: 'unix-s' });
    expect(r.converted).toBe(2);
    expect(r.failed.map((f) => f.line)).toEqual([2, 3]);
    expect(r.output.split('\n')[0]).toBe('1700000000');
    expect(r.output.split('\n')[1]).toMatch(/^⚠ This is not a date or timestamp/);
    expect(r.output.split('\n')[3]).toBe('1700000001');
  });
  it('stops at the line limit and says how many were left out', () => {
    const many = Array.from({ length: 5003 }, (_, i) => String(1_700_000_000 + i)).join('\n');
    const r = convertLines(many, { ...base, target: 'unix-s' });
    expect(r.converted).toBe(5000);
    expect(r.skipped).toBe(3);
  });
  it('is fast enough for the limit', () => {
    const many = Array.from({ length: 5000 }, (_, i) => (i % 2 ? String(1_700_000_000_000 + i) : `2023-11-14T22:13:${String(i % 60).padStart(2, '0')}Z`)).join('\n');
    const started = Date.now();
    convertLines(many, { ...base, target: 'human', zone: 'America/New_York' });
    expect(Date.now() - started).toBeLessThan(2500);
  });
});
