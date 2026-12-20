'use client';

import { useMemo, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { CopyButton } from '@/components/ui/CopyButton';
import { RangeField, TextField } from '@/components/ui/Field';
import { Badge } from '@/components/ui/Misc';
import { Panel } from '@/components/ui/Panel';
import { Status } from '@/components/ui/Status';
import { useI18n } from '@/i18n/LocaleProvider';
import { contrast, hslToRgb, parseColor, ratioText, readableOn, rgbToHsl, shades, tints, toHex, toHsl, toHwb, toOklch, toRgb, type Hsl, type Rgba } from '@/lib/color/color';

const START = '#3b82f6';
const css = (c: Rgba): string => `rgb(${Math.round(c.r)} ${Math.round(c.g)} ${Math.round(c.b)} / ${Math.round(c.a * 1000) / 1000})`;

interface Picked {
  hsl: Hsl;
  alpha: number;
}

function fromColor(c: Rgba, previous?: Hsl): Picked {
  const hsl = rgbToHsl(c);
  // a gray has no hue of its own: keep the one the visitor was on so the hue slider does not jump to 0
  return { hsl: previous && hsl.s < 0.01 ? { ...hsl, h: previous.h } : hsl, alpha: c.a };
}

const initial = (): Picked => {
  const r = parseColor(START);
  return fromColor(r.ok ? r.color : { r: 59, g: 130, b: 246, a: 1 });
};

interface EyeDropperLike {
  open: () => Promise<{ sRGBHex: string }>;
}

export default function ColorPicker() {
  const { t } = useI18n();
  const [picked, setPicked] = useState<Picked>(initial);
  const [text, setText] = useState(START);
  const [error, setError] = useState<string | null>(null);
  const [bgText, setBgText] = useState('#ffffff');
  const [canEyedrop] = useState(() => typeof window !== 'undefined' && 'EyeDropper' in window);

  const color: Rgba = useMemo(() => ({ ...hslToRgb(picked.hsl.h, picked.hsl.s, picked.hsl.l), a: picked.alpha }), [picked]);
  const hex = toHex(color);
  const opaqueHex = toHex({ ...color, a: 1 });
  const bg = useMemo(() => parseColor(bgText, { bareHex: true }), [bgText]);
  const note = useMemo(() => parseColor(text, { bareHex: true }), [text]);

  const apply = (next: Picked, nextText?: string) => {
    setPicked(next);
    setText(nextText ?? toHex({ ...hslToRgb(next.hsl.h, next.hsl.s, next.hsl.l), a: next.alpha }));
    setError(null);
  };
  const type = (value: string) => {
    setText(value);
    if (value.trim() === '') {
      setError(t('Type a color, for example #3b82f6 or hsl(217 91% 60%).', 'একটি রঙ লিখুন, যেমন #3b82f6 বা hsl(217 91% 60%)।'));
      return;
    }
    const r = parseColor(value, { bareHex: true });
    if (!r.ok) {
      setError(r.hint ? `${r.message} ${r.hint}` : r.message);
      return;
    }
    setError(null);
    setPicked((prev) => fromColor(r.color, prev.hsl));
  };
  const setHsl = (patch: Partial<Hsl>) => apply({ ...picked, hsl: { ...picked.hsl, ...patch } });
  const choose = (c: Rgba) => apply(fromColor(c, picked.hsl));

  const eyedrop = async () => {
    const Ctor = (window as unknown as { EyeDropper?: new () => EyeDropperLike }).EyeDropper;
    if (!Ctor) return;
    try {
      const r = await new Ctor().open();
      const parsed = parseColor(r.sRGBHex);
      if (parsed.ok) choose(parsed.color);
    } catch {
      // the visitor pressed Escape: nothing to do
    }
  };

  const swap = () => {
    if (!bg.ok) return;
    const previousText = hex;
    choose({ ...bg.color });
    setBgText(previousText);
  };

  const formats: Array<{ label: string; value: string }> = [
    { label: 'HEX', value: hex },
    { label: 'RGB', value: toRgb(color) },
    { label: t('RGB (space syntax)', 'RGB (স্পেস স্টাইল)'), value: toRgb(color, 'space') },
    { label: 'HSL', value: toHsl(color) },
    { label: 'HWB', value: toHwb(color) },
    { label: 'OKLCH', value: toOklch(color) },
    { label: t('CSS variable', 'CSS ভেরিয়েবল'), value: `--color: ${hex};` }
  ];

  const result = bg.ok ? contrast(color, bg.color) : null;
  const rows: Array<{ label: string; need: string; pass: boolean }> = result
    ? [
        { label: t('Normal text, level AA', 'সাধারণ লেখা, লেভেল AA'), need: '4.5 : 1', pass: result.aaNormal },
        { label: t('Large text, level AA', 'বড় লেখা, লেভেল AA'), need: '3 : 1', pass: result.aaLarge },
        { label: t('Normal text, level AAA', 'সাধারণ লেখা, লেভেল AAA'), need: '7 : 1', pass: result.aaaNormal },
        { label: t('Large text, level AAA', 'বড় লেখা, লেভেল AAA'), need: '4.5 : 1', pass: result.aaaLarge },
        { label: t('Icons, borders and controls', 'আইকন, বর্ডার ও কন্ট্রোল'), need: '3 : 1', pass: result.graphics }
      ]
    : [];

  const light = [...tints(color, 9)].reverse();
  const dark = shades(color, 9);

  return (
    <div className="stack">
      <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 22rem), 1fr))' }}>
        <Panel title={t('Pick a color', 'রঙ বাছুন')} icon="palette">
          <div className="stack">
            <div className="swatch" style={{ height: '6.5rem' }} role="img" aria-label={t(`Current color ${hex}`, `বর্তমান রঙ ${hex}`)}>
              <span style={{ background: css(color), display: 'grid', placeItems: 'center' }}>
                <span className="mono" style={{ color: readableOn({ ...color, a: 1 }), fontWeight: 650, fontSize: 'var(--fs-lg)' }}>
                  {hex}
                </span>
              </span>
            </div>

            <div className="row" style={{ gap: 'var(--space-3)', alignItems: 'flex-start' }}>
              <label className="field" style={{ flex: 'none' }}>
                <span className="field__label">{t('Color picker', 'কালার পিকার')}</span>
                <input
                  type="color"
                  value={opaqueHex}
                  onChange={(e) => {
                    const r = parseColor(e.target.value);
                    if (r.ok) apply(fromColor({ ...r.color, a: picked.alpha }, picked.hsl), toHex({ ...r.color, a: picked.alpha }));
                  }}
                  style={{ width: '4rem', height: '2.5rem', padding: 0, border: '1px solid var(--border-strong)', borderRadius: 'var(--radius-m)', background: 'transparent', cursor: 'pointer' }}
                />
              </label>
              <div style={{ flex: '1 1 10rem', minWidth: 0 }}>
                <TextField
                  label={t('Color value', 'রঙের মান')}
                  mono
                  value={text}
                  onChange={type}
                  placeholder="#3b82f6"
                  error={error ?? undefined}
                  hint={t('Hex, rgb(), hsl(), hwb() or oklch()', 'Hex, rgb(), hsl(), hwb() বা oklch()')}
                />
              </div>
            </div>
            {canEyedrop ? (
              <div>
                <Button icon="pipette" onClick={() => void eyedrop()} title={t('Pick a color from anywhere on your screen', 'স্ক্রিনের যেকোনো জায়গা থেকে রঙ নিন')}>
                  {t('Pick from screen', 'স্ক্রিন থেকে নিন')}
                </Button>
              </div>
            ) : null}

            <RangeField label={t('Hue', 'হিউ')} min={0} max={360} value={Math.round(picked.hsl.h)} onChange={(v) => setHsl({ h: v })} unit="°" />
            <RangeField label={t('Saturation', 'স্যাচুরেশন')} min={0} max={100} value={Math.round(picked.hsl.s)} onChange={(v) => setHsl({ s: v })} unit="%" />
            <RangeField label={t('Lightness', 'লাইটনেস')} min={0} max={100} value={Math.round(picked.hsl.l)} onChange={(v) => setHsl({ l: v })} unit="%" />
            <RangeField label={t('Opacity', 'অস্বচ্ছতা')} min={0} max={100} value={Math.round(picked.alpha * 100)} onChange={(v) => apply({ ...picked, alpha: v / 100 })} unit="%" />
          </div>
        </Panel>

        <Panel title={t('Formats', 'ফরম্যাট')} icon="code" flush>
          <dl className="kv" aria-label={t('Color in every format', 'সব ফরম্যাটে রঙ')}>
            {formats.map((f) => (
              <div className="kv__row" key={f.label}>
                <dt className="kv__label">{f.label}</dt>
                <dd className="kv__value mono">{f.value}</dd>
                <dd className="kv__action">
                  <CopyButton text={f.value} iconOnly label={`${t('Copy', 'কপি')}: ${f.label}`} />
                </dd>
              </div>
            ))}
          </dl>
        </Panel>
      </div>

      <Panel
        title={t('Contrast checker', 'কনট্রাস্ট চেকার')}
        icon="contrast"
        actions={
          <Button size="sm" icon="arrow-left-right" onClick={swap} disabled={!bg.ok}>
            {t('Swap', 'অদলবদল')}
          </Button>
        }
      >
        <div className="stack">
          <p className="small dim" style={{ margin: 0 }}>
            {t('The color above is used as the text color. Choose the background it will sit on.', 'উপরের রঙটি লেখার রঙ হিসেবে ধরা হয়। যে ব্যাকগ্রাউন্ডে এটি বসবে সেটি বেছে নিন।')}
          </p>
          <div className="row" style={{ gap: 'var(--space-3)', alignItems: 'flex-end' }}>
            <label className="field" style={{ flex: 'none' }}>
              <span className="field__label">{t('Background picker', 'ব্যাকগ্রাউন্ড পিকার')}</span>
              <input
                type="color"
                value={bg.ok ? toHex({ ...bg.color, a: 1 }) : '#ffffff'}
                onChange={(e) => setBgText(e.target.value)}
                style={{ width: '4rem', height: '2.5rem', padding: 0, border: '1px solid var(--border-strong)', borderRadius: 'var(--radius-m)', background: 'transparent', cursor: 'pointer' }}
              />
            </label>
            <div style={{ flex: '1 1 10rem', minWidth: 0 }}>
              <TextField label={t('Background color', 'ব্যাকগ্রাউন্ড রঙ')} mono value={bgText} onChange={setBgText} placeholder="#ffffff" error={bg.ok ? undefined : bg.message} />
            </div>
          </div>

          {result && bg.ok ? (
            <>
              <div className="swatch" style={{ borderRadius: 'var(--radius-m)' }}>
                <span style={{ background: css(bg.color), padding: 'var(--space-4)', display: 'grid', gap: '0.25rem' }}>
                  <span style={{ color: css(color), fontSize: '1rem' }}>{t('The quick brown fox jumps over the lazy dog.', 'দ্রুত বাদামি শেয়াল অলস কুকুরের ওপর দিয়ে লাফ দেয়।')}</span>
                  <span style={{ color: css(color), fontSize: '1.5rem', fontWeight: 700 }}>{t('Large heading text', 'বড় শিরোনাম')}</span>
                </span>
              </div>
              <div className="row" style={{ gap: 'var(--space-3)', alignItems: 'baseline' }}>
                <span className="mono" style={{ fontSize: 'var(--fs-xl)', fontWeight: 700 }}>
                  {ratioText(result.ratio)} : 1
                </span>
                <span className="small dim">{t('contrast ratio', 'কনট্রাস্ট রেশিও')}</span>
              </div>
              <div className="table-wrap" role="region" aria-label={t('Contrast results', 'কনট্রাস্টের ফল')} tabIndex={0}>
                <table className="table">
                  <thead>
                    <tr>
                      <th scope="col">{t('Use', 'ব্যবহার')}</th>
                      <th scope="col">{t('Needs', 'প্রয়োজন')}</th>
                      <th scope="col">{t('Result', 'ফল')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((r) => (
                      <tr key={r.label}>
                        <td>{r.label}</td>
                        <td className="mono" style={{ whiteSpace: 'nowrap' }}>{r.need}</td>
                        <td style={{ whiteSpace: 'nowrap' }}>{r.pass ? <Badge tone="success" icon="check">{t('Pass', 'পাস')}</Badge> : <Badge tone="danger">{t('Fail', 'ফেল')}</Badge>}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {bg.color.a < 1 ? <Status kind="info">{t('The background is see-through, so it was checked over white.', 'ব্যাকগ্রাউন্ড স্বচ্ছ, তাই সাদার ওপর রেখে যাচাই করা হয়েছে।')}</Status> : null}
              {color.a < 1 ? <Status kind="info">{t('The text color is see-through, so it was checked as it appears over the background.', 'লেখার রঙ স্বচ্ছ, তাই ব্যাকগ্রাউন্ডের ওপর যেমন দেখায় সেভাবেই যাচাই করা হয়েছে।')}</Status> : null}
              <p className="small dim" style={{ margin: 0 }}>
                {t('Large text means 24px and up, or 18.66px and up in bold. The ratio is calculated with the WCAG 2.x formula.', 'বড় লেখা মানে ২৪px বা তার বেশি, অথবা বোল্ডে ১৮.৬৬px বা তার বেশি। অনুপাত WCAG 2.x সূত্রে হিসাব করা।')}
              </p>
            </>
          ) : null}
        </div>
      </Panel>

      <Panel title={t('Tints and shades', 'টিন্ট ও শেড')} icon="droplet">
        <div className="stack">
          <p className="small dim" style={{ margin: 0 }}>
            {t('Mixed with white (left) and with black (right). Press a color to make it the current one.', 'সাদার সাথে (বামে) ও কালোর সাথে (ডানে) মেশানো। কোনো রঙে চাপ দিলে সেটি বর্তমান রঙ হয়।')}
          </p>
          {[
            { label: t('Tints, towards white', 'টিন্ট, সাদার দিকে'), list: light },
            { label: t('Shades, towards black', 'শেড, কালোর দিকে'), list: dark }
          ].map((row) => (
            <div key={row.label} role="group" aria-label={row.label} className="row" style={{ gap: 'var(--space-2)', flexWrap: 'wrap' }}>
              {row.list.map((c, i) => {
                const code = toHex(c);
                // Keyed by position, not by the code: near white or black several steps share one hex value.
                return (
                  <button
                    key={i}
                    type="button"
                    onClick={() => choose(c)}
                    aria-label={`${t('Use', 'ব্যবহার করুন')} ${code}`}
                    title={code}
                    style={{ width: '2.75rem', height: '2.75rem', borderRadius: 'var(--radius-m)', border: '1px solid var(--border-strong)', background: css(c), cursor: 'pointer', flex: 'none' }}
                  />
                );
              })}
            </div>
          ))}
        </div>
      </Panel>

      {note.ok && note.notes.length > 0 ? <Status kind="info">{note.notes.join(' ')}</Status> : null}
    </div>
  );
}
