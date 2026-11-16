// Medals, XP and levels, all worked out from your data each time (nothing is stored).
// The numbers live in medalConfig.js. Pure functions.
import { e1rm } from '../programs/progression.js';
import { streaks } from './calendar.js';
import { MEDAL_CONFIG as M } from './medalConfig.js';
import { dayOf } from './weight.js';

const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

/** A set that can set a record: a working set with a load that met the technique standard (same rules as the logger's PR check). */
const qualifies = (s) => s && s.type !== 'WRM' && s.kind !== 'warmup' && s.kind !== 'feeder' && Number(s.reps) > 0 && Number(s.weightKg) > 0 && s.techniqueStandard !== false;

/** Sessions where a lift beat every earlier estimated 1-rep max. A first-ever lift sets a baseline, not a record. */
export function countPRs(records) {
  const best = {};
  let prs = 0;
  for (const r of [...records].sort((a, b) => a.ts - b.ts)) {
    for (const ex of r.exercises) {
      let top = 0;
      for (const s of ex.sets) if (qualifies(s)) top = Math.max(top, e1rm(Number(s.weightKg), Number(s.reps)));
      if (!top) continue;
      if (ex.exerciseId in best && top > best[ex.exerciseId]) prs++;
      best[ex.exerciseId] = Math.max(best[ex.exerciseId] ?? 0, top);
    }
  }
  return prs;
}

/** Medal steps for one line (10, 25, 50 workouts...): the steps reached, and the next one with how far along it is. */
function line(group, steps, value, current, title, detail, unit) {
  const make = ([n, tier]) => ({ id: `${group}-${n}`, group, title: title(n), detail: detail(n), tier, value: n, unit });
  const reached = steps.filter(([n]) => value >= n).map(make);
  const upcoming = steps.find(([n]) => value < n);
  return { earned: reached, next: upcoming ? { ...make(upcoming), current, progress: Math.min(1, current / upcoming[0]) } : null };
}

const monthTarget = (monthKey, frequency) => {
  const [y, m] = monthKey.split('-').map(Number);
  return Math.max(1, Math.round((frequency * new Date(y, m, 0).getDate()) / 7));
};

/** The current month's challenge, and every earlier month whose challenge was met. */
function challenges(records, frequency, today) {
  const thisMonth = today.slice(0, 7);
  const counts = {};
  for (const r of records) {
    const m = dayOf(r.ts).slice(0, 7);
    if (m <= thisMonth) counts[m] = (counts[m] || 0) + 1;
  }
  const monthName = (m) => MONTH_NAMES[Number(m.slice(5, 7)) - 1];
  const target = monthTarget(thisMonth, frequency);
  const done = counts[thisMonth] || 0;
  const current = { id: `month-${thisMonth}`, title: `${monthName(thisMonth)} challenge`, detail: `Complete ${target} workouts this month`, current: done, target, progress: Math.min(1, done / target), earned: done >= target };
  const earned = Object.keys(counts)
    .sort()
    .filter((m) => counts[m] >= monthTarget(m, frequency))
    .map((m) => ({ id: `month-${m}`, group: 'challenge', title: `${monthName(m)} ${m.slice(0, 4)} challenge`, detail: `Completed ${monthTarget(m, frequency)} workouts in the month`, tier: M.challengeTier, value: 1, unit: 'month' }));
  return { current, earned };
}

/** XP from what you've done, plus a bonus for each medal by tier. */
export function computeXp({ workouts = 0, foodDays = 0, weighIns = 0, prs = 0, checkIns = 0, medals = [] }) {
  const parts = [
    { id: 'workouts', label: 'Workouts', count: workouts, each: M.xp.workout },
    { id: 'food', label: 'Days with food logged', count: foodDays, each: M.xp.foodDay },
    { id: 'weighIns', label: 'Weigh-ins', count: weighIns, each: M.xp.weighIn },
    { id: 'prs', label: 'Personal records', count: prs, each: M.xp.pr },
    { id: 'checkIns', label: 'Weekly check-ins', count: checkIns, each: M.xp.checkIn },
    { id: 'medals', label: 'Medal bonus', count: medals.length, each: null },
  ].map((p) => ({ ...p, xp: p.id === 'medals' ? medals.reduce((n, m) => n + (M.tierXp[m.tier] || 0), 0) : p.count * p.each }));
  return { total: parts.reduce((n, p) => n + p.xp, 0), parts };
}

/** Level, and progress inside it, for a total XP. Each level costs a little more than the one before, up to a cap. */
export function levelFor(xp) {
  const { baseCost, step, maxCost } = M.level;
  let level = 1;
  let left = Math.max(0, Math.floor(xp));
  for (;;) {
    const need = Math.min(maxCost, baseCost + step * (level - 1));
    if (left < need) return { level, into: left, need, fraction: left / need, xp: Math.max(0, Math.floor(xp)) };
    left -= need;
    level++;
  }
}

/**
 * Medals, this month's challenge, XP and level.
 * @param {object} a
 * @param {{ ts: number, exercises: object[] }[]} a.records  every workout (this phone's and the web app's)
 * @param {Set<string>} a.weighDays    days with a weigh-in
 * @param {Set<string>} a.foodDays     days with food logged
 * @param {number} a.perfectDays       days with all three rings closed
 * @param {number} a.checkIns          weekly check-ins made
 * @param {number} a.programsFinished
 * @param {number} a.goalsReached     goal phases that ended because the target was hit
 * @param {number} a.frequency         sessions per week in the program (sizes the monthly challenge)
 * @param {string} a.today             YYYY-MM-DD
 */
export function computeMedals({ records, weighDays, foodDays, perfectDays = 0, checkIns = 0, programsFinished = 0, goalsReached = 0, frequency = 4, today }) {
  const prs = countPRs(records);
  const weigh = streaks(weighDays, today);
  const food = streaks(foodDays, today);
  const cfg = M.milestones;
  const lines = [
    line('sessions', cfg.sessions, records.length, records.length, (n) => `${n} workouts`, (n) => `Finish ${n} workouts`, 'workouts'),
    line('prs', cfg.prs, prs, prs, (n) => (n === 1 ? 'First personal record' : `${n} personal records`), (n) => (n === 1 ? 'Beat your best on a lift' : `Beat your best ${n} times`), 'PRs'),
    line('weighStreak', cfg.weighStreak, weigh.best, weigh.current, (n) => `${n}-day weigh-in streak`, (n) => `Weigh in ${n} days in a row`, 'days'),
    line('foodStreak', cfg.foodStreak, food.best, food.current, (n) => `${n}-day food streak`, (n) => `Log your food ${n} days in a row`, 'days'),
    line('perfectDays', cfg.perfectDays, perfectDays, perfectDays, (n) => (n === 1 ? 'Perfect day' : `${n} perfect days`), (n) => `Close all three rings on ${n === 1 ? 'a day' : `${n} days`}`, 'days'),
    line('programs', cfg.programs, programsFinished, programsFinished, (n) => (n === 1 ? 'Program finished' : `${n} programs finished`), (n) => `Finish ${n === 1 ? 'a program' : `${n} programs`}`, 'programs'),
    line('goals', cfg.goals, goalsReached, goalsReached, (n) => (n === 1 ? 'Goal reached' : `${n} goals reached`), (n) => `Reach ${n === 1 ? 'a goal' : `${n} goals`}`, 'goals'),
  ];
  const challenge = challenges(records, frequency, today);
  const earned = [
    ...(records.length ? [{ id: 'first-workout', group: 'sessions', title: 'First workout', detail: 'Finish your first session', tier: M.firstWorkoutTier, value: 1, unit: 'workout' }] : []),
    ...lines.flatMap((l) => l.earned),
    ...challenge.earned,
  ];
  const xp = computeXp({ workouts: records.length, foodDays: foodDays.size, weighIns: weighDays.size, prs, checkIns, medals: earned });
  return {
    earned,
    next: lines.map((l) => l.next).filter(Boolean),
    challenge: challenge.current,
    streaks: { weigh, food },
    prs,
    xp,
    level: levelFor(xp.total),
  };
}
