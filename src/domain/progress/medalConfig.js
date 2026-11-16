// Every number behind medals, XP and levels (design: docs/step6-dashboard-more.md, "6b").
// Defaults the design leaves open are marked `// COACH DECISION:`; change values here, not in the logic.

export const TIERS = ['bronze', 'silver', 'gold'];

export const MEDAL_CONFIG = {
  // COACH DECISION: XP per thing you do. XP is worked out from your data each time and never stored.
  xp: { workout: 10, foodDay: 3, weighIn: 2, pr: 25, checkIn: 5 },

  // COACH DECISION: bonus XP for each medal earned, by tier.
  tierXp: { bronze: 50, silver: 100, gold: 250 },

  // COACH DECISION: a level costs `baseCost` XP, and each level after costs `step` more, up to `maxCost`.
  level: { baseCost: 500, step: 50, maxCost: 1000 },

  // COACH DECISION: the steps of each medal line and the tier of each step: [value, tier].
  milestones: {
    sessions: [[10, 'bronze'], [25, 'bronze'], [50, 'silver'], [100, 'gold'], [250, 'gold']],
    prs: [[1, 'bronze'], [10, 'bronze'], [25, 'silver'], [50, 'gold']],
    weighStreak: [[7, 'bronze'], [30, 'silver'], [100, 'gold']],
    foodStreak: [[7, 'bronze'], [30, 'silver'], [100, 'gold']],
    perfectDays: [[1, 'bronze'], [10, 'silver'], [30, 'gold']],
    programs: [[1, 'silver'], [3, 'gold']],
    goals: [[1, 'silver'], [3, 'gold']],
  },
  firstWorkoutTier: 'bronze',

  // COACH DECISION: a month's challenge is the program's sessions per week, scaled to the month; it earns this tier.
  challengeTier: 'silver',
};
