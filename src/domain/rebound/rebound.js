// The rebound calculator: the weeks after a show, when you eat your way back up without the mess. It turns stage
// weight, final prep calories and prep length into a phased plan (calcProtocol, in engine.js), and once you start it
// the plan moves through its phases by the weeks since the start and sets your calories and macros.
// Pure functions: the phone keeps the document and the clock, these do the maths and the words.
import { calcProtocol } from '../engine.js';

const WEEK = 7 * 86400000;

// COACH DECISION: the calculator's own limits. Stage weight in pounds; calories a day; prep length in weeks.
export const REBOUND_CONFIG = {
  stageLb: { min: 80, max: 400 },
  stageKcal: { min: 800, max: 4000 },
  prepWeeks: { min: 8, max: 32, default: 16 },
  /** Which week (0 = the first week after you start) each phase begins, by approach. Matches the phase labels in calcProtocol. */
  phaseStartWeek: { reverse: [0, 2, 6, 12], maintenance: [0, 1, 4, 12] },
};

/** The two approaches, in the words the screen uses. `color` is a theme name, not a hex. */
export const REBOUND_MODES = {
  reverse: {
    label: 'Reverse diet',
    color: 'purple',
    tagline: 'A slow climb from your prep calories to your offseason calories over 12 or more weeks.',
    day1: 'Day 1 calories',
    day1Note: 'Start just above your prep floor. Don’t jump higher.',
    best: ['Coming off a long or hard prep (20 weeks or more)', 'You put fat on quickly after a show', 'You want to stay as lean as possible through the transition'],
    tradeoff: 'Slower to reach full calories. It needs patience and a weigh-in most days.',
  },
  maintenance: {
    label: 'Straight to maintenance',
    color: 'green',
    tagline: 'Land on your full maintenance calories on day 1, hold there, then move into a small surplus.',
    day1: 'Day 1 maintenance',
    day1Note: 'Your full maintenance calories. Land here straight away.',
    best: ['A shorter prep (8 to 14 weeks) with less metabolic slowdown', 'You’re experienced and your appetite settles quickly', 'You want your strength and training back fast'],
    tradeoff: 'It takes discipline: no binge, just landing exactly on maintenance. Watch your weight weekly.',
  },
};

const num = (v) => (typeof v === 'number' ? v : parseFloat(v));

/** Stage weight in pounds, final prep calories, prep weeks and the approach: are they usable? */
export function validInputs(i) {
  if (!i || !REBOUND_MODES[i.mode]) return false;
  const w = num(i.stageLb);
  const k = num(i.stageKcal);
  const wk = num(i.prepWeeks);
  const C = REBOUND_CONFIG;
  return w >= C.stageLb.min && w <= C.stageLb.max && k >= C.stageKcal.min && k <= C.stageKcal.max && wk >= C.prepWeeks.min && wk <= C.prepWeeks.max;
}

/**
 * The full plan for these inputs: ceiling and target weight, calories and macros for each phase, the recovery clock.
 * @param {{ stageLb: number, stageKcal: number, prepWeeks: number, mode: 'reverse'|'maintenance' }} inputs
 * @param {'male'|'female'|string} [sex]
 */
export function buildRebound(inputs, sex = 'male') {
  return calcProtocol({ stageWeight: inputs.stageLb, stageCalories: inputs.stageKcal, prepWeeks: inputs.prepWeeks, sex, mode: inputs.mode });
}

/**
 * The stored document (apex_rebound_v4). `startTs` is null until you start the protocol. Only the inputs are kept: the
 * plan is worked out again each time, so a change to the maths can't leave a stale copy behind.
 */
export function reboundDoc(inputs, startTs, now) {
  return { v: 4, inputs: { stageLb: num(inputs.stageLb), stageKcal: num(inputs.stageKcal), prepWeeks: Math.round(num(inputs.prepWeeks)), mode: inputs.mode }, startTs: startTs ?? null, updatedAt: now };
}

/** Stop the protocol. The inputs stay, so you can start another from the same numbers. */
export const endRebound = (doc, now) => ({ ...doc, startTs: null, updatedAt: now });

/** Which phase a given week falls in (week 0 is the first week after you start). */
export function phaseIndexAt(mode, weekIndex) {
  const starts = REBOUND_CONFIG.phaseStartWeek[mode] ?? REBOUND_CONFIG.phaseStartWeek.reverse;
  let at = 0;
  for (let i = 0; i < starts.length; i++) if (weekIndex >= starts[i]) at = i;
  return at;
}

/**
 * Where a running protocol is today: week number, phase, and the calories and macros it sets. Null when there is no
 * document, it hasn't been started, or its inputs aren't usable.
 */
export function reboundStatus(doc, sex, now) {
  if (!doc || !doc.startTs || !validInputs(doc.inputs)) return null;
  const protocol = buildRebound(doc.inputs, sex);
  const weekIndex = Math.max(0, Math.floor((now - doc.startTs) / WEEK));
  const phaseIndex = phaseIndexAt(doc.inputs.mode, weekIndex);
  const phase = protocol.phases[phaseIndex];
  return { protocol, week: weekIndex + 1, weekIndex, phaseIndex, phase, targets: { kcal: phase.cals, p: phase.p, c: phase.c, f: phase.f } };
}

/** The newer copy of two wins (a small document that only you edit). */
export const mergeReboundDoc = (local, remote) => (!remote ? local : !local ? remote : (remote.updatedAt || 0) > (local.updatedAt || 0) ? remote : local);

/**
 * The web app's saved protocol (apex_rebound_v3) as a draft: its inputs only. The web has no start date and was always
 * stuck on phase 1, so it is never treated as a running protocol.
 */
export function reboundFromWeb(raw) {
  const i = raw?.inputs;
  if (!i) return null;
  const inputs = { stageLb: num(i.stageWeight), stageKcal: num(i.stageCalories), prepWeeks: num(i.prepWeeks) || REBOUND_CONFIG.prepWeeks.default, mode: i.mode === 'maintenance' ? 'maintenance' : 'reverse' };
  return validInputs(inputs) ? reboundDoc(inputs, null, 0) : null;
}

/** The rules that go with a plan, each as a bold lead and the sentence that follows. */
export function reboundRules(mode, protocol) {
  const ceiling = protocol ? `${protocol.ceiling} lb` : 'your ceiling';
  const stay = { lead: 'Stay under your ceiling.', text: `Stay under ${ceiling} and your next prep starts without a clean-up phase.` };
  if (mode === 'maintenance') {
    return [
      { lead: 'Land on maintenance, not above it.', text: `${protocol ? `${protocol.mainCals} kcal` : 'Your maintenance'} is the week 1 number. After a prep, even that restores glycogen and muscle quickly.` },
      { lead: 'Expect 2 to 5 lb in the first 72 hours.', text: 'That is glycogen and water, not fat. It means your muscles are refilling.' },
      { lead: 'A flat trend in weeks 2 to 4 is the goal.', text: 'Your 7-day average should hold within half a pound. Gaining faster: trim 100 to 150 kcal of carbs. Dropping: add 100.' },
      { lead: 'The surplus opens in week 5.', text: `Once maintenance is stable, step up to ${protocol ? `${protocol.surplusCals} kcal` : 'your lean surplus'}. That is when you start building on purpose.` },
      { lead: 'Sleep is your best recovery tool.', text: '8 to 9 hours. Your hormones are still rebuilding from the prep.' },
      { lead: 'Train hard from day 1.', text: 'You are fully fuelled again. Performance comes back fast, so progressive overload starts now.' },
      stay,
    ];
  }
  return [
    { lead: 'Never binge after the show.', text: 'The first 24 to 48 hours are not a free pass. One uncontrolled refeed can cause fat gain that takes months to undo.' },
    { lead: 'Add about 100 kcal a week, carbs first.', text: 'Most of each step comes from carbohydrate. Gaining more than a pound a week? Halve the step.' },
    { lead: 'Weigh daily, judge weekly.', text: 'Look at the 7-day average only. Early jumps are glycogen, not fat.' },
    { lead: 'Carbs drive the rebound.', text: 'They refill glycogen, calm cortisol and fill out the muscle. Raise carbs first; fat comes second.' },
    { lead: 'Sleep is your best recovery tool.', text: '8 to 9 hours. Testosterone and growth hormone rebuild in deep sleep.' },
    { lead: 'Train heavy, not long.', text: 'Cut volume 30 to 40% but keep the intensity on the big lifts. Your joints are worn down, so protect them.' },
    stay,
  ];
}
