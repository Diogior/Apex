// Every number behind your plan: calories, pace, target and the weekly nudge.
// The plan is built only from what onboarding asked (weight, height, age, sex, activity, goal, training days,
// body fat) and your weigh-ins. Defaults are marked `// COACH DECISION:`; change values here, not in the logic.

export const PLAN_CONFIG = {
  // COACH DECISION: calories a day above or below maintenance for each goal. The goal slider shows these exact numbers.
  dailyDelta: { cut: -500, contest: -500, recomp: -250, maintain: 0, lifestyle: 0, perform: 100, bulk: 200 },

  // COACH DECISION: the weight change each goal should produce, lb a week. It follows from the calories
  // (a day's delta × 7 ÷ 3500) except recomp, where new muscle offsets about half of the deficit on the scale.
  weeklyPace: { cut: -1.0, contest: -1.0, recomp: -0.25, maintain: 0, lifestyle: 0, perform: 0.2, bulk: 0.4 },

  // COACH DECISION: how long a phase runs by default. Start weight + pace × weeks is the suggested target.
  phaseWeeks: { cut: 12, contest: 16, recomp: 12, maintain: 0, lifestyle: 0, perform: 16, bulk: 16 },

  // COACH DECISION: how much of a weight change is lean mass on a gain, and fat on a loss (for body fat at the target).
  leanShareOfGain: 0.5,
  fatShareOfLoss: 0.85,

  // COACH DECISION: daily-life multipliers on the Mifflin-St Jeor resting burn.
  activity: { sedentary: 1.25, lightly_active: 1.4, moderately_active: 1.55, very_active: 1.7, extra_active: 1.9 },

  // COACH DECISION: training days get extra carbs; rest days give them back so the week averages out.
  // The gap between a training day and a rest day never goes over `maxDayGap`.
  trainBonus: 150,
  maxDayGap: 400,

  // COACH DECISION: protein in grams per kg of lean mass, by goal; fat as grams per kg of body weight, with a floor.
  proteinPerKgLean: { cut: 2.8, contest: 3.0, recomp: 2.5, maintain: 2.2, lifestyle: 2.0, perform: 2.2, bulk: 2.2 },
  fatPerKg: 0.9,
  fatMin: 45,

  // COACH DECISION: the lowest calories the plan will ever set.
  calorieFloor: { male: 1500, female: 1200 },

  // COACH DECISION: your pace is on track within this much of the goal pace: the larger of `bandMin` lb a week
  // and `bandShare` of the pace.
  bandMin: 0.25,
  bandShare: 0.5,

  // COACH DECISION: your trend is read from the weigh-ins since the goal started, at most the last `trendDays`.
  // Pace shows after `paceMinWeighIns` weigh-ins over `paceMinSpanDays`; calories only move after the stricter
  // `adjustMinWeighIns` over `adjustMinSpanDays`.
  trendDays: 14,
  paceMinWeighIns: 4,
  paceMinSpanDays: 7,
  adjustMinWeighIns: 6,
  adjustMinSpanDays: 10,

  // COACH DECISION: each lb a week you are off pace moves calories by `kcalPerLbWeek`, never more than `maxAdjust`
  // a day, in steps of `adjustStep`.
  kcalPerLbWeek: 500,
  maxAdjust: 250,
  adjustStep: 50,

  // COACH DECISION: you have reached your target when you are within this many lb of it (or past it).
  reachedWithin: 1,
};
