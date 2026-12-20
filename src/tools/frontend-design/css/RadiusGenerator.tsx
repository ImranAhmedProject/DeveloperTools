'use client';

import { useMemo, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { SegmentedControl, SliderField, TextAreaField } from '@/components/ui/Field';
import { Panel } from '@/components/ui/Panel';
import { ResultPanel } from '@/components/ui/Panels';
import { Status } from '@/components/ui/Status';
import { useI18n } from '@/i18n/LocaleProvider';
import {
  buildRadius,
  CORNERS,
  effectiveRadii,
  parseBorderRadius,
  RADIUS_PRESETS,
  radiusDeclaration,
  uniform,
  type Corner,
  type Radii,
  type RadiusUnit
} from '@/lib/css/radius';
import type { Bi } from '@/types';

type Mode = 'all' | 'corners' | 'ellipse';

const PRESET_NAMES: Record<string, Bi> = {
  rounded: { en: 'Rounded', bn: 'গোলাকার' },
  pill: { en: 'Pill', bn: 'পিল' },
  circle: { en: 'Circle / ellipse', bn: 'বৃত্ত / উপবৃত্ত' },
  tab: { en: 'Top tab', bn: 'উপরের ট্যাব' },
  bubble: { en: 'Bubble', bn: 'বাবল' },
  leaf: { en: 'Leaf', bn: 'পাতা' },
  blob: { en: 'Blob', bn: 'ব্লব' }
};

const CORNER_NAMES: Record<Corner, Bi> = {
  tl: { en: 'Top left', bn: 'উপরে-বামে' },
  tr: { en: 'Top right', bn: 'উপরে-ডানে' },
  br: { en: 'Bottom right', bn: 'নিচে-ডানে' },
  bl: { en: 'Bottom left', bn: 'নিচে-বামে' }
};

/** The simplest editing mode that can show these radii exactly. */
function inferMode(r: Radii): Mode {
  const circular = CORNERS.every((c) => r[c].h === r[c].v);
  if (!circular) return 'ellipse';
  const first = r.tl.h;
  return CORNERS.every((c) => r[c].h === first) ? 'all' : 'corners';
}

export default function RadiusGenerator() {
  const { t } = useI18n();
  const [radii, setRadii] = useState<Radii>(() => uniform(16));
  const [unit, setUnit] = useState<RadiusUnit>('px');
  const [mode, setMode] = useState<Mode>('all');
  const [width, setWidth] = useState(240);
  const [height, setHeight] = useState(150);
  const [importText, setImportText] = useState('');
  const [importMessage, setImportMessage] = useState<{ kind: 'error' | 'success'; text: string; notes: string[] } | null>(null);

  const value = useMemo(() => buildRadius(radii, unit), [radii, unit]);
  const css = radiusDeclaration(value);
  const eff = useMemo(() => effectiveRadii(radii, unit, width, height), [radii, unit, width, height]);
  const uniformNow = CORNERS.every((c) => radii[c].h === radii.tl.h && radii[c].v === radii.tl.h);
  const sliderMax = 100;

  const setCorner = (c: Corner, patch: Partial<{ h: number; v: number }>) => setRadii((r) => ({ ...r, [c]: { ...r[c], ...patch } }));
  const setBoth = (c: Corner, n: number) => setRadii((r) => ({ ...r, [c]: { h: n, v: n } }));

  const apply = (r: Radii, u: RadiusUnit) => {
    setRadii(r);
    setUnit(u);
    setMode(inferMode(r));
  };
  const reset = () => {
    apply(uniform(16), 'px');
    setWidth(240);
    setHeight(150);
    setImportMessage(null);
  };
  const load = () => {
    const r = parseBorderRadius(importText);
    if (!r.ok) {
      setImportMessage({ kind: 'error', text: r.message, notes: [] });
      return;
    }
    apply(r.radii, r.unit);
    setImportMessage({ kind: 'success', text: t('Loaded into the editor.', 'এডিটরে লোড হয়েছে।'), notes: r.notes });
  };

  const largest = Math.max(...CORNERS.flatMap((c) => [eff.px[c].h, eff.px[c].v]));
  const clipped = eff.factor < 1;
  const roundBox = unit === '%' && width !== height && CORNERS.some((c) => radii[c].h >= 50 || radii[c].v >= 50);

  return (
    <div className="stack">
      <Panel
        title={t('Preview', 'প্রিভিউ')}
        icon="eye"
        actions={
          <Button size="sm" icon="refresh" onClick={reset}>
            {t('Reset', 'রিসেট')}
          </Button>
        }
      >
        <div className="stack">
          <div className="preview" style={{ display: 'grid', placeItems: 'center', padding: '1.5rem 1rem', background: 'var(--surface-2)', overflow: 'auto' }}>
            <div
              data-testid="radius-preview"
              role="img"
              aria-label={t('A box with the border radius applied', 'বর্ডার রেডিয়াস প্রয়োগ করা একটি বক্স')}
              style={{ width: `${width}px`, maxWidth: '100%', height: `${height}px`, background: 'linear-gradient(135deg, var(--accent), var(--accent-text, var(--accent)))', borderRadius: value }}
            />
          </div>
          <div className="grid grid--opts" style={{ alignItems: 'start' }}>
            <SliderField label={t('Preview width', 'প্রিভিউয়ের প্রস্থ')} min={40} max={400} hardMin={20} hardMax={2000} value={width} onChange={setWidth} unit="px" />
            <SliderField label={t('Preview height', 'প্রিভিউয়ের উচ্চতা')} min={40} max={300} hardMin={20} hardMax={2000} value={height} onChange={setHeight} unit="px" />
          </div>
          <div className="row" role="group" aria-label={t('Presets', 'প্রিসেট')}>
            <span className="small dim">{t('Presets', 'প্রিসেট')}:</span>
            {RADIUS_PRESETS.map((p) => (
              <button key={p.id} type="button" className="chip" onClick={() => apply(p.radii, p.unit)}>
                {t(PRESET_NAMES[p.id]?.en ?? p.id, PRESET_NAMES[p.id]?.bn ?? p.id)}
              </button>
            ))}
          </div>
          <p className="small dim" style={{ margin: 0 }}>
            {t('The preview size is only for the preview. It matters for percentages and for the “fits the box” note, but it is not part of the CSS.', 'প্রিভিউয়ের আকার শুধু প্রিভিউয়ের জন্য। এটি শতাংশ ও “বক্সে ধরে কি না” নোটের জন্য গুরুত্বপূর্ণ, কিন্তু CSS-এর অংশ নয়।')}
          </p>
        </div>
      </Panel>

      <Panel title={t('Corners', 'কোণ')} icon="square-dashed">
        <div className="stack">
          <div className="grid grid--opts" style={{ alignItems: 'start' }}>
            <SegmentedControl<Mode>
              label={t('Editing mode', 'এডিটিং মোড')}
              value={mode}
              onChange={setMode}
              options={[
                { value: 'all', label: t('All corners', 'সব কোণ') },
                { value: 'corners', label: t('Each corner', 'প্রতিটি কোণ') },
                { value: 'ellipse', label: t('Elliptical', 'উপবৃত্তাকার') }
              ]}
            />
            <SegmentedControl<RadiusUnit>
              label={t('Unit', 'একক')}
              value={unit}
              onChange={setUnit}
              options={[
                { value: 'px', label: 'px' },
                { value: '%', label: '%' }
              ]}
            />
          </div>

          {mode === 'all' ? (
            <div className="stack stack--sm">
              <SliderField
                label={t('Radius (all corners)', 'রেডিয়াস (সব কোণ)')}
                min={0}
                max={sliderMax}
                hardMin={0}
                value={radii.tl.h}
                onChange={(n) => setRadii(uniform(n))}
                unit={unit}
              />
              {!uniformNow ? (
                <p className="small dim" style={{ margin: 0 }}>
                  {t('The corners currently differ. Moving this slider sets all of them to the same value.', 'কোণগুলো এখন আলাদা। এই স্লাইডার সরালে সব কোণ একই মান পাবে।')}
                </p>
              ) : null}
            </div>
          ) : null}

          {mode === 'corners' ? (
            <div className="grid grid--opts" style={{ alignItems: 'start' }}>
              {CORNERS.map((c) => (
                <SliderField key={c} label={t(CORNER_NAMES[c].en, CORNER_NAMES[c].bn)} min={0} max={sliderMax} hardMin={0} value={radii[c].h} onChange={(n) => setBoth(c, n)} unit={unit} />
              ))}
            </div>
          ) : null}

          {mode === 'ellipse' ? (
            <div className="grid grid--2">
              {CORNERS.map((c) => (
                <div key={c} className="subcard" role="group" aria-label={t(CORNER_NAMES[c].en, CORNER_NAMES[c].bn)}>
                  <h4 className="subcard__title">{t(CORNER_NAMES[c].en, CORNER_NAMES[c].bn)}</h4>
                  <SliderField label={t('Horizontal radius', 'অনুভূমিক রেডিয়াস')} min={0} max={sliderMax} hardMin={0} value={radii[c].h} onChange={(h) => setCorner(c, { h })} unit={unit} />
                  <SliderField label={t('Vertical radius', 'উল্লম্ব রেডিয়াস')} min={0} max={sliderMax} hardMin={0} value={radii[c].v} onChange={(v) => setCorner(c, { v })} unit={unit} />
                </div>
              ))}
            </div>
          ) : null}
        </div>
      </Panel>

      <Panel title={t('Load from CSS', 'CSS থেকে লোড করুন')} icon="upload">
        <div className="stack">
          <TextAreaField
            label={t('An existing border-radius to edit', 'এডিট করার জন্য বিদ্যমান border-radius')}
            mono
            rows={2}
            value={importText}
            onChange={setImportText}
            placeholder="border-radius: 30% 70% 70% 30% / 30% 30% 70% 70%;"
            hint={t('Paste a value or the whole declaration. Use one unit (px or %); rem and em are converted to px.', 'শুধু মান বা পুরো ডিক্লারেশন পেস্ট করুন। একটি একক (px বা %) ব্যবহার করুন; rem ও em px-এ রূপান্তর হয়।')}
          />
          <div className="row">
            <Button icon="upload" onClick={load} disabled={importText.trim() === ''}>
              {t('Load into the editor', 'এডিটরে লোড করুন')}
            </Button>
          </div>
          {importMessage ? (
            <div className="stack stack--sm">
              <Status kind={importMessage.kind === 'error' ? 'error' : 'success'}>{importMessage.text}</Status>
              {importMessage.notes.map((note, i) => (
                <Status key={i} kind="info">
                  {note}
                </Status>
              ))}
            </div>
          ) : null}
        </div>
      </Panel>

      {clipped ? (
        <Status kind="info">
          {t(
            `Some radii are larger than the ${width} × ${height}px preview box allows. Browsers shrink all radii by the same factor until they fit; here the largest corner is drawn with a radius of about ${Math.round(largest * 10) / 10}px. The CSS is still correct, and this is how pill shapes (a very large radius) work.`,
            `কিছু রেডিয়াস ${width} × ${height}px প্রিভিউ বক্সের চেয়ে বড়। ব্রাউজার সব রেডিয়াসকে একই অনুপাতে ছোট করে খাপ খাওয়ায়; এখানে সবচেয়ে বড় কোণ প্রায় ${Math.round(largest * 10) / 10}px রেডিয়াসে আঁকা হচ্ছে। CSS তবুও ঠিক আছে, আর পিল আকার (খুব বড় রেডিয়াস) এভাবেই কাজ করে।`
          )}
        </Status>
      ) : null}
      {roundBox ? (
        <Status kind="info">
          {t('Percentages are measured against the box itself: horizontal radii against its width, vertical radii against its height. On a box that is not square, 50% makes an ellipse, not a circle.', 'শতাংশ বক্সের নিজের মাপের সাথে মাপা হয়: অনুভূমিক রেডিয়াস প্রস্থের সাথে, উল্লম্ব রেডিয়াস উচ্চতার সাথে। বর্গাকার নয় এমন বক্সে 50% বৃত্ত নয়, উপবৃত্ত তৈরি করে।')}
        </Status>
      ) : null}

      <ResultPanel title="CSS" icon="code" value={css} language="css" filename="border-radius.css" mime="text/css" size="auto" wrap />
    </div>
  );
}
