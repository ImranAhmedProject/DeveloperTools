'use client';

import { useMemo, useState, type CSSProperties } from 'react';
import { Button } from '@/components/ui/Button';
import { SegmentedControl, SelectField, SliderField, TextField } from '@/components/ui/Field';
import { Panel } from '@/components/ui/Panel';
import { ResultPanel } from '@/components/ui/Panels';
import { Status } from '@/components/ui/Status';
import { useI18n } from '@/i18n/LocaleProvider';
import { MAX_GAP, type GapUnit } from '@/lib/css/flex';
import {
  ALIGN_BOX,
  ALIGN_SELF_BOX,
  applyPreset,
  AUTO_FLOWS,
  buildGrid,
  checkContainer,
  checkItem,
  CONTENT,
  defaultContainer,
  defaultOptions,
  GRID_PRESETS,
  MAX_ITEMS,
  newItem,
  placement,
  type AlignBox,
  type AlignSelfBox,
  type AutoFlow,
  type BuildProblem,
  type Content,
  type GridContainer,
  type GridItem,
  type GridOptions
} from '@/lib/css/grid';
import type { Bi } from '@/types';

const PRESET_NAMES: Record<string, Bi> = {
  equal: { en: 'Equal columns', bn: 'সমান কলাম' },
  cards: { en: 'Responsive cards', bn: 'রেসপনসিভ কার্ড' },
  page: { en: 'Page layout', bn: 'পেজ লেআউট' },
  tile: { en: 'Featured tile', bn: 'ফিচার্ড টাইল' },
  center: { en: 'Centered', bn: 'মাঝখানে' }
};

const opts = <T extends string>(values: readonly T[]) => values.map((v) => ({ value: v, label: v }));

const browserSupports = (property: string, value: string): boolean => {
  if (value === '' || typeof CSS === 'undefined' || typeof CSS.supports !== 'function') return true;
  return CSS.supports(property, value);
};

const initialItems = (): GridItem[] => Array.from({ length: 6 }, () => newItem());

export default function GridPlayground() {
  const { t } = useI18n();
  const [container, setContainer] = useState<GridContainer>(defaultContainer);
  const [items, setItems] = useState<GridItem[]>(initialItems);
  const [selected, setSelected] = useState(0);
  const [options, setOptions] = useState<GridOptions>(defaultOptions);
  const [previewWidth, setPreviewWidth] = useState(100);
  const [previewHeight, setPreviewHeight] = useState(240);

  const build = useMemo(() => buildGrid(container, items, options), [container, items, options]);
  const cleanContainer = useMemo(() => checkContainer(container), [container]);
  const problems: BuildProblem[] = build.ok ? [] : build.problems;
  const itemError = (field: BuildProblem['field']): string | undefined => problems.find((p) => p.item === selected && p.field === field)?.message;
  const outerError = (field: BuildProblem['field']): string | undefined => problems.find((p) => p.item === null && p.field === field)?.message;
  const itemsWithProblems = new Set(problems.filter((p) => p.item !== null).map((p) => p.item));

  const setC = (patch: Partial<GridContainer>) => setContainer((c) => ({ ...c, ...patch }));
  const setItem = (patch: Partial<GridItem>) => setItems((list) => list.map((it, i) => (i === selected ? { ...it, ...patch } : it)));
  const current = items[selected] ?? newItem();

  const choosePreset = (id: string) => {
    const p = GRID_PRESETS.find((x) => x.id === id);
    if (!p) return;
    const next = applyPreset(p);
    setContainer(next.container);
    setItems(next.items);
    setSelected(0);
  };
  const reset = () => {
    setContainer(defaultContainer());
    setItems(initialItems());
    setSelected(0);
    setOptions(defaultOptions());
    setPreviewWidth(100);
    setPreviewHeight(240);
  };
  const addItem = () => {
    if (items.length >= MAX_ITEMS) return;
    setItems([...items, newItem()]);
    setSelected(items.length);
  };
  const removeItem = () => {
    if (items.length <= 1) return;
    setItems(items.filter((_, i) => i !== selected));
    setSelected(Math.max(0, selected - (selected === items.length - 1 ? 1 : 0)));
  };

  // The preview uses the cleaned values, and falls back to "not set" for a field that is still being typed.
  const safe = cleanContainer.ok ? cleanContainer.value : null;
  const colNames = safe ? safe.columns.names : null;
  const rowNames = safe ? safe.rows.names : null;

  const containerStyle: CSSProperties = {
    display: 'grid',
    gridTemplateColumns: safe?.container.columns || undefined,
    gridTemplateRows: safe?.container.rows || undefined,
    gridAutoFlow: container.autoFlow,
    gridAutoColumns: safe?.container.autoColumns || undefined,
    gridAutoRows: safe?.container.autoRows || undefined,
    rowGap: `${container.rowGap}px`,
    columnGap: `${container.columnGap}px`,
    justifyItems: container.justifyItems,
    alignItems: container.alignItems,
    justifyContent: container.justifyContent,
    alignContent: container.alignContent,
    width: `${previewWidth}%`,
    minHeight: `${previewHeight}px`,
    background: 'var(--surface-2)',
    outline: '1px dashed var(--border-strong)'
  };

  const itemStyle = (it: GridItem, isSelected: boolean): CSSProperties => {
    const r = checkItem(it, colNames, rowNames);
    const col = r.ok ? placement(r.value.colStart, r.value.colEnd) : null;
    const row = r.ok ? placement(r.value.rowStart, r.value.rowEnd) : null;
    return {
      gridColumn: col ?? undefined,
      gridRow: row ?? undefined,
      justifySelf: it.justifySelf,
      alignSelf: it.alignSelf,
      boxSizing: 'border-box',
      padding: '0.75rem 1rem',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      fontWeight: 600,
      color: 'var(--text)',
      background: isSelected ? 'var(--accent-soft)' : 'var(--surface-3)',
      outline: isSelected ? '2px solid var(--accent)' : '1px solid var(--border-strong)',
      outlineOffset: isSelected ? '-2px' : '-1px',
      borderRadius: 'var(--radius-s)'
    };
  };

  // Second opinion from the browser: valid by the rules above, but not something this browser understands.
  const unsupported: string[] = [];
  if (safe) {
    const checks: [string, string][] = [
      ['grid-template-columns', safe.container.columns],
      ['grid-template-rows', safe.container.rows],
      ['grid-auto-columns', safe.container.autoColumns],
      ['grid-auto-rows', safe.container.autoRows]
    ];
    for (const [prop, value] of checks) if (!browserSupports(prop, value)) unsupported.push(`${prop}: ${value}`);
  }

  return (
    <div className="stack">
      <Panel
        title={t('Container', 'কন্টেইনার')}
        icon="layout-grid"
        actions={
          <Button size="sm" icon="refresh" onClick={reset}>
            {t('Reset', 'রিসেট')}
          </Button>
        }
      >
        <div className="stack">
          <div className="row" role="group" aria-label={t('Presets', 'প্রিসেট')}>
            <span className="small dim">{t('Presets', 'প্রিসেট')}:</span>
            {GRID_PRESETS.map((p) => (
              <button key={p.id} type="button" className="chip" onClick={() => choosePreset(p.id)}>
                {t(PRESET_NAMES[p.id]?.en ?? p.id, PRESET_NAMES[p.id]?.bn ?? p.id)}
              </button>
            ))}
          </div>
          <div className="grid grid--opts">
            <TextField
              label="grid-template-columns"
              mono
              list="grid-columns-examples"
              spellCheck={false}
              autoComplete="off"
              hint={t('The columns, for example repeat(3, 1fr) or 200px 1fr. Leave empty for none.', 'কলামগুলো, যেমন repeat(3, 1fr) বা 200px 1fr। না চাইলে ফাঁকা রাখুন।')}
              value={container.columns}
              onChange={(columns) => setC({ columns })}
              error={outerError('columns')}
            />
            <TextField
              label="grid-template-rows"
              mono
              list="grid-rows-examples"
              spellCheck={false}
              autoComplete="off"
              hint={t('The rows, for example auto 1fr auto. Leave empty to let rows be created as needed.', 'সারিগুলো, যেমন auto 1fr auto। ফাঁকা রাখলে দরকার মতো সারি তৈরি হবে।')}
              value={container.rows}
              onChange={(rows) => setC({ rows })}
              error={outerError('rows')}
            />
            <datalist id="grid-columns-examples">
              <option value="repeat(3, 1fr)" />
              <option value="1fr 2fr" />
              <option value="200px 1fr" />
              <option value="repeat(auto-fit, minmax(200px, 1fr))" />
              <option value="repeat(auto-fill, 100px)" />
            </datalist>
            <datalist id="grid-rows-examples">
              <option value="auto 1fr auto" />
              <option value="repeat(3, 100px)" />
              <option value="1fr 1fr" />
            </datalist>
            <TextField
              label="grid-auto-columns"
              mono
              spellCheck={false}
              autoComplete="off"
              hint={t('Size of columns that the template did not define, for example 100px.', 'টেমপ্লেটে নেই এমন কলামের সাইজ, যেমন 100px।')}
              value={container.autoColumns}
              onChange={(autoColumns) => setC({ autoColumns })}
              error={outerError('autoColumns')}
            />
            <TextField
              label="grid-auto-rows"
              mono
              spellCheck={false}
              autoComplete="off"
              hint={t('Size of rows that the template did not define, for example minmax(60px, auto).', 'টেমপ্লেটে নেই এমন সারির সাইজ, যেমন minmax(60px, auto)।')}
              value={container.autoRows}
              onChange={(autoRows) => setC({ autoRows })}
              error={outerError('autoRows')}
            />
          </div>
          <div className="grid grid--opts">
            <SelectField<AutoFlow> label="grid-auto-flow" hint={t('Which way items without a place are added.', 'যেসব আইটেমের জায়গা ঠিক করা নেই সেগুলো কোন দিকে বসবে।')} value={container.autoFlow} onChange={(autoFlow) => setC({ autoFlow })} options={opts(AUTO_FLOWS)} />
            <SelectField<AlignBox> label="justify-items" hint={t('How items sit inside their cell, left to right.', 'আইটেম নিজের ঘরে কীভাবে বসবে, বাম থেকে ডানে।')} value={container.justifyItems} onChange={(justifyItems) => setC({ justifyItems })} options={opts(ALIGN_BOX)} />
            <SelectField<AlignBox> label="align-items" hint={t('How items sit inside their cell, top to bottom.', 'আইটেম নিজের ঘরে কীভাবে বসবে, উপর থেকে নিচে।')} value={container.alignItems} onChange={(alignItems) => setC({ alignItems })} options={opts(ALIGN_BOX)} />
            <SelectField<Content> label="justify-content" hint={t('Where the columns sit when they do not fill the width.', 'কলামগুলো পুরো প্রস্থ না ভরলে কোথায় বসবে।')} value={container.justifyContent} onChange={(justifyContent) => setC({ justifyContent })} options={opts(CONTENT)} />
            <SelectField<Content> label="align-content" hint={t('Where the rows sit when they do not fill the height.', 'সারিগুলো পুরো উচ্চতা না ভরলে কোথায় বসবে।')} value={container.alignContent} onChange={(alignContent) => setC({ alignContent })} options={opts(CONTENT)} />
          </div>
          <div className="grid grid--opts">
            <SliderField label={t('Column gap', 'কলাম গ্যাপ')} min={0} max={64} hardMin={0} hardMax={MAX_GAP} unit="px" value={container.columnGap} onChange={(columnGap) => setC({ columnGap })} />
            <SliderField label={t('Row gap', 'রো গ্যাপ')} min={0} max={64} hardMin={0} hardMax={MAX_GAP} unit="px" value={container.rowGap} onChange={(rowGap) => setC({ rowGap })} />
          </div>
        </div>
      </Panel>

      <Panel title={t('Preview', 'প্রিভিউ')} icon="eye">
        <div className="stack">
          <div className="grid grid--opts">
            <SliderField label={t('Preview width', 'প্রিভিউয়ের প্রস্থ')} min={20} max={100} hardMin={10} hardMax={100} unit="%" value={previewWidth} onChange={setPreviewWidth} />
            <SliderField label={t('Preview minimum height', 'প্রিভিউয়ের ন্যূনতম উচ্চতা')} min={0} max={500} hardMin={0} hardMax={1000} unit="px" value={previewHeight} onChange={setPreviewHeight} />
          </div>
          <div className="preview" style={{ padding: 'var(--space-3)', overflow: 'auto' }}>
            <div style={containerStyle} data-testid="grid-preview" role="img" aria-label={t(`${items.length} boxes laid out with the CSS below`, `নিচের CSS দিয়ে সাজানো ${items.length}টি বক্স`)}>
              {items.map((it, i) => (
                <div key={i} style={itemStyle(it, i === selected)} data-testid="grid-item" aria-hidden="true">
                  {i + 1}
                </div>
              ))}
            </div>
          </div>
          <p className="small dim" style={{ margin: 0 }}>
            {t('The preview size, the box padding and the colors are only for this page. They are not in the CSS.', 'প্রিভিউয়ের মাপ, বক্সের প্যাডিং ও রং শুধু এই পাতার জন্য; এগুলো CSS-এ নেই।')}
          </p>
        </div>
      </Panel>

      <Panel
        title={t('Items', 'আইটেম')}
        icon="table"
        actions={
          <>
            <Button size="sm" icon="plus" onClick={addItem} disabled={items.length >= MAX_ITEMS}>
              {t('Add item', 'আইটেম যোগ')}
            </Button>
            <Button size="sm" icon="trash" onClick={removeItem} disabled={items.length <= 1}>
              {t('Remove item', 'আইটেম সরান')}
            </Button>
          </>
        }
      >
        <div className="stack">
          <div className="row" role="group" aria-label={t('Choose an item to edit', 'এডিট করার আইটেম বাছুন')}>
            {items.map((_, i) => (
              <button key={i} type="button" className="chip" aria-pressed={i === selected} onClick={() => setSelected(i)}>
                {t(`Item ${i + 1}`, `আইটেম ${i + 1}`)}
                {itemsWithProblems.has(i) ? <span className="sr-only"> {t('(has an error)', '(ভুল আছে)')}</span> : null}
              </button>
            ))}
          </div>
          <div className="subcard">
            <div className="subcard__head">
              <span className="subcard__title">{t(`Item ${selected + 1} settings`, `আইটেম ${selected + 1}-এর সেটিংস`)}</span>
              <span className="row">
                <Button size="sm" onClick={() => setItems((list) => list.map((it, i) => (i === selected ? newItem() : it)))}>
                  {t('Reset item', 'আইটেম রিসেট')}
                </Button>
                <Button size="sm" onClick={() => setItems((list) => list.map(() => ({ ...current })))}>
                  {t('Copy to all items', 'সব আইটেমে কপি')}
                </Button>
              </span>
            </div>
            <p className="small dim" style={{ margin: 0 }}>
              {t('For each side use auto, a line number (1 is the first line, -1 the last), span 2, or a line name from your template.', 'প্রতিটি পাশের জন্য auto, লাইন নম্বর (1 প্রথম লাইন, -1 শেষ লাইন), span 2, অথবা টেমপ্লেটের কোনো লাইন-নাম ব্যবহার করুন।')}
            </p>
            <div className="grid grid--opts">
              <TextField label="grid-column-start" mono spellCheck={false} autoComplete="off" value={current.colStart} onChange={(colStart) => setItem({ colStart })} error={itemError('colStart')} />
              <TextField label="grid-column-end" mono spellCheck={false} autoComplete="off" value={current.colEnd} onChange={(colEnd) => setItem({ colEnd })} error={itemError('colEnd')} />
              <TextField label="grid-row-start" mono spellCheck={false} autoComplete="off" value={current.rowStart} onChange={(rowStart) => setItem({ rowStart })} error={itemError('rowStart')} />
              <TextField label="grid-row-end" mono spellCheck={false} autoComplete="off" value={current.rowEnd} onChange={(rowEnd) => setItem({ rowEnd })} error={itemError('rowEnd')} />
              <SelectField<AlignSelfBox> label="justify-self" hint={t('Overrides justify-items for this item.', 'এই আইটেমের জন্য justify-items বদলে দেয়।')} value={current.justifySelf} onChange={(justifySelf) => setItem({ justifySelf })} options={opts(ALIGN_SELF_BOX)} />
              <SelectField<AlignSelfBox> label="align-self" hint={t('Overrides align-items for this item.', 'এই আইটেমের জন্য align-items বদলে দেয়।')} value={current.alignSelf} onChange={(alignSelf) => setItem({ alignSelf })} options={opts(ALIGN_SELF_BOX)} />
            </div>
          </div>
        </div>
      </Panel>

      {unsupported.length > 0 ? (
        <Status kind="warning" title={t('Your browser does not understand this', 'আপনার ব্রাউজার এটি বোঝে না')}>
          {t(`These follow the grid syntax but your browser does not accept them, so the preview ignores them: ${unsupported.join('; ')}.`, `এগুলো গ্রিডের নিয়ম মেনে লেখা, কিন্তু আপনার ব্রাউজার গ্রহণ করে না, তাই প্রিভিউ এগুলো বাদ দেয়: ${unsupported.join('; ')}।`)}
        </Status>
      ) : null}
      {build.ok
        ? build.notes.map((n, i) => (
            <Status key={i} kind={n.includes('WCAG') ? 'warning' : 'info'}>
              {n}
            </Status>
          ))
        : null}

      <Panel title={t('Output options', 'আউটপুট অপশন')} icon="sliders">
        <div className="grid grid--opts">
          <TextField label={t('Container class', 'কন্টেইনার ক্লাস')} mono value={options.containerClass} onChange={(containerClass) => setOptions((o) => ({ ...o, containerClass }))} error={outerError('containerClass')} />
          <TextField label={t('Item class prefix', 'আইটেম ক্লাসের প্রিফিক্স')} mono hint={t('Items that need a rule get item-1, item-2…', 'যেসব আইটেমের রুল লাগে তারা item-1, item-2… পায়।')} value={options.itemPrefix} onChange={(itemPrefix) => setOptions((o) => ({ ...o, itemPrefix }))} error={outerError('itemPrefix')} />
          <SegmentedControl<GapUnit>
            label={t('Write gaps in', 'গ্যাপ লেখা হবে')}
            value={options.gapUnit}
            onChange={(gapUnit) => setOptions((o) => ({ ...o, gapUnit }))}
            options={[
              { value: 'px', label: 'px' },
              { value: 'rem', label: 'rem' }
            ]}
          />
        </div>
      </Panel>

      <ResultPanel title="CSS" icon="code" value={build.ok ? build.css : ''} language="css" filename="grid.css" mime="text/css" size="auto" empty={t('Fix the highlighted fields to get CSS.', 'CSS পেতে চিহ্নিত ঘরগুলো ঠিক করুন।')} />
      <ResultPanel title="HTML" icon="code" value={build.ok ? build.html : ''} language="html" filename="grid.html" mime="text/html" size="auto" empty={t('Fix the highlighted fields to get HTML.', 'HTML পেতে চিহ্নিত ঘরগুলো ঠিক করুন।')} />
    </div>
  );
}
