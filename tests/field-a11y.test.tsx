import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { RangeField, SelectField, TextField } from '@/components/ui/Field';

/**
 * Form controls must have an accessible name that is just the label text, with the hint or error attached as a
 * description. A <label> that wraps an <output> before the <input> would otherwise name the <output> and leave a
 * slider with no name at all (found in a real browser run of the colour picker).
 */

const attr = (html: string, tag: string, name: string): string | undefined => {
  const m = new RegExp(`<${tag}\\b[^>]*\\b${name}="([^"]*)"`).exec(html);
  return m?.[1];
};

describe('RangeField', () => {
  const html = renderToStaticMarkup(<RangeField label="Lightness" min={0} max={100} value={60} onChange={() => {}} unit="%" />);

  it('names the slider with the label text only', () => {
    const labelledBy = attr(html, 'input', 'aria-labelledby');
    expect(labelledBy).toBeTruthy();
    const target = new RegExp(`<span id="${labelledBy}">([^<]*)</span>`).exec(html);
    expect(target?.[1]).toBe('Lightness');
  });

  it('points the label at the input explicitly', () => {
    const inputId = attr(html, 'input', 'id');
    expect(inputId).toBeTruthy();
    expect(attr(html, 'label', 'for')).toBe(inputId);
  });

  it('announces a readable value and hides the duplicate read-out', () => {
    expect(attr(html, 'input', 'aria-valuetext')).toBe('60%');
    expect(attr(html, 'output', 'aria-hidden')).toBe('true');
  });
});

describe('Field-based controls', () => {
  it('names a text field by its label and describes it with the hint', () => {
    const html = renderToStaticMarkup(<TextField label="Color value" hint="Hex or rgb()" value="" onChange={() => {}} />);
    const labelledBy = attr(html, 'input', 'aria-labelledby');
    const describedBy = attr(html, 'input', 'aria-describedby');
    expect(new RegExp(`<span class="field__label" id="${labelledBy}">Color value</span>`).test(html)).toBe(true);
    expect(new RegExp(`<span class="field__hint" id="${describedBy}">Hex or rgb\\(\\)</span>`).test(html)).toBe(true);
  });

  it('describes an invalid field with its error instead of putting the error in the name', () => {
    const html = renderToStaticMarkup(<TextField label="Color value" error="Not a color" value="x" onChange={() => {}} />);
    const describedBy = attr(html, 'input', 'aria-describedby');
    expect(describedBy).toBeTruthy();
    expect(new RegExp(`<span class="field__error" id="${describedBy}" role="alert">Not a color</span>`).test(html)).toBe(true);
    expect(attr(html, 'input', 'aria-invalid')).toBe('true');
  });

  it('adds no description when there is neither a hint nor an error', () => {
    const html = renderToStaticMarkup(<TextField label="Name" value="" onChange={() => {}} />);
    expect(attr(html, 'input', 'aria-describedby')).toBeUndefined();
  });

  it('works for selects too', () => {
    const html = renderToStaticMarkup(
      <SelectField label="Convert to" hint="Pick one" value="hsl" onChange={() => {}} options={[{ value: 'hsl', label: 'HSL' }]} />
    );
    expect(attr(html, 'select', 'aria-labelledby')).toBeTruthy();
    expect(attr(html, 'select', 'aria-describedby')).toBeTruthy();
  });
});
