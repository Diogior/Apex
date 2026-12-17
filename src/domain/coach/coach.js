// The coach chat. The coach knows what the app knows about you: your onboarding answers, the plan built from them,
// and what you've logged (workouts, food, weigh-ins, check-ins, physique scans). It is told those numbers are the
// plan, so it explains them and coaches around them instead of inventing its own. Pure functions: the phone gathers
// the data, these turn it into words.

// COACH DECISION: chat runs on Haiku (fast, cheap) with room for about four short paragraphs. The proxy caps
// max_tokens at 1500.
export const COACH_CONFIG = {
  model: 'claude-haiku-4-5-20251001',
  maxTokens: 1200,
  /** Messages kept on the phone. */
  keep: 100,
  /** Earlier messages sent with each question, so the coach follows the conversation without resending all of it. */
  sendLast: 20,
  /** Photos you can attach to one message. */
  maxPhotos: 4,
  /** Workouts and food days the coach sees. */
  workouts: 3,
  foodDays: 7,
};

export const QUICK_PROMPTS = [
  'How am I tracking?',
  'Review my last workout',
  'Are my calories right?',
  'Help me hit my protein',
  'I’m stuck on a lift',
  'Low energy this week',
  'Slept badly, train anyway?',
  'What should I focus on?',
];

const GOAL_WORDS = {
  cut: 'cut (lose fat, keep muscle)',
  contest: 'contest prep',
  recomp: 'recomp (lose fat and build muscle at about the same weight)',
  maintain: 'maintain',
  lifestyle: 'stay in shape',
  perform: 'performance (strength first)',
  bulk: 'lean bulk (build muscle with little fat)',
};
const ACTIVITY_WORDS = { sedentary: 'sedentary job', lightly_active: 'lightly active', moderately_active: 'moderately active', very_active: 'very active', extra_active: 'extremely active' };
const PACE_WORDS = {
  on_track: 'on track',
  too_slow: 'slower than planned',
  too_fast: 'faster than planned',
  wrong_way: 'moving the wrong way',
  drifting_up: 'drifting up',
  drifting_down: 'drifting down',
  not_enough_data: 'not enough weigh-ins yet to judge',
};
const LB_PER_KG = 2.20462;
const DAY = 86400000;

const dayLabel = (ts) => new Date(ts).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
const round1 = (n) => Math.round(n * 10) / 10;
const signed = (n, digits = 1) => `${n > 0 ? '+' : n < 0 ? '−' : ''}${Math.abs(n).toFixed(digits)}`;

/** A body weight in pounds, shown in your unit. */
export function bodyWeight(lb, unit) {
  return unit === 'kg' ? `${round1(lb / LB_PER_KG)} kg` : `${round1(lb)} lb`;
}
/** A weekly rate in pounds, shown in your unit. */
function rate(lbPerWeek, unit) {
  const v = unit === 'kg' ? lbPerWeek / LB_PER_KG : lbPerWeek;
  return `${signed(v, 2)} ${unit === 'kg' ? 'kg' : 'lb'}/week`;
}
/** A lifted load in kg, shown in your unit. */
function load(kg, unit) {
  if (!kg) return 'bodyweight';
  const v = unit === 'kg' ? kg : kg * LB_PER_KG;
  return `${Math.round(v * 2) / 2} ${unit === 'kg' ? 'kg' : 'lb'}`;
}
const STATE_WORDS = {
  in_progress: 'Status: in progress.',
  approaching: 'Status: approaching the target (7-day average within 1%).',
  pending: 'Status: target reached on the scale but not confirmed yet; the 7- and 14-day averages and steady weigh-ins have to hold there first. Do not tell the athlete the goal is done.',
  weight_confirmed: 'Status: weight target confirmed by the 7- and 14-day averages. The physique outcome is unverified until a new physique scan and the athlete’s own review.',
  physique_review: 'Status: weight target confirmed and a new physique scan is in; waiting for the athlete to review and accept the outcome.',
  completed: 'Status: goal completed: weight confirmed and the physique outcome reviewed and accepted by the athlete.',
};
const RECOMP_WORDS = { improving: 'improving', likely_improving: 'likely improving', unclear: 'unclear so far', not_improving: 'not improving', not_enough_data: 'not enough scans or lifts yet to judge' };

/** What the validation engine found, for the coach: jumps being watched, confidence, recomp evidence. */
function checkLines(ck, unit) {
  const out = [];
  const w = ck.watching;
  if (w) out.push(`A weigh-in jump since ${dayLabel(w.startTs)} (${w.deviationPct > 0 ? '+' : ''}${w.deviationPct}% against the earlier average of ${bodyWeight(w.baseline, unit)}) is still being watched. It is left out of the trend weight, progress, the ETA and calorie changes. Don't call it fat, muscle or water; wait to see whether it settles.`);
  for (const j of ck.jumps ?? []) {
    if (j.resolution === 'sustained') out.push(`A jump on ${dayLabel(j.startTs)} stayed for a week: treated as a sustained weight change, cause not known.`);
    if (j.resolution === 'returned') out.push(`A jump on ${dayLabel(j.startTs)} went back to the earlier trend, so it was temporary and is left out of the trend.`);
  }
  out.push(`Confidence in the weight trend: ${ck.confidence.level} (${ck.confidence.days} weigh-in days in the last 14).`);
  if (ck.recomp) {
    const r = ck.recomp;
    const bits = [`Recomp, judged by body composition and strength rather than the scale: ${RECOMP_WORDS[r.verdict]}.`];
    if (r.bodyComp) bits.push(`Physique scans: body fat ${r.bodyComp.from.bodyFatPct}% to ${r.bodyComp.to.bodyFatPct}%, lean mass ${signed(r.bodyComp.leanChangeLb)} lb (photo estimates, not measurements).`);
    if (r.strength) bits.push(`Best e1RM across ${r.strength.lifts} lifts: ${signed(r.strength.changePct)}% since the goal started.`);
    out.push(bits.join(' '));
  }
  return out;
}

const heightWords = (inches) => {
  const n = Number(inches);
  if (!n) return null;
  return `${Math.floor(n / 12)}'${Math.round(n % 12)}" (${Math.round(n * 2.54)} cm)`;
};
const macros = (m) => `${m.kcal} kcal, ${m.p} g protein, ${m.c} g carbs, ${m.f} g fat`;

/** The best working set of an exercise: heaviest load, then most reps. */
function topSet(sets) {
  const work = sets.filter((s) => s.type !== 'WRM' && s.reps > 0);
  return work.sort((a, b) => b.weightKg - a.weightKg || b.reps - a.reps)[0] ?? null;
}

/**
 * Everything the coach is told about you, as plain lines. Missing pieces are left out or said plainly, so the coach
 * never fills gaps with guesses.
 * @param {{
 *   now: number, unit: 'kg'|'lbs',
 *   profile: { name?: string, sex?: string, age?: number|string, heightIn?: number|string, level?: string, activity?: string, daysPerWeek?: number, sessionMinutes?: number, style?: string },
 *   plan?: { goal: string, average: number, train: object, rest: object, cycling: boolean, adjustment: number, bodyFat: { pct: number, estimated: boolean, leanLb: number } } | null,
 *   goal?: { goal: string, hold: boolean, start: { ts: number, weight: number }, current: number, target: number, custom: boolean, pace: number, trend: { rate: number|null, count: number, spanDays: number }, status: string, eta: number|null, targetBodyFat: number, reached: boolean } | null,
 *   program?: { name: string, phase: string, week: number, weeks: number, today?: string } | null,
 *   workouts?: { ts: number, title: string, effort?: number|null, durationSec?: number, exercises: { name?: string, sets: { type: string, reps: number, weightKg: number }[] }[] }[],
 *   foodDays?: { date: string, kcal: number, p: number }[],
 *   checkIn?: { ts: number, sleep: number, stress: number, energy: number } | null,
 *   scan?: { ts: number, bodyFatPct: number, category: string, strengths: string[], lagging: string[] } | null,
 *   rebound?: { week: number, mode: string, phase: string, ceilingLb: number, stageLb: number } | null,
 *   report?: { ts: number, text: string } | null,
 * }} d
 */
export function coachContext(d) {
  const { now, unit = 'lbs', profile = {}, plan, goal, program, workouts = [], foodDays = [], checkIn, scan, rebound, report } = d;
  const lines = [`Today: ${dayLabel(now)}. The athlete uses ${unit === 'kg' ? 'kilograms' : 'pounds'}; answer in the same unit.`];
  if (rebound) {
    lines.push(
      `Post-show rebound protocol running: week ${rebound.week}, ${rebound.phase} phase (${rebound.mode === 'maintenance' ? 'straight to maintenance' : 'reverse diet'}). Stage weight ${bodyWeight(rebound.stageLb, unit)}, ceiling ${bodyWeight(rebound.ceilingLb, unit)}. The daily targets below come from this protocol, not from the usual goal pace. The aim is to stay under the ceiling while calories climb.`,
    );
  }

  const who = [profile.name, profile.sex, profile.age ? `${profile.age} years old` : null, heightWords(profile.heightIn), profile.level ? `${profile.level} lifter` : null].filter(Boolean);
  if (who.length) lines.push(`Athlete: ${who.join(', ')}.`);
  const life = [ACTIVITY_WORDS[profile.activity], profile.daysPerWeek ? `trains ${profile.daysPerWeek} days a week` : null, profile.sessionMinutes ? `${profile.sessionMinutes}-minute sessions` : null].filter(Boolean);
  if (life.length) lines.push(`Lifestyle: ${life.join(', ')}.`);

  if (goal) {
    const ck = goal.check;
    const now7 = goal.recorded != null && goal.recorded !== goal.current ? ` (7-day trend weight; last weigh-in ${bodyWeight(goal.recorded, unit)})` : '';
    const g = [`Goal: ${GOAL_WORDS[goal.goal] ?? goal.goal}, started ${dayLabel(goal.start.ts)} at ${bodyWeight(goal.start.weight, unit)}. Now ${bodyWeight(goal.current, unit)}${now7}.`];
    if (!goal.hold) {
      g.push(`Target ${bodyWeight(goal.target, unit)} (${goal.custom ? 'set by the athlete' : 'suggested by the app'}), about ${goal.targetBodyFat}% body fat there.`);
      if (ck?.eta) g.push(`At the current trend, about ${ck.eta.weeksLo}–${ck.eta.weeksHi} weeks to go.`);
    }
    if (ck?.state) g.push(STATE_WORDS[ck.state] ?? '');
    lines.push(g.filter(Boolean).join(' '));
    if (ck) lines.push(...checkLines(ck, unit));
    const trend = goal.trend?.rate != null ? `actual trend ${rate(goal.trend.rate, unit)} over ${goal.trend.spanDays} days (${goal.trend.count} weigh-ins)` : `${goal.trend?.count ?? 0} weigh-ins so far`;
    lines.push(`Weight pace: planned ${goal.hold ? 'steady weight' : rate(goal.pace, unit)}; ${trend}; ${PACE_WORDS[goal.status] ?? goal.status}.`);
  }

  if (plan) {
    const bf = plan.bodyFat;
    lines.push(`Body fat: ${bf.pct}% (${bf.estimated ? 'estimated from height, weight and age, not measured' : 'entered by the athlete'}), lean mass ${bodyWeight(bf.leanLb, unit)}.`);
    if (plan.cycling) lines.push(`Daily targets: training day ${macros(plan.train)}; rest day ${macros(plan.rest)}.`);
    else lines.push(`Daily target: ${macros(plan.train)}.`);
    if (plan.adjustment) lines.push(`This week the app moved calories ${signed(plan.adjustment, 0)} kcal a day because the weight trend is off pace.`);
    else if (goal?.nudgeHeld) lines.push('Calories are held as planned this week while a weigh-in jump is being watched.');
  }

  if (program) lines.push(`Program: ${program.name}, ${program.phase} phase, week ${program.week} of ${program.weeks}.${program.today ? ` Today: ${program.today}.` : ''}`);

  const recent = [...workouts].sort((a, b) => b.ts - a.ts).slice(0, COACH_CONFIG.workouts);
  if (recent.length) {
    lines.push('Recent workouts, newest first (best working set per exercise):');
    for (const w of recent) {
      const head = [dayLabel(w.ts), w.title, w.effort ? `effort ${w.effort}/10` : null, w.durationSec ? `${Math.round(w.durationSec / 60)} min` : null].filter(Boolean).join(', ');
      const sets = w.exercises
        .map((ex) => {
          const t = topSet(ex.sets);
          return t ? `${ex.name ?? 'exercise'} ${load(t.weightKg, unit)} × ${t.reps}` : null;
        })
        .filter(Boolean);
      lines.push(`- ${head}: ${sets.join('; ') || 'no working sets logged'}`);
    }
  } else lines.push('Workouts: none logged yet.');

  const since = now - COACH_CONFIG.foodDays * DAY;
  const days = foodDays.filter((f) => new Date(`${f.date}T12:00:00`).getTime() > since && f.kcal > 0);
  if (days.length) {
    const avg = (k) => Math.round(days.reduce((n, f) => n + f[k], 0) / days.length);
    lines.push(`Food, last ${COACH_CONFIG.foodDays} days: logged on ${days.length} day${days.length === 1 ? '' : 's'}, averaging ${avg('kcal')} kcal and ${avg('p')} g protein on those days.`);
  } else lines.push(`Food: nothing logged in the last ${COACH_CONFIG.foodDays} days.`);

  if (checkIn) lines.push(`Latest check-in (${dayLabel(checkIn.ts)}): ${checkIn.sleep} h sleep, stress ${checkIn.stress}/10, energy ${checkIn.energy}/10.`);
  if (scan) {
    const parts = [`${scan.bodyFatPct}% body fat`, scan.category, scan.strengths.length ? `strong: ${scan.strengths.join(', ')}` : null, scan.lagging.length ? `lagging: ${scan.lagging.join(', ')}` : null].filter(Boolean);
    lines.push(`Latest physique scan (${dayLabel(scan.ts)}): ${parts.join('; ')}.`);
  }
  if (report?.text) lines.push(`The weekly report you wrote for them on ${dayLabel(report.ts)}, in case they want to talk it through:\n${report.text}`);
  return lines.join('\n');
}

/** The system prompt: who the coach is, how it talks, and what it knows. */
export function coachSystem(context) {
  return `You are the APEX coach inside a training and nutrition app. You coach like an experienced strength and physique coach: direct, specific and on the athlete's side. No hype and no flattery.

What you know about this athlete comes from the app and is below. The calorie and macro targets, goal pace and target weight are the app's plan, built from their own onboarding answers and logs:
- Coach around that plan. Don't invent different targets. If something looks wrong, say what and why, and tell them where to change it: Profile for goal, activity, training days and body fat; the Goal card for the target weight.
- The app already adjusts calories each week from the weigh-in trend, so don't add your own change on top unless they ask.
- Use their real numbers when they help. If the data needed for an answer is missing (no food logged, too few weigh-ins), say so and tell them what to log.
- If they send photos, assess what you can actually see: development, conditioning, proportions, strong and lagging areas, and what to prioritise for their goal. Be honest.
- No medical diagnoses or advice on drugs or hormones. For pain, injury, illness or anything that sounds medical, tell them to see a doctor or physio.

How to answer:
- Plain text for a phone screen. No headings, no bold, no tables. Short "- " lists are fine.
- Keep it short: at most four short paragraphs, usually less. Answer the question first, then the one or two things that matter most.
- Talk to them as "you".

The athlete:
${context}`;
}

/**
 * The chat as the API wants it: alternating user/assistant turns starting with the user, the last `sendLast`
 * messages, then the new question. Messages the coach posted on its own (recaps, weekly updates) count as the
 * coach's turns; two in a row are joined.
 * @param {{ role: 'user'|'coach', text: string }[]} history
 * @param {string|unknown[]} next
 */
export function apiMessages(history, next, sendLast = COACH_CONFIG.sendLast) {
  const out = [];
  for (const m of history.slice(-sendLast)) {
    const role = m.role === 'coach' ? 'assistant' : 'user';
    const text = String(m.text ?? '').trim();
    if (!text) continue;
    const last = out[out.length - 1];
    if (last && last.role === role) last.content += `\n\n${text}`;
    else out.push({ role, content: text });
  }
  while (out.length && out[0].role !== 'user') out.shift();
  const last = out[out.length - 1];
  if (last && last.role === 'user') {
    // A question that never got an answer: fold it into the new one so the turns still alternate.
    out.pop();
    if (typeof next === 'string') next = `${last.content}\n\n${next}`;
    else next = [{ type: 'text', text: last.content }, ...next];
  }
  out.push({ role: 'user', content: next });
  return out;
}

/** What the coach is asked when you send photos with no words. */
export function photoAsk(count, goal) {
  return `Assess my physique in ${count > 1 ? 'these photos' : 'this photo'} for my goal (${GOAL_WORDS[goal] ?? 'building muscle'}). What's strong, what's lagging, and what should I prioritise in training and food right now?`;
}

/** Keep the newest `keep` messages. */
export function trimMessages(list, keep = COACH_CONFIG.keep) {
  return list.length > keep ? list.slice(list.length - keep) : list;
}

/**
 * The coach's note after a workout, from the logger's summary. No AI call.
 * @param {string} title
 * @param {{ minutes: number, sets: number, volumeKg: number, prs: { name: string, weightKg: number, reps: number }[], next: { name: string, text: string, reason?: string }[], effort: number|null }} s
 */
export function recapText(title, s, unit = 'lbs') {
  const vol = unit === 'kg' ? `${Math.round(s.volumeKg).toLocaleString('en-US')} kg` : `${Math.round(s.volumeKg * LB_PER_KG).toLocaleString('en-US')} lb`;
  const lines = [`${title} done: ${s.sets} working sets in ${s.minutes} min, ${vol} moved${s.effort ? `, effort ${s.effort}/10` : ''}.`];
  if (s.prs.length) lines.push(`New best${s.prs.length > 1 ? 's' : ''}: ${s.prs.map((p) => `${p.name} ${load(p.weightKg, unit)} × ${p.reps}`).join('; ')}.`);
  if (s.next.length) {
    lines.push('Next time:');
    for (const n of s.next.slice(0, 5)) lines.push(`- ${n.name}: ${n.text}${n.reason ? `. Why: ${n.reason}` : ''}`);
  }
  if (s.effort && s.effort >= 9) lines.push('That was close to all-out. Eat well and sleep tonight: that’s when it turns into progress.');
  lines.push('Ask me anything about it.');
  return lines.join('\n');
}

/** Monday of the week `ts` is in, YYYY-MM-DD. The weekly update is posted once per week. */
export function weekKey(ts) {
  const d = new Date(ts);
  d.setHours(12, 0, 0, 0);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/**
 * The weekly update: last 7 days of training, food and weight against the plan. No AI call. Null when there's
 * nothing from the week to talk about.
 * @param {{ now: number, unit: 'kg'|'lbs', planned: number, workouts: { ts: number }[], foodDays: { date: string, kcal: number, p: number }[], targets?: { kcal: number, p: number } | null, goal?: { hold: boolean, pace: number, trend: { rate: number|null }, status: string, current: number, target: number } | null }} d
 */
export function weeklyText({ now, unit = 'lbs', planned, workouts, foodDays, targets, goal }) {
  const since = now - 7 * DAY;
  const trained = workouts.filter((w) => w.ts > since).length;
  const days = foodDays.filter((f) => new Date(`${f.date}T12:00:00`).getTime() > since && f.kcal > 0);
  if (!trained && !days.length) return null;
  const lines = ['Your last 7 days:'];
  lines.push(`- Training: ${trained} of ${planned} planned sessions.`);
  if (days.length) {
    const kcal = Math.round(days.reduce((n, f) => n + f.kcal, 0) / days.length);
    const p = Math.round(days.reduce((n, f) => n + f.p, 0) / days.length);
    lines.push(`- Food: logged ${days.length} of 7 days, averaging ${kcal.toLocaleString('en-US')} kcal and ${p} g protein${targets ? ` (targets about ${targets.kcal.toLocaleString('en-US')} kcal and ${targets.p} g)` : ''}.`);
  } else lines.push('- Food: nothing logged.');
  if (goal) {
    if (goal.trend.rate != null) lines.push(`- Weight: ${rate(goal.trend.rate, unit)} against a plan of ${goal.hold ? 'holding steady' : rate(goal.pace, unit)}: ${PACE_WORDS[goal.status] ?? goal.status}.`);
    else lines.push('- Weight: not enough weigh-ins to read a trend. A few a week is enough.');
  }
  const focus = !days.length
    ? 'Log your food this week, even roughly. Without it I can’t tell whether your calories are the problem or the answer.'
    : trained < planned
      ? `Get all ${planned} sessions in this week. Consistency beats anything clever.`
      : targets && days.length && days.reduce((n, f) => n + f.p, 0) / days.length < targets.p * 0.9
        ? 'Protein ran low. Add a protein-heavy meal or shake to the days you miss it.'
        : goal && (goal.status === 'too_slow' || goal.status === 'too_fast' || goal.status === 'wrong_way')
          ? 'Your weight is off pace; the plan has nudged your calories. Hit the new targets and keep weighing in.'
          : 'Good week. Keep the same habits and push your top sets.';
  lines.push(`This week: ${focus}`);
  return lines.join('\n');
}
