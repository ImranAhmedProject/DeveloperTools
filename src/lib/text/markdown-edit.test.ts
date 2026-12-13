import { describe, expect, it } from 'vitest';
import { applyEdit, markdownEdit, type MarkdownAction } from './markdown-edit';

/** Applies one action and returns the new text and the text that ends up selected. */
function run(value: string, start: number, end: number, action: MarkdownAction) {
  const edit = markdownEdit(value, start, end, action);
  const next = applyEdit(value, edit);
  return { next, selected: next.slice(edit.selectStart, edit.selectEnd), edit };
}

describe('inline formatting', () => {
  it('wraps the selection and keeps it selected', () => {
    const r = run('hello world', 0, 5, 'bold');
    expect(r.next).toBe('**hello** world');
    expect(r.selected).toBe('hello');
  });

  it('uses the word under the caret when nothing is selected', () => {
    expect(run('hello world', 2, 2, 'bold').next).toBe('**hello** world');
    expect(run('hello world', 8, 8, 'italic').next).toBe('hello *world*');
    expect(run('a  b', 2, 2, 'strike').next).toBe('a ~~text~~ b');
  });

  it('treats Bangla vowel signs as part of the word', () => {
    const r = run('আমি বাংলা ভাষা', 6, 6, 'bold');
    expect(r.next).toBe('আমি **বাংলা** ভাষা');
    expect(r.selected).toBe('বাংলা');
  });

  it('inserts a placeholder on an empty spot and selects it', () => {
    const r = run('', 0, 0, 'code');
    expect(r.next).toBe('`code`');
    expect(r.selected).toBe('code');
  });

  it('removes markers again (outside or inside the selection)', () => {
    expect(run('**hello** world', 2, 7, 'bold').next).toBe('hello world');
    expect(run('**hello** world', 0, 9, 'bold').next).toBe('hello world');
    expect(run('~~gone~~', 2, 6, 'strike').next).toBe('gone');
    expect(run('use `npm` here', 5, 8, 'code').next).toBe('use npm here');
  });

  it('combines bold and italic and removes each separately', () => {
    expect(run('**x**', 2, 3, 'italic').next).toBe('***x***');
    expect(run('*x*', 1, 2, 'bold').next).toBe('***x***');
    expect(run('***x***', 3, 4, 'italic').next).toBe('**x**');
    expect(run('***x***', 3, 4, 'bold').next).toBe('*x*');
    expect(run('*x*', 1, 2, 'italic').next).toBe('x');
  });

  it('is its own inverse for every inline toggle', () => {
    const samples = ['hello world', 'a **b** c', 'x', 'আমি বাংলা'];
    for (const action of ['bold', 'italic', 'strike', 'code'] as const) {
      for (const text of samples) {
        const word = /[\p{L}\p{M}\p{N}]+/u.exec(text);
        const first = run(text, word!.index, word!.index + word![0].length, action);
        const edit = first.edit;
        const second = markdownEdit(first.next, edit.selectStart, edit.selectEnd, action);
        expect(applyEdit(first.next, second)).toBe(text);
      }
    }
  });
});

describe('links', () => {
  it('turns the selection into the link text and selects the URL placeholder', () => {
    const r = run('see docs now', 4, 8, 'link');
    expect(r.next).toBe('see [docs](https://) now');
    expect(r.selected).toBe('https://');
  });

  it('turns a selected URL into the link target', () => {
    const r = run('https://example.com/a', 0, 21, 'link');
    expect(r.next).toBe('[text](https://example.com/a)');
    expect(r.selected).toBe('text');
  });
});

describe('line-based actions', () => {
  it('cycles headings H1 → H4 → none', () => {
    let text = 'Title';
    const seen: string[] = [];
    for (let i = 0; i < 5; i++) {
      text = applyEdit(text, markdownEdit(text, 0, 0, 'heading'));
      seen.push(text);
    }
    expect(seen).toEqual(['# Title', '## Title', '### Title', '#### Title', 'Title']);
  });

  it('replaces a deeper heading level instead of stacking hashes', () => {
    expect(run('###### Deep', 3, 3, 'heading').next).toBe('Deep');
  });

  it('quotes and un-quotes whole lines, keeping blank lines inside the quote', () => {
    const quoted = run('one\n\ntwo', 0, 8, 'quote');
    expect(quoted.next).toBe('> one\n>\n> two');
    expect(run(quoted.next, quoted.edit.selectStart, quoted.edit.selectEnd, 'quote').next).toBe('one\n\ntwo');
  });

  it('makes and removes bullet, numbered and task lists', () => {
    const all = (text: string, action: MarkdownAction) => run(text, 0, text.length, action).next;
    expect(all('a\nb\n\nc', 'bullets')).toBe('- a\n- b\n\n- c');
    expect(all('- a\n- b', 'bullets')).toBe('a\nb');
    expect(all('a\nb\nc', 'numbers')).toBe('1. a\n2. b\n3. c');
    expect(all('1. a\n2. b', 'numbers')).toBe('a\nb');
    expect(all('a\nb', 'tasks')).toBe('- [ ] a\n- [ ] b');
    expect(all('- [x] a\n- [ ] b', 'tasks')).toBe('a\nb');
  });

  it('converts one list kind into another', () => {
    const all = (text: string, action: MarkdownAction) => run(text, 0, text.length, action).next;
    expect(all('- a\n- b', 'numbers')).toBe('1. a\n2. b');
    expect(all('1. a\n2. b', 'tasks')).toBe('- [ ] a\n- [ ] b');
    expect(all('- [ ] a\n- [ ] b', 'bullets')).toBe('- a\n- b');
  });

  it('keeps indentation of nested items', () => {
    expect(run('  a\n  b', 0, 7, 'bullets').next).toBe('  - a\n  - b');
  });

  it('only touches the line with the caret and does not include the next line when the selection ends at its start', () => {
    expect(run('a\nb\nc', 2, 2, 'bullets').next).toBe('a\n- b\nc');
    expect(run('a\nb\n', 0, 2, 'bullets').next).toBe('- a\nb\n');
  });

  it('works on an empty document and at position 0 of text that starts with a line break', () => {
    const r = run('', 0, 0, 'bullets');
    expect(r.next).toBe('- ');
    expect(r.edit.selectStart).toBe(2);
    expect(run('\nabc', 0, 0, 'quote').next).toBe('> \nabc');
  });
});

describe('block insertion', () => {
  it('inserts a code block with the selection as its body', () => {
    const r = run('before x = 1 after', 7, 12, 'codeblock');
    expect(r.next).toBe('before \n```\nx = 1\n```\n after');
    expect(r.selected).toBe('x = 1');
  });

  it('uses a longer fence when the code contains backticks', () => {
    const r = run('```js\nx\n```', 0, 11, 'codeblock');
    expect(r.next).toBe('````\n```js\nx\n```\n````\n');
  });

  it('inserts a placeholder code block into an empty document', () => {
    const r = run('', 0, 0, 'codeblock');
    expect(r.next).toBe('```\ncode\n```\n');
    expect(r.selected).toBe('code');
  });

  it('adds a table after a blank line and selects the first header', () => {
    const r = run('Intro', 5, 5, 'table');
    expect(r.next).toBe('Intro\n\n| Column 1 | Column 2 | Column 3 |\n| --- | --- | --- |\n| Cell | Cell | Cell |\n| Cell | Cell | Cell |\n');
    expect(r.selected).toBe('Column 1');
  });

  it('does not add extra blank lines when the spacing is already right', () => {
    const r = run('Intro\n\n', 7, 7, 'rule');
    expect(r.next).toBe('Intro\n\n---\n');
  });

  it('puts the horizontal rule on its own paragraph, so it can not turn the line above into a heading', () => {
    expect(run('Title', 5, 5, 'rule').next).toBe('Title\n\n---\n');
  });
});

describe('robustness', () => {
  it('clamps out-of-range and reversed selections', () => {
    // a caret clamped to the end of the text sits right after the word, so the word is what gets formatted
    expect(run('abc', 10, 20, 'bold').next).toBe('**abc**');
    expect(run('abc ', 10, 20, 'bold').next).toBe('abc **text**');
    expect(markdownEdit('abc', 3, 0, 'bold').from).toBe(0);
  });

  it('never throws and always returns a consistent edit', () => {
    const actions: MarkdownAction[] = ['bold', 'italic', 'strike', 'code', 'link', 'heading', 'quote', 'bullets', 'numbers', 'tasks', 'codeblock', 'table', 'rule'];
    const texts = ['', '\n', 'a', 'a\n', '\n\n', '**', '***', '`', '~~', '# ', '> ', '- [ ] ', '1. ', 'x\r\ny', '😀 emoji', 'বাংলা'];
    for (const text of texts) {
      for (const action of actions) {
        for (let s = 0; s <= text.length; s++) {
          for (let e = s; e <= text.length; e++) {
            const edit = markdownEdit(text, s, e, action);
            const next = applyEdit(text, edit);
            expect(edit.from).toBeGreaterThanOrEqual(0);
            expect(edit.to).toBeGreaterThanOrEqual(edit.from);
            expect(edit.to).toBeLessThanOrEqual(text.length);
            expect(edit.selectStart).toBeGreaterThanOrEqual(0);
            expect(edit.selectEnd).toBeGreaterThanOrEqual(edit.selectStart);
            expect(edit.selectEnd).toBeLessThanOrEqual(next.length);
          }
        }
      }
    }
  });
});
