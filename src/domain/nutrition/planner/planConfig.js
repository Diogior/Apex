// Every tunable number in the meal planner lives here (design: docs/step5d-meal-planner.md).
// Defaults the design leaves open are marked `// COACH DECISION:`; change values here, not in the logic.

export const DIETS = ['everything', 'pescatarian', 'vegetarian', 'vegan'];

/** Things a person can leave out. Each food carries the tags it contains. */
export const AVOID_TAGS = ['dairy', 'egg', 'gluten', 'nuts', 'fish', 'shellfish', 'soy'];

/** Tags each diet rules out (on top of anything the person leaves out). */
export const DIET_BLOCKS = {
  everything: [],
  pescatarian: ['meat'],
  vegetarian: ['meat', 'fish', 'shellfish'],
  vegan: ['meat', 'fish', 'shellfish', 'dairy', 'egg'],
};

export const PLAN_CONFIG = {
  mealCounts: [3, 4, 5, 6],

  // COACH DECISION: default meal hours for each meals-per-day choice.
  defaultHours: {
    3: [8, 13, 19],
    4: [8, 12, 16, 20],
    5: [7, 10, 13, 16, 20],
    6: [7, 10, 13, 16, 19, 21],
  },

  // COACH DECISION: how many meals become snacks (the ones with the smallest gap before them).
  snacksFor: { 3: 0, 4: 0, 5: 1, 6: 2 },

  // COACH DECISION: hours before / after the START of the usual training time. The pre meal is the last
  // meal in the before window; the post meal is the first in the after window (a session is about an hour).
  preWindow: [1, 3],
  postWindow: [1, 3],

  // COACH DECISION: each meal's share of the day, by role and macro. Pre and post only exist on a train day
  // with a training time set; they carry more carbs and little fat.
  weights: {
    breakfast: { p: 1, c: 1, f: 1 },
    main: { p: 1, c: 1, f: 1 },
    pre: { p: 1, c: 1.3, f: 0.4 },
    post: { p: 1, c: 1.6, f: 0.4 },
    snack: { p: 0.6, c: 0.6, f: 0.8 },
  },

  // COACH DECISION: protein never below this in one meal, when the day's protein allows it.
  proteinFloor: { breakfast: 25, main: 25, pre: 25, post: 25, snack: 15 },

  // COACH DECISION: the most protein and carbs one meal is asked to carry, by role. A bigger share goes to the other
  // meals, because no sensible plate or bowl holds more. (The foods' own portion limits do the rest.)
  proteinCap: { breakfast: 80, main: 100, pre: 70, post: 70, snack: 40 },
  carbCap: { breakfast: 140, main: 175, pre: 150, post: 150, snack: 70 },

  // COACH DECISION: the vegetable portion in a main meal, in grams.
  vegGrams: 100,
  // COACH DECISION: a fat food is added to a meal (not pre/post) when its fat share is at least this many grams.
  minFatBudget: 6,
  // COACH DECISION: a carb food is added when the meal's carb share is at least this many grams.
  minCarbBudget: 10,
  // COACH DECISION: breakfast gets a fruit when its carb share is at least this many grams.
  minFruitBudget: 35,
  // COACH DECISION: a pre- or post-workout meal gets a fat food only when its fat share is at least this many grams.
  minWorkoutFat: 12,
  // COACH DECISION: a meal with at least this many grams of carbs gets a second carb food, which takes this share of them.
  secondCarbBudget: 100,
  secondCarbShare: 0.4,
  // COACH DECISION: a meal with at least this many grams of protein gets a second protein food (eggs and egg whites,
  // yogurt and whey), which takes this share of it. One food can't carry a big share at a realistic portion.
  secondProteinBudget: 45,
  secondProteinShare: 0.4,

  // COACH DECISION: how close a day must land. Carbs and fat also get a small absolute allowance.
  tol: { kcalPct: 0.05, kcalMin: 75, proteinPct: 0.05, proteinShort: 5, macroPct: 0.1, macroMinG: 5 },
  // COACH DECISION: the correction pass aims this many grams over the protein target, so rounding lands on the right side.
  proteinBias: 2,

  // COACH DECISION: a protein food is passed over when it would bring more fat than the meal's share plus this many grams.
  leanSlackG: 4,

  // COACH DECISION: how strongly the final tune keeps each meal near its own share of carbs and protein
  // (the day's totals still count more).
  spreadCarbWeight: 0.4,
  spreadProteinWeight: 0.2,

  sizePasses: 4,
  correctionPasses: 12,
  alternativesShown: 12,
};
