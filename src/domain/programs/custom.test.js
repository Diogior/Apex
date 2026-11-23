import { afterEach, describe, expect, it } from "vitest";

import { loggedVolume } from "../progress/volume.js";
import { cleanWorkout, customId, defaultEntry, defaultRestSec, getExercise, importWebCustom, makeCustomExercise, parseTagJson, setCustomExercises, tagPrompt } from "./custom.js";
import { EXERCISES } from "./exercises.js";
import { workoutToDay } from "./onDemand.js";

afterEach(() => setCustomExercises([]));

const curl = () => makeCustomExercise({ name: "Spider curl", primary: ["biceps"], secondary: ["forearms", "biceps"], equipment: "dumbbell" });

describe("makeCustomExercise", () => {
  it("builds the catalogue shape and drops invalid or repeated muscles", () => {
    const e = curl();
    expect(e.id).toBe("cx_spider_curl");
    expect(e.primary).toEqual(["biceps"]);
    expect(e.secondary).toEqual(["forearms"]);
    expect(e.needs).toEqual(["dumbbell"]);
    expect(e.kind).toBe("isolation");
    expect(e.custom).toBe(true);
  });
  it("needs a name and a real primary muscle", () => {
    expect(makeCustomExercise({ name: "  ", primary: ["biceps"] })).toBeNull();
    expect(makeCustomExercise({ name: "Mystery", primary: ["wings"] })).toBeNull();
    expect(makeCustomExercise({ name: "Stretch", primary: ["mobility"] })).toBeNull();
  });
  it("gives a unique id when the name is taken", () => {
    const first = curl();
    setCustomExercises([first]);
    expect(customId("Spider curl")).toBe("cx_spider_curl_2");
    expect(customId("Barbell bench press")).toMatch(/^cx_/);
  });
  it("falls back to dumbbell for unknown equipment", () => {
    expect(makeCustomExercise({ name: "Odd", primary: ["abs"], equipment: "jetpack" }).equipment).toBe("dumbbell");
  });
});

describe("registry", () => {
  it("finds built-in and custom exercises by id, and never lets custom ones replace built-ins", () => {
    const e = curl();
    setCustomExercises([e, { ...e, id: "barbell_bench_press", name: "Fake" }]);
    expect(getExercise("cx_spider_curl").name).toBe("Spider curl");
    expect(getExercise("barbell_bench_press")).toBe(EXERCISES.barbell_bench_press);
  });
});

describe("AI tag", () => {
  it("asks for JSON against the catalogue's muscles", () => {
    const p = tagPrompt("Spider curl");
    expect(p.system).toContain("sideDelts");
    expect(p.system).toContain("JSON");
    expect(p.user).toContain("Spider curl");
  });
  it("keeps only known muscles and equipment", () => {
    const t = parseTagJson('```json\n{"primary":["biceps","wings"],"secondary":["forearms","biceps","lats"],"equipment":"cable","isCompound":false}\n```');
    expect(t).toEqual({ primary: ["biceps"], secondary: ["forearms", "lats"], equipment: "cable", isCompound: false });
  });
  it("returns null for prose, broken JSON or no usable muscle", () => {
    expect(parseTagJson("I think it's biceps")).toBeNull();
    expect(parseTagJson("{bad json}")).toBeNull();
    expect(parseTagJson('{"primary":["wings"]}')).toBeNull();
  });
  it("caps primary at 2 and secondary at 4", () => {
    const t = parseTagJson(JSON.stringify({ primary: ["chest", "triceps", "frontDelts"], secondary: ["lats", "biceps", "abs", "calves", "quads", "glutes"], equipment: "barbell", isCompound: true }));
    expect(t.primary).toEqual(["chest", "triceps"]);
    expect(t.secondary).toHaveLength(4);
  });
});

describe("web import", () => {
  it("maps the web's muscle names and skips untagged ones", () => {
    const out = importWebCustom({
      "Cable crossover": { primary: "chest", secondary: ["delts"], movement: "isolation", savedAt: 5 },
      "Lat prayer": { primary: "back", secondary: [] },
      "Hamstring walkout": { primary: "hams" },
      "Rear fly": { primary: "rear_delt" },
      "Mystery move": { primary: "custom" },
      "Barbell bench press": { primary: "chest" },
    });
    const by = Object.fromEntries(out.map((e) => [e.name, e]));
    expect(Object.keys(by).sort()).toEqual(["Cable crossover", "Hamstring walkout", "Lat prayer", "Rear fly"]);
    expect(by["Cable crossover"].secondary).toEqual(["sideDelts"]);
    expect(by["Lat prayer"].primary).toEqual(["lats"]);
    expect(by["Hamstring walkout"].primary).toEqual(["hamstrings"]);
    expect(by["Rear fly"].primary).toEqual(["rearDelts"]);
  });
  it("is stable when run twice", () => {
    const v1 = { "Cable crossover": { primary: "chest" } };
    expect(importWebCustom(v1)[0].id).toBe(importWebCustom(v1)[0].id);
  });
  it("ignores junk", () => {
    expect(importWebCustom(null)).toEqual([]);
    expect(importWebCustom("x")).toEqual([]);
  });
});

describe("custom workouts", () => {
  const w = (series) => ({ id: "a1", title: "Arms day", createdAt: 1, updatedAt: 2, series });

  it("cleans sets and reps", () => {
    const c = cleanWorkout(w([{ exercises: [{ exerciseId: "barbell_bench_press", sets: 99, reps: { min: 0, max: 3 } }] }, { exercises: [] }]));
    expect(c.series).toHaveLength(1);
    expect(c.series[0].exercises[0]).toEqual({ exerciseId: "barbell_bench_press", sets: 10, reps: { min: 1, max: 3 } });
  });
  it("needs a title and at least one exercise", () => {
    expect(cleanWorkout({ ...w([{ exercises: [{ exerciseId: "x", sets: 3, reps: { min: 8, max: 10 } }] }]), title: " " })).toBeNull();
    expect(cleanWorkout(w([]))).toBeNull();
  });
  it("builds a day with rest from the training config", () => {
    const day = workoutToDay(w([{ exercises: [defaultEntry("barbell_bench_press")] }, { exercises: [defaultEntry("db_lateral_raise"), defaultEntry("incline_db_curl")] }]));
    expect(day.title).toBe("Arms day");
    expect(day.series.map((s) => s.kind)).toEqual(["straight", "superset"]);
    expect(day.stats.sets).toBe(9);
    expect(day.series[0].exercises[0].sets[0].restSec).toBe(defaultRestSec(EXERCISES.barbell_bench_press));
    expect(day.series[1].exercises[0].sets[0].restSec).toBe(10); // superset transition
  });
  it("includes custom exercises, and skips ones that were deleted", () => {
    const e = curl();
    setCustomExercises([e]);
    const saved = w([{ exercises: [defaultEntry(e.id)] }, { exercises: [defaultEntry("db_lateral_raise")] }]);
    expect(workoutToDay(saved).stats.exercises).toBe(2);
    setCustomExercises([]);
    const after = workoutToDay(saved);
    expect(after.stats.exercises).toBe(1);
    expect(workoutToDay(w([{ exercises: [defaultEntry(e.id)] }]))).toBeNull();
  });
});

describe("weekly volume", () => {
  it("counts a custom exercise's logged sets", () => {
    const e = makeCustomExercise({ name: "Spider curl", primary: ["biceps"], secondary: ["forearms"] });
    setCustomExercises([e]);
    const rec = { ts: 1000, exercises: [{ exerciseId: e.id, sets: [{ type: "WRK", reps: 10, weightKg: 10 }, { type: "WRK", reps: 10, weightKg: 10 }] }] };
    const v = loggedVolume([rec], 2000);
    expect(v.biceps).toBe(2);
    expect(v.forearms).toBe(1);
  });
});
