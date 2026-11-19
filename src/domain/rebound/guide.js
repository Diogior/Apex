// The rebound guide: what your training and your body should look like in each week after a show. It sits beside the
// calorie plan (rebound.js). Volume comes from your own program, the weights come from your own logged lifts, and the
// weight band comes from the rebound plan, so nothing here is a number from somewhere else.
// Pure functions: the phone supplies the records, the clock and the unit.
import { MUSCLE_LABELS, EXERCISES } from '../programs/exercises.js';
import { getProgramTemplate } from '../programs/catalog.js';
import { allWeeks, generatePlan } from '../programs/generate.js';
import { loadIncrement } from '../programs/progression.js';
import { phaseIndexAt } from './rebound.js';

const DAY = 86400000;
const WEEK = 7 * DAY;
const LB_PER_KG = 2.20462;

// COACH DECISION: every number below is a default the coach can change. Arrays have one value per week (week 1 first).
export const GUIDE_CONFIG = {
  weeks: 12,
  /**
   * Weekly hard sets as a share of your full offseason volume. The reverse diet follows the rule "cut volume 30 to 40%
   * but keep the intensity" and builds back; straight to maintenance starts nearly full, because you are fuelled again.
   */
  volume: {
    reverse: [0.6, 0.6, 0.7, 0.75, 0.8, 0.85, 0.88, 0.91, 0.94, 0.97, 1, 1],
    maintenance: [0.8, 0.85, 0.9, 0.95, 1, 1, 1, 1, 1, 1, 1, 1],
  },
  /** Reps left in the tank on working sets, by phase (the four phases of the calorie plan). */
  rir: { reverse: [3, 2, 2, 1], maintenance: [2, 2, 1, 1] },
  /** Strength at the end of each week as a share of your best before you started (estimated one-rep max). */
  strength: {
    reverse: [1, 1, 1.01, 1.02, 1.03, 1.04, 1.05, 1.06, 1.07, 1.08, 1.09, 1.1],
    maintenance: [1, 1.02, 1.04, 1.06, 1.07, 1.08, 1.09, 1.1, 1.11, 1.12, 1.12, 1.12],
  },
  /**
   * Bodyweight at the end of each week, as a share of the climb from stage weight to the plan's target weight. The
   * maintenance approach reaches the target in 4 weeks, then adds `afterWeeklyPct` of stage weight a week (0.3 to 0.5 lb).
   */
  weight: {
    reverse: { fractions: [0.18, 0.3, 0.38, 0.46, 0.54, 0.62, 0.7, 0.77, 0.84, 0.9, 0.95, 1], afterWeeklyPct: 0 },
    maintenance: { fractions: [0.45, 0.75, 0.92, 1], afterWeeklyPct: 0.0025 },
  },
  /** The band around the expected weight: the larger of this many pounds and this share of stage weight. */
  band: { minLb: 1.5, pct: 0.01 },
  /** Estimated body fat: stage body fat by sex, and how much of the weight gained is fat. */
  bodyFat: { stage: { male: 6, female: 12 }, fatShare: { reverse: 0.25, maintenance: 0.35 } },
  /** Weeks that ask for a physique check-in. */
  checkInWeeks: [4, 8, 12],
  lifts: {
    /** Logged workouts this far before you start (or today) set your starting strength. */
    windowDays: 56,
    max: 4,
    /** An estimated one-rep max from more reps than this is too loose to trust. */
    maxReps: 12,
    /** Working sets of a lift in one session at full volume. */
    setsAtFull: 3,
    minSets: 2,
    repsRange: [5, 12],
  },
  /** A program that is a show-prep plan can't tell us your offseason volume; this one stands in for it. */
  offseasonProgram: 'the_ascent',
};

const round1 = (n) => Math.round(n * 10) / 10;
const pick = (arr, i) => arr[Math.max(0, Math.min(arr.length - 1, i))];

// ── Volume: your own program, as an offseason block ───────────────────────────

/**
 * Your offseason weekly sets for each muscle, from your own program. A show-prep program is swapped for a physique one,
 * and the plan is built for a bulking phase, so the volume is what you would do with food behind you.
 * @param {object} options the same options the phone gives generatePlan (programId, level, equipment, ...)
 * @returns {null | { byMuscle: Record<string, number>, total: number, sessions: number }}
 */
export function offseasonVolume(options) {
  try {
    const t = getProgramTemplate(options.programId);
    const programId = !t || t.style === 'showprep' ? GUIDE_CONFIG.offseasonProgram : options.programId;
    const plan = generatePlan({ ...options, programId, phase: 'bulk' });
    const builds = allWeeks(plan).filter((w) => w.type === 'build');
    const byMuscle = {};
    for (const w of builds) for (const [m, n] of Object.entries(w.targets)) byMuscle[m] = (byMuscle[m] ?? 0) + n / builds.length;
    for (const m of Object.keys(byMuscle)) byMuscle[m] = Math.max(1, Math.round(byMuscle[m]));
    const total = Object.values(byMuscle).reduce((a, n) => a + n, 0);
    return total > 0 ? { byMuscle, total, sessions: plan.daysPerWeek } : null;
  } catch {
    return null;
  }
}

// ── Strength: your own logged lifts ──────────────────────────────────────────

const isWorking = (s, maxReps) => s && s.type !== 'WRM' && s.kind !== 'warmup' && s.techniqueStandard !== false && Number(s.reps) > 0 && Number(s.reps) <= maxReps && Number(s.weightKg) > 0;
/** Epley, without rounding: the same formula the logger uses. */
const epley = (kg, reps) => kg * (1 + reps / 30);
const bestOf = (sets, maxReps) => sets.filter((s) => isWorking(s, maxReps)).reduce((best, s) => Math.max(best, epley(Number(s.weightKg), Number(s.reps))), 0);

/**
 * The compound lifts you do most, with your best estimated one-rep max in the weeks before `before` (when you start, or
 * today). Only the phone's own workout records are used, and only lifts in the exercise catalogue.
 * @param {{ ts: number, exercises: { exerciseId: string, sets: object[] }[] }[]} records
 * @param {number} before
 * @returns {{ exerciseId: string, name: string, equipment: string, e1rmKg: number, sessions: number }[]}
 */
export function liftBaselines(records, before) {
  const L = GUIDE_CONFIG.lifts;
  const from = before - L.windowDays * DAY;
  const by = new Map();
  for (const r of records || []) {
    if (!(r.ts >= from && r.ts < before)) continue;
    for (const ex of r.exercises || []) {
      const cat = EXERCISES[ex.exerciseId];
      if (!cat || !cat.isCompound) continue;
      const best = bestOf(ex.sets || [], L.maxReps);
      if (!best) continue;
      const cur = by.get(ex.exerciseId) ?? { exerciseId: ex.exerciseId, name: cat.name, equipment: cat.equipment, e1rmKg: 0, sessions: 0 };
      cur.e1rmKg = Math.max(cur.e1rmKg, best);
      cur.sessions += 1;
      by.set(ex.exerciseId, cur);
    }
  }
  return [...by.values()].sort((a, b) => b.sessions - a.sessions || b.e1rmKg - a.e1rmKg).slice(0, L.max);
}

/** Your best estimated one-rep max for each lift since `since` (the rebound's start), in kilograms. Lifts not done yet are missing. */
export function liftsSince(records, ids, since) {
  const out = {};
  for (const r of records || []) {
    if (!(r.ts >= since)) continue;
    for (const ex of r.exercises || []) {
      if (!ids.includes(ex.exerciseId)) continue;
      const best = bestOf(ex.sets || [], GUIDE_CONFIG.lifts.maxReps);
      if (best) out[ex.exerciseId] = Math.max(out[ex.exerciseId] ?? 0, best);
    }
  }
  return out;
}

// ── Body: the weight band ────────────────────────────────────────────────────

/** Pounds above stage weight at the end of week `w` (1 is the first week); 0 before you start. */
function gainAtEnd(mode, protocol, w) {
  if (w <= 0) return 0;
  const cfg = GUIDE_CONFIG.weight[mode] ?? GUIDE_CONFIG.weight.reverse;
  const climb = protocol.target - protocol.stageWeight;
  const last = cfg.fractions.length;
  const g = w <= last ? climb * cfg.fractions[w - 1] : climb + protocol.stageWeight * cfg.afterWeeklyPct * (w - last);
  return Math.min(g, protocol.ceiling - protocol.stageWeight);
}

const bandHalf = (stage) => Math.max(GUIDE_CONFIG.band.minLb, stage * GUIDE_CONFIG.band.pct);

function bodyFatAt(mode, sex, stage, gain) {
  const B = GUIDE_CONFIG.bodyFat;
  const start = B.stage[sex === 'female' ? 'female' : 'male'];
  const fat = stage * (start / 100) + gain * (B.fatShare[mode] ?? B.fatShare.reverse);
  return (fat / (stage + gain)) * 100;
}

// ── Words (fresh copy; the phase names come from the calorie plan) ───────────

const NOTES = {
  reverse: [
    {
      training: 'Keep the weight on the bar and cut the sets. Heavy work on the big lifts, a few reps left in the tank, and leave when the numbers are done.',
      strength: 'Match your best, don’t chase it. Strength comes back before the food does, so a few lifts may even feel better than in prep.',
      body: 'You will look flatter than you expect for a week or two while the muscles refill. The scale jumps first: that is water and glycogen, not fat.',
    },
    {
      training: 'Add sets back every week, beginning with the muscles you most want to bring up. Keep the effort controlled.',
      strength: 'Your weights should climb each week now. Small steps on the big lifts beat big jumps.',
      body: 'Muscles look fuller and the pump comes back. Waist and hips should stay close to where they were. If your waist grows faster than your weight, hold your calories for a week.',
    },
    {
      training: 'Full volume is back. This is where the muscle is built, so take the last set of each lift close to failure and sleep like it matters.',
      strength: 'Expect new rep records on most lifts. If a lift stalls two weeks in a row, add a set before you add weight.',
      body: 'Fuller shoulders, back and legs, with the waist still tidy. Your weight should keep creeping up by half a pound to a pound a week.',
    },
    {
      training: 'You are past the rebound. Follow your normal program at its usual volume.',
      strength: 'Keep adding load or reps as your program asks.',
      body: 'Stay under your ceiling weight and keep weighing in. The guide stops here.',
    },
  ],
  maintenance: [
    {
      training: 'You are fuelled again, so train hard from day one. Keep the first week a touch lighter than normal while your body settles.',
      strength: 'Your lifts should come back fast. Start close to your best and don’t test a max yet.',
      body: 'Expect 2 to 5 lb in the first few days. That is glycogen and water, not fat. You will look fuller by the end of the week.',
    },
    {
      training: 'Volume builds to full by week 5. Add a set or two to each muscle every week.',
      strength: 'Most lifts go up every week now. Move up when you hit the top of the rep range on every set.',
      body: 'Your weight should be flat for a few weeks at the target. If your 7-day average keeps rising faster than the band, trim a little carbohydrate.',
    },
    {
      training: 'Full volume, hard effort. Push the last set of each lift close to failure.',
      strength: 'This is the strongest stretch of the rebound. Aim for new rep records.',
      body: 'A slow, steady gain of about half a pound a week is the goal. That is where new muscle shows up.',
    },
    {
      training: 'You are past the rebound. Follow your normal program at its usual volume.',
      strength: 'Keep adding load or reps as your program asks.',
      body: 'Stay under your ceiling weight and keep weighing in. The guide stops here.',
    },
  ],
};

const LESSON = {
  ahead: 'You are gaining faster than the guide. Hold this week’s calories where they are, or trim 100 to 150 kcal of carbohydrate, until your 7-day average slows.',
  behind: 'You are gaining slower than the guide. Add about 100 kcal, mostly carbohydrate, and check your 7-day average again in a week.',
  on: 'You are right on the guide. Keep going.',
};

// ── The guide ────────────────────────────────────────────────────────────────

/**
 * Week by week for the first twelve weeks: sets, effort, target weights, strength, bodyweight and body fat.
 * @param {{ mode: 'reverse'|'maintenance', protocol: object, sex?: string, volume?: ReturnType<typeof offseasonVolume>,
 *           lifts?: ReturnType<typeof liftBaselines>, unit?: 'kg'|'lbs' }} a
 */
export function reboundGuide({ mode, protocol, sex = 'male', volume = null, lifts = [], unit = 'lbs' }) {
  const m = GUIDE_CONFIG.volume[mode] ? mode : 'reverse';
  const half = bandHalf(protocol.stageWeight);
  const weeks = Array.from({ length: GUIDE_CONFIG.weeks }, (_, i) => {
    const week = i + 1;
    const phaseIndex = phaseIndexAt(m, i);
    const fraction = pick(GUIDE_CONFIG.volume[m], i);
    const rir = pick(GUIDE_CONFIG.rir[m], phaseIndex);
    const strengthPct = pick(GUIDE_CONFIG.strength[m], i);

    const muscles = volume
      ? Object.entries(volume.byMuscle)
          .map(([muscle, base]) => ({ muscle, label: MUSCLE_LABELS[muscle] ?? muscle, sets: Math.max(1, Math.round(base * fraction)) }))
          .sort((a, b) => b.sets - a.sets || a.label.localeCompare(b.label))
      : [];
    const total = muscles.reduce((a, x) => a + x.sets, 0);

    const L = GUIDE_CONFIG.lifts;
    const lifted = lifts.map((l) => {
      const cat = EXERCISES[l.exerciseId];
      const [lo, hi] = cat?.repRange ?? [6, 10];
      const reps = Math.max(L.repsRange[0], Math.min(L.repsRange[1], Math.round((lo + hi) / 2)));
      const targetKg = l.e1rmKg * strengthPct;
      const loadKg = targetKg / (1 + (reps + rir) / 30);
      const inc = loadIncrement(l.equipment, unit, 'bulk');
      const raw = unit === 'kg' ? loadKg : loadKg * LB_PER_KG;
      const load = Math.max(inc, Math.round(raw / inc) * inc);
      return { exerciseId: l.exerciseId, name: l.name, equipment: l.equipment, sets: Math.max(L.minSets, Math.round(L.setsAtFull * fraction)), reps, load, unit, e1rmKg: Math.round(targetKg * 10) / 10 };
    });

    const startGain = gainAtEnd(m, protocol, week - 1);
    const endGain = gainAtEnd(m, protocol, week);
    const endLb = protocol.stageWeight + endGain;
    const fat = bodyFatAt(m, sex, protocol.stageWeight, endGain);
    const notes = NOTES[m][phaseIndex];
    return {
      week,
      phaseIndex,
      phase: protocol.phases[phaseIndex],
      volume: { fraction, total, sessions: volume?.sessions ?? 0, perSession: volume ? Math.round((total / volume.sessions) * 10) / 10 : 0, muscles },
      rir,
      strength: { pct: strengthPct, lifts: lifted },
      body: {
        startLb: round1(protocol.stageWeight + startGain),
        endLb: round1(endLb),
        lo: round1(endLb - half),
        hi: round1(Math.min(endLb + half, protocol.ceiling)),
        fatLo: Math.max(1, Math.round(fat - 0.5)),
        fatHi: Math.round(fat + 1),
        ceilingLb: protocol.ceiling,
      },
      notes: { training: notes.training, strength: notes.strength, body: notes.body },
      checkIn: GUIDE_CONFIG.checkInWeeks.includes(week),
    };
  });
  return { mode: m, weeks, hasVolume: !!volume, hasLifts: lifts.length > 0 };
}

/** The guide's week for a running protocol, and whether the twelve weeks are over. */
export const guideWeekAt = (weekIndex) => ({ index: Math.min(Math.max(0, weekIndex), GUIDE_CONFIG.weeks - 1), over: weekIndex >= GUIDE_CONFIG.weeks });

/**
 * Where your 7-day average sits against the guide, part-way through this week.
 * @param {ReturnType<typeof reboundGuide>} guide
 * @param {{ weekIndex: number, elapsedMs: number, avgLb: number }} now `elapsedMs` is the time since the week began
 * @returns {null | { state: 'ahead'|'on'|'behind', expectedLb: number, lo: number, hi: number, diffLb: number, text: string }}
 */
export function trackWeight(guide, { weekIndex, elapsedMs, avgLb }) {
  const w = guide.weeks[Math.min(weekIndex, guide.weeks.length - 1)];
  if (!w || !Number.isFinite(avgLb)) return null;
  const frac = weekIndex >= guide.weeks.length ? 1 : Math.max(0, Math.min(1, elapsedMs / WEEK));
  const expected = w.body.startLb + (w.body.endLb - w.body.startLb) * frac;
  const half = (w.body.hi - w.body.lo) / 2 || GUIDE_CONFIG.band.minLb;
  const diff = avgLb - expected;
  const state = diff > half ? 'ahead' : diff < -half ? 'behind' : 'on';
  return { state, expectedLb: round1(expected), lo: round1(expected - half), hi: round1(Math.min(expected + half, w.body.ceilingLb)), diffLb: round1(diff), text: LESSON[state] };
}

/** How a lift is going against the guide: your best since you started, as a share of the starting best. */
export function liftProgress(baselines, since) {
  return baselines.map((b) => ({ exerciseId: b.exerciseId, pct: since[b.exerciseId] ? Math.round((since[b.exerciseId] / b.e1rmKg) * 100) : null }));
}
