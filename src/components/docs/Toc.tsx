export interface TocItem {
  id: string;
  label: string;
}

const list = (items: readonly TocItem[]) => (
  <ol className="toc__list">
    {items.map((i) => (
      <li key={i.id}>
        <a href={`#${i.id}`}>{i.label}</a>
      </li>
    ))}
  </ol>
);

/** Sticky "On this page" list for wide layouts. */
export function TocWide({ items, title }: { items: readonly TocItem[]; title: string }) {
  if (items.length < 2) return null;
  return (
    <nav className="toc toc--wide" aria-label={title}>
      <p className="toc__title">{title}</p>
      {list(items)}
    </nav>
  );
}

/** Collapsible version for narrow layouts (shown instead of the wide one by CSS). */
export function TocNarrow({ items, title }: { items: readonly TocItem[]; title: string }) {
  if (items.length < 2) return null;
  return (
    <details className="toc toc--narrow">
      <summary>{title}</summary>
      <nav aria-label={title}>{list(items)}</nav>
    </details>
  );
}

/** 'Heading' → 'heading'; repeated ids get -2, -3 … so every anchor on a page is unique. */
export function uniqueId(base: string, used: Set<string>): string {
  let id = base;
  let n = 2;
  while (used.has(id)) id = `${base}-${n++}`;
  used.add(id);
  return id;
}
