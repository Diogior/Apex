// Live workout session: pure state transitions and workout maths (unit-tested).
// The maths follows the web app's domain/workout.js (Epley e1RM, double
// progression, PRs that never count a first-ever lift) and adds kg support.
// Weights are typed in the user's unit and stored in history as kg.
import type { PrescribedExercise, PrescribedSet, Reps, Series, SetType, TrainingDay } from '@/domain';

export type Unit = 'kg' | 'lbs';
export type Field = 'reps' | 'weight';
export type SetLog = { reps: string; weight: string; done: boolean };
export type SessionSet = PrescribedSet & { log: SetLog };
export type SessionExercise = {
  /** Stable id; slots change when series are rearranged. */
  uid: string;
  slot: string;
  exerciseId: string;
  name: string;
  primary: string;
  role: PrescribedExercise['role'];
  tempo: string;
  sets: SessionSet[];
  note: string;
  swappedFrom?: string;
};
export type SessionSeries = { label: string; kind: Series['kind']; exercises: SessionExercise[] };
export type SetRef = { uid: string; set: number };
export type Rest = { after: SetRef; endsAt: number; total: number };
export type SessionSource = { kind: 'plan'; programId: string; week: number; day: number } | { kind: 'od'; id: string };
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
};

export type HistorySet = { type: SetType; reps: number; weightKg: number };
export type HistoryExercise = { exerciseId: string; name: string; primary: string; role: SessionExercise['role']; sets: HistorySet[]; note?: string };
export type WorkoutRecord = {
  id: string;
  ref: string;
  ts: number;
  title: string;
  context: string;
  durationSec: number;
  effort: number | null;
  exercises: HistoryExercise[];
};

const LB_PER_KG = 2.20462;
const LOWER_BODY = new Set(['quads', 'hams', 'glutes']);

// ── Building and walking a session ───────────────────────────────────────────

export function createSession(day: TrainingDay, meta: { id: string; context: string; source: SessionSource }, now: number): Session {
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
      note: '',
      sets: ex.sets.map((set) => ({ ...set, log: { reps: '', weight: '', done: false } })),
    })),
  }));
  const session: Session = { ...meta, title: day.title, startedAt: now, pausedAt: null, pausedMs: 0, series, cursor: null, rest: null, restPausedLeft: null };
  return { ...session, cursor: setOrder(session)[0] ?? null };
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

/** Rows in the order they appear on screen (series, exercise, set). */
export function screenOrder(s: Session): SetRef[] {
  return s.series.flatMap((series) => series.exercises.flatMap((ex) => ex.sets.map((_, i) => ({ uid: ex.uid, set: i }))));
}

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
  for (const series of s.series) for (const ex of series.exercises) for (const set of ex.sets) {
    total++;
    if (set.log.done) done++;
  }
  return { total, done };
}

/** 1-based position of the cursor in the performing order (for "Set X/Y"). */
export function cursorPosition(s: Session): number {
  const order = setOrder(s);
  const i = order.findIndex((r) => sameRef(r, s.cursor));
  return i === -1 ? order.length : i + 1;
}

/** The next set still to do after `after`, wrapping round to any skipped earlier. */
export function nextOpen(s: Session, after: SetRef | null): SetRef | null {
  const order = setOrder(s);
  const start = after ? order.findIndex((r) => sameRef(r, after)) + 1 : 0;
  const open = (r: SetRef) => !getSet(s, r)?.log.done;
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
    log: { done: true, reps: x.log.reps || defaultReps(x.reps), weight: x.log.weight || opts.suggestedWeight || '' },
  }));
  const restMs = (opts.autoRest ?? true) ? set.restSec * 1000 : 0;
  const rest = restMs > 0 ? { after: ref, endsAt: now + restMs, total: set.restSec } : null;
  next = { ...next, rest, restPausedLeft: rest && s.pausedAt ? restMs : null };
  return { ...next, cursor: nextOpen(next, ref) };
}

export function unlogSet(s: Session, ref: SetRef): Session {
  const next = mapSet(s, ref, (x) => ({ ...x, log: { ...x.log, done: false } }));
  return { ...next, cursor: ref, rest: sameRef(s.rest?.after, ref) ? null : s.rest, restPausedLeft: sameRef(s.rest?.after, ref) ? null : s.restPausedLeft };
}

/** Previous/next control: step through the performing order, logged or not. */
export function moveCursor(s: Session, delta: number): Session {
  const order = setOrder(s);
  if (!order.length) return s;
  const i = Math.max(0, order.findIndex((r) => sameRef(r, s.cursor)));
  return { ...s, cursor: order[Math.min(order.length - 1, Math.max(0, i + delta))] };
}

export function setNote(s: Session, uid: string, note: string): Session {
  return mapExercise(s, uid, (ex) => ({ ...ex, note }));
}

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
export function swapExercise(s: Session, uid: string, ex: { id: string; name: string; primary: string }): Session {
  return mapExercise(s, uid, (old) => ({
    ...old,
    exerciseId: ex.id,
    name: ex.name,
    primary: ex.primary,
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

/** Epley estimated 1-rep max, as the web app computes it. */
export function e1rm(weight: number, reps: number): number {
  if (!weight || !reps) return 0;
  return Math.round(weight * (1 + reps / 30));
}

const working = (sets: HistorySet[]) => sets.filter((x) => x.type !== 'WRM' && x.weightKg > 0 && x.reps > 0);

function increment(primary: string, role: SessionExercise['role'], unit: Unit) {
  const lower = role !== 'isolation' && LOWER_BODY.has(primary);
  return unit === 'kg' ? (lower ? 5 : 2.5) : lower ? 10 : 5;
}

export type NextLoad = { kind: 'up' | 'hold' | 'reps'; weight: number; text: string };

/**
 * Double progression: once every working set reaches the top of the range, add
 * load (5 kg / 10 lb for lower-body compounds, 2.5 kg / 5 lb otherwise).
 */
export function nextLoad(ex: { primary: string; role: SessionExercise['role'] }, range: { min: number; max: number } | null, sets: HistorySet[], unit: Unit): NextLoad | null {
  const done = working(sets);
  if (!range || !done.length) return null;
  const weight = half(fromKg(Math.max(...done.map((x) => x.weightKg)), unit));
  const w = formatWeight(weight);
  if (done.every((x) => x.reps >= range.max)) {
    const inc = increment(ex.primary, ex.role, unit);
    return { kind: 'up', weight: weight + inc, text: `+${inc} ${unit} next time (${formatWeight(weight + inc)} ${unit})` };
  }
  if (done.some((x) => x.reps < range.min)) return { kind: 'hold', weight, text: `Hold ${w} ${unit} and build back to ${range.min}+ reps` };
  return { kind: 'reps', weight, text: `Same weight, chase ${range.max} reps` };
}

/** Converted weights land on the nearest 0.5 so 60 kg doesn't show as 132.2772 lb. */
const half = (w: number) => Math.round(w * 2) / 2;

/** The rep range of an exercise's working sets, if it has one. */
export function workingRange(sets: PrescribedSet[]): { min: number; max: number } | null {
  const r = sets.find((x) => x.type === 'WRK')?.reps;
  return r && r !== 'AMRAP' && 'min' in r ? r : null;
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
      return { ts: r.ts, sets: ex.sets, bestE1rmKg: best, note: ex.note };
    })
    .filter((x): x is NonNullable<typeof x> => x !== null)
    .slice(0, limit);
}

/**
 * Weight to pre-fill a set from last time: the progression target for working
 * sets, and that load × the warm-up percentage (rounded to a loadable weight) for warm-ups.
 */
export function suggestWeight(ex: SessionExercise, setIndex: number, history: WorkoutRecord[], unit: Unit): string | null {
  const last = exerciseHistory(history, ex.exerciseId, 1)[0];
  if (!last) return null;
  const target = nextLoad(ex, workingRange(ex.sets), last.sets, unit)?.weight ?? null;
  const set = ex.sets[setIndex];
  if (!target || !set) return null;
  if (set.type === 'WRM') return formatWeight(roundLoad(target * (set.loadPct ?? 0.5), unit));
  return formatWeight(target);
}

export function toRecord(s: Session, now: number, effort: number | null, unit: Unit): WorkoutRecord {
  const exercises = s.series.flatMap((series) =>
    series.exercises
      .map((ex) => ({
        exerciseId: ex.exerciseId,
        name: ex.name,
        primary: ex.primary,
        role: ex.role,
        note: ex.note || undefined,
        sets: ex.sets
          .filter((x) => x.log.done && Number(x.log.reps) > 0)
          .map((x) => ({ type: x.type, reps: Number(x.log.reps), weightKg: Math.round(toKg(Number(x.log.weight) || 0, unit) * 100) / 100 })),
      }))
      .filter((ex) => ex.sets.length > 0),
  );
  return { id: `w${now}`, ref: s.id, ts: now, title: s.title, context: s.context, durationSec: elapsedSec(s, now), effort, exercises };
}

export type PR = { name: string; e1rmKg: number; previousKg: number; weightKg: number; reps: number };

/** Exercises where this workout beat every earlier e1RM. A first-ever lift sets a baseline, not a record. */
export function findPRs(record: WorkoutRecord, prior: WorkoutRecord[]): PR[] {
  const best: Record<string, number> = {};
  for (const r of prior) for (const ex of r.exercises) for (const x of working(ex.sets)) best[ex.exerciseId] = Math.max(best[ex.exerciseId] ?? 0, e1rm(x.weightKg, x.reps));
  const prs: PR[] = [];
  for (const ex of record.exercises) {
    const sets = working(ex.sets);
    if (!sets.length || !(ex.exerciseId in best)) continue;
    const top = sets.reduce((a, x) => (e1rm(x.weightKg, x.reps) > e1rm(a.weightKg, a.reps) ? x : a));
    const value = e1rm(top.weightKg, top.reps);
    if (value > best[ex.exerciseId]) prs.push({ name: ex.name, e1rmKg: value, previousKg: best[ex.exerciseId], weightKg: top.weightKg, reps: top.reps });
  }
  return prs;
}

export type Summary = { minutes: number; sets: number; volumeKg: number; prs: PR[]; next: { name: string; text: string }[]; effort: number | null };

export function summarize(s: Session, record: WorkoutRecord, prior: WorkoutRecord[], unit: Unit): Summary {
  const ranges = Object.fromEntries(s.series.flatMap((x) => x.exercises).map((ex) => [ex.exerciseId, workingRange(ex.sets)]));
  return {
    minutes: Math.max(1, Math.round(record.durationSec / 60)),
    sets: record.exercises.reduce((n, ex) => n + ex.sets.filter((x) => x.type !== 'WRM').length, 0),
    volumeKg: Math.round(record.exercises.reduce((t, ex) => t + working(ex.sets).reduce((v, x) => v + x.weightKg * x.reps, 0), 0)),
    prs: findPRs(record, prior),
    next: record.exercises
      .map((ex) => {
        const n = nextLoad(ex, ranges[ex.exerciseId] ?? null, ex.sets, unit);
        return n ? { name: ex.name, text: n.text } : null;
      })
      .filter((x): x is { name: string; text: string } => x !== null),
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
  const rps = ex.sets.filter((x) => x.type === 'RPS').length;
  const rir = work[0]?.rir;
  const tips: string[] = [];
  if (warm) tips.push(`Ramp up over ${warm} warm-up set${warm > 1 ? 's' : ''}. Keep them crisp, not tiring.`);
  if (ex.role === 'main' && work.length > 1) tips.push('The first working set is your top set, the heaviest of the day. The back-off sets drop the load so you can keep the reps clean.');
  if (work.length) {
    const reps = work[0].reps;
    const what = reps === 'AMRAP' ? 'as many good reps as you can' : 'seconds' in reps ? `${reps.seconds}-second holds` : reps.min === reps.max ? `${reps.min} reps` : `${reps.min}–${reps.max} reps`;
    const effort = rir === undefined ? '' : rir === 0 ? ', taking the last set to failure' : `, stopping with about ${rir} rep${rir > 1 ? 's' : ''} left in the tank`;
    tips.push(`Do ${work.length} working set${work.length > 1 ? 's' : ''} of ${what}${effort}.`);
  }
  if (rps) tips.push(`After the last working set, rest 15 seconds and squeeze out more reps, ${rps} time${rps > 1 ? 's' : ''}. Same weight.`);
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
