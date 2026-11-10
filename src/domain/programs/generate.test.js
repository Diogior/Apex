import { describe, expect, it } from "vitest";
import {
  EQUIPMENT_PRESETS,
  EXERCISES,
  ON_DEMAND,
  PER_SESSION_CAP,
  PROGRAMS,
  SESSION_SET_CAP,
  allWeeks,
  formatReps,
  generatePlan,
  summarizeSets,
} from "./index.js";

const trainingDays = (week) => week.days.filter((d) => !d.rest);
const exercisesOf = (day) => day.series.flatMap((s) => s.exercises);
const workingSets = (ex) => ex.sets.filter((s) => s.type === "WRK").length;

/** Working sets per primary muscle across a week. */
function weeklyVolume(week) {
  const v = {};
  for (const d of trainingDays(week)) for (const e of exercisesOf(d)) v[e.primary] = (v[e.primary] ?? 0) + workingSets(e);
  return v;
}

describe("every program", () => {
  const levels = ["beginner", "intermediate", "advanced"];
  const goals = ["cut", "maintain", "bulk"];
  const kits = Object.keys(EQUIPMENT_PRESETS);

  it("generates for every level, goal and equipment setting", () => {
    for (const p of PROGRAMS)
      for (const level of levels)
        for (const goal of goals)
          for (const equipment of kits) {
            const plan = generatePlan({ programId: p.id, level, goal, equipment });
            for (const week of allWeeks(plan)) {
              expect(week.days).toHaveLength(7);
              expect(trainingDays(week)).toHaveLength(p.days.length);
              for (const d of trainingDays(week)) expect(exercisesOf(d).length).toBeGreaterThanOrEqual(3);
            }
          }
  });

  it("has a deload or peak week at the end of every phase", () => {
    for (const p of PROGRAMS) {
      const plan = generatePlan({ programId: p.id });
      plan.phases.forEach((phase, i) => {
        const last = phase.weeks.at(-1);
        expect(last.type).toBe(p.phases[i].finalWeek || "deload");
        expect(phase.weeks.slice(0, -1).every((w) => w.type === "build")).toBe(true);
      });
    }
  });

  it("is deterministic", () => {
    expect(generatePlan({ programId: "summit", goal: "bulk" })).toEqual(generatePlan({ programId: "summit", goal: "bulk" }));
  });
});

describe("volume", () => {
  const plan = generatePlan({ programId: "the_ascent", level: "intermediate", goal: "bulk", sessionMinutes: null });
  const [w1, w2, w3, w4, deload] = plan.phases[0].weeks;

  it("climbs through the build weeks", () => {
    const total = (w) => Object.values(weeklyVolume(w)).reduce((a, b) => a + b, 0);
    expect(total(w2)).toBeGreaterThan(total(w1));
    expect(total(w3)).toBeGreaterThan(total(w2));
    expect(total(w4)).toBeGreaterThan(total(w3));
  });

  it("roughly halves in the deload week", () => {
    const total = (w) => Object.values(weeklyVolume(w)).reduce((a, b) => a + b, 0);
    expect(total(deload)).toBeLessThan(total(w4) * 0.65);
    expect(deload.rir.compound).toBeGreaterThanOrEqual(3);
  });

  it("takes effort closer to failure each build week", () => {
    expect(w1.rir.compound).toBeGreaterThan(w4.rir.compound);
    expect(w4.rir.isolation).toBe(0);
  });

  it("keeps every muscle under its per-session cap", () => {
    for (const week of allWeeks(plan))
      for (const d of trainingDays(week)) {
        const perMuscle = {};
        for (const e of exercisesOf(d)) perMuscle[e.primary] = (perMuscle[e.primary] ?? 0) + workingSets(e);
        // Exercises have at least 2 sets, so a capped muscle can land 1 over its cap.
        for (const [m, n] of Object.entries(perMuscle)) expect(n).toBeLessThanOrEqual((PER_SESSION_CAP[m] ?? 8) + 1);
      }
  });

  it("gives less volume on a cut than a bulk", () => {
    const cut = weeklyVolume(generatePlan({ programId: "the_ascent", goal: "cut", sessionMinutes: null }).phases[0].weeks[3]);
    const bulk = weeklyVolume(w4);
    expect(cut.chest).toBeLessThan(bulk.chest);
    expect(cut.quads).toBeLessThan(bulk.quads);
  });

  it("adds volume for lagging muscles and trains them first", () => {
    const lag = generatePlan({ programId: "the_ascent", goal: "bulk", lagging: ["rear_delt"], sessionMinutes: null }).phases[0].weeks[1];
    expect(weeklyVolume(lag).rear_delt).toBeGreaterThan(weeklyVolume(w2).rear_delt);
    const pull = trainingDays(lag).find((d) => d.key === "pull");
    const firstIso = exercisesOf(pull).find((e) => e.role === "isolation");
    expect(firstIso.primary).toBe("rear_delt");
  });
});

describe("sessions", () => {
  it("fit the time budget and the set cap", () => {
    for (const p of PROGRAMS)
      for (const sessionMinutes of [45, 60, 90]) {
        const plan = generatePlan({ programId: p.id, level: "advanced", goal: "bulk", sessionMinutes });
        for (const week of allWeeks(plan))
          for (const d of trainingDays(week)) {
            expect(d.stats.minutes).toBeLessThanOrEqual(Math.max(sessionMinutes, 50)); // very short budgets bottom out at 3 exercises
            expect(exercisesOf(d).reduce((n, e) => n + workingSets(e), 0)).toBeLessThanOrEqual(SESSION_SET_CAP.advanced);
          }
      }
  });

  it("only uses equipment the user has", () => {
    const plan = generatePlan({ programId: "summit", equipment: "dumbbells" });
    for (const week of allWeeks(plan))
      for (const d of trainingDays(week))
        for (const e of exercisesOf(d)) for (const kit of EXERCISES[e.exerciseId].equipment) expect(EQUIPMENT_PRESETS.dumbbells).toContain(kit);
  });

  it("warms up before the first heavy lift only", () => {
    const day = trainingDays(generatePlan({ programId: "ridgeline" }).phases[0].weeks[0])[0];
    const withWarmups = exercisesOf(day).filter((e) => e.sets.some((s) => s.type === "WRM"));
    expect(withWarmups).toHaveLength(1);
    expect(withWarmups[0]).toBe(exercisesOf(day)[0]);
    expect(withWarmups[0].role).not.toBe("isolation");
  });

  it("labels series A, B, C… and superset members B1, B2", () => {
    const day = trainingDays(generatePlan({ programId: "summit" }).phases[0].weeks[3])[0];
    day.series.forEach((s, i) => {
      expect(s.label).toBe(String.fromCharCode(65 + i));
      if (s.exercises.length > 1) expect(s.exercises.map((e) => e.slot)).toEqual(s.exercises.map((_, k) => `${s.label}${k + 1}`));
      else expect(s.exercises[0].slot).toBe(s.label);
    });
    expect(day.series.some((s) => s.kind !== "straight")).toBe(true);
  });

  it("keeps beginners on straight sets", () => {
    const plan = generatePlan({ programId: "base_camp", sessionMinutes: null });
    for (const d of trainingDays(plan.phases[0].weeks[0])) expect(d.series.every((s) => s.kind === "straight")).toBe(true);
  });

  it("adds rest-pause only for advanced lifters in the hardest week, never on abs or calves", () => {
    const adv = generatePlan({ programId: "summit", level: "advanced" });
    const hardest = adv.phases[0].weeks[3];
    const rps = trainingDays(hardest).flatMap(exercisesOf).filter((e) => e.sets.some((s) => s.type === "RPS"));
    expect(rps.length).toBeGreaterThan(0);
    for (const e of rps) expect(["abs", "calves", "traps"]).not.toContain(e.primary);
    const firstWeek = trainingDays(adv.phases[0].weeks[0]).flatMap(exercisesOf);
    expect(firstWeek.some((e) => e.sets.some((s) => s.type === "RPS"))).toBe(false);
    const inter = trainingDays(generatePlan({ programId: "the_ascent" }).phases[0].weeks[3]).flatMap(exercisesOf);
    expect(inter.some((e) => e.sets.some((s) => s.type === "RPS"))).toBe(false);
  });

  it("varies exercises between A and B days and between phases, but not between weeks of a phase", () => {
    const plan = generatePlan({ programId: "summit", sessionMinutes: null });
    const ids = (d) => exercisesOf(d).map((e) => e.exerciseId).join();
    const [p1w1, p1w2] = plan.phases[0].weeks;
    const pushA = trainingDays(p1w1).find((d) => d.key === "push_a");
    const pushB = trainingDays(p1w1).find((d) => d.key === "push_b");
    expect(ids(pushA)).not.toBe(ids(pushB));
    expect(exercisesOf(trainingDays(p1w2).find((d) => d.key === "push_a"))[0].exerciseId).toBe(exercisesOf(pushA)[0].exerciseId);
    const p2PushA = trainingDays(plan.phases[1].weeks[0]).find((d) => d.key === "push_a");
    expect(ids(p2PushA)).not.toBe(ids(pushA));
  });
});

describe("performance programs", () => {
  const plan = generatePlan({ programId: "bedrock", goal: "perform" });

  it("open each day with its main lift as a top set plus back-offs", () => {
    const week = plan.phases[0].weeks[0];
    const mains = { squat: "back_squat", bench: "barbell_bench_press", deadlift: "deadlift", press: "overhead_press" };
    for (const d of trainingDays(week)) {
      const first = exercisesOf(d)[0];
      expect(first.exerciseId).toBe(mains[d.key]);
      const wrk = first.sets.filter((s) => s.type === "WRK");
      expect(wrk[0].note).toBe("Top set");
      expect(wrk.slice(1).every((s) => s.note === "Back-off")).toBe(true);
    }
  });

  it("never reuses a main lift as another day's accessory", () => {
    for (const week of allWeeks(plan))
      for (const d of trainingDays(week)) {
        const accessories = exercisesOf(d).slice(1).map((e) => e.exerciseId);
        for (const main of ["back_squat", "barbell_bench_press", "deadlift", "overhead_press"]) expect(accessories).not.toContain(main);
      }
  });

  it("waves top-set reps 5, 4, 3 across build weeks", () => {
    const top = (w) => exercisesOf(trainingDays(plan.phases[0].weeks[w])[0])[0].sets.find((s) => s.type === "WRK").reps.min;
    expect([top(0), top(1), top(2)]).toEqual([5, 4, 3]);
  });
});

describe("formatting", () => {
  it("formats reps", () => {
    expect(formatReps({ min: 6, max: 10 })).toBe("6–10");
    expect(formatReps({ min: 8, max: 8 })).toBe("8");
    expect(formatReps("AMRAP")).toBe("AMRAP");
    expect(formatReps({ seconds: 30 })).toBe("30s");
  });

  it("summarises an exercise's sets", () => {
    const sets = [
      { type: "WRM", reps: { min: 6, max: 6 } },
      { type: "WRK", reps: { min: 6, max: 10 } },
      { type: "WRK", reps: { min: 6, max: 10 } },
      { type: "RPS", reps: "AMRAP" },
    ];
    expect(summarizeSets(sets)).toBe("1 warm-up · 2 × 6–10 · +1 rest-pause");
  });
});

describe("On Demand", () => {
  it("builds every session in the same shape as a program day", () => {
    expect(ON_DEMAND.length).toBeGreaterThan(5);
    for (const s of ON_DEMAND) {
      expect(s.series.length).toBeGreaterThan(0);
      expect(s.stats.minutes).toBeGreaterThan(0);
      for (const e of s.series.flatMap((x) => x.exercises)) expect(EXERCISES[e.exerciseId]).toBeTruthy();
    }
  });
});
