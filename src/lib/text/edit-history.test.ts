import { describe, expect, it } from 'vitest';
import { EditHistory, type EditSnapshot } from './edit-history';

const snap = (value: string, start = 0, end = start): EditSnapshot => ({ value, start, end });

describe('EditHistory', () => {
  it('undoes and redoes one edit while the text is exactly what the edit produced', () => {
    const h = new EditHistory();
    h.record(snap('a', 0, 1), snap('- a', 2, 3));
    expect(h.undo('- a')).toEqual(snap('a', 0, 1));
    expect(h.redo('a')).toEqual(snap('- a', 2, 3));
    expect(h.undo('- a')).toEqual(snap('a', 0, 1));
  });

  it('stands aside when the text differs, and leaves the entry in place', () => {
    const h = new EditHistory();
    h.record(snap('a'), snap('- a'));
    expect(h.undo('- a typed')).toBeNull();
    expect(h.redo('- a')).toBeNull();
    // Once the text matches again (for instance typing was undone by the browser) the entry works.
    expect(h.undo('- a')).toEqual(snap('a'));
  });

  it('does nothing when empty', () => {
    const h = new EditHistory();
    expect(h.undo('')).toBeNull();
    expect(h.redo('')).toBeNull();
  });

  it('walks through several edits in both directions', () => {
    const h = new EditHistory();
    h.record(snap('A'), snap('B'));
    h.record(snap('B'), snap('C'));
    h.record(snap('C'), snap('D'));
    expect(h.undo('D')?.value).toBe('C');
    expect(h.undo('C')?.value).toBe('B');
    expect(h.undo('B')?.value).toBe('A');
    expect(h.undo('A')).toBeNull();
    expect(h.redo('A')?.value).toBe('B');
    expect(h.redo('B')?.value).toBe('C');
    expect(h.redo('C')?.value).toBe('D');
    expect(h.redo('D')).toBeNull();
  });

  it('a new edit ends what could have been redone', () => {
    const h = new EditHistory();
    h.record(snap('A'), snap('B'));
    h.record(snap('B'), snap('C'));
    expect(h.undo('C')?.value).toBe('B');
    h.record(snap('B'), snap('X'));
    expect(h.redo('B')).toBeNull();
    expect(h.undo('X')?.value).toBe('B');
    expect(h.undo('B')?.value).toBe('A');
  });

  it('only undoes the latest edit when the text matches that edit, not an older one', () => {
    const h = new EditHistory();
    h.record(snap('A'), snap('B'));
    h.record(snap('B'), snap('C'));
    expect(h.undo('B')).toBeNull();
  });

  it('keeps at most maxEntries edits, dropping the oldest', () => {
    const h = new EditHistory(3);
    for (const [from, to] of [['0', '1'], ['1', '2'], ['2', '3'], ['3', '4'], ['4', '5']] as const) h.record(snap(from), snap(to));
    expect(h.undo('5')?.value).toBe('4');
    expect(h.undo('4')?.value).toBe('3');
    expect(h.undo('3')?.value).toBe('2');
    expect(h.undo('2')).toBeNull();
    // The three kept edits can all be redone again.
    expect(h.redo('2')?.value).toBe('3');
    expect(h.redo('3')?.value).toBe('4');
    expect(h.redo('4')?.value).toBe('5');
  });

  it('keeps the amount of remembered text bounded, but always keeps the newest edit', () => {
    const h = new EditHistory(20, 100);
    const big = (c: string) => c.repeat(40);
    h.record(snap(big('a')), snap(big('b')));
    h.record(snap(big('b')), snap(big('c')));
    h.record(snap(big('c')), snap(big('d')));
    // 3 edits × 80 characters would be 240 > 100: only the newest survives.
    expect(h.undo(big('d'))?.value).toBe(big('c'));
    expect(h.undo(big('c'))).toBeNull();
    // A single edit larger than the limit is still kept.
    const g = new EditHistory(20, 10);
    g.record(snap('x'.repeat(50)), snap('y'.repeat(50)));
    expect(g.undo('y'.repeat(50))?.value).toBe('x'.repeat(50));
  });

  it('stays consistent when trimming happens right after an undo', () => {
    const h = new EditHistory(2);
    h.record(snap('A'), snap('B'));
    h.record(snap('B'), snap('C'));
    expect(h.undo('C')?.value).toBe('B');
    h.record(snap('B'), snap('D')); // replaces the undone branch
    h.record(snap('D'), snap('E')); // pushes the oldest out
    expect(h.undo('E')?.value).toBe('D');
    expect(h.undo('D')?.value).toBe('B');
    expect(h.undo('B')).toBeNull();
    expect(h.redo('B')?.value).toBe('D');
    expect(h.redo('D')?.value).toBe('E');
    expect(h.redo('E')).toBeNull();
  });

  it('clear forgets everything', () => {
    const h = new EditHistory();
    h.record(snap('A'), snap('B'));
    h.clear();
    expect(h.undo('B')).toBeNull();
    expect(h.redo('A')).toBeNull();
  });
});
