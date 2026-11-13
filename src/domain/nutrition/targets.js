// Daily calorie and macro targets for the phone: the same engine as the web app,
// with train-day and rest-day goals. The contest rebound protocol is not ported yet.
import { computeNutritionTargets, computeUserState } from '../engine.js';

/**
 * @param {object} user  apex_user_v1 profile
 * @param {{calAdjustment?: number, weightLog?: any[]}} [opts]
 * @returns {{ train: {kcal,p,c,f}, rest: {kcal,p,c,f}, cycling: boolean, source: string }}
 */
export function dayTargets(user, { calAdjustment = 0, weightLog = [] } = {}) {
  if (user?.weight && user?.height && user?.age) {
    const state = computeUserState(user, weightLog, null);
    const t = computeNutritionTargets(user, state, true, calAdjustment);
    const r = computeNutritionTargets(user, state, false, calAdjustment);
    return {
      train: { kcal: t.cal, p: t.p, c: t.c, f: t.f },
      rest: { kcal: r.cal, p: r.p, c: r.c, f: r.f },
      cycling: !!t.cyclingActive,
      source: t.source,
    };
  }
  const w = parseFloat(user?.weight) || 180;
  const cut = user?.goal === 'cut' || user?.goal === 'contest';
  // Calories first, then protein and fat from body weight; carbs are what is left, so the macros add up to the calories.
  const p = Math.round(w);
  const f = Math.round(w * 0.4);
  const day = (kcal) => ({ kcal, p, c: Math.max(0, Math.round((kcal - 4 * p - 9 * f) / 4)), f });
  const kcal = Math.round(w * (cut ? 13 : 16));
  return { train: day(kcal), rest: day(Math.round(kcal * 0.88)), cycling: false, source: 'fallback' };
}

/** The target for a day type. When cycling is off both days use the train numbers. */
export function targetFor(targets, isTrainDay) {
  return targets.cycling && !isTrainDay ? targets.rest : targets.train;
}
