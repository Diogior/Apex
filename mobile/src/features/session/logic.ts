// Live workout session: pure state transitions and workout maths (unit-tested).
// Progression, PRs and warm-ups come from the shared training logic
// (src/domain/programs, docs/APEX_TRAINING_SPEC.md §4 and §8).
// Weights are typed in the user's unit and stored in history as kg.
import {
  TRAINING_CONFIG,
  defaultEntry,
  getExercise,
  e1rm,
  e1rmRir,
  findPRs as domainPRs,
  rirTrusted,
  calibrationVerdict,
  markWarm,
  nextTarget,
  warmupSets,
  type FeedbackEntry,
  type NextTarget,
  type PrescribedExercise,
  type PrescribedSet,
  type Reps,
  type CustomEntry,
  type Series,
  type SetType,
  type TrainingDay,
  type TrainingPhase,
} from '@/domain';

export { e1rm };

export type Unit = 'kg' | 'lbs';
export type Field = 'reps' | 'weight';
export type SetLog = {
  reps: string;
  weight: string;
  done: boolean;
  /** A warm-up the user chose not to do. */
  skipped?: boolean;
  /** Reps left in reserve, pre-filled with the prescription when the set is logged. */
  rir?: number;
  /** The user tapped an RIR chip (rather than leaving the pre-filled target). */
  rirRated?: boolean;
  /** Lengthened partial reps done after the full reps. */
  partials?: number;
  /** Calibration set: reps done past where the user would normally have stopped. */
  beyond?: number;
};
/** "Still sore from last time?": not at all, a bit, yes. */
export type Soreness = 0 | 1 | 2;
/** How the warm-ups felt today. */
export type Readiness = 'easy' | 'normal' | 'heavy';
/** The second exercise of a superset row nested under a set. */
export type Partner = { exerciseId: string; name: string; primary: string; equipmentType?: string };
export type SessionSet = PrescribedSet & {
  log: SetLog;
  /** Added during the session (not in the workout's plan); can be removed until logged. */
  added?: boolean;
  /** Superset rows: the exercise this row is for. */
  partner?: Partner;
  /** A calibration set (G1): taken to failure to check the user's RIR guess at `target`. */
  calibrate?: { target: number };
};
/** What the logger shows on a set's badge, and the types that can be added on the fly. */
export type SetLabel = 'WRM' | 'WRK' | 'SS' | 'DS' | 'RP' | 'BO';
export type SessionExercise = {
  /** Stable id; slots change when series are rearranged. */
  uid: string;
  slot: string;
  exerciseId: string;
  name: string;
  primary: string;
  role: PrescribedExercise['role'];
  tempo: string;
  /** Spec equipment type (barbell, dumbbell, machine…), for load increments. */
  equipmentType?: string;
  cues?: string[];
  interSetStretchSec?: number;
  sets: SessionSet[];
  note: string;
  /** Post-exercise rating (§8.4). */
  feedback?: FeedbackEntry;
  swappedFrom?: string;
  /** The rest of its sets were dropped today after a set fell well short. */
  dropped?: boolean;
};
export type SessionSeries = { label: string; kind: Series['kind']; exercises: SessionExercise[] };
export type SetRef = { uid: string; set: number };
export type Rest = { after: SetRef; endsAt: number; total: number };
export type SessionSource = { kind: 'plan'; programId: string; week: number; day: number } | { kind: 'od'; id: string } | { kind: 'cw'; id: string };
export type Session = {
  /** Route id of the workout (`plan-W-D` or `od-ID`), used to resume it. */
  id: string;
  title: string;
  context: string;
  source: SessionSource;
  startedAt: number;
  pausedAt: number | null;
  pausedMs: number;
  series: SessionSeries[];
  cursor: SetRef | null;
  rest: Rest | null;
  /** Rest left when the session was paused, in ms. */
  restPausedLeft: number | null;
  /** Training phase, for progression (cut caps load jumps). */
  phase?: TrainingPhase;
  /** The once-per-session general warm-up (§4.1) and whether it's ticked. */
  generalWarmup?: string;
  warmupDone?: boolean;
  /** The logged set whose RIR chips are open. */
  rating?: SetRef | null;
  /** Muscles to ask "still sore?" about at the start (trained recently). */
  soreAsk?: string[];
  soreness?: Record<string, Soreness>;
  /** The soreness card was answered or skipped. */
  soreDone?: boolean;
  readiness?: Readiness;
  /** The user took the lighter version after heavy warm-ups. */
  lighter?: boolean;
  /** A set that fell well short: offer to drop the rest of that exercise today (G4, Henselmans). */
  dropOffer?: SetRef | null;
};

export type HistorySet = {
  type: SetType;
  kind?: string;
  reps: number;
  weightKg: number;
  techniqueStandard?: boolean;
  /** Reps in reserve; `rirRated` when the user picked it rather than keeping the target. */
  rir?: number;
  rirRated?: boolean;
  /** The RIR the set was prescribed, so later rules compare against the right target. */
  rirTarget?: number;
  partialReps?: number;
  /** Calibration result: aimed for `target` reps left, had `beyond`. */
  calibration?: { target: number; beyond: number };
};
export type HistoryExercise = {
  exerciseId: string;
  /** Superset partner rows: the exercise they were nested under. */
  pairedWith?: string;
  name: string;
  primary: string;
  role: SessionExercise['role'];
  equipmentType?: string;
  sets: HistorySet[];
  note?: string;
  feedback?: FeedbackEntry;
};
export type WorkoutRecord = {
  id: string;
  ref: string;
  ts: number;
  title: string;
  context: string;
  durationSec: number;
  effort: number | null;
  exercises: HistoryExercise[];
  /** Start-of-session check-ins (roadmap T1, G5). */
  soreness?: Record<string, Soreness>;
  readiness?: Readiness;
  lighter?: boolean;
  /** Program and week this was a plan day of, for adaptive volume (roadmap T3). */
  plan?: { programId: string; week: number; day: number };
};

const LB_PER_KG = 2.20462;

// ── Building and walking a session ───────────────────────────────────────────

export function createSession(
  day: TrainingDay,
  meta: { id: string; context: string; source: SessionSource; phase?: TrainingPhase },
  now: number,
  opts: { history?: WorkoutRecord[]; unit?: Unit } = {},
): Session {
  let n = 0;
  const series = day.series.map((s) => ({
    label: s.label,
    kind: s.kind,
    exercises: s.exercises.map((ex) => ({
      uid: `e${n++}`,
      slot: ex.slot,
      exerciseId: ex.exerciseId,
      name: ex.name,
      primary: ex.primary,
      role: ex.role,
      tempo: ex.tempo,
      equipmentType: ex.equipmentType ?? getExercise(ex.exerciseId)?.equipment,
      cues: ex.cues,
      interSetStretchSec: ex.interSetStretchSec,
      note: '',
      sets: ex.sets.map((set) => ({ ...set, log: { reps: '', weight: '', done: false } })),
    })),
  }));
  const calibrated = withCalibration(series, opts.history ?? [], now);
  const base: Session = {
    ...meta,
    title: day.title,
    startedAt: now,
    pausedAt: null,
    pausedMs: 0,
    series: calibrated,
    cursor: null,
    rest: null,
    restPausedLeft: null,
    generalWarmup: day.warmup?.text,
    warmupDone: false,
    soreAsk: sorenessMuscles(calibrated, opts.history ?? [], now),
  };
  const session = opts.history?.length ? realWarmups(base, opts.history, opts.unit ?? 'kg') : base;
  return { ...session, cursor: setOrder(session)[0] ?? null };
}

/**
 * With history, size each exercise's warm-ups from its real e1RM and today's target
 * load (§4.2) instead of the plan's estimate. Exercises with no history keep the plan's.
 */
export function realWarmups(s: Session, history: WorkoutRecord[], unit: Unit): Session {
  const warm = new Set<string>();
  const trusted = rirTrusted(history);
  const phase = s.phase ?? 'maintain';
  return {
    ...s,
    series: s.series.map((series) => ({
      ...series,
      exercises: series.exercises.map((ex) => {
        const cat = getExercise(ex.exerciseId);
        if (!cat) return ex;
        const last = exerciseHistory(history, ex.exerciseId, 1)[0];
        const work = ex.sets.filter((x) => x.type !== 'WRM');
        const target = last ? targetFor(ex, last.sets, unit, phase, null, trusted)?.load : undefined;
        const best = last ? fromKg(last.warmE1rmKg, unit) : 0;
        let sets = ex.sets;
        if (target && best) {
          const ramp = warmupSets(cat, { firstWorkingLoad: target, e1RM: best }, warm).map((w) => ({ ...w, log: { reps: '', weight: '', done: false } }));
          sets = [...ramp, ...work];
        }
        markWarm(cat, warm);
        return { ...ex, sets };
      }),
    })),
  };
}

/**
 * The order sets are performed in. Straight series run set by set; supersets and
 * trisets go round the exercises (B1 set 1, B2 set 1, B1 set 2…).
 */
export function setOrder(s: Session): SetRef[] {
  const out: SetRef[] = [];
  for (const series of s.series) {
    if (series.kind === 'straight') {
      for (const ex of series.exercises) ex.sets.forEach((_, i) => out.push({ uid: ex.uid, set: i }));
    } else {
      const rounds = Math.max(...series.exercises.map((e) => e.sets.length));
      for (let i = 0; i < rounds; i++) for (const ex of series.exercises) if (i < ex.sets.length) out.push({ uid: ex.uid, set: i });
    }
  }
  return out;
}

/** Rows in the order they appear on screen (series, exercise, set), skipped warm-ups left out. */
export function screenOrder(s: Session): SetRef[] {
  return s.series.flatMap((series) => series.exercises.flatMap((ex) => ex.sets.flatMap((set, i) => (set.log.skipped ? [] : [{ uid: ex.uid, set: i }]))));
}

/** The performing order without skipped warm-ups (keeping `keep`, usually the cursor). */
const liveOrder = (s: Session, keep: SetRef | null = null) => setOrder(s).filter((r) => !getSet(s, r)?.log.skipped || sameRef(r, keep));

export const sameRef = (a: SetRef | null | undefined, b: SetRef | null | undefined) => !!a && !!b && a.uid === b.uid && a.set === b.set;

export function findExercise(s: Session, uid: string): SessionExercise | undefined {
  for (const series of s.series) for (const ex of series.exercises) if (ex.uid === uid) return ex;
  return undefined;
}

export function getSet(s: Session, ref: SetRef): SessionSet | undefined {
  return findExercise(s, ref.uid)?.sets[ref.set];
}

export function totals(s: Session): { total: number; done: number } {
  let total = 0;
  let done = 0;
  // Skipped warm-ups leave the count, so skipping never lowers completion.
  for (const series of s.series) for (const ex of series.exercises) for (const set of ex.sets) {
    if (set.log.skipped) continue;
    total++;
    if (set.log.done) done++;
  }
  return { total, done };
}

/** 1-based position of the cursor in the performing order (for "Set X/Y"). */
export function cursorPosition(s: Session): number {
  const order = liveOrder(s);
  const i = order.findIndex((r) => sameRef(r, s.cursor));
  return i === -1 ? order.length : i + 1;
}

/** The next set still to do after `after`, wrapping round to any skipped earlier. */
export function nextOpen(s: Session, after: SetRef | null): SetRef | null {
  const order = setOrder(s);
  const start = after ? order.findIndex((r) => sameRef(r, after)) + 1 : 0;
  const open = (r: SetRef) => {
    const log = getSet(s, r)?.log;
    return !!log && !log.done && !log.skipped;
  };
  return order.slice(start).find(open) ?? order.slice(0, start).find(open) ?? null;
}

function mapSet(s: Session, ref: SetRef, fn: (set: SessionSet) => SessionSet): Session {
  return mapExercise(s, ref.uid, (ex) => ({ ...ex, sets: ex.sets.map((set, i) => (i === ref.set ? fn(set) : set)) }));
}

function mapExercise(s: Session, uid: string, fn: (ex: SessionExercise) => SessionExercise): Session {
  return {
    ...s,
    series: s.series.map((series) => ({ ...series, exercises: series.exercises.map((ex) => (ex.uid === uid ? fn(ex) : ex)) })),
  };
}

// ── Logging ──────────────────────────────────────────────────────────────────

/** Reps recorded when a set is logged without typing: the bottom of the range, or the hold time. */
export function defaultReps(reps: Reps): string {
  if (reps === 'AMRAP') return '';
  if ('seconds' in reps) return String(reps.seconds);
  return String(reps.min);
}

/** AMRAP sets have no target, so the reps must be typed before logging. */
export const needsReps = (set: SessionSet) => set.reps === 'AMRAP' && !Number(set.log.reps);

export function setField(s: Session, ref: SetRef, field: Field, value: string): Session {
  return mapSet(s, ref, (set) => ({ ...set, log: { ...set.log, [field]: value } }));
}

/**
 * Log a set: fill blanks from the target (reps) and the suggestion (weight),
 * start the rest timer, and move on to the next open set.
 */
export function logSet(s: Session, ref: SetRef, now: number, opts: { autoRest?: boolean; suggestedWeight?: string | null } = {}): Session {
  const set = getSet(s, ref);
  if (!set || needsReps(set)) return s;
  let next = mapSet(s, ref, (x) => ({
    ...x,
    // Logging a skipped warm-up means it was done after all.
    log: {
      done: true,
      reps: x.log.reps || defaultReps(x.reps),
      weight: x.log.weight || opts.suggestedWeight || '',
      ...(rirOf(x) !== undefined && { rir: rirOf(x) }),
      ...((x.log.rirRated || x.calibrate) && { rirRated: true }),
      ...(x.log.partials !== undefined && { partials: x.log.partials }),
      ...(x.log.beyond !== undefined && { beyond: x.log.beyond }),
    },
  }));
  const restMs = (opts.autoRest ?? true) ? set.restSec * 1000 : 0;
  const rest = restMs > 0 ? { after: ref, endsAt: now + restMs, total: set.restSec } : null;
  next = { ...next, rest, restPausedLeft: rest && s.pausedAt ? restMs : null, rating: rateable(set) ? ref : null, dropOffer: fellShort(next, ref) ? ref : null };
  return { ...next, cursor: nextOpen(next, ref) };
}

export function unlogSet(s: Session, ref: SetRef): Session {
  const next = mapSet(s, ref, (x) => ({ ...x, log: { ...x.log, done: false } }));
  return {
    ...next,
    cursor: ref,
    rest: sameRef(s.rest?.after, ref) ? null : s.rest,
    restPausedLeft: sameRef(s.rest?.after, ref) ? null : s.restPausedLeft,
    rating: sameRef(s.rating, ref) ? null : s.rating,
  };
}

// ── Check-ins: reps in reserve, partials, soreness, readiness (roadmap T1) ───

/** Working sets get an RIR rating; warm-ups, drop sets, rest-pause and timed holds don't. */
export const rateable = (set: PrescribedSet) => set.type === 'WRK' && (set.reps === 'AMRAP' || !('seconds' in set.reps));

/** The RIR a set is logged with: what the user picked, else the prescription (rated sets only). */
const rirOf = (x: SessionSet) => x.log.rir ?? (rateable(x) ? x.rir : undefined);

/** "2", or "4+" for the last RIR choice. */
export function rirText(n: number): string {
  const top = TRAINING_CONFIG.checkIns.rirChoices.at(-1) ?? 4;
  return n >= top ? `${top}+` : String(n);
}

/** Lengthened-partial sets get a partial-reps counter. */
export const takesPartials = (set: { kind?: string }) => set.kind === 'lengthenedPartial';

/** Open (or close, with null) the RIR chips under a logged set. */
export const openRating = (s: Session, ref: SetRef | null): Session => ({ ...s, rating: ref });

/** Record the reps left in reserve on a logged set. Picking closes the chips unless the set also takes partials. */
export function setRir(s: Session, ref: SetRef, rir: number): Session {
  const next = mapSet(s, ref, (x) => ({ ...x, log: { ...x.log, rir, rirRated: true } }));
  const set = getSet(s, ref);
  return { ...next, rating: set && takesPartials(set) ? s.rating : null };
}

/** Calibration set: reps done past the usual stopping point. */
export function setBeyond(s: Session, ref: SetRef, n: number): Session {
  return mapSet(s, ref, (x) => ({ ...x, log: { ...x.log, beyond: Math.max(0, Math.min(20, Math.round(n))) } }));
}

/**
 * At most every couple of weeks, turn the last working set of one isolation lift (machine,
 * cable, dumbbell: safe to fail) into a calibration set taken to failure (G1, Helms: RIR
 * ratings improve by going to failure now and then). Skipped in low-effort weeks.
 */
export function withCalibration(series: SessionSeries[], history: WorkoutRecord[], now: number): SessionSeries[] {
  const C = TRAINING_CONFIG.progression.calibration;
  const since = now - C.everyDays * 86400000;
  if (history.some((r) => r.ts >= since && r.exercises.some((ex) => ex.sets.some((x) => x.calibration)))) return series;
  let pick: { uid: string; set: number } | null = null;
  for (const group of series) {
    if (group.kind !== 'straight') continue;
    for (const ex of group.exercises) {
      const cat = getExercise(ex.exerciseId);
      if (!cat || cat.isCompound || cat.noFailure || !C.equipment.includes(cat.equipment)) continue;
      const i = lastIndex(ex.sets, isOwnWork);
      const set = ex.sets[i];
      if (!set || (set.kind && set.kind !== 'working') || set.rir === undefined || set.rir < 1 || set.rir > C.maxTargetRir) continue;
      if (set.reps === 'AMRAP' || 'seconds' in set.reps) continue;
      pick = { uid: ex.uid, set: i };
    }
  }
  if (!pick) return series;
  const at = pick;
  return series.map((group) => ({
    ...group,
    exercises: group.exercises.map((ex) =>
      ex.uid !== at.uid ? ex : { ...ex, sets: ex.sets.map((x, i) => (i === at.set ? { ...x, calibrate: { target: x.rir ?? 2 }, rir: 0, note: 'Calibration: to failure' } : x)) },
    ),
  }));
}

export function setPartials(s: Session, ref: SetRef, n: number): Session {
  return mapSet(s, ref, (x) => ({ ...x, log: { ...x.log, partials: Math.max(0, Math.min(20, Math.round(n))) } }));
}

/**
 * Muscles worth asking "still sore?" about: today's main targets that were trained in a
 * finished workout within the look-back window (G5, Israetel's next-session check).
 */
export function sorenessMuscles(series: SessionSeries[], history: WorkoutRecord[], now: number): string[] {
  const today = [...new Set(series.flatMap((x) => x.exercises.filter((ex) => ex.sets.some((set) => set.type === 'WRK')).map((ex) => ex.primary)))];
  const since = now - TRAINING_CONFIG.checkIns.sorenessLookbackDays * 86400000;
  const recent = new Set(
    history.filter((r) => r.ts >= since && r.ts <= now).flatMap((r) => r.exercises.filter((ex) => ex.sets.some((x) => x.type !== 'WRM')).map((ex) => ex.primary)),
  );
  return today.filter((m) => recent.has(m));
}

/** Answer the soreness question for one muscle; the card closes once every muscle has an answer. */
export function setSoreness(s: Session, muscle: string, level: Soreness): Session {
  const soreness = { ...s.soreness, [muscle]: level };
  const all = (s.soreAsk ?? []).every((m) => soreness[m] !== undefined);
  return { ...s, soreness, soreDone: all || s.soreDone };
}

export const skipSoreness = (s: Session): Session => ({ ...s, soreDone: true });

/**
 * Where to ask "how did the warm-ups feel?": under the last warm-up of the first exercise
 * that has warm-ups, once they're all logged or skipped and at least one was done.
 */
export function readinessAt(s: Session): SetRef | null {
  if (s.readiness) return null;
  for (const series of s.series) {
    for (const ex of series.exercises) {
      const warm = ex.sets.map((x, i) => ({ x, i })).filter(({ x }) => x.type === 'WRM');
      if (!warm.length) continue;
      const finished = warm.every(({ x }) => x.log.done || x.log.skipped);
      if (!finished || !warm.some(({ x }) => x.log.done)) return null;
      const last = [...warm].reverse().find(({ x }) => !x.log.skipped);
      return last ? { uid: ex.uid, set: last.i } : null;
    }
  }
  return null;
}

export const setReadiness = (s: Session, readiness: Readiness): Session => ({ ...s, readiness });

/**
 * The lighter version of today after heavy warm-ups (Helms): drop one working set still to
 * do from each exercise that has two or more (keeping top sets and partial-rep sets), and add
 * one rep in reserve to the working sets still to do.
 */
export function lighten(s: Session): Session {
  const { dropSets, addRIR, maxRIR } = TRAINING_CONFIG.checkIns.lighter;
  const removed: Record<string, number[]> = {};
  const series = s.series.map((group) => ({
    ...group,
    exercises: group.exercises.map((ex) => {
      const drop: number[] = [];
      for (let k = 0; k < dropSets; k++) {
        const left = ex.sets.filter((x, j) => isOwnWork(x) && !drop.includes(j));
        if (left.length < 2) break;
        const i = lastIndex(ex.sets, (x) => {
          const j = ex.sets.indexOf(x);
          return isOwnWork(x) && !drop.includes(j) && !x.log.done && x.kind !== 'topSet' && !takesPartials(x) && !(ex.sets[j + 1] && isNested(ex.sets[j + 1]));
        });
        if (i === -1) break;
        drop.push(i);
      }
      removed[ex.uid] = drop;
      const sets = ex.sets
        .filter((_, j) => !drop.includes(j))
        // A rough day is no day for a set to failure: an open calibration set goes back to normal.
        .map((x) => (x.calibrate && !x.log.done ? { ...x, rir: x.calibrate.target, calibrate: undefined, note: undefined } : x))
        .map((x) => (x.type === 'WRK' && !x.log.done && x.rir !== undefined ? { ...x, rir: Math.min(maxRIR, Math.max(x.rir, x.rir + addRIR)) } : x));
      return { ...ex, sets };
    }),
  }));
  return withoutSets({ ...s, series, lighter: true }, s, removed);
}

/**
 * After sets were removed (`removed`: indexes per exercise in `before`), re-point the cursor,
 * rest timer, open chips and drop offer.
 */
function withoutSets(next: Session, before: Session, removed: Record<string, number[]>): Session {
  const remap = (r: SetRef | null | undefined): SetRef | null => {
    if (!r) return null;
    const gone = removed[r.uid] ?? [];
    if (gone.includes(r.set)) return null;
    return { uid: r.uid, set: r.set - gone.filter((j) => j < r.set).length };
  };
  const restRef = remap(before.rest?.after);
  return {
    ...next,
    cursor: remap(before.cursor) ?? nextOpen(next, null),
    rest: before.rest && restRef ? { ...before.rest, after: restRef } : null,
    restPausedLeft: before.rest && restRef ? before.restPausedLeft : null,
    rating: remap(before.rating),
    dropOffer: remap(before.dropOffer),
  };
}

/** Own working sets of an exercise still to do (not superset rows, nor sets with rows nested under them). */
function openWork(ex: SessionExercise): number[] {
  return ex.sets.map((x, j) => (isOwnWork(x) && !x.log.done && !(ex.sets[j + 1] && isNested(ex.sets[j + 1])) ? j : -1)).filter((j) => j >= 0);
}

/** A working set logged this many reps under the bottom of its range, with sets of the exercise still to do. */
function fellShort(s: Session, ref: SetRef): boolean {
  const set = getSet(s, ref);
  const ex = findExercise(s, ref.uid);
  if (!set || !ex || !isOwnWork(set) || set.reps === 'AMRAP' || !('min' in set.reps)) return false;
  const reps = Number(set.log.reps);
  return reps > 0 && reps <= set.reps.min - TRAINING_CONFIG.adapt.localDeloadRepsShort && openWork(ex).length > 0;
}

/** Drop the rest of an exercise's working sets today (local deload, G4). */
export function dropRest(s: Session, uid: string): Session {
  const ex = findExercise(s, uid);
  if (!ex) return s;
  const gone = openWork(ex);
  const next = mapExercise(s, uid, (e) => ({ ...e, sets: e.sets.filter((_, j) => !gone.includes(j)), dropped: true }));
  return { ...withoutSets(next, s, { [uid]: gone }), dropOffer: null };
}

export const dismissDrop = (s: Session): Session => ({ ...s, dropOffer: null });

/** Previous/next control: step through the performing order, logged or not. */
export function moveCursor(s: Session, delta: number): Session {
  const order = liveOrder(s, s.cursor);
  if (!order.length) return s;
  const i = Math.max(0, order.findIndex((r) => sameRef(r, s.cursor)));
  return { ...s, cursor: order[Math.min(order.length - 1, Math.max(0, i + delta))] };
}

export function setNote(s: Session, uid: string, note: string): Session {
  return mapExercise(s, uid, (ex) => ({ ...ex, note }));
}

/** Record how an exercise felt (§8.4). */
export function setFeedback(s: Session, uid: string, feedback: FeedbackEntry): Session {
  return mapExercise(s, uid, (ex) => ({ ...ex, feedback }));
}

/** True once every set of an exercise is logged (when the feedback prompt shows). */
export const exerciseDone = (ex: SessionExercise) => ex.sets.length > 0 && ex.sets.every((x) => x.log.done || x.type !== 'WRK');

// ── Timers ───────────────────────────────────────────────────────────────────

export function elapsedSec(s: Session, now: number): number {
  return Math.max(0, Math.floor(((s.pausedAt ?? now) - s.startedAt - s.pausedMs) / 1000));
}

export function restLeftSec(s: Session, now: number): number {
  if (!s.rest) return 0;
  const ms = s.restPausedLeft ?? s.rest.endsAt - now;
  return Math.max(0, Math.ceil(ms / 1000));
}

export function adjustRest(s: Session, deltaSec: number, now: number): Session {
  if (!s.rest) return s;
  const left = restLeftSec(s, now) + deltaSec;
  if (left <= 0) return { ...s, rest: null, restPausedLeft: null };
  return {
    ...s,
    rest: { ...s.rest, endsAt: now + left * 1000, total: Math.max(s.rest.total, left) },
    restPausedLeft: s.restPausedLeft === null ? null : left * 1000,
  };
}

export const skipRest = (s: Session): Session => ({ ...s, rest: null, restPausedLeft: null });

export function pause(s: Session, now: number): Session {
  if (s.pausedAt) return s;
  return { ...s, pausedAt: now, restPausedLeft: s.rest ? Math.max(0, s.rest.endsAt - now) : null };
}

export function resume(s: Session, now: number): Session {
  if (!s.pausedAt) return s;
  const rest = s.rest && s.restPausedLeft !== null ? { ...s.rest, endsAt: now + s.restPausedLeft } : s.rest;
  return { ...s, pausedAt: null, pausedMs: s.pausedMs + (now - s.pausedAt), rest, restPausedLeft: null };
}

// ── Editing the workout ──────────────────────────────────────────────────────

/** Replace one exercise. Logged sets stay; weights typed for the old exercise on open sets are cleared. */
export function swapExercise(s: Session, uid: string, ex: { id: string; name: string; primary: string; equipment?: string; cues?: string[] }): Session {
  return mapExercise(s, uid, (old) => ({
    ...old,
    exerciseId: ex.id,
    name: ex.name,
    primary: ex.primary,
    equipmentType: ex.equipment ?? old.equipmentType,
    cues: ex.cues ?? old.cues,
    feedback: undefined,
    swappedFrom: old.swappedFrom ?? old.exerciseId,
    sets: old.sets.map((set) => (set.log.done ? set : { ...set, log: { ...set.log, weight: '' } })),
  }));
}

/** Put the series in a new order (`order` lists old indexes) and reletter them A, B, C… */
export function reorderSeries(s: Session, order: number[]): Session {
  const series = order.map((from, i) => {
    const old = s.series[from];
    const label = String.fromCharCode(65 + i);
    return {
      ...old,
      label,
      exercises: old.exercises.map((ex, k) => ({ ...ex, slot: old.exercises.length === 1 ? label : `${label}${k + 1}` })),
    };
  });
  return { ...s, series };
}

// ── Changing sets on the fly ─────────────────────────────────────────────────

/** The badge a set shows: warm-up, working, superset, drop set, rest-pause (incl. myo-reps), back-off. */
export function setLabel(set: { type?: SetType | string; kind?: string }): SetLabel {
  if (set.type === 'WRM' || set.kind === 'warmup') return 'WRM';
  if (set.kind === 'superset') return 'SS';
  if (set.type === 'DRP' || set.kind === 'dropSet') return 'DS';
  if (set.type === 'RPS' || set.kind === 'restPause' || set.kind === 'myoRep') return 'RP';
  if (set.kind === 'backOff') return 'BO';
  return 'WRK';
}

const isWarm = (x: SessionSet) => x.type === 'WRM';
const isNested = (x: SessionSet) => x.kind === 'superset';
const isOwnWork = (x: SessionSet) => x.type === 'WRK' && !isNested(x);

function lastIndex<T>(xs: T[], pred: (x: T) => boolean): number {
  for (let i = xs.length - 1; i >= 0; i--) if (pred(xs[i])) return i;
  return -1;
}

/** Just after set `i` and any superset rows nested under it. */
function afterNested(sets: SessionSet[], i: number): number {
  let j = i + 1;
  while (j < sets.length && isNested(sets[j])) j++;
  return j;
}

/**
 * Where a new set goes: warm-ups after the last warm-up, working and back-off sets after the
 * last working set, and supersets, drop sets and rest-pause under the last set logged, after
 * any already queued there (before anything is logged: under the first working set / at the end).
 */
export function insertIndex(ex: SessionExercise, label: SetLabel): number {
  const sets = ex.sets;
  if (label === 'WRM') return lastIndex(sets, isWarm) + 1;
  if (label === 'WRK' || label === 'BO') {
    const last = lastIndex(sets, isOwnWork);
    return last === -1 ? sets.length : afterNested(sets, last);
  }
  const logged = lastIndex(sets, (x) => x.log.done && !isWarm(x) && !isNested(x));
  if (logged !== -1) {
    // Also past sets already added after it and not yet done, so added sets queue up in order.
    let j = afterNested(sets, logged);
    while (j < sets.length && sets[j].added && !sets[j].log.done && !isOwnWork(sets[j])) j++;
    return j;
  }
  if (label === 'SS') {
    const first = sets.findIndex(isOwnWork);
    if (first !== -1) return afterNested(sets, first);
  }
  return sets.length;
}

/** A partner exercise for a superset row, from the catalogue (built-in or custom). */
export function partnerFor(exerciseId: string): Partner | null {
  const cat = getExercise(exerciseId);
  return cat ? { exerciseId: cat.id, name: cat.name, primary: cat.primary[0], equipmentType: cat.equipment } : null;
}

/** The prescription for a set added mid-session, copied from the sets around it. */
export function newSet(ex: SessionExercise, label: SetLabel, at: number, partner?: Partner): SessionSet {
  const sets = ex.sets;
  const work = sets[lastIndex(sets, isOwnWork)];
  const warm = sets[lastIndex(sets, isWarm)];
  const above = sets[at - 1];
  const rest = above && !isWarm(above) ? above.restSec : work?.restSec ?? 90;
  const base = { log: { reps: '', weight: '', done: false }, added: true };
  switch (label) {
    case 'WRM':
      // A step heavier than the warm-up before it.
      return { ...base, type: 'WRM', kind: 'warmup', reps: warm?.reps ?? { min: 5, max: 5 }, loadPct: warm ? Math.min(0.9, (warm.loadPct ?? 0.5) + 0.1) : 0.5, restSec: warm?.restSec ?? 60, countsTowardVolume: false };
    case 'WRK':
      return { ...base, type: 'WRK', kind: 'working', reps: work?.reps ?? defaultEntry(ex.exerciseId).reps, rir: work?.rir, restSec: work?.restSec ?? 120, countsTowardVolume: true };
    case 'BO':
      return { ...base, type: 'WRK', kind: 'backOff', reps: work?.reps ?? defaultEntry(ex.exerciseId).reps, rir: work?.rir, loadPct: TRAINING_CONFIG.effort.backOffLoadPct, restSec: work?.restSec ?? 120, note: 'Back-off', countsTowardVolume: true };
    case 'DS':
      return { ...base, type: 'DRP', kind: 'dropSet', reps: 'AMRAP', rir: 0, loadPct: 1 - TRAINING_CONFIG.techniques.dropSet.loadDrop, restSec: rest, note: 'Drop the weight, then to failure', countsTowardVolume: false };
    case 'RP':
      return { ...base, type: 'RPS', kind: 'restPause', reps: 'AMRAP', rir: 0, restSec: rest, note: 'Same weight after a short pause, to failure', countsTowardVolume: false };
    case 'SS': {
      const range = partner ? getExercise(partner.exerciseId)?.repRange : undefined;
      const reps = range ? { min: range[0], max: range[1] } : work?.reps ?? { min: 10, max: 15 };
      return { ...base, type: 'WRK', kind: 'superset', reps, rir: above?.rir ?? work?.rir, restSec: rest, partner, countsTowardVolume: true };
    }
  }
}

/** The superset partner already used on this exercise, if any (new SS rows default to it). */
export const currentPartner = (ex: SessionExercise): Partner | null => [...ex.sets].reverse().find((x) => x.partner)?.partner ?? null;

/**
 * Add a set to an exercise mid-session. Rows after it move down, so the cursor and the rest
 * timer are re-pointed; the cursor then lands on the new set, ready to log.
 */
export function addSet(s: Session, uid: string, label: SetLabel, partner?: Partner): Session {
  const ex = findExercise(s, uid);
  if (!ex || (label === 'SS' && !partner)) return s;
  const at = insertIndex(ex, label);
  const set = newSet(ex, label, at, partner);
  const next = mapExercise(s, uid, (e) => ({ ...e, sets: [...e.sets.slice(0, at), set, ...e.sets.slice(at)] }));
  const shift = (r: SetRef) => (r.uid === uid && r.set >= at ? { ...r, set: r.set + 1 } : r);
  return { ...next, cursor: { uid, set: at }, rest: s.rest ? { ...s.rest, after: shift(s.rest.after) } : null };
}

/** Remove a set added this session that hasn't been logged. Planned sets stay (warm-ups can be skipped). */
export function removeSet(s: Session, ref: SetRef): Session {
  const set = getSet(s, ref);
  if (!set?.added || set.log.done) return s;
  const next = mapExercise(s, ref.uid, (e) => ({ ...e, sets: e.sets.filter((_, i) => i !== ref.set) }));
  const shift = (r: SetRef) => (r.uid === ref.uid && r.set > ref.set ? { ...r, set: r.set - 1 } : r);
  const restGone = sameRef(s.rest?.after, ref);
  const rest = restGone || !s.rest ? null : { ...s.rest, after: shift(s.rest.after) };
  const out = { ...next, rest, restPausedLeft: restGone ? null : s.restPausedLeft };
  if (!sameRef(s.cursor, ref)) return { ...out, cursor: s.cursor ? shift(s.cursor) : null };
  return { ...out, cursor: nextOpen(out, ref.set > 0 ? { uid: ref.uid, set: ref.set - 1 } : null) };
}

/** Skip a warm-up set, or bring a skipped one back. Skipped sets aren't saved and don't count against completion. */
export function toggleSkip(s: Session, ref: SetRef): Session {
  const set = getSet(s, ref);
  if (!set || set.type !== 'WRM' || set.log.done) return s;
  const skipped = !set.log.skipped;
  const next = mapSet(s, ref, (x) => ({ ...x, log: { ...x.log, skipped } }));
  if (skipped && sameRef(s.cursor, ref)) return { ...next, cursor: nextOpen(next, ref) };
  return next;
}

/** True once the session differs from the workout it started from (sets added or skipped, exercises swapped). */
export function isModified(s: Session): boolean {
  return s.series.some((series) => series.exercises.some((ex) => !!ex.swappedFrom || ex.sets.some((x) => x.added || x.log.skipped)));
}

/** A custom-workout entry's reps from a run of sets: the first set with a range or hold, else the exercise's default. */
function entryReps(exerciseId: string, sets: SessionSet[]): CustomEntry['reps'] {
  const r = sets.find((x) => x.reps !== 'AMRAP')?.reps;
  return r && r !== 'AMRAP' ? r : defaultEntry(exerciseId).reps;
}

/**
 * Today's version of the workout as a custom workout: each exercise keeps its sets (skipped
 * warm-ups and warm-ups themselves left out; they're rebuilt each session), and a superset
 * partner joins its exercise's series (up to three per series, as the builder allows).
 */
export function toCustomWorkout(s: Session): { title: string; series: { exercises: CustomEntry[] }[] } {
  const series: { exercises: CustomEntry[] }[] = [];
  for (const group of s.series) {
    const entries: CustomEntry[] = [];
    for (const ex of group.exercises) {
      const live = ex.sets.filter((x) => !x.log.skipped && !isWarm(x));
      const own = live.filter((x) => !x.partner);
      if (own.length) entries.push({ exerciseId: ex.exerciseId, sets: own.length, reps: entryReps(ex.exerciseId, own) });
      const partners = new Map<string, SessionSet[]>();
      for (const x of live) if (x.partner) partners.set(x.partner.exerciseId, [...(partners.get(x.partner.exerciseId) ?? []), x]);
      for (const [id, rows] of partners) entries.push({ exerciseId: id, sets: rows.length, reps: entryReps(id, rows) });
    }
    for (let i = 0; i < entries.length; i += 3) series.push({ exercises: entries.slice(i, i + 3) });
  }
  return { title: s.title, series };
}

// ── Units and loads ──────────────────────────────────────────────────────────

export const toKg = (w: number, unit: Unit) => (unit === 'kg' ? w : w / LB_PER_KG);
export const fromKg = (kg: number, unit: Unit) => (unit === 'kg' ? kg : kg * LB_PER_KG);

/** Nearest loadable weight: 2.5 kg or 5 lb steps. */
export function roundLoad(w: number, unit: Unit): number {
  const step = unit === 'kg' ? 2.5 : 5;
  return Math.max(step, Math.round(w / step) * step);
}

/** Display a weight without trailing zeros: 62.5, 60, 132.3. */
export function formatWeight(w: number): string {
  return String(Math.round(w * 10) / 10);
}

const working = (sets: HistorySet[]) => sets.filter((x) => x.type !== 'WRM' && x.weightKg > 0 && x.reps > 0);

/** Converted weights land on the nearest 0.5 so 60 kg doesn't show as 132.2772 lb. */
const half = (w: number) => Math.round(w * 2) / 2;

/** The rep range of an exercise's working sets, if it has one. */
export function workingRange(sets: PrescribedSet[]): { min: number; max: number } | null {
  const r = sets.find((x) => x.type === 'WRK')?.reps;
  return r && r !== 'AMRAP' && 'min' in r ? r : null;
}

/** History sets in the caller's unit, for the shared progression rules. */
const inUnit = (sets: HistorySet[], unit: Unit) =>
  sets.map((x) => ({ type: x.type, kind: x.kind, reps: x.reps, load: half(fromKg(x.weightKg, unit)), techniqueStandard: x.techniqueStandard, rir: x.rir, rirRated: x.rirRated, rirTarget: x.rirTarget }));

/**
 * Next-session target for an exercise from its logged sets (§8.1): double
 * progression at 8+ reps, fixed rep targets below that, a technique cue when stalled,
 * and smaller jumps in a cut.
 */
export function targetFor(
  ex: { sets: PrescribedSet[]; equipmentType?: string; exerciseId: string },
  sets: HistorySet[],
  unit: Unit,
  phase: TrainingPhase,
  previous: HistorySet[] | null = null,
  /** The user's RIR ratings are trusted (enough rated sessions): they steer the target. */
  trusted = false,
) {
  const range = workingRange(ex.sets);
  if (!range) return null;
  const equipment = ex.equipmentType ?? getExercise(ex.exerciseId)?.equipment ?? 'barbell';
  const targetRir = ex.sets.find((x) => x.type === 'WRK' && x.rir !== undefined)?.rir;
  return nextTarget({ repRange: [range.min, range.max], equipment, phase, unit, targetRir, rirTrusted: trusted }, inUnit(sets, unit), previous ? inUnit(previous, unit) : null);
}

// ── History ──────────────────────────────────────────────────────────────────

/** Most recent logged sets for an exercise, newest record first. */
export function exerciseHistory(history: WorkoutRecord[], exerciseId: string, limit = 5) {
  return [...history]
    .sort((a, b) => b.ts - a.ts)
    .map((r) => {
      const ex = r.exercises.find((e) => e.exerciseId === exerciseId);
      if (!ex || !ex.sets.length) return null;
      const best = Math.max(0, ...working(ex.sets).map((x) => e1rm(x.weightKg, x.reps)));
      // Warm-ups size from reps to failure (reps + rated RIR): closer to the real e1RM.
      const warmBest = Math.max(0, ...working(ex.sets).map((x) => e1rmRir(x.weightKg, x.reps, x.rirRated ? x.rir : undefined)));
      return { ts: r.ts, sets: ex.sets, bestE1rmKg: best, warmE1rmKg: warmBest, note: ex.note };
    })
    .filter((x): x is NonNullable<typeof x> => x !== null)
    .slice(0, limit);
}

/**
 * Weight to pre-fill a set from last time: the progression target for working
 * sets, and that load × the warm-up percentage (rounded to a loadable weight) for warm-ups.
 */
export function suggestWeight(ex: SessionExercise, setIndex: number, history: WorkoutRecord[], unit: Unit, phase: TrainingPhase = 'maintain'): string | null {
  const [last, prev] = exerciseHistory(history, ex.exerciseId, 2);
  if (!last) return null;
  const target = targetFor(ex, last.sets, unit, phase, prev?.sets ?? null, rirTrusted(history))?.load ?? null;
  const set = ex.sets[setIndex];
  if (!target || !set) return null;
  if (set.type === 'WRM') return formatWeight(roundLoad(target * (set.loadPct ?? 0.5), unit));
  return formatWeight(target);
}

/**
 * Weight to pre-fill a set. Superset rows use the partner's last top weight. Sets added today
 * follow the set just done (a drop set 30% lighter, a back-off at 75% of the working set);
 * everything else comes from last time (`suggestWeight`).
 */
export function suggestFor(ex: SessionExercise, setIndex: number, history: WorkoutRecord[], unit: Unit, phase: TrainingPhase = 'maintain'): string | null {
  const set = ex.sets[setIndex];
  if (!set) return null;
  if (set.partner) {
    const last = exerciseHistory(history, set.partner.exerciseId, 1)[0];
    const top = last ? Math.max(0, ...working(last.sets).map((x) => x.weightKg)) : 0;
    return top ? formatWeight(half(fromKg(top, unit))) : null;
  }
  const pct = set.loadPct ?? 1;
  if (set.added && !isWarm(set)) {
    // Back-offs scale from the heaviest set, not from an earlier back-off.
    const from = (x: SessionSet) => !x.partner && !isWarm(x) && (set.kind !== 'backOff' || x.kind !== 'backOff');
    for (let j = setIndex - 1; j >= 0; j--) {
      const x = ex.sets[j];
      const w = Number(x.log.weight);
      if (from(x) && w > 0) return formatWeight(pct < 1 ? roundLoad(w * pct, unit) : w);
    }
  }
  const planned = suggestWeight(ex, setIndex, history, unit, phase);
  if (planned && set.added && !isWarm(set) && pct < 1) return formatWeight(roundLoad(Number(planned) * pct, unit));
  return planned;
}

const toHistorySet = (x: SessionSet, unit: Unit): HistorySet => ({
  type: x.type,
  kind: x.kind,
  reps: Number(x.log.reps),
  weightKg: Math.round(toKg(Number(x.log.weight) || 0, unit) * 100) / 100,
  // COACH DECISION: every logged set meets the standard until the logger gets a toggle.
  techniqueStandard: true,
  ...(x.log.rir !== undefined && { rir: x.log.rir }),
  ...(x.log.rirRated && { rirRated: true }),
  ...(x.log.rir !== undefined && x.rir !== undefined && { rirTarget: x.rir }),
  ...(x.log.partials ? { partialReps: x.log.partials } : {}),
  ...(x.calibrate && x.log.beyond !== undefined && { calibration: { target: x.calibrate.target, beyond: x.log.beyond } }),
});

/**
 * The finished workout for history. Superset rows are saved under their own exercise (so their
 * volume goes to the partner's muscles), right after the exercise they were nested under; an
 * exercise that appears twice is merged into one entry.
 */
export function toRecord(s: Session, now: number, effort: number | null, unit: Unit): WorkoutRecord {
  const list: HistoryExercise[] = [];
  for (const series of s.series) {
    for (const ex of series.exercises) {
      const logged = ex.sets.filter((x) => x.log.done && Number(x.log.reps) > 0);
      list.push({
        exerciseId: ex.exerciseId,
        name: ex.name,
        primary: ex.primary,
        role: ex.role,
        equipmentType: ex.equipmentType,
        note: ex.note || undefined,
        feedback: ex.feedback,
        sets: logged.filter((x) => !x.partner).map((x) => toHistorySet(x, unit)),
      });
      const partners = new Map<string, { partner: Partner; sets: HistorySet[] }>();
      for (const x of logged) {
        if (!x.partner) continue;
        const entry = partners.get(x.partner.exerciseId) ?? { partner: x.partner, sets: [] };
        entry.sets.push(toHistorySet(x, unit));
        partners.set(x.partner.exerciseId, entry);
      }
      for (const { partner, sets } of partners.values()) {
        list.push({
          exerciseId: partner.exerciseId,
          name: partner.name,
          primary: partner.primary,
          role: getExercise(partner.exerciseId)?.isCompound ? 'compound' : 'isolation',
          equipmentType: partner.equipmentType,
          pairedWith: ex.exerciseId,
          sets,
        });
      }
    }
  }
  const exercises: HistoryExercise[] = [];
  for (const ex of list) {
    if (!ex.sets.length) continue;
    const have = exercises.find((e) => e.exerciseId === ex.exerciseId);
    if (have) have.sets = [...have.sets, ...ex.sets];
    else exercises.push(ex);
  }
  const soreness = s.soreness && Object.keys(s.soreness).length ? s.soreness : undefined;
  return {
    id: `w${now}`,
    ref: s.id,
    ts: now,
    title: s.title,
    context: s.context,
    durationSec: elapsedSec(s, now),
    effort,
    exercises,
    ...(soreness && { soreness }),
    ...(s.readiness && { readiness: s.readiness }),
    ...(s.lighter && { lighter: true }),
    ...(s.source.kind === 'plan' && { plan: { programId: s.source.programId, week: s.source.week, day: s.source.day } }),
  };
}

export type PR = { name: string; e1rmKg: number; previousKg: number; weightKg: number; reps: number };

/** Exercises where this workout beat every earlier e1RM (§8.3, shared rule). Loads in kg. */
export function findPRs(record: WorkoutRecord, prior: WorkoutRecord[]): PR[] {
  const asLoad = (r: WorkoutRecord) => r.exercises.map((ex) => ({ exerciseId: ex.exerciseId, name: ex.name, sets: ex.sets.map((x) => ({ ...x, load: x.weightKg })) }));
  return domainPRs(asLoad(record), prior.map((r) => ({ exercises: asLoad(r) }))).map((p) => ({ name: p.name, e1rmKg: p.e1rm, previousKg: p.previous, weightKg: p.load, reps: p.reps }));
}

export type NextUp = { name: string; text: string; reason: string; kind: NextTarget['kind'] };
export type Summary = { minutes: number; sets: number; volumeKg: number; prs: PR[]; next: NextUp[]; effort: number | null; calibration?: string };

export function summarize(s: Session, record: WorkoutRecord, prior: WorkoutRecord[], unit: Unit): Summary {
  const byId = Object.fromEntries(s.series.flatMap((x) => x.exercises).map((ex) => [ex.exerciseId, ex]));
  const phase = s.phase ?? 'maintain';
  // This workout's ratings count towards trust, as the record is about to join history.
  const trusted = rirTrusted([...prior, record]);
  const cal = record.exercises.flatMap((ex) => ex.sets).find((x) => x.calibration)?.calibration;
  return {
    ...(cal && { calibration: calibrationVerdict(cal.target, cal.beyond).text }),
    minutes: Math.max(1, Math.round(record.durationSec / 60)),
    sets: record.exercises.reduce((n, ex) => n + ex.sets.filter((x) => x.type !== 'WRM').length, 0),
    volumeKg: Math.round(record.exercises.reduce((t, ex) => t + working(ex.sets).reduce((v, x) => v + x.weightKg * x.reps, 0), 0)),
    prs: findPRs(record, prior),
    next: record.exercises
      .map((ex) => {
        const planned = byId[ex.exerciseId];
        const prev = exerciseHistory(prior, ex.exerciseId, 1)[0]?.sets ?? null;
        const n = planned ? targetFor(planned, ex.sets, unit, phase, prev, trusted) : null;
        return n ? { name: ex.name, text: n.text, reason: n.reason, kind: n.kind } : null;
      })
      .filter((x): x is NextUp => x !== null),
    effort: record.effort,
  };
}

/** Apple Watch-style words for a 1–10 effort rating (same as the web app). */
export function effortLabel(n: number | null): string {
  if (!n) return '';
  if (n <= 3) return 'Easy';
  if (n <= 6) return 'Moderate';
  if (n <= 8) return 'Hard';
  return 'All out';
}

// ── Coaching copy ────────────────────────────────────────────────────────────

/** Short, specific tips for one exercise in this session. */
export function tipsFor(ex: SessionExercise, series: SessionSeries): string[] {
  const work = ex.sets.filter((x) => x.type === 'WRK');
  const warm = ex.sets.filter((x) => x.type === 'WRM').length;
  const myo = ex.sets.filter((x) => x.kind === 'myoRep').length;
  const drop = ex.sets.some((x) => x.kind === 'dropSet');
  const llp = ex.sets.some((x) => x.kind === 'lengthenedPartial');
  const lastRir = work[work.length - 1]?.rir;
  const rir = work[0]?.rir;
  const tips: string[] = [];
  if (warm) tips.push(`Ramp up over ${warm} warm-up set${warm > 1 ? 's' : ''}. Keep them crisp, not tiring.`);
  if (ex.role === 'main' && work.length > 1) tips.push('The first working set is your top set, the heaviest of the day at about RPE 9. The back-off sets drop to roughly 75% of that load so you can keep the reps clean.');
  if (work.length) {
    const reps = work[0].reps;
    const what = reps === 'AMRAP' ? 'as many good reps as you can' : 'seconds' in reps ? `${reps.seconds}-second holds` : reps.min === reps.max ? `${reps.min} reps` : `${reps.min}–${reps.max} reps`;
    const effort =
      rir === undefined
        ? ''
        : rir === lastRir
          ? rir === 0
            ? ', every set to failure'
            : `, stopping with about ${rir} rep${rir > 1 ? 's' : ''} left in the tank`
          : lastRir === 0
            ? `: leave ${rir} in the tank on the early sets and take the last one to failure`
            : `: leave ${rir} in the tank early and ${lastRir} on the last set`;
    tips.push(`Do ${work.length} working set${work.length > 1 ? 's' : ''} of ${what}${effort}.`);
  }
  if (myo) tips.push(`Myo-reps: the last working set is your activation set, taken to failure. Then rest 3–5 breaths and do 3–5 reps, ${myo} times. Same weight.`);
  if (drop) tips.push('Drop set: after the last set, strip about 30% of the weight and go straight back to failure.');
  if (llp) tips.push('On the last set, when full reps run out, keep going with half reps in the stretched half of the movement (3–6 reps). Same range every week.');
  if (ex.interSetStretchSec) tips.push(`Between sets, stretch the working muscle for about ${ex.interSetStretchSec} seconds at a 7/10 effort.`);
  if (ex.cues?.length) tips.push(...ex.cues.map((c) => `${c}.`));
  if (series.kind !== 'straight') {
    const others = series.exercises.filter((e) => e.uid !== ex.uid).map((e) => e.slot).join(' and ');
    tips.push(`This is a ${series.kind}: go straight from ${ex.slot} to ${others} with only a short break, and rest after the round.`);
  }
  if (rir !== undefined && rir >= 3) tips.push('Effort is deliberately low this week. Leave the gym feeling like you could do more.');
  return tips;
}

/** Re-express typed weights after the kg/lbs toggle, so 100 kg becomes 220.5 lbs rather than 100 lbs. */
export function convertWeights(s: Session, from: Unit, to: Unit): Session {
  if (from === to) return s;
  const conv = (w: string) => (Number(w) > 0 ? formatWeight(half(fromKg(toKg(Number(w), from), to))) : w);
  return {
    ...s,
    series: s.series.map((series) => ({
      ...series,
      exercises: series.exercises.map((ex) => ({ ...ex, sets: ex.sets.map((set) => ({ ...set, log: { ...set.log, weight: conv(set.log.weight) } })) })),
    })),
  };
}
