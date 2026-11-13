import { describe, expect, it } from 'vitest';

import { barcodeVariants, createdFood, findByBarcode, labelPrompt, parseLabelJson } from './index.js';

const label = (o = {}) => JSON.stringify({ found: true, name: 'Protein bar', brand: 'Acme', serving_label: '1 bar (60 g)', serving_g: 60, calories: 210, protein_g: 20, carbs_g: 22, fat_g: 7, ...o });

describe('parseLabelJson', () => {
  it('reads a label reply, including one wrapped in a code fence', () => {
    const r = parseLabelJson('Here:\n```json\n' + label() + '\n```');
    expect(r).toEqual({ name: 'Protein bar', brand: 'Acme', servingLabel: '1 bar (60 g)', servingG: 60, kcal: 210, p: 20, c: 22, f: 7, check: false });
  });

  it('returns null when the model says it is not a label or cannot read the calories', () => {
    expect(parseLabelJson('{"found":false}')).toBeNull();
    expect(parseLabelJson(label({ calories: 0 }))).toBeNull();
    expect(parseLabelJson(label({ calories: 'n/a' }))).toBeNull();
    expect(parseLabelJson(label({ calories: 9000 }))).toBeNull();
    expect(parseLabelJson('sorry, I cannot')).toBeNull();
    expect(parseLabelJson('')).toBeNull();
  });

  it('keeps one decimal, treats missing or negative macros as 0, and tolerates strings', () => {
    const r = parseLabelJson(label({ protein_g: '4.26', carbs_g: -3, fat_g: undefined, serving_g: '' }));
    expect(r).toMatchObject({ p: 4.3, c: 0, f: 0, servingG: 0 });
  });

  it('flags numbers that do not add up so the person checks them', () => {
    expect(parseLabelJson(label({ calories: 210, protein_g: 20, carbs_g: 22, fat_g: 7 })).check).toBe(false);
    expect(parseLabelJson(label({ calories: 210, protein_g: 2, carbs_g: 2, fat_g: 1 })).check).toBe(true);
    // A near-zero food is not flagged: rounding on a label dominates.
    expect(parseLabelJson(label({ calories: 5, protein_g: 0, carbs_g: 0, fat_g: 0 })).check).toBe(false);
  });

  it('has a prompt that asks for the per-serving column', () => {
    expect(labelPrompt()).toMatch(/per-serving/);
    expect(labelPrompt()).toMatch(/"found":boolean/);
  });
});

describe('barcodes', () => {
  it('offers the other form of a UPC-A / EAN-13 pair', () => {
    expect(barcodeVariants('0123456789012')).toEqual(['0123456789012', '123456789012']);
    expect(barcodeVariants('123456789012')).toEqual(['123456789012', '0123456789012']);
    expect(barcodeVariants('5901234123457')).toEqual(['5901234123457']);
    expect(barcodeVariants('12345678')).toEqual(['12345678']);
    expect(barcodeVariants(' 59-01234 ')).toEqual(['5901234']);
    expect(barcodeVariants('abc')).toEqual([]);
  });

  it('stores digits only on a created food, and nothing when blank', () => {
    expect(createdFood({ name: 'Bar', kcal: 200, barcode: '5901 2341-23457' }).barcode).toBe('5901234123457');
    expect('barcode' in createdFood({ name: 'Bar', kcal: 200 })).toBe(false);
    expect('barcode' in createdFood({ name: 'Bar', kcal: 200, barcode: 'abc' })).toBe(false);
  });

  it('finds a food you made or saved by its barcode, in either form', () => {
    const mine = createdFood({ name: 'Bar', kcal: 200, barcode: '5901234123457' }, { id: 'cf1' });
    const fromOff = { id: 'off:0123456789012', name: 'Cereal', brand: '', servingLabel: '30 g', servingG: 30, per: { kcal: 100, p: 2, c: 20, f: 1 }, source: 'off' };
    expect(findByBarcode([mine, fromOff], '5901234123457')).toBe(mine);
    expect(findByBarcode([mine, fromOff], '0123456789012')).toBe(fromOff); // as stored
    expect(findByBarcode([mine, fromOff], '123456789012')).toBe(fromOff); // the 12-digit UPC-A form of the same code
    expect(findByBarcode([mine, fromOff], '0123456789999')).toBeNull(); // a different product
    expect(findByBarcode([mine], '999')).toBeNull();
  });
});
