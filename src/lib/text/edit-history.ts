/**
 * A small undo/redo list for edits that cannot go through the browser's own editing history.
 *
 * The browser's `insertText` command keeps Ctrl+Z working, but its cost grows with the square of the number of
 * lines it inserts (about 1 s for 1,000 lines, 4 s for 2,000), so very large edits are applied by setting the
 * text directly, and setting the text directly clears the browser's history. This list covers exactly those edits.
 *
 * An entry only applies while the text is still exactly what that edit produced (or, for redo, what it started
 * from). Anything typed in between makes the entry stand aside and leaves Ctrl+Z to the browser, so this list
 * can never overwrite what the person typed.
 */

export interface EditSnapshot {
  /** The whole text. */
  value: string;
  /** Selection start (UTF-16 offset). */
  start: number;
  /** Selection end (UTF-16 offset). */
  end: number;
}

interface Entry {
  before: EditSnapshot;
  after: EditSnapshot;
}

export class EditHistory {
  private entries: Entry[] = [];
  /** How many entries are currently applied; the ones after that can be redone. */
  private applied = 0;

  /**
   * @param maxEntries how many edits to remember
   * @param maxChars   upper bound for the text kept (characters of all before/after copies together)
   */
  constructor(
    private readonly maxEntries = 20,
    private readonly maxChars = 6_000_000
  ) {}

  /** Remembers an edit. A new edit ends whatever could have been redone. */
  record(before: EditSnapshot, after: EditSnapshot): void {
    this.entries.length = this.applied;
    this.entries.push({ before, after });
    this.applied = this.entries.length;
    this.trim();
  }

  /** The state to go back to, when `current` is exactly what the latest applied edit produced; otherwise `null`. */
  undo(current: string): EditSnapshot | null {
    const entry = this.entries[this.applied - 1];
    if (!entry || entry.after.value !== current) return null;
    this.applied -= 1;
    return entry.before;
  }

  /** The state to go forward to, when `current` is exactly what the next edit started from; otherwise `null`. */
  redo(current: string): EditSnapshot | null {
    const entry = this.entries[this.applied];
    if (!entry || entry.before.value !== current) return null;
    this.applied += 1;
    return entry.after;
  }

  clear(): void {
    this.entries = [];
    this.applied = 0;
  }

  /** Drops the oldest edits while there are too many or they hold too much text (the newest edit always stays). */
  private trim(): void {
    let chars = 0;
    for (const e of this.entries) chars += e.before.value.length + e.after.value.length;
    while (this.entries.length > 1 && (this.entries.length > this.maxEntries || chars > this.maxChars)) {
      const oldest = this.entries.shift();
      if (!oldest) break;
      chars -= oldest.before.value.length + oldest.after.value.length;
      this.applied = Math.max(0, this.applied - 1);
    }
  }
}
