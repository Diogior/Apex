import { describe, expect, it, vi, afterEach } from "vitest";
import {
  analyzeWeightTrend,
  calcProtocol,
  classifyRate,
  computeBMR,
  computeBodyComp,
  computeGoalConfig,
  computeE1RM,
  computeTDEE,
  computeWeighInStreak,
  getGoalRateInfo,
  computeUserState,
  computeNutritionTargets,
  computeGoalVector,
  computeNutritionAdjustment,

  linearRegression,
} from "./engine.js";

// Height is stored in inches, weight in pounds.
const male = { weight: 180, height: 70, age: 26, sex: "male", level: "intermediate", activity: "moderately_active" };

describe("linearRegression", () => {
  it("recovers a perfect line", () => {
    const r = linearRegression([{ x: 0, y: 1 }, { x: 1, y: 3 }, { x: 2, y: 5 }]);
    expect(r.slope).toBeCloseTo(2);
    expect(r.intercept).toBeCloseTo(1);
    expect(r.r2).toBeCloseTo(1);
  });

  it("is flat with fewer than two points or no spread in x", () => {
    expect(linearRegression([{ x: 0, y: 4 }])).toEqual({ slope: 0, intercept: 4, r2: 0 });
    expect(linearRegression([{ x: 1, y: 2 }, { x: 1, y: 4 }]).slope).toBe(0);
  });
});

describe("body composition and energy", () => {
  it("estimates BMI and body fat from the Deurenberg formula with a training-age adjustment", () => {
    const bc = computeBodyComp(male);
    // 180 lb = 81.6 kg; 70 in = 1.778 m; BMI 25.8
    expect(bc.weightKg).toBe(81.6);
    expect(bc.bmi).toBe(25.8);
    // 1.2 * 25.83 + 0.23 * 26 - 16.2 = 20.8, minus 2 for intermediate = 18.8
    expect(bc.bfPct).toBe(18.8);
  });

  it("clamps body fat to a sane range", () => {
    expect(computeBodyComp({ ...male, weight: 400, age: 80, level: "beginner" }).bfPct).toBe(45);
  });

  it("uses Mifflin-St Jeor for BMR", () => {
    // 10 * 81.6 + 6.25 * 177.8 - 5 * 26 + 5 = 1802.25
    expect(computeBMR(male)).toBe(1802);
    // Same person, female constant (-161 instead of +5)
    expect(computeBMR({ ...male, sex: "female" })).toBe(1636);
  });

  it("multiplies BMR by the chosen activity level", () => {
    const { tdee, pal } = computeTDEE(male, 1802);
    expect(pal).toBe(1.55);
    expect(tdee).toBe(Math.round(1802 * 1.55));
  });

  it("adds a premium for very muscular athletes (FFMI over 24)", () => {
    const big = { ...male, weight: 230, level: "competitor" };
    const { tdee, pal } = computeTDEE(big, 2000);
    expect(tdee).toBe(Math.round(2000 * pal * 1.08));
  });
});

describe("rate of change", () => {
  it("knows each goal's healthy band", () => {
    expect(getGoalRateInfo("bulk")).toMatchObject({ min: 0.25, max: 0.75, dir: 1 });
    expect(getGoalRateInfo("unknown")).toBeNull();
  });

  it("grades a bulk", () => {
    const info = getGoalRateInfo("bulk");
    expect(classifyRate(0.5, info).label).toBe("On track");
    expect(classifyRate(0.1, info).label).toBe("Too slow");
    expect(classifyRate(1.1, info).label).toBe("Too fast");
  });

  it("grades a cut, where losing faster is more negative", () => {
    const info = getGoalRateInfo("cut");
    expect(classifyRate(-0.75, info).label).toBe("On track");
    expect(classifyRate(-0.2, info).label).toBe("Too slow");
    expect(classifyRate(-1.4, info).label).toBe("Too fast");
  });

  it("measures a weekly trend from daily weigh-ins", () => {
    const day = 86400000;
    const now = Date.now();
    // Gaining 0.1 lb a day = 0.7 lb a week
    const log = Array.from({ length: 10 }, (_, i) => ({ ts: now - (9 - i) * day, weight: 180 + i * 0.1 }));
    const t = analyzeWeightTrend(log);
    expect(t.rate).toBeCloseTo(0.7, 2);
    expect(t.classification).toBe("gaining_moderate");
    expect(t.confidence).toBeCloseTo(1, 2);
  });

  it("refuses to guess a trend from fewer than three weigh-ins", () => {
    expect(analyzeWeightTrend([{ ts: 1, weight: 180 }]).classification).toBe("insufficient_data");
  });
});

describe("strength", () => {
  it("estimates a one-rep max with Epley", () => {
    // 225 x 5 -> 225 * (1 + 5/30) = 262.5
    expect(computeE1RM(225, 5)).toBe(263);
    expect(computeE1RM(0, 5)).toBe(0);
  });
});

describe("weigh-in streak", () => {
  afterEach(() => vi.useRealTimers());

  it("counts consecutive days ending today", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 9, 14, 9, 0));
    const day = 86400000;
    const now = Date.now();
    const log = [0, 1, 2, 4].map((d) => ({ ts: now - d * day, weight: 180 }));
    const s = computeWeighInStreak(log);
    expect(s.loggedToday).toBe(true);
    expect(s.current).toBe(3);
    expect(s.urgency).toBe("none");
  });

  it("raises urgency the longer the gap", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 9, 14, 9, 0));
    const s = computeWeighInStreak([{ ts: Date.now() - 4 * 86400000, weight: 180 }]);
    expect(s.loggedToday).toBe(false);
    expect(s.urgency).toBe("danger");
  });
});

describe("post-show protocol calculator", () => {
  // Regression: calcProtocol referenced a colour object that didn't exist at module
  // level, so the calculator threw "C is not defined" whenever it ran.
  it("runs for both modes without throwing", () => {
    for (const mode of ["reverse", "maintenance"]) {
      const proto = calcProtocol({ stageWeight: "175", stageCalories: "1800", prepWeeks: "16", sex: "male", mode });
      expect(proto).toBeTruthy();
    }
  });
});

describe("measured body fat", () => {
  it("uses a scanned or entered body fat instead of the BMI estimate", () => {
    expect(computeBodyComp({ ...male, bfPct: 12 }).bfPct).toBe(12);
    expect(computeBodyComp({ ...male, bfPct: "14.5" }).bfPct).toBe(14.5);
  });

  it("ignores missing or impossible values", () => {
    expect(computeBodyComp({ ...male, bfPct: null }).bfPct).toBe(18.8);
    expect(computeBodyComp({ ...male, bfPct: 90 }).bfPct).toBe(18.8);
  });

  it("recalibrates goal targets from the measured value and current weight", () => {
    const estimated = computeGoalConfig({ ...male, goal: "cut" });
    const scanned = computeGoalConfig({ ...male, goal: "cut", bfPct: 14, weight: 176 });
    expect(scanned.startBfPct).toBe(14);
    expect(scanned.startWeight).toBeCloseTo(176, 0); // round-trips through kg
    expect(scanned.effectiveGoalWeight).not.toBe(estimated.effectiveGoalWeight);
  });
});

describe("perform goal (small performance surplus, added for the phone onboarding)", () => {
  const user = { weight: 180, height: 70, age: 28, sex: "male", level: "intermediate", goal: "perform", activity: "moderately_active" };
  const state = computeUserState(user, [], null);
  const t = computeNutritionTargets(user, state, true);

  it("sits above maintenance but well below a bulk", () => {
    const bulk = computeNutritionTargets({ ...user, goal: "bulk" }, computeUserState({ ...user, goal: "bulk" }, [], null), true);
    const maintain = computeNutritionTargets({ ...user, goal: "maintain" }, computeUserState({ ...user, goal: "maintain" }, [], null), true);
    expect(t.weeklyDelta).toBeGreaterThan(0);
    expect(t.weeklyDelta).toBeLessThan(bulk.weeklyDelta);
    expect(t.weeklyAvg).toBeGreaterThan(maintain.weeklyAvg);
  });

  it("has its own goal vector and rate info", () => {
    expect(computeGoalVector("perform").performance).toBeGreaterThan(0.5);
    expect(getGoalRateInfo("perform")).toMatchObject({ dir: 1 });
  });
});

describe("computeNutritionAdjustment", () => {
  // A cut from 200 to 185 at a pace of 0.75 lb a week; idealWeeklyRate is stored as a size, not signed.
  const cut = { idealWeeklyRate: 0.75, isDualTarget: false, startWeight: 200, effectiveGoalWeight: 185 };
  const bulk = { idealWeeklyRate: 0.4, isDualTarget: false, startWeight: 180, effectiveGoalWeight: 190 };
  const trend = (rate) => ({ rate, dataPoints: 14, confidence: 0.9 });

  it("leaves a cut alone while it is on pace", () => {
    expect(computeNutritionAdjustment(cut, trend(-0.75))).toBe(0);
    expect(computeNutritionAdjustment(cut, trend(-0.7))).toBe(0);
  });

  it("takes calories off a cut that has stalled or is going the wrong way", () => {
    expect(computeNutritionAdjustment(cut, trend(0))).toBe(-300);
    expect(computeNutritionAdjustment(cut, trend(-0.3))).toBe(-225);
    expect(computeNutritionAdjustment(cut, trend(0.5))).toBe(-300);
  });

  it("adds calories to a cut that is dropping too fast", () => {
    expect(computeNutritionAdjustment(cut, trend(-1.25))).toBe(250);
  });

  it("works the other way for a bulk", () => {
    expect(computeNutritionAdjustment(bulk, trend(0.4))).toBe(0);
    expect(computeNutritionAdjustment(bulk, trend(0.1))).toBe(150);
    expect(computeNutritionAdjustment(bulk, trend(1.0))).toBe(-300);
  });

  it("follows a target you set yourself", () => {
    // A cut whose target the person moved above the starting weight now aims up.
    expect(computeNutritionAdjustment({ ...cut, effectiveGoalWeight: 205 }, trend(0))).toBe(300);
  });

  it("does nothing without a direction, enough data, or a clear trend", () => {
    expect(computeNutritionAdjustment({ ...cut, effectiveGoalWeight: 200 }, trend(0))).toBe(0);
    expect(computeNutritionAdjustment({ ...cut, isDualTarget: true }, trend(0))).toBe(0);
    expect(computeNutritionAdjustment(cut, { rate: 0, dataPoints: 5, confidence: 0.9 })).toBe(0);
    expect(computeNutritionAdjustment(cut, { rate: 0, dataPoints: 14, confidence: 0.3 })).toBe(0);
    expect(computeNutritionAdjustment(null, trend(0))).toBe(0);
  });
});
