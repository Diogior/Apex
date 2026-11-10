// Exercise catalogue for the program generator (v2).
// Plain data, no imports, shared by the web and phone apps.
//
// kind:      "compound" | "isolation" | "mobility"
// equipment: everything the exercise needs (see EQUIPMENT_PRESETS)
// stretch:   loads the muscle hardest at long length; preferred for hypertrophy
// stim:      1–10 stimulus-to-fatigue estimate; higher is picked first

/** @typedef {"chest"|"back"|"delts"|"rear_delt"|"traps"|"biceps"|"triceps"|"quads"|"hams"|"glutes"|"calves"|"abs"|"mobility"} Muscle */
/** @typedef {{ id: string, name: string, primary: Muscle, secondary: Muscle[], kind: "compound"|"isolation"|"mobility", equipment: string[], stretch?: boolean, stim: number }} Exercise */

/** @type {Exercise[]} */
const LIST = [
  // Chest
  { id: "barbell_bench_press", name: "Barbell Bench Press", primary: "chest", secondary: ["triceps", "delts"], kind: "compound", equipment: ["barbell", "bench", "rack"], stim: 9 },
  { id: "incline_barbell_press", name: "Incline Barbell Press", primary: "chest", secondary: ["triceps", "delts"], kind: "compound", equipment: ["barbell", "bench", "rack"], stim: 9 },
  { id: "incline_db_press", name: "Incline Dumbbell Press", primary: "chest", secondary: ["triceps", "delts"], kind: "compound", equipment: ["dumbbell", "bench"], stretch: true, stim: 9 },
  { id: "db_bench_press", name: "Dumbbell Bench Press", primary: "chest", secondary: ["triceps", "delts"], kind: "compound", equipment: ["dumbbell", "bench"], stretch: true, stim: 8 },
  { id: "machine_chest_press", name: "Machine Chest Press", primary: "chest", secondary: ["triceps", "delts"], kind: "compound", equipment: ["machine"], stim: 8 },
  { id: "machine_incline_press", name: "Machine Incline Press", primary: "chest", secondary: ["triceps", "delts"], kind: "compound", equipment: ["machine"], stim: 8 },
  { id: "dips", name: "Dips", primary: "chest", secondary: ["triceps"], kind: "compound", equipment: ["dip_station"], stretch: true, stim: 8 },
  { id: "push_up", name: "Push-Up", primary: "chest", secondary: ["triceps", "delts"], kind: "compound", equipment: ["bodyweight"], stim: 6 },
  { id: "cable_fly", name: "Cable Fly", primary: "chest", secondary: [], kind: "isolation", equipment: ["cable"], stretch: true, stim: 9 },
  { id: "pec_deck", name: "Pec Deck", primary: "chest", secondary: [], kind: "isolation", equipment: ["machine"], stim: 8 },
  { id: "low_high_cable_fly", name: "Low-to-High Cable Fly", primary: "chest", secondary: [], kind: "isolation", equipment: ["cable"], stim: 7 },
  { id: "db_fly", name: "Dumbbell Fly", primary: "chest", secondary: [], kind: "isolation", equipment: ["dumbbell", "bench"], stretch: true, stim: 7 },

  // Back
  { id: "pull_up", name: "Pull-Up", primary: "back", secondary: ["biceps", "rear_delt"], kind: "compound", equipment: ["pullup_bar"], stretch: true, stim: 9 },
  { id: "lat_pulldown", name: "Lat Pulldown", primary: "back", secondary: ["biceps"], kind: "compound", equipment: ["cable"], stretch: true, stim: 8 },
  { id: "barbell_row", name: "Barbell Row", primary: "back", secondary: ["biceps", "rear_delt"], kind: "compound", equipment: ["barbell"], stim: 9 },
  { id: "tbar_row", name: "T-Bar Row", primary: "back", secondary: ["biceps", "rear_delt"], kind: "compound", equipment: ["machine"], stim: 9 },
  { id: "seated_cable_row", name: "Seated Cable Row", primary: "back", secondary: ["biceps", "rear_delt"], kind: "compound", equipment: ["cable"], stretch: true, stim: 8 },
  { id: "chest_supported_db_row", name: "Chest-Supported Dumbbell Row", primary: "back", secondary: ["biceps", "rear_delt"], kind: "compound", equipment: ["dumbbell", "bench"], stim: 8 },
  { id: "single_arm_db_row", name: "Single-Arm Dumbbell Row", primary: "back", secondary: ["biceps"], kind: "compound", equipment: ["dumbbell", "bench"], stretch: true, stim: 8 },
  { id: "machine_row", name: "Machine Row", primary: "back", secondary: ["biceps", "rear_delt"], kind: "compound", equipment: ["machine"], stim: 8 },
  { id: "straight_arm_pulldown", name: "Straight-Arm Pulldown", primary: "back", secondary: [], kind: "isolation", equipment: ["cable"], stretch: true, stim: 7 },
  { id: "db_pullover", name: "Dumbbell Pullover", primary: "back", secondary: ["chest"], kind: "isolation", equipment: ["dumbbell", "bench"], stretch: true, stim: 7 },

  // Rear delts and traps
  { id: "reverse_pec_deck", name: "Reverse Pec Deck", primary: "rear_delt", secondary: ["traps"], kind: "isolation", equipment: ["machine"], stim: 8 },
  { id: "face_pull", name: "Face Pull", primary: "rear_delt", secondary: ["traps"], kind: "isolation", equipment: ["cable"], stim: 8 },
  { id: "db_rear_delt_fly", name: "Bent-Over Rear Delt Fly", primary: "rear_delt", secondary: [], kind: "isolation", equipment: ["dumbbell"], stim: 7 },
  { id: "db_shrug", name: "Dumbbell Shrug", primary: "traps", secondary: [], kind: "isolation", equipment: ["dumbbell"], stim: 7 },
  { id: "barbell_shrug", name: "Barbell Shrug", primary: "traps", secondary: [], kind: "isolation", equipment: ["barbell"], stim: 7 },

  // Shoulders
  { id: "overhead_press", name: "Standing Overhead Press", primary: "delts", secondary: ["triceps", "traps"], kind: "compound", equipment: ["barbell", "rack"], stim: 9 },
  { id: "db_shoulder_press", name: "Seated Dumbbell Shoulder Press", primary: "delts", secondary: ["triceps"], kind: "compound", equipment: ["dumbbell", "bench"], stim: 9 },
  { id: "machine_shoulder_press", name: "Machine Shoulder Press", primary: "delts", secondary: ["triceps"], kind: "compound", equipment: ["machine"], stim: 8 },
  { id: "cable_lateral_raise", name: "Cable Lateral Raise", primary: "delts", secondary: [], kind: "isolation", equipment: ["cable"], stretch: true, stim: 9 },
  { id: "db_lateral_raise", name: "Dumbbell Lateral Raise", primary: "delts", secondary: [], kind: "isolation", equipment: ["dumbbell"], stim: 8 },
  { id: "machine_lateral_raise", name: "Machine Lateral Raise", primary: "delts", secondary: [], kind: "isolation", equipment: ["machine"], stim: 8 },

  // Biceps
  { id: "incline_db_curl", name: "Incline Dumbbell Curl", primary: "biceps", secondary: [], kind: "isolation", equipment: ["dumbbell", "bench"], stretch: true, stim: 9 },
  { id: "bayesian_curl", name: "Behind-the-Body Cable Curl", primary: "biceps", secondary: [], kind: "isolation", equipment: ["cable"], stretch: true, stim: 9 },
  { id: "barbell_curl", name: "Barbell Curl", primary: "biceps", secondary: [], kind: "isolation", equipment: ["barbell"], stim: 8 },
  { id: "preacher_curl", name: "Preacher Curl", primary: "biceps", secondary: [], kind: "isolation", equipment: ["machine"], stim: 8 },
  { id: "cable_curl", name: "Cable Curl", primary: "biceps", secondary: [], kind: "isolation", equipment: ["cable"], stim: 8 },
  { id: "hammer_curl", name: "Hammer Curl", primary: "biceps", secondary: [], kind: "isolation", equipment: ["dumbbell"], stim: 7 },

  // Triceps
  { id: "close_grip_bench", name: "Close-Grip Bench Press", primary: "triceps", secondary: ["chest"], kind: "compound", equipment: ["barbell", "bench", "rack"], stim: 8 },
  { id: "overhead_cable_extension", name: "Overhead Cable Extension", primary: "triceps", secondary: [], kind: "isolation", equipment: ["cable"], stretch: true, stim: 9 },
  { id: "rope_pushdown", name: "Rope Pushdown", primary: "triceps", secondary: [], kind: "isolation", equipment: ["cable"], stim: 8 },
  { id: "skull_crusher", name: "EZ-Bar Skull Crusher", primary: "triceps", secondary: [], kind: "isolation", equipment: ["barbell", "bench"], stretch: true, stim: 8 },
  { id: "db_overhead_extension", name: "Dumbbell Overhead Extension", primary: "triceps", secondary: [], kind: "isolation", equipment: ["dumbbell"], stretch: true, stim: 8 },

  // Quads
  { id: "back_squat", name: "Back Squat", primary: "quads", secondary: ["glutes", "hams"], kind: "compound", equipment: ["barbell", "rack"], stretch: true, stim: 10 },
  { id: "front_squat", name: "Front Squat", primary: "quads", secondary: ["glutes"], kind: "compound", equipment: ["barbell", "rack"], stretch: true, stim: 9 },
  { id: "hack_squat", name: "Hack Squat", primary: "quads", secondary: ["glutes"], kind: "compound", equipment: ["machine"], stretch: true, stim: 9 },
  { id: "leg_press", name: "Leg Press", primary: "quads", secondary: ["glutes"], kind: "compound", equipment: ["machine"], stim: 8 },
  { id: "bulgarian_split_squat", name: "Bulgarian Split Squat", primary: "quads", secondary: ["glutes"], kind: "compound", equipment: ["dumbbell", "bench"], stretch: true, stim: 9 },
  { id: "goblet_squat", name: "Goblet Squat", primary: "quads", secondary: ["glutes"], kind: "compound", equipment: ["dumbbell"], stim: 7 },
  { id: "leg_extension", name: "Leg Extension", primary: "quads", secondary: [], kind: "isolation", equipment: ["machine"], stim: 7 },

  // Hamstrings and glutes
  { id: "deadlift", name: "Deadlift", primary: "hams", secondary: ["back", "glutes", "traps"], kind: "compound", equipment: ["barbell"], stim: 9 },
  { id: "romanian_deadlift", name: "Romanian Deadlift", primary: "hams", secondary: ["glutes", "back"], kind: "compound", equipment: ["barbell"], stretch: true, stim: 9 },
  { id: "db_romanian_deadlift", name: "Dumbbell Romanian Deadlift", primary: "hams", secondary: ["glutes"], kind: "compound", equipment: ["dumbbell"], stretch: true, stim: 8 },
  { id: "seated_leg_curl", name: "Seated Leg Curl", primary: "hams", secondary: [], kind: "isolation", equipment: ["machine"], stretch: true, stim: 9 },
  { id: "lying_leg_curl", name: "Lying Leg Curl", primary: "hams", secondary: [], kind: "isolation", equipment: ["machine"], stim: 8 },
  { id: "hip_thrust", name: "Barbell Hip Thrust", primary: "glutes", secondary: ["hams"], kind: "compound", equipment: ["barbell", "bench"], stim: 9 },
  { id: "walking_lunge", name: "Walking Lunge", primary: "glutes", secondary: ["quads"], kind: "compound", equipment: ["dumbbell"], stretch: true, stim: 8 },
  { id: "glute_bridge", name: "Single-Leg Glute Bridge", primary: "glutes", secondary: ["hams"], kind: "isolation", equipment: ["bodyweight"], stim: 6 },
  { id: "cable_kickback", name: "Cable Glute Kickback", primary: "glutes", secondary: [], kind: "isolation", equipment: ["cable"], stim: 7 },

  // Calves
  { id: "standing_calf_raise", name: "Standing Calf Raise", primary: "calves", secondary: [], kind: "isolation", equipment: ["machine"], stretch: true, stim: 8 },
  { id: "seated_calf_raise", name: "Seated Calf Raise", primary: "calves", secondary: [], kind: "isolation", equipment: ["machine"], stim: 7 },
  { id: "db_calf_raise", name: "Single-Leg Dumbbell Calf Raise", primary: "calves", secondary: [], kind: "isolation", equipment: ["dumbbell"], stretch: true, stim: 7 },

  // Abs
  { id: "cable_crunch", name: "Cable Crunch", primary: "abs", secondary: [], kind: "isolation", equipment: ["cable"], stim: 8 },
  { id: "hanging_leg_raise", name: "Hanging Leg Raise", primary: "abs", secondary: [], kind: "isolation", equipment: ["pullup_bar"], stim: 8 },
  { id: "ab_wheel", name: "Ab Wheel Rollout", primary: "abs", secondary: [], kind: "isolation", equipment: ["bodyweight"], stim: 7 },
  { id: "dead_bug", name: "Dead Bug", primary: "abs", secondary: [], kind: "isolation", equipment: ["bodyweight"], stim: 5 },

  // Mobility and prehab (On Demand only; the generator never picks these)
  { id: "cat_cow", name: "Cat-Cow", primary: "mobility", secondary: [], kind: "mobility", equipment: ["bodyweight"], stim: 3 },
  { id: "worlds_greatest_stretch", name: "World's Greatest Stretch", primary: "mobility", secondary: [], kind: "mobility", equipment: ["bodyweight"], stim: 3 },
  { id: "hip_90_90", name: "90/90 Hip Switch", primary: "mobility", secondary: [], kind: "mobility", equipment: ["bodyweight"], stim: 3 },
  { id: "wall_slide", name: "Wall Slide", primary: "mobility", secondary: [], kind: "mobility", equipment: ["bodyweight"], stim: 3 },
  { id: "band_pull_apart", name: "Band Pull-Apart", primary: "mobility", secondary: ["rear_delt"], kind: "mobility", equipment: ["band"], stim: 4 },
  { id: "band_external_rotation", name: "Banded External Rotation", primary: "mobility", secondary: [], kind: "mobility", equipment: ["band"], stim: 4 },
  { id: "terminal_knee_extension", name: "Terminal Knee Extension", primary: "mobility", secondary: ["quads"], kind: "mobility", equipment: ["band"], stim: 4 },
  { id: "spanish_squat", name: "Banded Spanish Squat", primary: "mobility", secondary: ["quads"], kind: "mobility", equipment: ["band"], stim: 4 },
];

/** @type {Record<string, Exercise>} */
export const EXERCISES = Object.fromEntries(LIST.map((e) => [e.id, e]));
export const EXERCISE_LIST = LIST;

/** What each equipment setting makes available. */
export const EQUIPMENT_PRESETS = {
  full_gym: ["barbell", "rack", "bench", "dumbbell", "cable", "machine", "pullup_bar", "dip_station", "bodyweight", "band"],
  barbell_home: ["barbell", "rack", "bench", "dumbbell", "pullup_bar", "bodyweight", "band"],
  dumbbells: ["dumbbell", "bench", "bodyweight", "band"],
};

export const MUSCLE_LABELS = {
  chest: "Chest",
  back: "Back",
  delts: "Shoulders",
  rear_delt: "Rear delts",
  traps: "Traps",
  biceps: "Biceps",
  triceps: "Triceps",
  quads: "Quads",
  hams: "Hamstrings",
  glutes: "Glutes",
  calves: "Calves",
  abs: "Abs",
  mobility: "Mobility",
};

export const EQUIPMENT_LABELS = {
  barbell: "Barbell",
  rack: "Squat rack",
  bench: "Bench",
  dumbbell: "Dumbbells",
  cable: "Cable machine",
  machine: "Machines",
  pullup_bar: "Pull-up bar",
  dip_station: "Dip station",
  bodyweight: "Bodyweight",
  band: "Resistance band",
};

/** True when every piece of kit the exercise needs is available. */
export function isAvailable(exercise, available) {
  return exercise.equipment.every((e) => available.includes(e));
}
