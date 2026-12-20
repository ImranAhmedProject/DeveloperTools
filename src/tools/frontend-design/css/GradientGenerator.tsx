'use client';

import { useMemo, useRef, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { CheckField, NumberField, RangeField, SegmentedControl, SelectField, TextField } from '@/components/ui/Field';
import { Panel } from '@/components/ui/Panel';
import { ResultPanel } from '@/components/ui/Panels';
import { Status } from '@/components/ui/Status';
import { useI18n } from '@/i18n/LocaleProvider';
import { mix, toHex } from '@/lib/color/color';
import { checkColor, formatColor, type OutColor } from '@/lib/css/color-text';
import {
  buildGradient,
  defaultSpec,
  gradientDeclaration,
  MAX_STOPS,
  MIN_STOPS,
  randomSpec,
  sortStops,
  spreadStops,
  type GradientKind,
  type GradientSpec,
  type GradientStop,
  type Interpolation,
  type PositionUnit,
  type RadialShape,
  type RadialSize
} from '@/lib/css/gradient';
import type { Bi } from '@/types';

interface Row extends GradientStop {
  id: number;
}
type State = Omit<GradientSpec, 'stops'> & { stops: Row[] };

const pairs = (...p: Array<[string, number]>): GradientStop[] => p.map(([color, position]) => ({ color, position: String(position) }));

const PRESETS: Array<{ id: string; name: Bi; spec: Partial<GradientSpec> }> = [
  { id: 'ocean', name: { en: 'Ocean', bn: 'সাগর' }, spec: { angle: 135, stops: pairs(['#0ea5e9', 0], ['#2563eb', 100]) } },
  { id: 'sunset', name: { en: 'Sunset', bn: 'সূর্যাস্ত' }, spec: { angle: 90, stops: pairs(['#f97316', 0], ['#ec4899', 55], ['#8b5cf6', 100]) } },
  { id: 'mint', name: { en: 'Mint', bn: 'পুদিনা' }, spec: { angle: 160, stops: pairs(['#10b981', 0], ['#a7f3d0', 100]) } },
  { id: 'dusk', name: { en: 'Dusk', bn: 'গোধূলি' }, spec: { angle: 180, stops: pairs(['#1e3a8a', 0], ['#0f172a', 100]) } },
  { id: 'glow', name: { en: 'Radial glow', bn: 'রেডিয়াল গ্লো' }, spec: { kind: 'radial', shape: 'circle', x: 50, y: 40, stops: pairs(['#a78bfa', 0], ['#1e1b4b', 100]) } },
  {
    id: 'wheel',
    name: { en: 'Color wheel', bn: 'কালার হুইল' },
    spec: { kind: 'conic', angle: 0, stops: pairs(['#ef4444', 0], ['#eab308', 17], ['#22c55e', 33], ['#06b6d4', 50], ['#3b82f6', 67], ['#d946ef', 83], ['#ef4444', 100]) }
  },
  { id: 'stripes', name: { en: 'Stripes', bn: 'ডোরাকাটা' }, spec: { repeating: true, angle: 45, stops: pairs(['#3b82f6', 0], ['#3b82f6', 10], ['#1d4ed8', 10], ['#1d4ed8', 20]) } }
];

const DIRECTIONS: Array<{ angle: number; arrow: string; label: Bi } | null> = [
  { angle: 315, arrow: '↖', label: { en: 'To top left (315°)', bn: 'উপরে-বামে (৩১৫°)' } },
  { angle: 0, arrow: '↑', label: { en: 'To top (0°)', bn: 'উপরে (০°)' } },
  { angle: 45, arrow: '↗', label: { en: 'To top right (45°)', bn: 'উপরে-ডানে (৪৫°)' } },
  { angle: 270, arrow: '←', label: { en: 'To left (270°)', bn: 'বামে (২৭০°)' } },
  null,
  { angle: 90, arrow: '→', label: { en: 'To right (90°)', bn: 'ডানে (৯০°)' } },
  { angle: 225, arrow: '↙', label: { en: 'To bottom left (225°)', bn: 'নিচে-বামে (২২৫°)' } },
  { angle: 180, arrow: '↓', label: { en: 'To bottom (180°)', bn: 'নিচে (১৮০°)' } },
  { angle: 135, arrow: '↘', label: { en: 'To bottom right (135°)', bn: 'নিচে-ডানে (১৩৫°)' } }
];

export default function GradientGenerator() {
  const { t } = useI18n();
  const nextId = useRef(100);
  const withIds = (stops: GradientStop[]): Row[] => stops.map((s) => ({ ...s, id: nextId.current++ }));

  const [spec, setSpec] = useState<State>(() => {
    const base = defaultSpec();
    return { ...base, stops: base.stops.map((s, i) => ({ ...s, id: i + 1 })) };
  });
  const [format, setFormat] = useState<OutColor>('hex');
  const [property, setProperty] = useState<'background' | 'background-image'>('background');
  const [fallback, setFallback] = useState(true);

  const patch = (p: Partial<State>) => setSpec((s) => ({ ...s, ...p }));
  const setStop = (id: number, p: Partial<GradientStop>) => setSpec((s) => ({ ...s, stops: s.stops.map((r) => (r.id === id ? { ...r, ...p } : r)) }));

  const built = useMemo(() => buildGradient(spec, format), [spec, format]);
  const value = built.ok ? built.value : '';
  const css = built.ok ? gradientDeclaration(spec, built.value, { property, fallback, format }) : '';
  const supported = useMemo(() => {
    if (!value) return true;
    return typeof CSS === 'undefined' || typeof CSS.supports !== 'function' ? true : CSS.supports('background-image', value);
  }, [value]);

  const problemFor = (index: number, field: 'color' | 'position') => (!built.ok ? built.problems.find((p) => p.index === index && p.field === field)?.message : undefined);

  const applyPreset = (id: string) => {
    const p = PRESETS.find((x) => x.id === id);
    if (!p) return;
    const base = defaultSpec();
    const next = { ...base, ...p.spec };
    setSpec({ ...next, stops: withIds(next.stops) });
  };
  const randomize = () => {
    const next = randomSpec(Math.random, spec);
    setSpec((s) => ({ ...s, angle: next.angle, repeating: false, unit: '%', interpolation: 'default', stops: withIds(next.stops) }));
  };
  const reset = () => {
    const base = defaultSpec();
    setSpec({ ...base, stops: withIds(base.stops) });
    setFormat('hex');
    setProperty('background');
    setFallback(true);
  };

  const addStop = () => {
    setSpec((s) => {
      if (s.stops.length >= MAX_STOPS) return s;
      const a = s.stops[s.stops.length - 2];
      const b = s.stops[s.stops.length - 1];
      const ca = a ? checkColor(a.color) : null;
      const cb = b ? checkColor(b.color) : null;
      const pa = a ? Number(a.position) : NaN;
      const pb = b ? Number(b.position) : NaN;
      let row: Row;
      if (a && b && ca?.ok && cb?.ok && Number.isFinite(pa) && Number.isFinite(pb) && a.position.trim() !== '' && b.position.trim() !== '') {
        row = { id: nextId.current++, color: toHex(mix(ca.color, cb.color, 0.5)), position: String(Math.round(((pa + pb) / 2) * 1000) / 1000) };
      } else {
        row = { id: nextId.current++, color: b?.color ?? '#ffffff', position: '100' };
      }
      const stops = [...s.stops];
      stops.splice(Math.max(stops.length - 1, 1), 0, row);
      return { ...s, stops };
    });
  };
  const removeStop = (id: number) => setSpec((s) => (s.stops.length <= MIN_STOPS ? s : { ...s, stops: s.stops.filter((r) => r.id !== id) }));
  const reverseColors = () =>
    setSpec((s) => {
      const colors = s.stops.map((r) => r.color).reverse();
      return { ...s, stops: s.stops.map((r, i) => ({ ...r, color: colors[i] ?? r.color })) };
    });

  const kinds: Array<{ value: GradientKind; label: string }> = [
    { value: 'linear', label: 'Linear' },
    { value: 'radial', label: 'Radial' },
    { value: 'conic', label: 'Conic' }
  ];

  return (
    <div className="stack">
      <Panel
        title={t('Preview', 'প্রিভিউ')}
        icon="eye"
        actions={
          <>
            <Button size="sm" icon="shuffle" onClick={randomize}>
              {t('Random', 'র‍্যান্ডম')}
            </Button>
            <Button size="sm" icon="refresh" onClick={reset}>
              {t('Reset', 'রিসেট')}
            </Button>
          </>
        }
      >
        <div className="stack">
          <div className="preview preview--checker" style={{ aspectRatio: '16 / 7', minHeight: '9rem', maxHeight: '18rem' }}>
            <div
              className="preview__fill"
              role="img"
              aria-label={built.ok ? t('Preview of the gradient', 'গ্র্যাডিয়েন্টের প্রিভিউ') : t('No preview: fix the color stops first', 'প্রিভিউ নেই: আগে রঙের স্টপ ঠিক করুন')}
              style={{ backgroundImage: value || undefined }}
              data-testid="gradient-preview"
            />
          </div>
          {!built.ok ? <Status kind="error">{built.message}</Status> : null}
          {!supported ? <Status kind="warning">{t('This browser does not understand this value, so the preview is empty. The CSS below is still correct for browsers that do.', 'এই ব্রাউজার মানটি বোঝে না, তাই প্রিভিউ খালি। যেসব ব্রাউজার বোঝে তাদের জন্য নিচের CSS ঠিকই আছে।')}</Status> : null}
          <div className="row" role="group" aria-label={t('Presets', 'প্রিসেট')}>
            <span className="small dim">{t('Presets', 'প্রিসেট')}:</span>
            {PRESETS.map((p) => (
              <button key={p.id} type="button" className="chip" onClick={() => applyPreset(p.id)}>
                {t(p.name.en, p.name.bn)}
              </button>
            ))}
          </div>
        </div>
      </Panel>

      <div className="grid grid--2">
        <Panel title={t('Gradient', 'গ্র্যাডিয়েন্ট')} icon="paintbrush">
          <div className="stack">
            <SegmentedControl label={t('Type', 'ধরন')} value={spec.kind} onChange={(kind) => patch({ kind })} options={kinds} />

            {spec.kind === 'linear' ? (
              <div className="stack stack--sm">
                <RangeField label={t('Angle', 'কোণ')} min={0} max={360} value={spec.angle} onChange={(angle) => patch({ angle })} unit="°" />
                <div className="dirpad" role="group" aria-label={t('Direction', 'দিক')}>
                  {DIRECTIONS.map((d, i) =>
                    d ? (
                      <Button key={d.angle} variant="outline" aria-pressed={spec.angle === d.angle} aria-label={t(d.label.en, d.label.bn)} title={t(d.label.en, d.label.bn)} onClick={() => patch({ angle: d.angle })}>
                        {d.arrow}
                      </Button>
                    ) : (
                      <span key={`mid-${i}`} className="dirpad__mid" aria-hidden="true">
                        {spec.angle}°
                      </span>
                    )
                  )}
                </div>
              </div>
            ) : null}

            {spec.kind === 'radial' ? (
              <div className="stack stack--sm">
                <SegmentedControl<RadialShape>
                  label={t('Shape', 'আকার')}
                  value={spec.shape}
                  onChange={(shape) => patch({ shape })}
                  options={[
                    { value: 'circle', label: 'Circle' },
                    { value: 'ellipse', label: 'Ellipse' }
                  ]}
                />
                <SelectField<RadialSize>
                  label={t('Size', 'সাইজ')}
                  value={spec.size}
                  onChange={(size) => patch({ size })}
                  options={[
                    { value: 'farthest-corner', label: 'farthest-corner' },
                    { value: 'farthest-side', label: 'farthest-side' },
                    { value: 'closest-corner', label: 'closest-corner' },
                    { value: 'closest-side', label: 'closest-side' }
                  ]}
                />
              </div>
            ) : null}

            {spec.kind === 'conic' ? <RangeField label={t('Start angle', 'শুরুর কোণ')} min={0} max={360} value={spec.angle} onChange={(angle) => patch({ angle })} unit="°" /> : null}

            {spec.kind !== 'linear' ? (
              <div className="grid grid--opts">
                <RangeField label={t('Center X', 'কেন্দ্র X')} min={0} max={100} value={spec.x} onChange={(x) => patch({ x })} unit="%" />
                <RangeField label={t('Center Y', 'কেন্দ্র Y')} min={0} max={100} value={spec.y} onChange={(y) => patch({ y })} unit="%" />
              </div>
            ) : null}

            <CheckField label={t('Repeating', 'রিপিটিং')} checked={spec.repeating} onChange={(repeating) => patch({ repeating })} />

            <div className="grid grid--opts">
              <SelectField<Interpolation>
                label={t('Blend colors in', 'রঙ মেশানো হবে')}
                hint={t('The default is how browsers always blended gradients. OKLCH and OKLab usually look smoother.', 'ডিফল্টই ব্রাউজারের চিরাচরিত পদ্ধতি। OKLCH ও OKLab সাধারণত বেশি মসৃণ দেখায়।')}
                value={spec.interpolation}
                onChange={(interpolation) => patch({ interpolation })}
                options={[
                  { value: 'default', label: t('Default (sRGB)', 'ডিফল্ট (sRGB)') },
                  { value: 'oklab', label: 'OKLab' },
                  { value: 'oklch', label: 'OKLCH' },
                  { value: 'srgb-linear', label: 'Linear sRGB' },
                  { value: 'hsl', label: 'HSL' }
                ]}
              />
              {spec.kind !== 'conic' ? (
                <SelectField<PositionUnit>
                  label={t('Stop positions in', 'স্টপের অবস্থান')}
                  value={spec.unit}
                  onChange={(unit) => patch({ unit })}
                  options={[
                    { value: '%', label: t('Percent (%)', 'শতাংশ (%)') },
                    { value: 'px', label: t('Pixels (px)', 'পিক্সেল (px)') }
                  ]}
                />
              ) : null}
            </div>
          </div>
        </Panel>

        <Panel
          title={t('Color stops', 'রঙের স্টপ')}
          icon="palette"
          actions={
            <Button size="sm" icon="plus" onClick={addStop} disabled={spec.stops.length >= MAX_STOPS}>
              {t('Add stop', 'স্টপ যোগ করুন')}
            </Button>
          }
        >
          <div className="stack">
            {spec.stops.map((row, i) => {
              const parsed = checkColor(row.color);
              const well = parsed.ok ? toHex({ ...parsed.color, a: 1 }) : '#000000';
              const colorError = problemFor(i, 'color');
              const positionError = problemFor(i, 'position');
              return (
                <div key={row.id} className="subcard" role="group" aria-label={t(`Stop ${i + 1}`, `স্টপ ${i + 1}`)}>
                  <div className="subcard__head">
                    <h4 className="subcard__title">{t(`Stop ${i + 1}`, `স্টপ ${i + 1}`)}</h4>
                    <Button size="sm" variant="ghost" icon="trash" iconOnly disabled={spec.stops.length <= MIN_STOPS} onClick={() => removeStop(row.id)}>
                      {t(`Remove stop ${i + 1}`, `স্টপ ${i + 1} মুছুন`)}
                    </Button>
                  </div>
                  <div className="row row--top" style={{ flexWrap: 'wrap', gap: 'var(--space-3)' }}>
                    <div className="colorfield" style={{ flex: '2 1 11rem' }}>
                      <input
                        type="color"
                        className="colorwell"
                        aria-label={t(`Pick the color of stop ${i + 1}`, `স্টপ ${i + 1}-এর রঙ বাছুন`)}
                        value={well}
                        onChange={(e) => {
                          const picked = checkColor(e.target.value);
                          if (!picked.ok) return;
                          const alpha = parsed.ok ? parsed.color.a : 1;
                          setStop(row.id, { color: formatColor({ ...picked.color, a: alpha }, 'hex') });
                        }}
                      />
                      <TextField label={t('Color', 'রঙ')} mono value={row.color} onChange={(color) => setStop(row.id, { color })} error={colorError} placeholder="#3b82f6" />
                    </div>
                    <div style={{ flex: '1 1 6rem', minWidth: 0 }}>
                      <NumberField
                        label={t(`Position (${spec.kind === 'conic' ? '%' : spec.unit})`, `অবস্থান (${spec.kind === 'conic' ? '%' : spec.unit})`)}
                        value={row.position}
                        onChange={(position) => setStop(row.id, { position })}
                        error={positionError}
                        step="any"
                      />
                    </div>
                  </div>
                </div>
              );
            })}
            <div className="row">
              <Button size="sm" icon="arrow-down-up" onClick={() => setSpec((s) => ({ ...s, stops: sortStops(s.stops) as Row[] }))}>
                {t('Sort by position', 'অবস্থান অনুযায়ী সাজান')}
              </Button>
              <Button size="sm" icon="arrow-left-right" onClick={() => setSpec((s) => ({ ...s, stops: spreadStops(s.stops) as Row[] }))}>
                {t('Spread evenly', 'সমান ব্যবধানে')}
              </Button>
              <Button size="sm" icon="refresh" onClick={reverseColors}>
                {t('Reverse colors', 'রঙ উল্টান')}
              </Button>
            </div>
          </div>
        </Panel>
      </div>

      <Panel title={t('Output options', 'আউটপুট অপশন')} icon="sliders">
        <div className="grid grid--opts">
          <SelectField<OutColor>
            label={t('Write colors as', 'রঙ লেখা হবে')}
            value={format}
            onChange={setFormat}
            options={[
              { value: 'hex', label: 'HEX (#3b82f6)' },
              { value: 'rgb', label: 'RGB (rgb(59, 130, 246))' },
              { value: 'hsl', label: 'HSL (hsl(217, 91%, 60%))' }
            ]}
          />
          <SelectField<'background' | 'background-image'>
            label={t('CSS property', 'CSS প্রপার্টি')}
            value={property}
            onChange={setProperty}
            options={[
              { value: 'background', label: 'background' },
              { value: 'background-image', label: 'background-image' }
            ]}
          />
          <CheckField label={t('Add a plain color fallback', 'সাধারণ রঙের ফলব্যাক যোগ করুন')} checked={fallback} onChange={setFallback} />
        </div>
      </Panel>

      {built.ok && built.notes.length > 0 ? (
        <div className="stack stack--sm">
          {built.notes.map((n, i) => (
            <Status key={i} kind="info">
              {n}
            </Status>
          ))}
        </div>
      ) : null}

      <ResultPanel title="CSS" icon="code" value={css} language="css" filename="gradient.css" mime="text/css" size="auto" wrap empty={t('Fix the color stops to get CSS.', 'CSS পেতে রঙের স্টপ ঠিক করুন।')} />
    </div>
  );
}
