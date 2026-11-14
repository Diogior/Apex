// Trends on the phone's data: this week against your 90-day average. Pure functions.
// Ports the web app's computeTrends (src/domain/trends.js) to the phone's records: weigh-ins in pounds, set loads in kilograms.
// Values come back in those units; `measure` says how the screen should convert and write each one.
import { linearRegression } from '../engine.js';
import { e1rm } from '../programs/progression.js';
import { rateInfoForGoal } from '../trends.js';
import { dayOf } from './weight.js';
import { isWorkingSet, setsIn } from './workouts.js';

const DAY = 86400000;
const FLAT = 0.03; // under 3% change counts as steady
const round1 = (x) => (x === null ? null : Math.round(x * 10) / 10);

function direction(current, baseline) {
  if (current === null || baseline === null || baseline === 0) return 'flat';
  const change = (current - baseline) / Math.abs(baseline);
  if (Math.abs(change) < FLAT) return 'flat';
  return change > 0 ? 'up' : 'down';
}

/** Weekly rate (lb per week) from a least-squares fit of the weigh-ins in [from, to]. Null with fewer than 3. */
export function weeklyRate(entries, from, to) {
  const pts = entries.filter((e) => e.ts >= from && e.ts <= to).sort((a, b) => a.ts - b.ts);
  if (pts.length < 3) return null;
  const { slope } = linearRegression(pts.map((e) => ({ x: (e.ts - pts[0].ts) / DAY, y: e.lb })));
  return Math.round(slope * 7 * 100) / 100;
}

/** Average protein on days with food logged, as a fraction of target. `proteinByDay`: { 'YYYY-MM-DD': grams }. */
function proteinAdherence(proteinByDay, target, from, to) {
  if (!target) return null;
  const days = [];
  // Whole days back from `to`, not counting the day that `from` falls on (so a 7-day window is 7 days).
  for (let t = to; t > from; t -= DAY) {
    const g = proteinByDay[dayOf(t)];
    if (g !== undefined) days.push(g / target);
  }
  return days.length ? days.reduce((a, b) => a + b, 0) / days.length : null;
}

const between = (records, from, to) => records.filter((r) => r.ts >= from && r.ts <= to);

/** Best estimated 1-rep max (kg) of one exercise in one record, or null. */
function bestLift(record, exerciseId) {
  let best = null;
  for (const ex of record.exercises) {
    if (ex.exerciseId !== exerciseId) continue;
    for (const s of ex.sets) if (isWorkingSet(s) && Number(s.weightKg) > 0) best = Math.max(best ?? 0, e1rm(Number(s.weightKg), Number(s.reps)));
  }
  return best;
}

/** The exercise logged in the most sessions (at least two), with its name. */
export function topLift(records) {
  const counts = {};
  for (const r of records) {
    const seen = new Set();
    for (const ex of r.exercises) {
      if (seen.has(ex.exerciseId) || !ex.sets.some((s) => isWorkingSet(s) && Number(s.weightKg) > 0)) continue;
      seen.add(ex.exerciseId);
      counts[ex.exerciseId] = { n: (counts[ex.exerciseId]?.n || 0) + 1, name: ex.name ?? ex.exerciseId };
    }
  }
  const top = Object.entries(counts).sort((a, b) => b[1].n - a[1].n)[0];
  return top && top[1].n >= 2 ? { exerciseId: top[0], name: top[1].name } : null;
}

/**
 * Each trend compares the last 7 days with the weekly average over the last 90 days (or since the first entry, if sooner).
 * `good` is true or false when the direction has a clear meaning, otherwise null.
 * @param {object} a
 * @param {number} a.now
 * @param {{ ts: number, lb: number }[]} a.weights
 * @param {Record<string, number>} a.proteinByDay  grams of protein on each day with food logged
 * @param {number} a.proteinTarget
 * @param {{ ts: number, exercises: { exerciseId: string, name?: string, sets: object[] }[] }[]} a.records
 * @param {string} [a.goal]
 */
export function phoneTrends({ now, weights = [], proteinByDay = {}, proteinTarget = 0, records = [], goal }) {
  const weekStart = now - 7 * DAY;
  const firstTs = Math.min(now, ...weights.map((e) => e.ts), ...records.map((r) => r.ts));
  const baseStart = Math.max(now - 90 * DAY, firstTs);
  const baseWeeks = Math.max(1, (now - baseStart) / (7 * DAY));
  const enoughHistory = now - firstTs >= 14 * DAY;
  const out = [];

  // Weight rate is judged against the goal's band, not against the past.
  const info = rateInfoForGoal(goal);
  const rate = weeklyRate(weights, now - 14 * DAY, now);
  if (rate !== null) {
    const lo = info ? Math.min(info.min, info.max) : 0;
    const hi = info ? Math.max(info.min, info.max) : 0;
    out.push({
      id: 'weight', measure: 'weightRate', label: 'Weight change', value: rate,
      baseline: weeklyRate(weights, baseStart, now),
      direction: rate > 0.05 ? 'up' : rate < -0.05 ? 'down' : 'flat',
      good: info ? rate >= lo && rate <= hi : null,
      band: info ? { lo, hi } : null,
      detail: info ? 'Last 14 days, against your goal' : 'Last 14 days',
    });
  }

  const protein = proteinAdherence(proteinByDay, proteinTarget, weekStart, now);
  if (protein !== null) {
    const base = enoughHistory ? proteinAdherence(proteinByDay, proteinTarget, baseStart, now) : null;
    const dir = direction(protein, base);
    out.push({ id: 'protein', measure: 'percent', label: 'Protein', value: Math.round(protein * 100), baseline: base === null ? null : Math.round(base * 100), direction: dir, good: dir === 'flat' ? null : dir === 'up', detail: 'Average on days you logged food' });
  }

  if (records.length) {
    const setCount = (from, to) => between(records, from, to).reduce((n, r) => n + setsIn(r), 0);
    const setsNow = setCount(weekStart, now);
    const setsBase = enoughHistory ? round1(setCount(baseStart, now) / baseWeeks) : null;
    const dSets = direction(setsNow, setsBase);
    out.push({ id: 'sets', measure: 'count', label: 'Working sets', value: setsNow, baseline: setsBase, direction: dSets, good: dSets === 'flat' ? null : dSets === 'up', detail: 'This week' });

    const sessNow = between(records, weekStart, now).length;
    const sessBase = enoughHistory ? round1(between(records, baseStart, now).length / baseWeeks) : null;
    const dSess = direction(sessNow, sessBase);
    out.push({ id: 'sessions', measure: 'count', label: 'Sessions', value: sessNow, baseline: sessBase, direction: dSess, good: dSess === 'flat' ? null : dSess === 'up', detail: 'Workouts finished this week' });

    const lift = topLift(records);
    if (lift) {
      const current = between(records, now - 14 * DAY, now).map((r) => bestLift(r, lift.exerciseId)).filter(Boolean);
      const base = between(records, baseStart, now).map((r) => bestLift(r, lift.exerciseId)).filter(Boolean);
      if (current.length) {
        const now1 = Math.max(...current);
        const baseAvg = base.length ? Math.round(base.reduce((a, b) => a + b, 0) / base.length) : null;
        const d = direction(now1, baseAvg);
        out.push({ id: 'strength', measure: 'load', label: lift.name, value: now1, baseline: baseAvg, direction: d, good: d === 'flat' ? null : d === 'up', detail: 'Estimated 1-rep max, best of the last 14 days' });
      }
    }
  }
  return out;
}
