// Adaptive volume and reactive deloads (training-intelligence roadmap T3: G3, G4, G6).
//
// Each plan week's finished workouts become per-muscle signals: performance against the
// previous time on the same exercise, rated reps in reserve, next-session soreness and pump.
// The signals move next week's sets for that muscle by ±1–2 (Israetel [S1 12:32] [S3 4:30]
// [S3 7:32]); performance outranks the rest. Two fatigue flags in a week give the muscle a
// half-volume week [S3 9:00]; if about half the muscles trained need one, the whole week
// deloads early. A new block keeps part of what the last one learned [S1 19:56].
//
// Records use the logger's shape:
//   { ts, soreness?: { [muscle]: 0|1|2 },
//     exercises: [{ exerciseId, primary, feedback?: { pump }, sets: [{ type, kind, reps, weightKg, rir?, rirRated?, rirTarget? }] }] }

import { TRAINING_CONFIG } from "./trainingConfig.js";

const A = TRAINING_CONFIG.adapt;
const half = (w) => Math.round(w * 2) / 2;
const mean = (xs) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);
const isStraight = (s) =>
  s.type !== "WRM" && s.kind !== "warmup" && s.type !== "DRP" && s.type !== "RPS" && s.kind !== "dropSet" && s.kind !== "restPause" && s.kind !== "myoRep" && s.reps > 0 && s.weightKg > 0;
const rated = (s) => s.rirRated === true && typeof s.rir === "number" && typeof s.rirTarget === "number";

/** Top load and average reps at it. */
function topOf(sets) {
  const work = (sets || []).filter(isStraight);
  if (!work.length) return null;
  const load = half(Math.max(...work.map((s) => s.weightKg)));
  const at = work.filter((s) => half(s.weightKg) === load);
  return { load, reps: mean(at.map((s) => s.reps)), at };
}

/**
 * One exercise this time against the previous time.
 * @returns {{ trend: "up"|"same"|"down"|null, harder: boolean, fatigue: boolean }}
 */
export function exposureSignal(sets, previous, trusted) {
  const now = topOf(sets);
  const before = topOf(previous);
  let trend = null;
  if (now && before) {
    if (now.load > before.load) trend = "up";
    else if (now.load < before.load) trend = "same"; // a lighter day is not a regression
    else if (now.reps >= before.reps + A.repsDrop) trend = "up";
    else if (now.reps <= before.reps - A.repsDrop) trend = "down";
    else trend = "same";
  }
  const gap = now && trusted ? mean(now.at.filter(rated).map((s) => s.rir - s.rirTarget)) : null;
  const harder = gap !== null && gap <= -A.harderBy;
  return { trend, harder, fatigue: trend === "down" && harder };
}

/**
 * Per-muscle signals for one week of workouts.
 * @param {object[]} week this week's records
 * @param {object[]} earlier every earlier record, for the previous time on each exercise
 * @param {boolean} trusted the user's RIR ratings are trusted
 * @returns {Record<string, { exposures: number, ups: number, downs: number, harder: number, fatigue: number, sore: number|null, pump: number|null }>}
 */
export function muscleSignals(week, earlier, trusted) {
  const seen = [...(earlier || [])].sort((a, b) => a.ts - b.ts);
  const out = {};
  const get = (m) => (out[m] ??= { exposures: 0, ups: 0, downs: 0, harder: 0, fatigue: 0, sore: null, pumps: [] });
  for (const r of [...week].sort((a, b) => a.ts - b.ts)) {
    for (const [m, level] of Object.entries(r.soreness || {})) {
      const x = get(m);
      x.sore = Math.max(x.sore ?? 0, level);
    }
    for (const ex of r.exercises || []) {
      if (!ex.primary || !(ex.sets || []).some(isStraight)) continue;
      const x = get(ex.primary);
      x.exposures += 1;
      const prev = [...seen].reverse().find((p) => p.exercises?.some((e) => e.exerciseId === ex.exerciseId));
      const sig = exposureSignal(ex.sets, prev?.exercises.find((e) => e.exerciseId === ex.exerciseId)?.sets, trusted);
      if (sig.trend === "up") x.ups += 1;
      if (sig.trend === "down") x.downs += 1;
      if (sig.harder) x.harder += 1;
      if (sig.fatigue) x.fatigue += 1;
      if (ex.feedback?.pump) x.pumps.push(ex.feedback.pump);
    }
    seen.push(r);
  }
  return Object.fromEntries(Object.entries(out).map(([m, { pumps, ...x }]) => [m, { ...x, pump: mean(pumps) }]));
}

/**
 * Next week's change for one muscle from this week's signals.
 * @returns {{ delta: number, deload: boolean, reason: string } | null} null when not trained
 */
export function muscleDecision(sig) {
  if (!sig || !sig.exposures) return null;
  const S = A.step;
  if (sig.fatigue >= A.muscleDeloadFlags) {
    return { delta: 0, deload: true, reason: "reps fell at the same weight with harder sets twice this week, so it gets a lighter week to recover" };
  }
  if (sig.downs && sig.harder) return { delta: S.repsFellHarder, deload: false, reason: "reps fell and sets felt harder than planned" };
  if (sig.downs) return { delta: S.repsFell, deload: false, reason: "reps fell at the same weight" };
  if (sig.harder) return { delta: S.harder, deload: false, reason: "sets felt harder than planned" };
  if (sig.sore === 2) return { delta: 0, deload: false, reason: "it was still sore at the next session" };
  if (sig.sore === 1) return { delta: 0, deload: false, reason: "it recovered just in time" };
  if (sig.sore === 0) {
    if (sig.pump !== null && sig.pump <= 1) return { delta: S.recoveredLowPump, deload: false, reason: "it recovered early with little pump" };
    return { delta: S.recovered, deload: false, reason: sig.ups ? "it recovered early and performance went up" : "it recovered early and performance held" };
  }
  return { delta: 0, deload: false, reason: "no soreness check-in yet, so it holds" };
}

/** What a new block keeps from the last one's changes (G6). */
export function carryOver(offset) {
  const c = Math.round((offset || 0) * A.carryShare);
  return Math.max(-A.carryMax, Math.min(A.carryMax, c));
}

const clampOffset = (n) => Math.max(A.minOffset, Math.min(A.maxOffset, n));

/**
 * Walk the plan's weeks and work out each week's per-muscle offsets and reactive deloads.
 * @param {{ deload: boolean, phaseStart: boolean }[]} weeks planned structure, in order
 * @param {object[][]} records finished workouts per week (same indexes)
 * @param {boolean} trusted the user's RIR ratings are trusted
 * @returns {{ offsets: Record<string, number>, changes: Record<string, { delta: number, reason: string }>, muscleDeload: Record<string, string>, earlyDeload: string|null }[]}
 */
export function adaptWeeks(weeks, records, trusted) {
  const out = [];
  let offsets = {};
  let lastBlock = {};
  let resetNext = false;
  for (let w = 0; w < weeks.length; w++) {
    const changes = {};
    const muscleDeload = {};
    let earlyDeload = null;
    if (weeks[w].phaseStart || resetNext) {
      // New block: restart near the plan's start, keeping part of what the last block learned.
      const source = w === 0 ? {} : lastBlock;
      offsets = Object.fromEntries(Object.entries(source).map(([m, o]) => [m, carryOver(o)]).filter(([, o]) => o !== 0));
      for (const [m, o] of Object.entries(offsets)) changes[m] = { delta: o, reason: `carried over from last block (${o > 0 ? "+" : ""}${o})` };
      resetNext = false;
    } else if (w > 0 && !weeks[w].deload && !weeks[w - 1].deload && !out[w - 1].earlyDeload) {
      // A planned deload week takes no changes; the week after one starts a new block.
      const signals = muscleSignals(records[w - 1] || [], records.slice(0, w - 1).flat(), trusted);
      const decided = Object.entries(signals).map(([m, sig]) => [m, muscleDecision(sig)]).filter(([, d]) => d);
      const needDeload = decided.filter(([, d]) => d.deload).map(([m]) => m);
      const plannedSoon = weeks[w].deload || weeks[w + 1]?.deload;
      if (!plannedSoon && needDeload.length >= A.earlyDeloadMinMuscles && needDeload.length >= decided.length * A.earlyDeloadShare) {
        earlyDeload = `${needDeload.length} of ${decided.length} muscles trained last week showed fatigue (reps down, sets harder), so this week is a deload`;
      }
      for (const [m, d] of decided) {
        if (d.deload) {
          muscleDeload[m] = d.reason;
          continue;
        }
        // After a muscle's lighter week it resumes no higher than the plan.
        const base = out[w - 1].muscleDeload[m] ? Math.min(offsets[m] ?? 0, 0) : offsets[m] ?? 0;
        const next = clampOffset(base + d.delta);
        if (next !== (offsets[m] ?? 0) || d.delta !== 0) changes[m] = { delta: next - (offsets[m] ?? 0), reason: d.reason };
        offsets = { ...offsets, [m]: next };
      }
      for (const m of Object.keys(out[w - 1].muscleDeload)) if (!(m in changes) && !muscleDeload[m]) offsets = { ...offsets, [m]: Math.min(offsets[m] ?? 0, 0) };
    }
    if (weeks[w].deload) lastBlock = { ...offsets };
    if (earlyDeload) {
      lastBlock = { ...offsets };
      resetNext = true;
    }
    out.push({ offsets: { ...offsets }, changes, muscleDeload, earlyDeload });
  }
  return out;
}
