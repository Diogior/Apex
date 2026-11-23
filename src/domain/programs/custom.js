// Custom exercises and custom workouts (step 7f-2).
//
// Custom exercises live next to the built-in catalogue in a small registry, so the library, the swap
// sheet, weekly volume and the logger can all look an exercise up by id with `getExercise`. The program
// generator never reads this registry: plans stay deterministic and are regenerated from settings.
// Plain JS, no DOM or React Native imports.

import { EQUIPMENT_LABELS, EXERCISES, EXERCISE_LIST, MUSCLES, MUSCLE_LABELS } from "./exercises.js";
import { TRAINING_CONFIG as C } from "./trainingConfig.js";

/** Equipment a custom exercise can use (the catalogue's own list, minus the kit-only items). */
export const CUSTOM_EQUIPMENT = ["barbell", "dumbbell", "machine", "cable", "smith", "plateLoaded", "bodyweight"];
const NEEDS = { barbell: ["barbell"], dumbbell: ["dumbbell"], machine: ["machine"], cable: ["cable"], smith: ["smith"], plateLoaded: ["machine"], bodyweight: ["bodyweight"] };

/** @type {Record<string, any>} */
const registry = {};

/** Replace the registry with the user's custom exercises (already normalised). */
export function setCustomExercises(list) {
  for (const k of Object.keys(registry)) delete registry[k];
  for (const e of list || []) if (e && e.id && !EXERCISES[e.id]) registry[e.id] = e;
}

export const customExerciseList = () => Object.values(registry);
/** A built-in or custom exercise by id. */
export const getExercise = (id) => EXERCISES[id] ?? registry[id];
/** The whole catalogue: built-in first, then the user's own. */
export const allExercises = () => [...EXERCISE_LIST, ...Object.values(registry)];

const MUSCLE_SET = new Set(MUSCLES);

const slug = (name) =>
  String(name)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 40) || "exercise";

/** An id from the name that no built-in or existing custom exercise uses. */
export function customId(name, taken = []) {
  const base = `cx_${slug(name)}`;
  const used = new Set([...taken, ...Object.keys(registry)]);
  if (!used.has(base) && !EXERCISES[base]) return base;
  for (let i = 2; i < 1000; i++) if (!used.has(`${base}_${i}`)) return `${base}_${i}`;
  return `${base}_${Date.now()}`;
}

const uniq = (xs) => [...new Set(xs)];

/**
 * A custom exercise in the catalogue's own shape, or null when it has no name or no valid primary muscle.
 * @param {{ id?: string, name: string, primary: string[], secondary?: string[], equipment?: string, isCompound?: boolean, createdAt?: number }} raw
 */
export function makeCustomExercise(raw, taken = []) {
  const name = String(raw?.name ?? "").trim().slice(0, 60);
  const primary = uniq((raw?.primary ?? []).filter((m) => MUSCLE_SET.has(m))).slice(0, 3);
  if (!name || !primary.length) return null;
  const secondary = uniq((raw?.secondary ?? []).filter((m) => MUSCLE_SET.has(m) && !primary.includes(m))).slice(0, 5);
  const equipment = CUSTOM_EQUIPMENT.includes(raw?.equipment) ? raw.equipment : "dumbbell";
  const isCompound = !!raw?.isCompound;
  return {
    id: raw.id && String(raw.id).startsWith("cx_") ? String(raw.id) : customId(name, taken),
    name,
    pattern: "custom",
    primary,
    secondary,
    equipment,
    needs: NEEDS[equipment],
    isCompound,
    fatigueCost: isCompound ? 3 : 2,
    stretchBiased: false,
    noFailure: false,
    defaultWarmupStyle: isCompound ? "loadScaled" : "none",
    repRange: isCompound ? [6, 10] : [10, 15],
    allowedSetTypes: isCompound ? ["warmup", "working"] : ["working"],
    substitutes: [],
    cues: [],
    kind: isCompound ? "compound" : "isolation",
    stim: 5,
    custom: true,
    createdAt: Number(raw?.createdAt) || 0,
  };
}

// ── AI tag (Haiku suggests, the user confirms) ───────────────────────────────

/** The prompt that asks the model to tag a custom exercise against this catalogue's own lists. */
export function tagPrompt(name) {
  const muscles = MUSCLES.map((m) => `${m} (${MUSCLE_LABELS[m]})`).join(", ");
  return {
    system:
      "You tag gym exercises for a training app. Reply with ONLY a JSON object, no prose, no code fence: " +
      '{"primary":[...],"secondary":[...],"equipment":"...","isCompound":true|false}. ' +
      `Muscles must come from this list: ${muscles}. ` +
      "primary: the 1 or 2 muscles the exercise mainly trains. secondary: up to 4 muscles that help. " +
      `equipment: exactly one of ${CUSTOM_EQUIPMENT.join(", ")}. ` +
      "isCompound: true when it moves more than one joint under load.",
    user: `Exercise: "${String(name).slice(0, 80)}"`,
  };
}

/** Read the model's reply and keep only values the catalogue knows. Null when nothing usable. */
export function parseTagJson(text) {
  const m = /\{[\s\S]*\}/.exec(String(text ?? ""));
  if (!m) return null;
  let raw;
  try {
    raw = JSON.parse(m[0]);
  } catch {
    return null;
  }
  const list = (x) => uniq((Array.isArray(x) ? x : []).map(String).filter((k) => MUSCLE_SET.has(k)));
  const primary = list(raw.primary).slice(0, 2);
  if (!primary.length) return null;
  const secondary = list(raw.secondary).filter((k) => !primary.includes(k)).slice(0, 4);
  const equipment = CUSTOM_EQUIPMENT.includes(raw.equipment) ? raw.equipment : "dumbbell";
  return { primary, secondary, equipment, isCompound: !!raw.isCompound };
}

// ── The web app's custom exercises (apex_custom_exercises_v1) ────────────────

/** The web's ten broad muscle names to this catalogue's 18. "custom" has no muscle, so it is skipped. */
export const LEGACY_MUSCLES = {
  chest: "chest",
  back: "lats",
  delts: "sideDelts",
  rear_delt: "rearDelts",
  triceps: "triceps",
  biceps: "biceps",
  quads: "quads",
  hams: "hamstrings",
  glutes: "glutes",
  calves: "calves",
  abs: "abs",
};

/**
 * Convert the web's saved custom exercises ({ [name]: { primary, secondary, movement } }) once.
 * Ids come from the name, so importing twice gives the same exercises.
 */
export function importWebCustom(v1, existingNames = []) {
  if (!v1 || typeof v1 !== "object") return [];
  const have = new Set([...existingNames, ...EXERCISE_LIST.map((e) => e.name)].map((n) => n.toLowerCase()));
  const out = [];
  for (const [name, tag] of Object.entries(v1)) {
    if (have.has(name.toLowerCase())) continue;
    const primary = LEGACY_MUSCLES[tag?.primary];
    if (!primary) continue;
    const secondary = (Array.isArray(tag?.secondary) ? tag.secondary : []).map((k) => LEGACY_MUSCLES[k]).filter(Boolean);
    const compound = /press|squat|row|pull|dead|dip|lunge|clean|snatch/i.test(name) || /push|pull/.test(String(tag?.movement ?? ""));
    const ex = makeCustomExercise({ id: `cx_${slug(name)}`, name, primary: [primary], secondary, equipment: "dumbbell", isCompound: compound, createdAt: Number(tag?.savedAt) || 0 });
    if (ex && !out.some((o) => o.id === ex.id)) out.push(ex);
  }
  return out;
}

// ── Custom workouts ──────────────────────────────────────────────────────────

/** Rest between sets from the training config, by the kind of exercise. */
export function defaultRestSec(ex) {
  if (!ex || ex.kind === "mobility") return 30;
  if (ex.isCompound) return ex.fatigueCost >= 4 || ex.noFailure ? C.rest.heavyCompound : C.rest.compound;
  const small = ["biceps", "triceps", "sideDelts", "rearDelts", "frontDelts", "forearms", "calves", "abs"];
  return small.includes(ex.primary?.[0]) ? C.rest.armsDelts : C.rest.isolation;
}

/** Default sets and rep range when you add an exercise to a workout. */
export function defaultEntry(exerciseId) {
  const ex = getExercise(exerciseId);
  const [min, max] = ex?.repRange ?? [8, 12];
  return { exerciseId, sets: 3, reps: { min, max } };
}

export const newWorkout = (id, now = 0) => ({ id, title: "", createdAt: now, updatedAt: now, series: [] });

/** Keep only well-formed series and entries, and clamp sets and reps. Null when the workout has no name or no exercises. */
export function cleanWorkout(w) {
  if (!w || typeof w !== "object") return null;
  const title = String(w.title ?? "").trim().slice(0, 60);
  const series = (Array.isArray(w.series) ? w.series : [])
    .map((s) =>
      (Array.isArray(s?.exercises) ? s.exercises : [])
        .filter((e) => e && typeof e.exerciseId === "string")
        .slice(0, 3)
        .map((e) => {
          const sets = Math.max(1, Math.min(10, Math.round(Number(e.sets)) || 3));
          let reps;
          if (e.reps && typeof e.reps.seconds === "number") reps = { seconds: Math.max(5, Math.min(600, Math.round(e.reps.seconds))) };
          else {
            const num = (x, d) => (Number.isFinite(Number(x)) && x !== null && x !== "" ? Math.round(Number(x)) : d);
            const min = Math.max(1, Math.min(50, num(e.reps?.min, 8)));
            reps = { min, max: Math.max(min, Math.min(50, num(e.reps?.max, min))) };
          }
          return { exerciseId: e.exerciseId, sets, reps };
        }),
    )
    .filter((exercises) => exercises.length)
    .map((exercises) => ({ exercises }))
    .slice(0, 20);
  if (!title || !series.length) return null;
  return { id: String(w.id), title, createdAt: Number(w.createdAt) || 0, updatedAt: Number(w.updatedAt) || 0, series };
}
