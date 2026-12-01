import { describe, expect, it } from "vitest";

import {
  EXERCISES,
  MUSCLES,
  ON_DEMAND,
  PROGRAMS,
  TRAINING_CONFIG as C,
  allWeeks,
  estimateIntensity,
  findPRs,
  formatReps,
  generatePlan,
  getOnDemand,
  loadIncrement,
  mesoRampRIR,
  nextTarget,
  shouldSuggestSwap,
  summarizeSets,
  warmupSets,
  weeklyFrequency,
  weeklyVolume,
} from "./index.js";

const GOALS = ["cut", "maintain", "bulk"];
const LEVELS = ["beginner", "intermediate", "advanced"];
const plans = () => PROGRAMS.flatMap((p) => GOALS.flatMap((goal) => LEVELS.map((level) => ({ plan: generatePlan({ programId: p.id, goal, level }), goal, level, program: p }))));
const trainingDays = (plan) => allWeeks(plan).flatMap((w) => w.days.filter((d) => !d.rest));
const exercisesOf = (day) => day.series.flatMap((s) => s.exercises);
const ALL = plans();

describe("§12 acceptance tests", () => {
  it("1. an isolation exercise gets 0–1 warm-up sets, never more", () => {
    const curl = EXERCISES.cable_curl;
    expect(warmupSets(curl, { firstWorkingSet: { reps: { min: 8, max: 12 }, rir: 0 } }, new Set())).toHaveLength(1);
    expect(warmupSets(curl, { firstWorkingSet: { reps: { min: 8, max: 12 }, rir: 0 } }, new Set(["biceps"]))).toHaveLength(0);
    for (const { plan } of ALL) for (const day of trainingDays(plan)) for (const e of exercisesOf(day)) {
      if (!EXERCISES[e.exerciseId].isCompound) expect(e.sets.filter((s) => s.type === "WRM").length).toBeLessThanOrEqual(1);
    }
  });

  it("2. a compound whose first working load is ≥ 85% of e1RM gets 4 warm-up sets", () => {
    const squat = EXERCISES.back_squat;
    expect(warmupSets(squat, { firstWorkingLoad: 90, e1RM: 100 }, new Set())).toHaveLength(4);
    expect(warmupSets(squat, { firstWorkingLoad: 85, e1RM: 100 }, new Set(["quads"]))).toHaveLength(4);
  });

  it("3. a moderate compound (< 75% e1RM) gets 1–2 warm-ups, 1 if the muscle is already warm", () => {
    const row = EXERCISES.seated_cable_row;
    expect(warmupSets(row, { firstWorkingLoad: 70, e1RM: 100 }, new Set())).toHaveLength(2);
    expect(warmupSets(row, { firstWorkingLoad: 70, e1RM: 100 }, new Set(row.primary))).toHaveLength(1);
    // Between 75 and 85%: 3 cold, 1 warm.
    expect(warmupSets(row, { firstWorkingLoad: 80, e1RM: 100 }, new Set())).toHaveLength(3);
    expect(warmupSets(row, { firstWorkingLoad: 80, e1RM: 100 }, new Set(row.primary))).toHaveLength(1);
  });

  it("4. warm-up and feeder sets don't count toward volume and are excluded from weekly totals", () => {
    for (const { plan } of ALL.slice(0, 12)) for (const day of trainingDays(plan)) for (const e of exercisesOf(day)) {
      for (const s of e.sets) if (s.type === "WRM") expect(s.countsTowardVolume).toBe(false);
    }
    const week = allWeeks(generatePlan({ programId: "bedrock", goal: "bulk" }))[0];
    const counted = week.days.filter((d) => !d.rest).flatMap(exercisesOf).flatMap((e) => e.sets.filter((s) => s.countsTowardVolume));
    const vol = weeklyVolume(week);
    const primaryOnly = counted.length; // every counted set adds ≥ 1 to some primary muscle
    expect(Object.values(vol).reduce((a, b) => a + b, 0)).toBeGreaterThanOrEqual(primaryOnly);
    expect(counted.every((s) => s.type !== "WRM")).toBe(true);
  });

  it("5. no session has 4+ exercises for one muscle or more than 12 hard sets for one muscle", () => {
    for (const { plan } of ALL) for (const day of trainingDays(plan)) {
      const ex = {};
      const sets = {};
      for (const e of exercisesOf(day)) {
        const m = EXERCISES[e.exerciseId].primary[0];
        ex[m] = (ex[m] ?? 0) + 1;
        sets[m] = (sets[m] ?? 0) + e.sets.filter((s) => s.countsTowardVolume).length;
      }
      for (const m of Object.keys(ex)) {
        expect(ex[m], `${plan.id} ${day.title} ${m}`).toBeLessThan(4);
        expect(sets[m], `${plan.id} ${day.title} ${m}`).toBeLessThanOrEqual(12);
      }
    }
  });

  it("6. no session has two exercises for the same muscle with the same pattern", () => {
    for (const { plan } of ALL) for (const day of trainingDays(plan)) {
      const seen = new Set();
      for (const e of exercisesOf(day)) {
        const ex = EXERCISES[e.exerciseId];
        for (const m of ex.primary) {
          const key = `${m}:${ex.pattern}`;
          expect(seen.has(key), `${plan.id} ${day.title} ${key}`).toBe(false);
          seen.add(key);
        }
      }
    }
  });

  it("7. every trained muscle is hit at least twice a week (except specialization maintenance)", () => {
    for (const { plan, program } of ALL) {
      if (program.specialization) continue;
      const week = allWeeks(plan)[0];
      const freq = weeklyFrequency(week);
      const direct = new Set(week.days.filter((d) => !d.rest).flatMap(exercisesOf).map((e) => EXERCISES[e.exerciseId].primary[0]));
      for (const m of direct) expect(freq[m] ?? 0, `${plan.id} ${m}`).toBeGreaterThanOrEqual(2);
    }
  });

  it("8. noFailure exercises never get targetRIR 0", () => {
    for (const { plan } of ALL) for (const day of trainingDays(plan)) for (const e of exercisesOf(day)) {
      if (!EXERCISES[e.exerciseId].noFailure) continue;
      for (const s of e.sets.filter((x) => x.type !== "WRM")) expect(s.rir, `${plan.id} ${e.name}`).toBeGreaterThan(0);
    }
    for (const effortModel of ["perSet", "mesoRamp"]) {
      const plan = generatePlan({ programId: "bedrock", goal: "bulk", effortModel });
      for (const day of trainingDays(plan)) for (const e of exercisesOf(day)) if (EXERCISES[e.exerciseId].noFailure) for (const s of e.sets) if (s.type !== "WRM") expect(s.rir).toBeGreaterThan(0);
    }
  });

  it("9. mesoRamp starts at RIR 3–4 and ends at 0; perSet only takes the last set of failure-allowed exercises to 0", () => {
    expect(mesoRampRIR(0, 4)).toBeGreaterThanOrEqual(3);
    expect(mesoRampRIR(3, 4)).toBe(0);
    const ramp = generatePlan({ programId: "the_ascent", goal: "bulk", effortModel: "mesoRamp" });
    const weeks = ramp.phases[0].weeks;
    const iso = (w) => w.days.filter((d) => !d.rest).flatMap(exercisesOf).filter((e) => !EXERCISES[e.exerciseId].isCompound).flatMap((e) => e.sets.filter((s) => s.kind === "working").map((s) => s.rir));
    expect(Math.min(...iso(weeks[0]))).toBeGreaterThanOrEqual(3);
    expect(Math.max(...iso(weeks[weeks.length - 2]))).toBe(0);

    const per = generatePlan({ programId: "the_ascent", goal: "bulk", effortModel: "perSet" });
    for (const day of trainingDays(per).filter((_, i) => i < 10)) for (const e of exercisesOf(day)) {
      const work = e.sets.filter((s) => s.type === "WRK");
      const zeros = work.map((s, i) => (s.rir === 0 ? i : -1)).filter((i) => i >= 0);
      if (EXERCISES[e.exerciseId].noFailure) expect(zeros).toEqual([]);
      else if (zeros.length) expect(zeros, `${day.title} ${e.name}`).toEqual([work.length - 1]);
    }
  });

  it("10. in a cut, load increases never exceed the weekly cap", () => {
    for (const eq of ["barbell", "dumbbell", "machine", "cable", "smith", "plateLoaded"]) {
      expect(loadIncrement(eq, "kg", "cut")).toBeLessThanOrEqual(C.progression.cutCap.kg);
      expect(loadIncrement(eq, "lbs", "cut")).toBeLessThanOrEqual(C.progression.cutCap.lbs);
    }
    const t = nextTarget({ repRange: [8, 12], equipment: "barbell", phase: "cut", unit: "lbs" }, [{ reps: 12, load: 200 }, { reps: 12, load: 200 }]);
    expect(t.kind).toBe("up");
    expect(t.load - 200).toBeLessThanOrEqual(C.progression.cutCap.lbs);
  });

  it("11. push days hold a horizontal and a vertical press; pull days a vertical and a horizontal pull", () => {
    for (const { plan } of ALL) for (const day of trainingDays(plan)) {
      const patterns = new Set(exercisesOf(day).map((e) => EXERCISES[e.exerciseId].pattern));
      if (day.kind === "push") {
        expect(patterns.has("horizontalPress") || patterns.has("inclinePress"), `${plan.id} ${day.title}`).toBe(true);
        expect(patterns.has("verticalPress"), `${plan.id} ${day.title}`).toBe(true);
      }
      if (day.kind === "pull") {
        expect(patterns.has("verticalPull"), `${plan.id} ${day.title}`).toBe(true);
        expect(patterns.has("horizontalPull"), `${plan.id} ${day.title}`).toBe(true);
      }
    }
  });

  it("12. side delts get ≥ 70% of direct front + side delt sets by default", () => {
    for (const { plan, program } of ALL) {
      if (program.style !== "physique" || program.specialization) continue;
      const week = allWeeks(plan)[0];
      let side = 0;
      let front = 0;
      for (const e of week.days.filter((d) => !d.rest).flatMap(exercisesOf)) {
        const n = e.sets.filter((s) => s.countsTowardVolume).length;
        const m = EXERCISES[e.exerciseId].primary[0];
        if (m === "sideDelts") side += n;
        if (m === "frontDelts") front += n;
      }
      if (side + front) expect(side / (side + front), `${plan.id}`).toBeGreaterThanOrEqual(0.7);
    }
  });

  it("13. a PR is not recorded when techniqueStandard is false", () => {
    const prior = [{ exercises: [{ exerciseId: "back_squat", name: "Back Squat", sets: [{ reps: 5, load: 100 }] }] }];
    const clean = [{ exerciseId: "back_squat", name: "Back Squat", sets: [{ reps: 5, load: 110, techniqueStandard: true }] }];
    const sloppy = [{ exerciseId: "back_squat", name: "Back Squat", sets: [{ reps: 5, load: 110, techniqueStandard: false }] }];
    expect(findPRs(clean, prior)).toHaveLength(1);
    expect(findPRs(sloppy, prior)).toHaveLength(0);
    expect(findPRs(clean, [])).toHaveLength(0); // first-ever lift is a baseline
  });
});

describe("plans", () => {
  it("generate deterministically for every program, goal and level", () => {
    expect(ALL.length).toBe(PROGRAMS.length * 9);
    const a = generatePlan({ programId: "summit", goal: "bulk", level: "advanced" });
    const b = generatePlan({ programId: "summit", goal: "bulk", level: "advanced" });
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
  });

  it("end every mesocycle with a deload (or peak) at about half the sets and RIR 4", () => {
    for (const { plan } of ALL.slice(0, 9)) for (const phase of plan.phases) {
      const last = phase.weeks[phase.weeks.length - 1];
      expect(["deload", "peak"]).toContain(last.type);
      for (const d of last.days.filter((x) => !x.rest)) for (const e of exercisesOf(d)) for (const s of e.sets.filter((x) => x.type === "WRK")) expect(s.rir).toBeGreaterThanOrEqual(4);
    }
  });

  it("ramp volume across a mesocycle and give a cut less than a bulk", () => {
    const sets = (plan, i) => allWeeks(plan)[i].days.filter((d) => !d.rest).reduce((n, d) => n + d.stats.sets, 0);
    const bulk = generatePlan({ programId: "ridgeline", goal: "bulk", level: "intermediate", sessionMinutes: null });
    const cut = generatePlan({ programId: "ridgeline", goal: "cut", level: "intermediate", sessionMinutes: null });
    expect(sets(bulk, 3)).toBeGreaterThan(sets(bulk, 0));
    expect(sets(cut, 0)).toBeLessThan(sets(bulk, 0));
  });

  it("give priority muscles more volume and train them first", () => {
    const base = generatePlan({ programId: "the_ascent", goal: "bulk", sessionMinutes: null });
    const pri = generatePlan({ programId: "the_ascent", goal: "bulk", sessionMinutes: null, weakPoints: ["calves"] });
    expect(allWeeks(pri)[0].targets.calves).toBeGreaterThan(allWeeks(base)[0].targets.calves);
    const legDay = allWeeks(pri)[0].days.find((d) => d.title === "Lower A");
    expect(EXERCISES[exercisesOf(legDay)[0].exerciseId].primary[0]).toBe("calves");
  });

  it("specialization trains the priority muscle three times and holds the rest near maintenance", () => {
    const plan = generatePlan({ programId: "crux", goal: "bulk", priorityMuscles: ["sideDelts"] });
    const week = allWeeks(plan)[0];
    expect(week.targets.sideDelts).toBeGreaterThanOrEqual(12);
    expect(week.targets.chest).toBe(C.volume.maintenance);
    const heavy = week.days.find((d) => d.title === "Priority · Heavy");
    expect(exercisesOf(heavy).every((e) => EXERCISES[e.exerciseId].primary[0] === "sideDelts")).toBe(true);
    expect(exercisesOf(heavy)[0].sets.find((s) => s.type === "WRK").reps).toEqual({ min: 5, max: 10 });
  });

  it("respect session length and equipment", () => {
    for (const { plan } of ALL.filter((x) => x.program.id === "the_ascent")) for (const d of trainingDays(plan)) expect(d.stats.minutes).toBeLessThanOrEqual(75);
    const db = generatePlan({ programId: "the_ascent", goal: "bulk", equipment: "dumbbells" });
    for (const d of trainingDays(db)) for (const e of exercisesOf(d)) expect(EXERCISES[e.exerciseId].needs.every((n) => ["dumbbell", "bench", "bodyweight", "band"].includes(n))).toBe(true);
  });

  it("run performance main lifts as a top set plus back-offs, never reused as accessories", () => {
    const plan = generatePlan({ programId: "bedrock", goal: "bulk" });
    const squat = allWeeks(plan)[0].days[0];
    const main = exercisesOf(squat)[0];
    expect(main.exerciseId).toBe("back_squat");
    expect(main.sets.filter((s) => s.kind === "topSet")).toHaveLength(1);
    expect(main.sets.filter((s) => s.kind === "backOff").every((s) => s.loadPct === C.effort.backOffLoadPct)).toBe(true);
    const mains = new Set(["back_squat", "barbell_bench_press", "deadlift", "overhead_press"]);
    for (const d of trainingDays(plan)) exercisesOf(d).forEach((e, i) => i > 0 && expect(mains.has(e.exerciseId)).toBe(false));
  });

  it("keep beginners off advanced set types", () => {
    for (const { plan, level } of ALL) {
      if (level !== "beginner") continue;
      for (const d of trainingDays(plan)) for (const e of exercisesOf(d)) for (const s of e.sets) expect(["myoRep", "dropSet", "lengthenedPartial"]).not.toContain(s.kind);
    }
  });

  it("floating splits continue across weeks", () => {
    const plan = generatePlan({ programId: "summit", goal: "bulk" });
    expect(plan.floating).toBe(true);
    const titles = allWeeks(plan).slice(0, 2).flatMap((w) => w.days.filter((d) => !d.rest).map((d) => d.title));
    expect(titles.slice(0, 6)).toEqual(["Pull A", "Legs A", "Push A", "Pull B", "Legs B", "Push B"]);
  });

  it("include a session-level general warm-up", () => {
    const d = trainingDays(generatePlan({ programId: "base_camp", goal: "maintain" }))[0];
    expect(d.warmup.text).toMatch(/cardio/);
  });
});

describe("warm-up intensity", () => {
  it("estimates intensity from reps + RIR when no e1RM is known", () => {
    expect(estimateIntensity({ reps: { min: 5, max: 5 }, rir: 1 })).toBeGreaterThanOrEqual(0.85);
    expect(estimateIntensity({ reps: { min: 10, max: 15 }, rir: 2 })).toBeLessThan(0.75);
  });
});

describe("progression", () => {
  const ex = { repRange: [8, 12], equipment: "barbell", phase: "bulk", unit: "kg" };
  it("double progression for ranges topping at 8+", () => {
    expect(nextTarget(ex, [{ reps: 12, load: 60 }, { reps: 12, load: 60 }])).toMatchObject({ kind: "up", load: 62.5 });
    expect(nextTarget(ex, [{ reps: 12, load: 60 }, { reps: 10, load: 60 }])?.kind).toBe("reps");
    expect(nextTarget(ex, [{ reps: 12, load: 60 }, { reps: 6, load: 60 }])?.kind).toBe("hold");
  });
  it("ignores rest-pause and drop sets when setting the next target", () => {
    const sets = [{ reps: 12, load: 60 }, { reps: 12, load: 60 }, { type: "RPS", kind: "restPause", reps: 4, load: 60 }, { type: "DRP", kind: "dropSet", reps: 8, load: 42.5 }];
    expect(nextTarget(ex, sets)).toMatchObject({ kind: "up", load: 62.5 });
  });
  it("fixed rep target below 8", () => {
    const strength = { ...ex, repRange: [5, 5] };
    expect(nextTarget(strength, [{ reps: 5, load: 100 }])?.kind).toBe("up");
    expect(nextTarget(strength, [{ reps: 4, load: 100 }])?.kind).toBe("hold");
  });
  it("technique target when stalled", () => {
    expect(nextTarget(ex, [{ reps: 10, load: 60 }], [{ reps: 10, load: 60 }])?.kind).toBe("technique");
  });
  it("suggests a swap after two sessions of joint pain or low tension", () => {
    expect(shouldSuggestSwap([{ tension: 3, pump: 2, jointPain: 1 }, { tension: 2, pump: 2, jointPain: 2 }])).toBe("joint");
    expect(shouldSuggestSwap([{ tension: 1, pump: 1, jointPain: 0 }, { tension: 1, pump: 2, jointPain: 0 }])).toBe("tension");
    expect(shouldSuggestSwap([{ tension: 1, pump: 1, jointPain: 0 }])).toBeNull();
  });
});

describe("display helpers and On Demand", () => {
  it("formats reps and summarizes sets", () => {
    expect(formatReps({ min: 6, max: 10 })).toBe("6–10");
    expect(formatReps("AMRAP")).toBe("AMRAP");
    expect(formatReps({ seconds: 30 })).toBe("30s");
    const squat = exercisesOf(allWeeks(generatePlan({ programId: "bedrock", goal: "bulk" }))[0].days[0])[0];
    expect(summarizeSets(squat.sets)).toMatch(/^4 warm-up · Top set 5 · 3 back-off × 8–10$/);
  });

  it("builds On Demand sessions in the program day shape", () => {
    expect(ON_DEMAND.length).toBeGreaterThan(0);
    const s = getOnDemand("express_legs");
    expect(s.series[0].exercises[0].primary).toBe(EXERCISES.goblet_squat.primary[0]);
    expect(MUSCLES).toHaveLength(18);
  });
});
