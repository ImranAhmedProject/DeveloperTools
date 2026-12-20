'use client';

import { useMemo, useState, type CSSProperties } from 'react';
import { Button } from '@/components/ui/Button';
import { NumberField, SegmentedControl, SelectField, SliderField, TextField } from '@/components/ui/Field';
import { Panel } from '@/components/ui/Panel';
import { ResultPanel } from '@/components/ui/Panels';
import { Status } from '@/components/ui/Status';
import { useI18n } from '@/i18n/LocaleProvider';
import {
  ALIGN_CONTENT,
  ALIGN_ITEMS,
  ALIGN_SELF,
  applyPreset,
  buildFlex,
  checkFactor,
  checkOrder,
  checkSize,
  defaultContainer,
  defaultOptions,
  DIRECTIONS,
  FLEX_PRESETS,
  JUSTIFY,
  MAX_GAP,
  MAX_ITEMS,
  newItem,
  WRAPS,
  type AlignContent,
  type AlignItems,
  type AlignSelf,
  type BuildProblem,
  type Direction,
  type FlexContainer,
  type FlexItem,
  type FlexOptions,
  type GapUnit,
  type Justify,
  type Wrap
} from '@/lib/css/flex';
import type { Bi } from '@/types';

const PRESET_NAMES: Record<string, Bi> = {
  center: { en: 'Centered', bn: 'মাঝখানে' },
  navbar: { en: 'Navbar', bn: 'নেভবার' },
  equal: { en: 'Equal columns', bn: 'সমান কলাম' },
  cards: { en: 'Wrapping cards', bn: 'র‍্যাপ হওয়া কার্ড' },
  sidebar: { en: 'Sidebar layout', bn: 'সাইডবার লেআউট' },
  stack: { en: 'Column stack', bn: 'কলাম স্ট্যাক' }
};

const opts = <T extends string>(values: readonly T[]) => values.map((v) => ({ value: v, label: v }));

/** What the preview draws for an item: the same values as the CSS, with safe fallbacks for half-typed fields. */
function itemStyle(item: FlexItem, selected: boolean): CSSProperties {
  const grow = checkFactor(item.grow);
  const shrink = checkFactor(item.shrink);
  const basis = checkSize(item.basis, 'flex-basis');
  const width = checkSize(item.width, 'width');
  const height = checkSize(item.height, 'height');
  const order = checkOrder(item.order);
  return {
    flexGrow: grow.ok ? Number(grow.value) : 0,
    flexShrink: shrink.ok ? Number(shrink.value) : 1,
    flexBasis: basis.ok ? basis.value : 'auto',
    width: width.ok ? width.value : 'auto',
    height: height.ok ? height.value : 'auto',
    alignSelf: item.alignSelf,
    order: order.ok ? Number(order.value) : 0,
    boxSizing: 'border-box',
    padding: '0.75rem 1rem',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontWeight: 600,
    color: 'var(--text)',
    background: selected ? 'var(--accent-soft)' : 'var(--surface-3)',
    outline: selected ? '2px solid var(--accent)' : '1px solid var(--border-strong)',
    outlineOffset: selected ? '-2px' : '-1px',
    borderRadius: 'var(--radius-s)'
  };
}

const initialItems = (): FlexItem[] => [newItem(), newItem(), newItem()];

export default function FlexboxPlayground() {
  const { t } = useI18n();
  const [container, setContainer] = useState<FlexContainer>(defaultContainer);
  const [items, setItems] = useState<FlexItem[]>(initialItems);
  const [selected, setSelected] = useState(0);
  const [options, setOptions] = useState<FlexOptions>(defaultOptions);
  const [previewWidth, setPreviewWidth] = useState(100);
  const [previewHeight, setPreviewHeight] = useState(240);

  const build = useMemo(() => buildFlex(container, items, options), [container, items, options]);
  const problems: BuildProblem[] = build.ok ? [] : build.problems;
  const itemError = (field: BuildProblem['field']): string | undefined => problems.find((p) => p.item === selected && p.field === field)?.message;
  const optionError = (field: 'containerClass' | 'itemPrefix'): string | undefined => problems.find((p) => p.item === null && p.field === field)?.message;
  const itemsWithProblems = new Set(problems.filter((p) => p.item !== null).map((p) => p.item));

  const setC = (patch: Partial<FlexContainer>) => setContainer((c) => ({ ...c, ...patch }));
  const setItem = (patch: Partial<FlexItem>) => setItems((list) => list.map((it, i) => (i === selected ? { ...it, ...patch } : it)));
  const current = items[selected] ?? newItem();
  const nowrap = container.wrap === 'nowrap';

  const choosePreset = (id: string) => {
    const p = FLEX_PRESETS.find((x) => x.id === id);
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

  const containerStyle: CSSProperties = {
    display: 'flex',
    flexDirection: container.direction,
    flexWrap: container.wrap,
    justifyContent: container.justify,
    alignItems: container.alignItems,
    alignContent: container.alignContent,
    rowGap: `${container.rowGap}px`,
    columnGap: `${container.columnGap}px`,
    width: `${previewWidth}%`,
    height: `${previewHeight}px`,
    background: 'var(--surface-2)',
    outline: '1px dashed var(--border-strong)'
  };

  return (
    <div className="stack">
      <Panel
        title={t('Container', 'কন্টেইনার')}
        icon="layers"
        actions={
          <Button size="sm" icon="refresh" onClick={reset}>
            {t('Reset', 'রিসেট')}
          </Button>
        }
      >
        <div className="stack">
          <div className="row" role="group" aria-label={t('Presets', 'প্রিসেট')}>
            <span className="small dim">{t('Presets', 'প্রিসেট')}:</span>
            {FLEX_PRESETS.map((p) => (
              <button key={p.id} type="button" className="chip" onClick={() => choosePreset(p.id)}>
                {t(PRESET_NAMES[p.id]?.en ?? p.id, PRESET_NAMES[p.id]?.bn ?? p.id)}
              </button>
            ))}
          </div>
          <div className="grid grid--opts">
            <SelectField<Direction> label="flex-direction" hint={t('Which way the items run: along a row or down a column.', 'আইটেম কোন দিকে সাজানো হবে: সারিতে না কলামে।')} value={container.direction} onChange={(direction) => setC({ direction })} options={opts(DIRECTIONS)} />
            <SelectField<Wrap> label="flex-wrap" hint={t('Whether items move to a new line when they run out of room.', 'জায়গা শেষ হলে আইটেম নতুন লাইনে যাবে কি না।')} value={container.wrap} onChange={(wrap) => setC({ wrap })} options={opts(WRAPS)} />
            <SelectField<Justify> label="justify-content" hint={t('How items are spread along the main axis.', 'প্রধান অক্ষ বরাবর আইটেম কীভাবে ছড়িয়ে থাকবে।')} value={container.justify} onChange={(justify) => setC({ justify })} options={opts(JUSTIFY)} />
            <SelectField<AlignItems> label="align-items" hint={t('How items line up across the main axis.', 'প্রধান অক্ষের আড়াআড়ি আইটেম কীভাবে সারিবদ্ধ হবে।')} value={container.alignItems} onChange={(alignItems) => setC({ alignItems })} options={opts(ALIGN_ITEMS)} />
            <SelectField<AlignContent>
              label="align-content"
              hint={nowrap ? t('Only works when items wrap. Set flex-wrap to wrap first.', 'শুধু আইটেম র‍্যাপ করলে কাজ করে। আগে flex-wrap-কে wrap করুন।') : t('How the wrapped lines are spread across the container.', 'র‍্যাপ হওয়া লাইনগুলো কন্টেইনারে কীভাবে ছড়াবে।')}
              value={container.alignContent}
              onChange={(alignContent) => setC({ alignContent })}
              options={opts(ALIGN_CONTENT)}
              disabled={nowrap}
            />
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
            <SliderField label={t('Preview height', 'প্রিভিউয়ের উচ্চতা')} min={80} max={500} hardMin={40} hardMax={1000} unit="px" value={previewHeight} onChange={setPreviewHeight} />
          </div>
          <div className="preview" style={{ padding: 'var(--space-3)', overflow: 'auto' }}>
            <div style={containerStyle} data-testid="flex-preview" role="img" aria-label={t(`${items.length} boxes laid out with the CSS below`, `নিচের CSS দিয়ে সাজানো ${items.length}টি বক্স`)}>
              {items.map((it, i) => (
                <div key={i} style={itemStyle(it, i === selected)} data-testid="flex-item" aria-hidden="true">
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
            <div className="grid grid--opts">
              <NumberField label="flex-grow" hint={t('How much of the free space it takes. 0 takes none.', 'ফাঁকা জায়গার কতটা নেবে। 0 মানে কিছুই নয়।')} value={current.grow} onChange={(grow) => setItem({ grow })} error={itemError('grow')} step="any" min={0} />
              <NumberField label="flex-shrink" hint={t('How much it shrinks when space is short. 0 never shrinks.', 'জায়গা কম পড়লে কতটা ছোট হবে। 0 মানে কখনো নয়।')} value={current.shrink} onChange={(shrink) => setItem({ shrink })} error={itemError('shrink')} step="any" min={0} />
              <TextField label="flex-basis" mono hint={t('Starting size: auto, 200px, 30%…', 'শুরুর সাইজ: auto, 200px, 30%…')} value={current.basis} onChange={(basis) => setItem({ basis })} error={itemError('basis')} />
              <TextField label="width" mono hint={t('auto or a size such as 120px.', 'auto অথবা 120px-এর মতো সাইজ।')} value={current.width} onChange={(width) => setItem({ width })} error={itemError('width')} />
              <TextField label="height" mono hint={t('auto or a size such as 80px.', 'auto অথবা 80px-এর মতো সাইজ।')} value={current.height} onChange={(height) => setItem({ height })} error={itemError('height')} />
              <SelectField<AlignSelf> label="align-self" hint={t('Overrides align-items for this item.', 'এই আইটেমের জন্য align-items বদলে দেয়।')} value={current.alignSelf} onChange={(alignSelf) => setItem({ alignSelf })} options={opts(ALIGN_SELF)} />
              <NumberField label="order" hint={t('Visual position. Lower numbers come first.', 'দৃশ্যমান অবস্থান। ছোট সংখ্যা আগে আসে।')} value={current.order} onChange={(order) => setItem({ order })} error={itemError('order')} step={1} />
            </div>
          </div>
        </div>
      </Panel>

      {build.ok
        ? build.notes.map((n, i) => (
            <Status key={i} kind={n.includes('WCAG') ? 'warning' : 'info'}>
              {n}
            </Status>
          ))
        : null}

      <Panel title={t('Output options', 'আউটপুট অপশন')} icon="sliders">
        <div className="grid grid--opts">
          <TextField label={t('Container class', 'কন্টেইনার ক্লাস')} mono value={options.containerClass} onChange={(containerClass) => setOptions((o) => ({ ...o, containerClass }))} error={optionError('containerClass')} />
          <TextField label={t('Item class prefix', 'আইটেম ক্লাসের প্রিফিক্স')} mono hint={t('Items that need a rule get item-1, item-2…', 'যেসব আইটেমের রুল লাগে তারা item-1, item-2… পায়।')} value={options.itemPrefix} onChange={(itemPrefix) => setOptions((o) => ({ ...o, itemPrefix }))} error={optionError('itemPrefix')} />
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

      <ResultPanel title="CSS" icon="code" value={build.ok ? build.css : ''} language="css" filename="flexbox.css" mime="text/css" size="auto" empty={t('Fix the highlighted fields to get CSS.', 'CSS পেতে চিহ্নিত ঘরগুলো ঠিক করুন।')} />
      <ResultPanel title="HTML" icon="code" value={build.ok ? build.html : ''} language="html" filename="flexbox.html" mime="text/html" size="auto" empty={t('Fix the highlighted fields to get HTML.', 'HTML পেতে চিহ্নিত ঘরগুলো ঠিক করুন।')} />
    </div>
  );
}
