import { describe, expect, it } from "vitest";

import { adaptWeeks, carryOver, exposureSignal, muscleDecision, muscleSignals } from "./adapt.js";
import { allWeeks, generatePlan } from "./generate.js";
import { TRAINING_CONFIG as C } from "./trainingConfig.js";

const S = (reps, weightKg, rir, rirTarget = 2) => ({ type: "WRK", reps, weightKg, ...(rir !== undefined && { rir, rirRated: true, rirTarget }) });
let clock = 0;
/** One workout: { muscle: [sets] } using one exercise per muscle, plus optional soreness and pump. */
const rec = (byMuscle, { soreness, pump } = {}) => ({
  ts: ++clock,
  ...(soreness && { soreness }),
  exercises: Object.entries(byMuscle).map(([m, sets]) => ({ exerciseId: `${m}_ex`, primary: m, sets, ...(pump && { feedback: { tension: 3, pump, jointPain: 0 } }) })),
});

describe("exposure signals", () => {
  it("reads load and reps against the previous time", () => {
    expect(exposureSignal([S(10, 62.5)], [S(12, 60)], false).trend).toBe("up");
    expect(exposureSignal([S(11, 60)], [S(10, 60)], false).trend).toBe("up");
    expect(exposureSignal([S(10, 60)], [S(10, 60)], false).trend).toBe("same");
    expect(exposureSignal([S(8, 60)], [S(10, 60)], false).trend).toBe("down");
    expect(exposureSignal([S(10, 50)], [S(10, 60)], false).trend).toBe("same");
    expect(exposureSignal([S(10, 60)], undefined, false).trend).toBeNull();
  });

  it("flags harder sets and fatigue only when ratings are trusted", () => {
    expect(exposureSignal([S(8, 60, 0)], [S(10, 60, 2)], true)).toMatchObject({ trend: "down", harder: true, fatigue: true });
    expect(exposureSignal([S(8, 60, 0)], [S(10, 60, 2)], false)).toMatchObject({ harder: false, fatigue: false });
  });
});

describe("weekly decision per muscle", () => {
  const sig = (x) => ({ exposures: 2, ups: 0, downs: 0, harder: 0, fatigue: 0, sore: null, pump: null, ...x });
  it("follows the recovery and performance table", () => {
    expect(muscleDecision(sig({ sore: 0, pump: 2.5, ups: 1 }))).toMatchObject({ delta: C.adapt.step.recovered });
    expect(muscleDecision(sig({ sore: 0, pump: 1 }))).toMatchObject({ delta: C.adapt.step.recoveredLowPump });
    expect(muscleDecision(sig({ sore: 1 }))).toMatchObject({ delta: 0 });
    expect(muscleDecision(sig({ sore: 2 }))).toMatchObject({ delta: 0 });
    expect(muscleDecision(sig({ sore: 0, downs: 1 }))).toMatchObject({ delta: C.adapt.step.repsFell });
    expect(muscleDecision(sig({ downs: 1, harder: 1 }))).toMatchObject({ delta: C.adapt.step.repsFellHarder });
    expect(muscleDecision(sig({ fatigue: 2, downs: 2, harder: 2 }))).toMatchObject({ deload: true });
    expect(muscleDecision(sig({}))).toMatchObject({ delta: 0 });
    expect(muscleDecision(sig({ exposures: 0 }))).toBeNull();
  });

  it("collects soreness, pump and performance from a week", () => {
    const before = [rec({ chest: [S(10, 60)] })];
    const week = [rec({ chest: [S(11, 60)] }, { soreness: { chest: 0 }, pump: 3 })];
    expect(muscleSignals(week, before, false).chest).toMatchObject({ exposures: 1, ups: 1, sore: 0, pump: 3 });
  });
});

describe("adapting weeks", () => {
  const plan = [
    { deload: false, phaseStart: true },
    { deload: false, phaseStart: false },
    { deload: false, phaseStart: false },
    { deload: false, phaseStart: false },
    { deload: true, phaseStart: false },
    { deload: false, phaseStart: true },
  ];

  it("adds sets week by week to a muscle that recovers and progresses, then carries part into the next block", () => {
    const records = [
      [rec({ chest: [S(10, 60)] }, { soreness: { chest: 0 }, pump: 2 })],
      [rec({ chest: [S(11, 60)] }, { soreness: { chest: 0 }, pump: 2 })],
      [rec({ chest: [S(12, 60)] }, { soreness: { chest: 0 }, pump: 2 })],
      [rec({ chest: [S(9, 62.5)] }, { soreness: { chest: 1 }, pump: 2 })],
    ];
    const out = adaptWeeks(plan, records, false);
    expect(out[0].offsets.chest).toBeUndefined();
    expect(out[1].offsets.chest).toBe(1);
    expect(out[1].changes.chest.reason).toMatch(/recovered early/);
    expect(out[2].offsets.chest).toBe(2);
    expect(out[3].offsets.chest).toBe(3);
    expect(out[4].changes).toEqual({});
    expect(out[5].offsets.chest).toBe(carryOver(3));
    expect(out[5].changes.chest.reason).toMatch(/carried over/);
  });

  it("takes sets away when reps fall", () => {
    const records = [[rec({ quads: [S(10, 100)] })], [rec({ quads: [S(8, 100)] })]];
    const out = adaptWeeks(plan, records, false);
    expect(out[2].offsets.quads).toBe(C.adapt.step.repsFell);
  });

  it("deloads one fatigued muscle, then resumes no higher than the plan", () => {
    const records = [
      [rec({ chest: [S(10, 60, 2)] }), rec({ chest: [S(10, 60, 2)] })],
      [rec({ chest: [S(8, 60, 0)] }), rec({ chest: [S(6, 60, 0)] })],
    ];
    const out = adaptWeeks(plan, records, true);
    expect(out[2].muscleDeload.chest).toMatch(/lighter week/);
    expect(out[2].earlyDeload).toBeNull();
    expect(out[3].offsets.chest ?? 0).toBeLessThanOrEqual(0);
  });

  it("deloads the whole week early when most muscles are fatigued, then starts a fresh block", () => {
    const fresh = { chest: [S(10, 60, 2)], quads: [S(10, 100, 2)] };
    const tired = { chest: [S(8, 60, 0)], quads: [S(8, 100, 0)] };
    const records = [[rec(fresh), rec(fresh)], [rec(tired), rec({ chest: [S(6, 60, 0)], quads: [S(6, 100, 0)] })]];
    const out = adaptWeeks(plan, records, true);
    expect(out[2].earlyDeload).toMatch(/2 of 2 muscles/);
    expect(Object.keys(out[3].changes).every((m) => /carried over/.test(out[3].changes[m].reason))).toBe(true);
  });

  it("never stacks an early deload right before a planned one", () => {
    const tired = { chest: [S(8, 60, 0)], quads: [S(8, 100, 0)] };
    const fresh = { chest: [S(10, 60, 2)], quads: [S(10, 100, 2)] };
    const records = [[], [], [rec(fresh), rec(fresh)], [rec(tired), rec({ chest: [S(6, 60, 0)], quads: [S(6, 100, 0)] })]];
    expect(adaptWeeks(plan, records, true)[4].earlyDeload).toBeNull();
  });

  it("caps how far a muscle moves from the plan", () => {
    const weeks = Array.from({ length: 12 }, (_, i) => ({ deload: false, phaseStart: i === 0 }));
    const records = weeks.map((_, i) => [rec({ chest: [S(10 + i, 60)] }, { soreness: { chest: 0 }, pump: 1 })]);
    const out = adaptWeeks(weeks, records, false);
    expect(Math.max(...out.map((w) => w.offsets.chest ?? 0))).toBe(C.adapt.maxOffset);
  });
});

describe("generatePlan with adaptation", () => {
  const opts = { programId: "the_ascent", goal: "bulk", level: "intermediate" };
  const base = allWeeks(generatePlan(opts));

  it("is unchanged without logged workouts", () => {
    const adapted = allWeeks(generatePlan({ ...opts, adaptation: { records: [], trusted: false } }));
    expect(adapted.map((w) => w.targets)).toEqual(base.map((w) => w.targets));
    expect(adapted.some((w) => w.adapt)).toBe(false);
  });

  it("raises a recovered muscle's sets next week and says why", () => {
    const m = Object.keys(base[0].targets)[0];
    const records = [[rec({ [m]: [S(10, 50)] }, { soreness: { [m]: 0 }, pump: 2 })]];
    const w1 = allWeeks(generatePlan({ ...opts, adaptation: { records, trusted: false } }))[1];
    expect(w1.adapt.changes[m].reason).toMatch(/recovered early/);
    expect(w1.targets[m]).toBeGreaterThanOrEqual(base[1].targets[m]);
  });

  it("turns a week into a deload when most muscles are fatigued", () => {
    const muscles = Object.keys(base[0].targets);
    const fresh = Object.fromEntries(muscles.map((m) => [m, [S(10, 50, 2)]]));
    const tired = (reps) => Object.fromEntries(muscles.map((m) => [m, [S(reps, 50, 0)]]));
    const records = [[rec(fresh), rec(fresh)], [rec(tired(7)), rec(tired(5))]];
    const w2 = allWeeks(generatePlan({ ...opts, adaptation: { records, trusted: true } }))[2];
    expect(w2.type).toBe("deload");
    expect(w2.adapt.earlyDeload).toBeTruthy();
    for (const m of muscles) expect(w2.targets[m]).toBeLessThanOrEqual(base[2].targets[m]);
  });

  it("restarts priority muscles at the first block's range every block", () => {
    const plan = generatePlan({ ...opts, priorityMuscles: ["chest"] });
    const firstWeeks = plan.phases.map((p) => p.weeks[0].targets.chest);
    expect(new Set(firstWeeks).size).toBe(1);
  });
});
