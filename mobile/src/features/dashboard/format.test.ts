import { describe, expect, it } from 'vitest';

import { changeText, hoursShort, trendText, unitLabel, volumeShort, volumeText, weightText } from './format';

describe('dashboard formatting', () => {
  it('labels units and shows weights in the display unit', () => {
    expect(unitLabel('kg')).toBe('kg');
    expect(unitLabel('lbs')).toBe('lb');
    expect(unitLabel('lb')).toBe('lb');
    expect(weightText(180, 'lbs')).toBe('180 lb');
    expect(weightText(180, 'kg')).toBe('81.6 kg');
  });

  it('writes a signed change with a real minus sign', () => {
    expect(changeText(0.4, 'lbs')).toBe('+0.4 lb');
    expect(changeText(-1, 'lb')).toBe('−1 lb');
    expect(changeText(0, 'kg')).toBe('0 kg');
    expect(changeText(-2.2, 'kg')).toBe('−1 kg');
    expect(changeText(0.03, 'lbs')).toBe('0 lb');
    expect(changeText(-0.04, 'kg')).toBe('0 kg');
  });

  it('shortens total weight lifted as it grows, from kilograms', () => {
    expect(volumeText(0, 'kg')).toBe('0 kg');
    expect(volumeText(4200, 'kg')).toBe('4,200 kg');
    expect(volumeText(4200, 'lbs')).toBe('9,259 lb');
    expect(volumeText(12400, 'kg')).toBe('12.4k kg');
    expect(volumeText(1_300_000, 'kg')).toBe('1.3M kg');
  });

  it('writes lifetime numbers short, with the unit left to the caption', () => {
    expect(volumeShort(0, 'kg')).toBe('0');
    expect(volumeShort(840, 'kg')).toBe('840');
    expect(volumeShort(51_400, 'lbs')).toBe('113.3k');
    expect(volumeShort(1_300_000, 'kg')).toBe('1.3M');
    expect(hoursShort(0)).toBe('0');
    expect(hoursShort(2520)).toBe('0.7');
    expect(hoursShort(83_520)).toBe('23.2');
    expect(hoursShort(7 * 3600 * 20)).toBe('140');
  });

  it('writes a trend number in the display unit', () => {
    expect(trendText('weightRate', 0.35, 'lbs')).toBe('+0.35 lb/wk');
    expect(trendText('weightRate', -0.5, 'kg')).toBe('−0.23 kg/wk');
    expect(trendText('weightRate', 0, 'kg')).toBe('0.00 kg/wk');
    expect(trendText('percent', 106.4, 'kg')).toBe('106%');
    expect(trendText('load', 100, 'kg')).toBe('100 kg');
    expect(trendText('load', 100, 'lbs')).toBe('220 lb');
    expect(trendText('count', 1, 'kg', 'sessions')).toBe('1 session');
    expect(trendText('count', 8.5, 'kg', 'sets')).toBe('8.5 sets');
  });
});
