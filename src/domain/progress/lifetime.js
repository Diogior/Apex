// Lifetime totals for the Dashboard's stats grid. Pure functions.
import { totalVolumeKg } from './workouts.js';

const DAY = 86400000;
const round1 = (x) => Math.round(x * 10) / 10;

/**
 * @param {object} a
 * @param {{ ts: number, durationSec: number, exercises: object[] }[]} a.records
 * @param {number} a.foodDays          days with food logged
 * @param {number} a.programsFinished
 * @param {number} a.now
 */
export function lifetimeStats({ records, foodDays = 0, programsFinished = 0, now }) {
  const first = records.length ? Math.min(...records.map((r) => r.ts)) : now;
  // A short history is measured over at least one week, so three workouts in two days isn't "10 a week".
  const weeks = Math.max(1, (now - first) / (7 * DAY));
  return {
    workouts: records.length,
    foodDays,
    perWeek: records.length ? round1(records.length / weeks) : 0,
    timeSec: records.reduce((n, r) => n + (Number(r.durationSec) || 0), 0),
    programs: programsFinished,
    volumeKg: totalVolumeKg(records),
  };
}
