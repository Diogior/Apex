// On Demand: short standalone sessions outside the weekly program.

import { EQUIPMENT_LABELS, EXERCISES, MUSCLE_LABELS } from "./exercises.js";
import { estimateMinutes } from "./generate.js";

export const ON_DEMAND_CATEGORIES = [
  { id: "warmup", label: "Warm-up & rehab" },
  { id: "short", label: "Short on time" },
  { id: "minimal", label: "Minimal equipment" },
  { id: "favorites", label: "Favorites" },
];

const reps = (min, max = min) => ({ min, max });
const secs = (seconds) => ({ seconds });

/**
 * Each series is a list of [exerciseId, sets, reps, restSec].
 * @type {{ id: string, title: string, category: string, level: string, series: [string, number, object, number][][] }[]}
 */
const SESSIONS = [
  {
    id: "full_body_warmup",
    title: "Full-Body Warm-Up",
    category: "warmup",
    level: "beginner",
    series: [[["cat_cow", 1, reps(10), 15]], [["worlds_greatest_stretch", 2, reps(5), 15]], [["hip_90_90", 2, reps(8), 15]], [["wall_slide", 2, reps(10), 15], ["band_pull_apart", 2, reps(15), 30]]],
  },
  {
    id: "knee_care",
    title: "Knee Care",
    category: "warmup",
    level: "beginner",
    series: [[["terminal_knee_extension", 3, reps(15), 30]], [["spanish_squat", 3, secs(30), 45]]],
  },
  {
    id: "shoulder_prep",
    title: "Shoulder Prep",
    category: "warmup",
    level: "beginner",
    series: [[["band_external_rotation", 2, reps(15), 20], ["band_pull_apart", 2, reps(20), 30]], [["wall_slide", 2, reps(10), 30]], [["face_pull", 2, reps(15), 45]]],
  },
  {
    id: "twenty_minute_pump",
    title: "20-Minute Upper Pump",
    category: "short",
    level: "intermediate",
    series: [[["db_bench_press", 3, reps(10, 12), 60], ["single_arm_db_row", 3, reps(10, 12), 60]], [["db_lateral_raise", 3, reps(15, 20), 20], ["incline_db_curl", 3, reps(10, 12), 20], ["db_overhead_extension", 3, reps(10, 12), 60]]],
  },
  {
    id: "express_legs",
    title: "Express Legs",
    category: "short",
    level: "intermediate",
    series: [[["goblet_squat", 3, reps(10, 12), 90]], [["db_romanian_deadlift", 3, reps(10, 12), 60], ["walking_lunge", 3, reps(10), 60]], [["db_calf_raise", 3, reps(12, 15), 45]]],
  },
  {
    id: "hotel_room",
    title: "Hotel Room Dumbbells",
    category: "minimal",
    level: "beginner",
    series: [[["goblet_squat", 3, reps(12, 15), 60], ["push_up", 3, reps(8, 15), 60]], [["single_arm_db_row", 3, reps(10, 12), 45], ["db_shoulder_press", 3, reps(10, 12), 60]], [["dead_bug", 2, reps(10), 30]]],
  },
  {
    id: "bodyweight_core",
    title: "Bodyweight Core",
    category: "minimal",
    level: "beginner",
    series: [[["dead_bug", 3, reps(10), 30]], [["ab_wheel", 3, reps(6, 10), 45]], [["glute_bridge", 3, reps(12), 30]]],
  },
];

/** On Demand session in the same shape as a program day, so one detail screen shows both. */
export function getOnDemand(id) {
  const s = SESSIONS.find((x) => x.id === id);
  if (!s) return null;
  const series = s.series.map((group, gi) => {
    const label = String.fromCharCode(65 + gi);
    return {
      label,
      kind: group.length === 1 ? "straight" : group.length === 2 ? "superset" : "triset",
      exercises: group.map(([exerciseId, sets, r, restSec], k) => {
        const ex = EXERCISES[exerciseId];
        const last = k === group.length - 1;
        return {
          slot: group.length === 1 ? label : `${label}${k + 1}`,
          exerciseId,
          name: ex.name,
          primary: ex.primary[0],
          primaryMuscles: ex.primary,
          secondary: ex.secondary,
          equipmentType: ex.equipment,
          role: ex.kind === "compound" ? "compound" : "isolation",
          tempo: "2/0/1/1",
          cues: ex.cues,
          sets: Array.from({ length: sets }, () => ({ type: "WRK", kind: "working", reps: r, restSec: group.length > 1 && !last ? 10 : restSec, countsTowardVolume: ex.kind !== "mobility" })),
        };
      }),
    };
  });
  const exercises = series.flatMap((x) => x.exercises.map((e) => EXERCISES[e.exerciseId]));
  const muscles = [...new Set(exercises.map((e) => e.primary[0]))].map((m) => MUSCLE_LABELS[m]);
  const equipment = [...new Set(exercises.flatMap((e) => e.needs))].filter((e) => e !== "bodyweight").map((e) => EQUIPMENT_LABELS[e]);
  return {
    key: s.id,
    title: s.title,
    category: s.category,
    level: s.level,
    rest: false,
    muscles,
    equipment,
    series,
    stats: { exercises: exercises.length, sets: series.reduce((n, x) => n + x.exercises.reduce((m, e) => m + e.sets.length, 0), 0), minutes: estimateMinutes(series) },
  };
}

export const ON_DEMAND = SESSIONS.map((s) => getOnDemand(s.id));
