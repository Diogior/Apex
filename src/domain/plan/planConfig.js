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

  // ── Goal validation (goalCheck.js, docs/weight-goal-validation.md) ──────────────────────────────────────────
  // Proposed engineering defaults, not clinically validated thresholds. They only judge the trend: the calories and
  // the lb-a-week paces above don't change.
  check: {
    // COACH DECISION: the 7-day average of your weigh-ins is your trend weight; the 14-day average confirms it.
    shortDays: 7,
    longDays: 14,
    // COACH DECISION: separate days with a weigh-in needed to confirm a target: 5 of the last 7 and 10 of the last 14.
    minDays7: 5,
    minDays14: 10,

    // COACH DECISION: day-to-day change, % of body weight: under 1% normal, 1–2% elevated, over 2% significant.
    elevatedPct: 1,
    significantPct: 2,
    // COACH DECISION: a weigh-in more than `significantPct` from the average of the settled weigh-ins in the
    // `baselineDays` before it (at least `baselineMinDays` of them) opens a jump to watch. Measuring against that
    // earlier average, not yesterday, also catches a climb over three days and doesn't flag the drop back down.
    baselineDays: 7,
    baselineMinDays: 2,
    // COACH DECISION: a jump is watched for at least `observeHours` and `minNewWeighIns` more weigh-ins. It has
    // returned when the last `returnWindow` weigh-ins average within `returnPct` of the earlier average. Still away
    // after `sustainDays`, it is a sustained weight change, never labelled muscle, fat or water. The weigh-ins of a
    // jump that returned stay in your log but stay out of the trend.
    observeHours: 72,
    minNewWeighIns: 3,
    returnWindow: 2,
    returnPct: 1,
    sustainDays: 7,

    // COACH DECISION: "approaching" within this % of the target, by the 7-day average.
    approachPct: 1,

    // COACH DECISION: weekly change ranges, % of body weight a week, and the one each goal is judged by. Recomp is
    // judged by body composition and strength (below), so its weight only needs to stay about level.
    paceRanges: { leanBulk: [0.1, 0.25], bulk: [0.25, 0.5], gentleCut: [-0.5, -0.25], cut: [-1, -0.5], maintain: [-0.25, 0.25] },
    goalRange: { bulk: 'leanBulk', perform: 'leanBulk', cut: 'cut', contest: 'cut', recomp: 'maintain', maintain: 'maintain', lifestyle: 'maintain' },
    // COACH DECISION: a trend faster than this many times the range's outer edge keeps a target at "checking".
    fastFactor: 1.5,
    // COACH DECISION: a rate needs this many weigh-ins over this many days.
    rateMinWeighIns: 4,
    rateMinSpanDays: 7,

    // COACH DECISION: maintenance is confirmed after `holdDays` days in a row with the 7-day average within `holdPct`
    // of the target and at least `holdMinDays7` weigh-ins in each of those weeks.
    holdDays: 28,
    holdPct: 1,
    holdMinDays7: 4,

    // COACH DECISION: confidence is the weakest of three: weigh-in days in the last 14, the longest gap between
    // them, and how far weigh-ins scatter around the trend line (% of body weight). A jump still being watched makes
    // it low. Weigh-in times spread wider than `timeSpreadHours` add a tip to weigh in at the same time.
    confidence: { highDays: 10, moderateDays: 5, highGapDays: 2, moderateGapDays: 4, highSdPct: 0.5, moderateSdPct: 1, timeSpreadHours: 2.5 },

    // COACH DECISION: the ETA comes from your 14- and 28-day trends (settled weigh-ins only), shown as a range.
    // One usable trend is widened by `singleSpread` each way. Slower than `minRateLbWk` or over `maxWeeks` away
    // gives no ETA.
    eta: { windows: [14, 28], minRateLbWk: 0.05, singleSpread: 0.25, maxWeeks: 104 },

    // COACH DECISION: recomp. Two physique scans at least `minScanGapDays` apart (the first up to `scanLookbackDays`
    // before the goal started), and your best e1RM per lift in the goal's first `strengthWindowDays` against the
    // last ones, once the goal is `minWeeks` old. Scan estimates are not measurements, so a change under
    // `bfDropPct` points or `leanGainLb` reads as no change.
    recomp: { minScanGapDays: 14, scanLookbackDays: 28, bfDropPct: 1, leanGainLb: 1.5, strengthWindowDays: 28, minWeeks: 6, strengthChangePct: 2.5, maxReps: 12 },

    // How far back to look for when the weight target was first confirmed (the physique scan must come after it).
    replayDays: 120,
  },
};
