/** The command palette listens for this window event, so any component can open it without importing the palette itself. */
export const OPEN_SEARCH_EVENT = 'idr:open-search';

export function openSearch(query?: string): void {
  window.dispatchEvent(new CustomEvent(OPEN_SEARCH_EVENT, { detail: { query } }));
}
