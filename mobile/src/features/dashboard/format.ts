import { LB_PER_KG, toDisplay, type WeightUnit } from '@/domain';

/** "kg" or "lb" for the label next to a weight. */
export const unitLabel = (unit: WeightUnit) => (unit === 'kg' ? 'kg' : 'lb');

/** A weight in pounds as text in the display unit: "182.4 lb". */
export const weightText = (lb: number, unit: WeightUnit) => `${toDisplay(lb, unit)} ${unitLabel(unit)}`;

/** A signed change in pounds as text in the display unit: "+0.4 lb". */
export function changeText(lb: number, unit: WeightUnit) {
  const v = toDisplay(Math.abs(lb), unit);
  // A change that rounds to zero has no sign ("0 lb", never "+0 lb").
  return `${v === 0 ? '' : lb > 0 ? '+' : '−'}${v} ${unitLabel(unit)}`;
}

/** Total weight lifted, from kilograms: "12,400 lb" up to 9,999, then "12.4k lb", then "1.2M lb". */
export function volumeText(kg: number, unit: WeightUnit) {
  const v = Math.round(unit === 'kg' ? kg : kg * LB_PER_KG);
  const label = unitLabel(unit);
  if (v >= 1_000_000) return `${(v / 1_000_000).toFixed(1)}M ${label}`;
  if (v >= 10_000) return `${(v / 1000).toFixed(1)}k ${label}`;
  return `${v.toLocaleString('en-US')} ${label}`;
}

const KG_PER_LB = 1 / LB_PER_KG;
const signed = (n: number, digits: number) => `${n > 0 ? '+' : n < 0 ? '−' : ''}${Math.abs(n).toFixed(digits)}`;

/** One trend number as text in the display unit. Weight rates arrive in lb per week, loads in kg. */
export function trendText(measure: 'weightRate' | 'percent' | 'count' | 'load', value: number, unit: WeightUnit, id?: string) {
  if (measure === 'weightRate') return `${signed(unit === 'kg' ? value * KG_PER_LB : value, 2)} ${unitLabel(unit)}/wk`;
  if (measure === 'percent') return `${Math.round(value)}%`;
  if (measure === 'load') return `${Math.round(unit === 'kg' ? value : value * LB_PER_KG)} ${unitLabel(unit)}`;
  const n = Math.round(value * 10) / 10;
  return id === 'sessions' ? `${n} ${n === 1 ? 'session' : 'sessions'}` : `${n} ${n === 1 ? 'set' : 'sets'}`;
}

/** Total weight lifted as a short number with no unit (the unit goes in the caption): "840", "12.4k", "1.2M". */
export function volumeShort(kg: number, unit: WeightUnit) {
  const v = Math.round(unit === 'kg' ? kg : kg * LB_PER_KG);
  if (v >= 1_000_000) return `${(v / 1_000_000).toFixed(1)}M`;
  if (v >= 10_000) return `${(v / 1000).toFixed(1)}k`;
  return v.toLocaleString('en-US');
}

/** Time trained in hours, no unit: "0.7", "23.2", "120". */
export function hoursShort(sec: number) {
  const h = sec / 3600;
  return h >= 100 ? String(Math.round(h)) : (Math.round(h * 10) / 10).toString();
}
