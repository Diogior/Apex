// Daily calorie and macro targets for the phone, with train-day and rest-day goals. They come from your plan
// (src/domain/plan): maintenance + your goal's calories + this week's nudge, split by your training days.
import { planTargets } from '../plan/plan.js';

const day = ({ kcal, p, c, f }) => ({ kcal, p, c, f });

/**
 * @param {object} user  apex_user_v1 profile (the onboarding answers)
 * @param {{ weightLb?: number, daysPerWeek?: number, adjustment?: number }} [opts]
 * @returns {{ train: {kcal,p,c,f}, rest: {kcal,p,c,f}, cycling: boolean, source: string }}
 */
export function dayTargets(user, { weightLb, daysPerWeek = 4, adjustment = 0 } = {}) {
  const plan = planTargets(user, { weightLb, daysPerWeek, adjustment });
  if (plan) return { train: day(plan.train), rest: day(plan.rest), cycling: plan.cycling, source: 'plan' };
  const w = parseFloat(user?.weight) || 180;
  const cut = user?.goal === 'cut' || user?.goal === 'contest';
  // Calories first, then protein and fat from body weight; carbs are what is left, so the macros add up to the calories.
  const p = Math.round(w);
  const f = Math.round(w * 0.4);
  const fallback = (kcal) => ({ kcal, p, c: Math.max(0, Math.round((kcal - 4 * p - 9 * f) / 4)), f });
  const kcal = Math.round(w * (cut ? 13 : 16));
  return { train: fallback(kcal), rest: fallback(Math.round(kcal * 0.88)), cycling: false, source: 'fallback' };
}

/** The target for a day type. When cycling is off both days use the train numbers. */
export function targetFor(targets, isTrainDay) {
  return targets.cycling && !isTrainDay ? targets.rest : targets.train;
}
