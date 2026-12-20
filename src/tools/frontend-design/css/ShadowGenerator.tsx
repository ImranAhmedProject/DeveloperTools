'use client';

import { useMemo, useRef, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { CheckField, SelectField, SliderField, TextAreaField, TextField } from '@/components/ui/Field';
import { Panel } from '@/components/ui/Panel';
import { ResultPanel } from '@/components/ui/Panels';
import { Status } from '@/components/ui/Status';
import { useI18n } from '@/i18n/LocaleProvider';
import { toHex } from '@/lib/color/color';
import { checkColor, formatColor, type OutColor } from '@/lib/css/color-text';
import {
  buildShadow,
  layerAlpha,
  MAX_LAYERS,
  newLayer,
  parseBoxShadow,
  SHADOW_PRESETS,
  shadowDeclaration,
  withAlpha,
  type LengthUnit,
  type ShadowLayer
} from '@/lib/css/shadow';
import type { Bi } from '@/types';

interface LayerRow extends ShadowLayer {
  id: number;
}

const PRESET_NAMES: Record<string, Bi> = {
  subtle: { en: 'Subtle', bn: 'হালকা' },
  card: { en: 'Card', bn: 'কার্ড' },
  floating: { en: 'Floating', bn: 'ভাসমান' },
  layered: { en: 'Layered', bn: 'স্তরযুক্ত' },
  inner: { en: 'Inner', bn: 'ভেতরের' },
  hard: { en: 'Hard offset', bn: 'হার্ড অফসেট' },
  glow: { en: 'Glow', bn: 'গ্লো' },
  ring: { en: 'Ring', bn: 'রিং' }
};

/** A small labelled native color input for the preview colors. */
function ColorWell({ label, value, onChange }: { label: string; value: string; onChange: (hex: string) => void }) {
  return (
    <label className="field">
      <span className="field__label">{label}</span>
      <input type="color" className="colorwell" value={value} onChange={(e) => onChange(e.target.value)} />
    </label>
  );
}

export default function ShadowGenerator() {
  const { t } = useI18n();
  const nextId = useRef(100);
  const withIds = (list: ShadowLayer[]): LayerRow[] => list.map((l) => ({ ...l, id: nextId.current++ }));

  const [layers, setLayers] = useState<LayerRow[]>(() => (SHADOW_PRESETS.find((p) => p.id === 'card')?.layers ?? [newLayer()]).map((l, i) => ({ ...l, id: i + 1 })));
  const [format, setFormat] = useState<OutColor>('hex');
  const [unit, setUnit] = useState<LengthUnit>('px');
  const [boxColor, setBoxColor] = useState('#ffffff');
  const [pageColor, setPageColor] = useState('#f1f5f9');
  const [radius, setRadius] = useState(12);
  const [importText, setImportText] = useState('');
  const [importMessage, setImportMessage] = useState<{ kind: 'error' | 'success'; text: string; notes: string[] } | null>(null);

  const built = useMemo(() => buildShadow(layers, format, unit), [layers, format, unit]);
  const previewValue = useMemo(() => {
    // The preview always uses px and hex so it shows the same shadow whatever notation the output uses.
    const r = buildShadow(layers, 'hex', 'px');
    return r.ok ? r.value : '';
  }, [layers]);
  const css = built.ok ? shadowDeclaration(built.value) : '';

  const update = (id: number, patch: Partial<ShadowLayer>) => setLayers((ls) => ls.map((l) => (l.id === id ? { ...l, ...patch } : l)));
  const problem = (index: number) => (!built.ok ? built.problems.find((p) => p.index === index)?.message : undefined);

  const addLayer = () => setLayers((ls) => (ls.length >= MAX_LAYERS ? ls : [...ls, { ...newLayer({ y: 2, blur: 6, color: '#00000026' }), id: nextId.current++ }]));
  const removeLayer = (id: number) => setLayers((ls) => (ls.length <= 1 ? ls : ls.filter((l) => l.id !== id)));
  const duplicate = (id: number) =>
    setLayers((ls) => {
      if (ls.length >= MAX_LAYERS) return ls;
      const i = ls.findIndex((l) => l.id === id);
      const src = ls[i];
      if (!src) return ls;
      const copy = { ...src, id: nextId.current++ };
      return [...ls.slice(0, i + 1), copy, ...ls.slice(i + 1)];
    });
  const move = (id: number, by: -1 | 1) =>
    setLayers((ls) => {
      const i = ls.findIndex((l) => l.id === id);
      const j = i + by;
      if (i < 0 || j < 0 || j >= ls.length) return ls;
      const next = [...ls];
      const a = next[i];
      const b = next[j];
      if (!a || !b) return ls;
      next[i] = b;
      next[j] = a;
      return next;
    });

  const applyPreset = (id: string) => {
    const p = SHADOW_PRESETS.find((x) => x.id === id);
    if (p) setLayers(withIds(p.layers));
  };
  const reset = () => {
    applyPreset('card');
    setFormat('hex');
    setUnit('px');
    setBoxColor('#ffffff');
    setPageColor('#f1f5f9');
    setRadius(12);
    setImportMessage(null);
  };

  const load = () => {
    const r = parseBoxShadow(importText);
    if (!r.ok) {
      setImportMessage({ kind: 'error', text: r.message, notes: [] });
      return;
    }
    setLayers(withIds(r.layers));
    setImportMessage({ kind: 'success', text: t(`Loaded ${r.layers.length} layer${r.layers.length === 1 ? '' : 's'}.`, `${r.layers.length}টি লেয়ার লোড হয়েছে।`), notes: r.notes });
  };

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
          <div className="preview" style={{ background: pageColor, display: 'grid', placeItems: 'center', padding: '2.75rem 1rem' }}>
            <div
              data-testid="shadow-preview"
              role="img"
              aria-label={t('A box with the shadow applied', 'শ্যাডো প্রয়োগ করা একটি বক্স')}
              style={{ width: 'min(100%, 15rem)', height: '8.5rem', background: boxColor, borderRadius: `${radius}px`, boxShadow: previewValue || 'none' }}
            />
          </div>
          {!built.ok ? <Status kind="error">{built.message}</Status> : null}
          <div className="grid grid--opts">
            <ColorWell label={t('Box color', 'বক্সের রঙ')} value={boxColor} onChange={setBoxColor} />
            <ColorWell label={t('Background color', 'ব্যাকগ্রাউন্ডের রঙ')} value={pageColor} onChange={setPageColor} />
            <SliderField label={t('Box corner radius', 'বক্সের কোণের গোলাকার')} min={0} max={64} hardMin={0} value={radius} onChange={setRadius} unit="px" />
          </div>
          <div className="row" role="group" aria-label={t('Presets', 'প্রিসেট')}>
            <span className="small dim">{t('Presets', 'প্রিসেট')}:</span>
            {SHADOW_PRESETS.map((p) => (
              <button key={p.id} type="button" className="chip" onClick={() => applyPreset(p.id)}>
                {t(PRESET_NAMES[p.id]?.en ?? p.id, PRESET_NAMES[p.id]?.bn ?? p.id)}
              </button>
            ))}
          </div>
          <p className="small dim" style={{ margin: 0 }}>
            {t('The box color, background and corner radius are only for the preview. They are not part of the CSS below.', 'বক্সের রঙ, ব্যাকগ্রাউন্ড ও কোণের গোলাকার শুধু প্রিভিউয়ের জন্য। নিচের CSS-এ এগুলো নেই।')}
          </p>
        </div>
      </Panel>

      <Panel
        title={t('Shadow layers', 'শ্যাডো লেয়ার')}
        icon="layers"
        actions={
          <Button size="sm" icon="plus" onClick={addLayer} disabled={layers.length >= MAX_LAYERS}>
            {t('Add layer', 'লেয়ার যোগ করুন')}
          </Button>
        }
      >
        <div className="stack">
          {layers.map((layer, i) => {
            const parsed = checkColor(layer.color);
            const well = parsed.ok ? toHex({ ...parsed.color, a: 1 }) : '#000000';
            const alpha = layerAlpha(layer);
            const n = i + 1;
            return (
              <div key={layer.id} className="subcard" role="group" aria-label={t(`Layer ${n}`, `লেয়ার ${n}`)}>
                <div className="subcard__head">
                  <h4 className="subcard__title">{t(`Layer ${n}`, `লেয়ার ${n}`)}</h4>
                  <div className="row" style={{ gap: '0.25rem' }}>
                    <Button size="sm" variant="ghost" icon="chevron-up" iconOnly disabled={i === 0} onClick={() => move(layer.id, -1)}>
                      {t(`Move layer ${n} up`, `লেয়ার ${n} উপরে সরান`)}
                    </Button>
                    <Button size="sm" variant="ghost" icon="chevron-down" iconOnly disabled={i === layers.length - 1} onClick={() => move(layer.id, 1)}>
                      {t(`Move layer ${n} down`, `লেয়ার ${n} নিচে সরান`)}
                    </Button>
                    <Button size="sm" variant="ghost" icon="copy" iconOnly disabled={layers.length >= MAX_LAYERS} onClick={() => duplicate(layer.id)}>
                      {t(`Duplicate layer ${n}`, `লেয়ার ${n} ডুপ্লিকেট করুন`)}
                    </Button>
                    <Button size="sm" variant="ghost" icon="trash" iconOnly disabled={layers.length <= 1} onClick={() => removeLayer(layer.id)}>
                      {t(`Remove layer ${n}`, `লেয়ার ${n} মুছুন`)}
                    </Button>
                  </div>
                </div>
                <div className="grid grid--opts" style={{ alignItems: 'start' }}>
                  <SliderField label={t('Horizontal offset', 'অনুভূমিক সরণ')} min={-100} max={100} value={layer.x} onChange={(x) => update(layer.id, { x })} unit="px" />
                  <SliderField label={t('Vertical offset', 'উল্লম্ব সরণ')} min={-100} max={100} value={layer.y} onChange={(y) => update(layer.id, { y })} unit="px" />
                  <SliderField label={t('Blur', 'ব্লার')} min={0} max={100} hardMin={0} value={layer.blur} onChange={(blur) => update(layer.id, { blur })} unit="px" />
                  <SliderField label={t('Spread', 'স্প্রেড')} min={-50} max={50} value={layer.spread} onChange={(spread) => update(layer.id, { spread })} unit="px" />
                  <SliderField
                    label={t('Opacity', 'অপাসিটি')}
                    min={0}
                    max={100}
                    hardMin={0}
                    hardMax={100}
                    disabled={alpha === null}
                    value={Math.round((alpha ?? 1) * 100)}
                    onChange={(pct) => setLayers((ls) => ls.map((l) => (l.id === layer.id ? { ...withAlpha(l, pct / 100), id: l.id } : l)))}
                    unit="%"
                  />
                </div>
                <div className="row row--top" style={{ gap: 'var(--space-3)' }}>
                  <div className="colorfield" style={{ flex: '2 1 11rem' }}>
                    <input
                      type="color"
                      className="colorwell"
                      aria-label={t(`Pick the color of layer ${n}`, `লেয়ার ${n}-এর রঙ বাছুন`)}
                      value={well}
                      onChange={(e) => {
                        const picked = checkColor(e.target.value);
                        if (picked.ok) update(layer.id, { color: formatColor({ ...picked.color, a: parsed.ok ? parsed.color.a : 1 }, 'hex') });
                      }}
                    />
                    <TextField label={t('Color', 'রঙ')} mono value={layer.color} onChange={(color) => update(layer.id, { color })} error={problem(i)} placeholder="#00000040" />
                  </div>
                  <CheckField label={t('Inset (inside the box)', 'ইনসেট (বক্সের ভেতরে)')} checked={layer.inset} onChange={(inset) => update(layer.id, { inset })} />
                </div>
              </div>
            );
          })}
          <p className="small dim" style={{ margin: 0 }}>
            {t('The first layer is drawn on top. Use the arrows to change the order.', 'প্রথম লেয়ার সবার উপরে আঁকা হয়। ক্রম বদলাতে তীর বোতাম ব্যবহার করুন।')}
          </p>
        </div>
      </Panel>

      <Panel title={t('Load from CSS', 'CSS থেকে লোড করুন')} icon="upload">
        <div className="stack">
          <TextAreaField
            label={t('An existing box-shadow to edit', 'এডিট করার জন্য বিদ্যমান box-shadow')}
            mono
            rows={3}
            value={importText}
            onChange={setImportText}
            placeholder="box-shadow: 0 4px 12px rgba(0, 0, 0, 0.25);"
            hint={t('Paste a value or the whole declaration. Lengths in rem, em and pt are converted to px.', 'শুধু মান বা পুরো ডিক্লারেশন পেস্ট করুন। rem, em ও pt একক px-এ রূপান্তর হয়।')}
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

      <Panel title={t('Output options', 'আউটপুট অপশন')} icon="sliders">
        <div className="grid grid--opts">
          <SelectField<OutColor>
            label={t('Write colors as', 'রঙ লেখা হবে')}
            value={format}
            onChange={setFormat}
            options={[
              { value: 'hex', label: 'HEX (#00000040)' },
              { value: 'rgb', label: 'RGB (rgba(0, 0, 0, 0.25))' },
              { value: 'hsl', label: 'HSL (hsla(0, 0%, 0%, 0.25))' }
            ]}
          />
          <SelectField<LengthUnit>
            label={t('Write lengths in', 'দৈর্ঘ্য লেখা হবে')}
            value={unit}
            onChange={setUnit}
            options={[
              { value: 'px', label: 'px' },
              { value: 'rem', label: 'rem (1rem = 16px)' }
            ]}
          />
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

      <ResultPanel title="CSS" icon="code" value={css} language="css" filename="box-shadow.css" mime="text/css" size="auto" wrap empty={t('Fix the layers to get CSS.', 'CSS পেতে লেয়ার ঠিক করুন।')} />
    </div>
  );
}
