'use client';

import { useMemo, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { CopyButton } from '@/components/ui/CopyButton';
import { NumberField, SegmentedControl, SelectField, SliderField, TextField } from '@/components/ui/Field';
import { Panel } from '@/components/ui/Panel';
import { ResultPanel } from '@/components/ui/Panels';
import { Stat } from '@/components/ui/Misc';
import { Status } from '@/components/ui/Status';
import { useI18n } from '@/i18n/LocaleProvider';
import {
  CLAMP_PRESETS,
  computeClamp,
  declaration,
  PROPERTY_PATTERN,
  sizeAt,
  sizeRatio,
  tableWidths,
  toPxValue,
  type ClampInput,
  type RelativeTo,
  type SizeUnit
} from '@/lib/css/clamp';
import type { Bi } from '@/types';

const PRESET_NAMES: Record<string, Bi> = {
  body: { en: 'Body text', bn: 'বডি টেক্সট' },
  heading: { en: 'Heading', bn: 'হেডিং' },
  hero: { en: 'Hero title', bn: 'হিরো টাইটেল' },
  space: { en: 'Section spacing', bn: 'সেকশনের ব্যবধান' },
  gutter: { en: 'Side padding', bn: 'পাশের প্যাডিং' }
};

const PROPERTIES = ['font-size', 'line-height', 'padding', 'padding-block', 'padding-inline', 'margin', 'margin-block', 'gap', 'width', 'max-width', 'height', 'border-radius', '--fluid-size'];

const num = (text: string): number => (text.trim() === '' ? Number.NaN : Number(text));
const r2 = (n: number): string => String(Math.round(n * 100) / 100);
const r3 = (n: number): string => String(Math.round(n * 1000) / 1000);

export default function ClampCalculator() {
  const { t } = useI18n();
  const [minText, setMinText] = useState('1');
  const [maxText, setMaxText] = useState('2');
  const [unit, setUnit] = useState<SizeUnit>('rem');
  const [minW, setMinW] = useState('320');
  const [maxW, setMaxW] = useState('1280');
  const [root, setRoot] = useState('16');
  const [relativeTo, setRelativeTo] = useState<RelativeTo>('vw');
  const [output, setOutput] = useState<SizeUnit>('rem');
  const [property, setProperty] = useState('font-size');
  const [previewWidth, setPreviewWidth] = useState(800);

  const input: ClampInput = { min: num(minText), max: num(maxText), unit, minWidth: num(minW), maxWidth: num(maxW), rootPx: num(root), relativeTo, output };
  const result = useMemo(() => computeClamp(input), [input.min, input.max, unit, input.minWidth, input.maxWidth, input.rootPx, relativeTo, output]); // eslint-disable-line react-hooks/exhaustive-deps
  const propertyValid = PROPERTY_PATTERN.test(property.trim());
  const css = result.ok && propertyValid ? declaration(property, result.value) : '';
  const ratio = sizeRatio(input);
  const isText = property.trim() === 'font-size';

  const err = (field: 'min' | 'max' | 'minWidth' | 'maxWidth' | 'rootPx') => (!result.ok && result.field === field ? result.message : undefined);

  const applyPreset = (id: string) => {
    const p = CLAMP_PRESETS.find((x) => x.id === id);
    if (!p) return;
    const i = p.input;
    if (i.unit) setUnit(i.unit);
    if (i.min !== undefined) setMinText(String(i.min));
    if (i.max !== undefined) setMaxText(String(i.max));
    if (i.minWidth !== undefined) setMinW(String(i.minWidth));
    if (i.maxWidth !== undefined) setMaxW(String(i.maxWidth));
    setProperty(p.property);
  };
  const reset = () => {
    setMinText('1');
    setMaxText('2');
    setUnit('rem');
    setMinW('320');
    setMaxW('1280');
    setRoot('16');
    setRelativeTo('vw');
    setOutput('rem');
    setProperty('font-size');
    setPreviewWidth(800);
  };

  const rows = result.ok ? tableWidths(input.minWidth, input.maxWidth) : [];
  const nowRem = result.ok ? sizeAt(result.solved, previewWidth) : 0;
  const nowPx = result.ok ? toPxValue(result.solved, nowRem) : 0;
  const rootPx = result.ok ? result.solved.rootPx : 16;

  return (
    <div className="stack">
      <Panel
        title={t('Fluid size', 'ফ্লুইড সাইজ')}
        icon="ruler"
        actions={
          <Button size="sm" icon="refresh" onClick={reset}>
            {t('Reset', 'রিসেট')}
          </Button>
        }
      >
        <div className="stack">
          <div className="row" role="group" aria-label={t('Presets', 'প্রিসেট')}>
            <span className="small dim">{t('Presets', 'প্রিসেট')}:</span>
            {CLAMP_PRESETS.map((p) => (
              <button key={p.id} type="button" className="chip" onClick={() => applyPreset(p.id)}>
                {t(PRESET_NAMES[p.id]?.en ?? p.id, PRESET_NAMES[p.id]?.bn ?? p.id)}
              </button>
            ))}
          </div>
          <div className="grid grid--opts">
            <NumberField label={t('Smallest size', 'সবচেয়ে ছোট সাইজ')} value={minText} onChange={setMinText} error={err('min')} step="any" />
            <NumberField label={t('Largest size', 'সবচেয়ে বড় সাইজ')} value={maxText} onChange={setMaxText} error={err('max')} step="any" />
            <SegmentedControl<SizeUnit>
              label={t('Size unit', 'সাইজের একক')}
              value={unit}
              onChange={setUnit}
              options={[
                { value: 'rem', label: 'rem' },
                { value: 'px', label: 'px' }
              ]}
            />
          </div>
          <div className="grid grid--opts">
            <NumberField label={t('Narrow width (px)', 'সরু প্রস্থ (px)')} hint={t('The smallest size applies up to here.', 'এই প্রস্থ পর্যন্ত সবচেয়ে ছোট সাইজ থাকে।')} value={minW} onChange={setMinW} error={err('minWidth')} step="any" />
            <NumberField label={t('Wide width (px)', 'চওড়া প্রস্থ (px)')} hint={t('The largest size applies from here.', 'এই প্রস্থ থেকে সবচেয়ে বড় সাইজ থাকে।')} value={maxW} onChange={setMaxW} error={err('maxWidth')} step="any" />
            <SelectField<RelativeTo>
              label={t('Measured against', 'যার সাথে মাপা হবে')}
              value={relativeTo}
              onChange={setRelativeTo}
              options={[
                { value: 'vw', label: t('Viewport width (vw)', 'ভিউপোর্টের প্রস্থ (vw)') },
                { value: 'cqi', label: t('Container width (cqi)', 'কনটেইনারের প্রস্থ (cqi)') }
              ]}
            />
          </div>
          <div className="grid grid--opts">
            <SelectField<SizeUnit>
              label={t('Write the result in', 'ফলাফল লেখা হবে')}
              hint={t('rem keeps the visitor’s text-size setting working.', 'rem থাকলে ভিজিটরের টেক্সট-সাইজ সেটিং কাজ করে।')}
              value={output}
              onChange={setOutput}
              options={[
                { value: 'rem', label: 'rem' },
                { value: 'px', label: 'px' }
              ]}
            />
            <NumberField label={t('Root font size (px)', 'রুট ফন্ট সাইজ (px)')} hint={t('Browsers use 16 unless the visitor changes it.', 'ভিজিটর না বদলালে ব্রাউজার ১৬ ব্যবহার করে।')} value={root} onChange={setRoot} error={err('rootPx')} step="any" />
            <TextField
              label={t('CSS property', 'CSS প্রপার্টি')}
              mono
              value={property}
              onChange={setProperty}
              list="clamp-properties"
              error={propertyValid ? undefined : t('Use a property name such as font-size, or a custom property such as --fluid-size.', 'font-size-এর মতো প্রপার্টির নাম বা --fluid-size-এর মতো কাস্টম প্রপার্টি লিখুন।')}
            />
            <datalist id="clamp-properties">
              {PROPERTIES.map((p) => (
                <option key={p} value={p} />
              ))}
            </datalist>
          </div>
        </div>
      </Panel>

      {result.ok
        ? result.notes.map((n, i) => (
            <Status key={i} kind="info">
              {n}
            </Status>
          ))
        : null}
      {result.ok && isText && ratio !== null && ratio > 2.5 ? (
        <Status kind="warning">
          {t(
            'The largest size is more than 2.5 times the smallest. Fluid text with such a wide range may not grow to 200% when a visitor zooms in, which WCAG 1.4.4 (Resize Text) expects. Keep the ratio at 2.5 or less, or test with the browser’s zoom.',
            'সবচেয়ে বড় সাইজ সবচেয়ে ছোটটির ২.৫ গুণের বেশি। এত বড় পরিসরের ফ্লুইড টেক্সট ভিজিটর জুম করলে ২০০% পর্যন্ত নাও বাড়তে পারে, যা WCAG 1.4.4 (Resize Text) প্রত্যাশা করে। অনুপাত ২.৫ বা তার কম রাখুন, অথবা ব্রাউজারের জুম দিয়ে পরীক্ষা করুন।'
          )}
        </Status>
      ) : null}

      <ResultPanel title="CSS" icon="code" value={css} language="css" filename="clamp.css" mime="text/css" size="auto" wrap empty={t('Fix the highlighted fields to get CSS.', 'CSS পেতে চিহ্নিত ঘরগুলো ঠিক করুন।')} />
      {result.ok ? (
        <div className="row">
          <CopyButton text={result.value} label={t('Copy the value only', 'শুধু মানটি কপি করুন')} />
        </div>
      ) : null}

      {result.ok ? (
        <>
          <Panel title={t('Preview at a width', 'নির্দিষ্ট প্রস্থে প্রিভিউ')} icon="eye">
            <div className="stack">
              <SliderField label={t('Width', 'প্রস্থ')} min={200} max={2000} hardMin={1} hardMax={10000} value={previewWidth} onChange={setPreviewWidth} unit="px" />
              <div className="grid grid--opts">
                <Stat label={t('Size at this width', 'এই প্রস্থে সাইজ')} value={`${r2(nowPx)}px`} />
                <Stat label={t('The same size in rem', 'একই সাইজ rem-এ')} value={`${r3(nowPx / rootPx)}rem`} />
              </div>
              <div className="preview" style={{ padding: 'var(--space-4)', overflow: 'auto', background: 'var(--surface-2)' }} data-testid="clamp-preview">
                {isText ? (
                  <p style={{ margin: 0, fontSize: `${nowPx}px`, lineHeight: 1.25 }}>{t('The quick brown fox jumps over the lazy dog.', 'The quick brown fox jumps over the lazy dog.')}</p>
                ) : (
                  <div style={{ width: `min(100%, ${nowPx}px)`, minHeight: '2rem', background: 'var(--accent-soft)', border: '1px solid var(--accent-line)', borderRadius: 'var(--radius-s)' }} role="img" aria-label={t(`A bar ${r2(nowPx)}px wide`, `${r2(nowPx)}px চওড়া একটি বার`)} />
                )}
              </div>
              <p className="small dim" style={{ margin: 0 }}>
                {t('The preview shows the size your CSS gives at that width, without resizing your window.', 'আপনার উইন্ডো না বদলেই ওই প্রস্থে আপনার CSS যে সাইজ দেয়, প্রিভিউ তা দেখায়।')}
              </p>
            </div>
          </Panel>

          <Panel title={t('Sizes at common widths', 'প্রচলিত প্রস্থে সাইজ')} icon="table">
            <div className="table-wrap" tabIndex={0} role="region" aria-label={t('Sizes at common widths', 'প্রচলিত প্রস্থে সাইজ')}>
              <table className="table">
                <thead>
                  <tr>
                    <th scope="col">{t('Width', 'প্রস্থ')}</th>
                    <th scope="col">px</th>
                    <th scope="col">rem</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((w) => {
                    const px = toPxValue(result.solved, sizeAt(result.solved, w));
                    return (
                      <tr key={w}>
                        <td>
                          <span className="mono">{w}px</span>
                          {w === input.minWidth ? (
                            <span className="small dim" style={{ display: 'block' }}>
                              {t('narrow width', 'সরু প্রস্থ')}
                            </span>
                          ) : null}
                          {w === input.maxWidth ? (
                            <span className="small dim" style={{ display: 'block' }}>
                              {t('wide width', 'চওড়া প্রস্থ')}
                            </span>
                          ) : null}
                        </td>
                        <td className="mono">{r2(px)}</td>
                        <td className="mono">{r3(px / rootPx)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </Panel>
        </>
      ) : null}
    </div>
  );
}
