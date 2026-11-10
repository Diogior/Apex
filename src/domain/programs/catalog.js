// APEX program catalogue. Each program is a template the generator turns into
// phases → weeks → days → series → exercises → sets for a specific user.
//
// Day templates list muscles in priority order. `main` (Performance programs)
// pins a strength lift to the top of the day with a top-set + back-off scheme.

/**
 * @typedef {{ key: string, title: string, muscles: string[], main?: string }} DayTemplate
 * @typedef {{ name: string, weeks: number, finalWeek?: "deload"|"peak" }} PhaseTemplate
 * @typedef {{
 *   id: string, name: string, style: "physique"|"performance"|"showprep",
 *   level: "beginner"|"intermediate"|"advanced"|"competitor",
 *   tagline: string, description: string, whoFor: string[],
 *   sessionMinutes: number, equipment: "full_gym"|"barbell_home"|"dumbbells",
 *   phases: PhaseTemplate[], days: DayTemplate[], layout: boolean[]
 * }} ProgramTemplate
 */

// Training-day positions in a 7-day week (true = train). Rest days fall where
// recovery matters most: after the hardest run of days, and at the end.
export const WEEK_LAYOUTS = {
  3: [true, false, true, false, true, false, false],
  4: [true, true, false, true, true, false, false],
  5: [true, true, true, false, true, true, false],
  6: [true, true, true, false, true, true, true],
};

const FULL_BODY = [
  { key: "fb_a", title: "Full Body A", muscles: ["quads", "chest", "back", "delts", "hams", "biceps", "abs"] },
  { key: "fb_b", title: "Full Body B", muscles: ["hams", "back", "chest", "glutes", "triceps", "calves", "rear_delt"] },
  { key: "fb_c", title: "Full Body C", muscles: ["quads", "delts", "back", "chest", "glutes", "biceps", "triceps"] },
];

const UPPER_LOWER = [
  { key: "upper_a", title: "Upper A", muscles: ["chest", "back", "delts", "triceps", "biceps"] },
  { key: "lower_a", title: "Lower A", muscles: ["quads", "hams", "glutes", "calves", "abs"] },
  { key: "upper_b", title: "Upper B", muscles: ["back", "chest", "delts", "rear_delt", "biceps", "triceps"] },
  { key: "lower_b", title: "Lower B", muscles: ["hams", "quads", "glutes", "calves", "abs"] },
];

const PPL_UL = [
  { key: "upper", title: "Upper", muscles: ["chest", "back", "delts", "biceps", "triceps"] },
  { key: "lower", title: "Lower", muscles: ["quads", "hams", "glutes", "calves"] },
  { key: "push", title: "Push", muscles: ["chest", "delts", "triceps", "abs"] },
  { key: "pull", title: "Pull", muscles: ["back", "rear_delt", "traps", "biceps"] },
  { key: "legs", title: "Legs", muscles: ["hams", "quads", "glutes", "calves", "abs"] },
];

const PPL_6 = [
  { key: "push_a", title: "Push A", muscles: ["chest", "delts", "triceps"] },
  { key: "pull_a", title: "Pull A", muscles: ["back", "rear_delt", "biceps", "traps"] },
  { key: "legs_a", title: "Legs A", muscles: ["quads", "hams", "glutes", "calves", "abs"] },
  { key: "push_b", title: "Push B", muscles: ["delts", "chest", "triceps", "abs"] },
  { key: "pull_b", title: "Pull B", muscles: ["back", "biceps", "rear_delt"] },
  { key: "legs_b", title: "Legs B", muscles: ["hams", "glutes", "quads", "calves"] },
];

/** @type {ProgramTemplate[]} */
export const PROGRAMS = [
  {
    id: "base_camp",
    name: "Base Camp",
    style: "physique",
    level: "beginner",
    tagline: "Learn the lifts. Build the base.",
    description: "Three full-body sessions a week built on the movements every program after this depends on. Simple, repeatable, and enough volume to grow without burying you.",
    whoFor: ["New to structured training", "Coming back after a long break", "Three days a week is what fits"],
    sessionMinutes: 60,
    equipment: "dumbbells",
    phases: [{ name: "Foundation", weeks: 4 }, { name: "Build", weeks: 4 }],
    days: FULL_BODY,
    layout: WEEK_LAYOUTS[3],
  },
  {
    id: "the_ascent",
    name: "The Ascent",
    style: "physique",
    level: "intermediate",
    tagline: "Five days. Every muscle twice.",
    description: "Push, pull and legs plus an upper and a lower day, so every muscle is trained twice a week. Volume climbs week by week through each phase, then a deload resets you for the next.",
    whoFor: ["A year or more of consistent training", "Building size with balanced proportions", "Five days a week"],
    sessionMinutes: 75,
    equipment: "full_gym",
    phases: [{ name: "Acclimatise", weeks: 5 }, { name: "Climb", weeks: 5 }, { name: "Push", weeks: 5 }],
    days: PPL_UL,
    layout: WEEK_LAYOUTS[5],
  },
  {
    id: "ridgeline",
    name: "Ridgeline",
    style: "physique",
    level: "intermediate",
    tagline: "Upper, lower, repeat.",
    description: "A four-day upper/lower split that hits everything twice a week with room to recover. The most forgiving schedule in APEX: miss a day and slide the week along.",
    whoFor: ["Busy schedules", "Any level past the basics", "Muscle and strength in equal measure"],
    sessionMinutes: 70,
    equipment: "full_gym",
    phases: [{ name: "Traverse", weeks: 5 }, { name: "Ridge", weeks: 5 }],
    days: UPPER_LOWER,
    layout: WEEK_LAYOUTS[4],
  },
  {
    id: "summit",
    name: "Summit",
    style: "physique",
    level: "advanced",
    tagline: "High volume for those who've earned it.",
    description: "Six days of push, pull and legs with supersets, trisets and rest-pause finishers late in each phase. Built for lifters whose progress now needs more than showing up.",
    whoFor: ["Three or more years of hard training", "Recovers well from high volume", "Six days a week"],
    sessionMinutes: 80,
    equipment: "full_gym",
    phases: [{ name: "Approach", weeks: 5 }, { name: "Ascent", weeks: 5 }, { name: "Summit", weeks: 5 }],
    days: PPL_6,
    layout: WEEK_LAYOUTS[6],
  },
  {
    id: "bedrock",
    name: "Bedrock",
    style: "performance",
    level: "intermediate",
    tagline: "Get strong on the big four.",
    description: "Squat, bench, deadlift and overhead press each get their own day with a heavy top set and back-off work, then accessories to keep you balanced. Powerbuilding with strength first.",
    whoFor: ["Want measurable strength gains", "Comfortable with the barbell lifts", "Four days a week"],
    sessionMinutes: 75,
    equipment: "barbell_home",
    phases: [{ name: "Base", weeks: 4 }, { name: "Strength", weeks: 4 }, { name: "Peak", weeks: 4 }],
    days: [
      { key: "squat", title: "Squat Day", main: "back_squat", muscles: ["quads", "hams", "glutes", "abs"] },
      { key: "bench", title: "Bench Day", main: "barbell_bench_press", muscles: ["chest", "back", "triceps", "rear_delt"] },
      { key: "deadlift", title: "Deadlift Day", main: "deadlift", muscles: ["hams", "quads", "glutes", "calves"] },
      { key: "press", title: "Press Day", main: "overhead_press", muscles: ["delts", "back", "chest", "biceps"] },
    ],
    layout: WEEK_LAYOUTS[4],
  },
  {
    id: "altitude",
    name: "Altitude",
    style: "performance",
    level: "advanced",
    tagline: "Heavier, faster, more often.",
    description: "Five days that push the main lifts with waved intensity across each phase, plus an upper-body hypertrophy day so size keeps pace with strength.",
    whoFor: ["Experienced barbell lifters", "Chasing new maxes", "Five days a week"],
    sessionMinutes: 85,
    equipment: "full_gym",
    phases: [{ name: "Base", weeks: 4 }, { name: "Intensify", weeks: 4 }, { name: "Peak", weeks: 4 }],
    days: [
      { key: "squat", title: "Squat Day", main: "back_squat", muscles: ["quads", "glutes", "hams", "abs"] },
      { key: "bench", title: "Bench Day", main: "barbell_bench_press", muscles: ["chest", "triceps", "back"] },
      { key: "deadlift", title: "Deadlift Day", main: "deadlift", muscles: ["hams", "back", "glutes", "calves"] },
      { key: "press", title: "Press Day", main: "overhead_press", muscles: ["delts", "triceps", "rear_delt", "abs"] },
      { key: "upper_volume", title: "Upper Volume", muscles: ["back", "chest", "delts", "biceps", "triceps"] },
    ],
    layout: WEEK_LAYOUTS[5],
  },
  {
    id: "final_ascent",
    name: "Final Ascent",
    style: "showprep",
    level: "advanced",
    tagline: "Sixteen weeks to the stage.",
    description: "A full contest prep: six days with extra detail work for the muscles judges look at, volume that tapers as the diet deepens, and a peak week to finish.",
    whoFor: ["Competing on stage", "Already lean and experienced", "Six days a week with a coach or a plan for food"],
    sessionMinutes: 80,
    equipment: "full_gym",
    phases: [{ name: "Prep", weeks: 6 }, { name: "Refine", weeks: 6 }, { name: "Final", weeks: 4, finalWeek: "peak" }],
    days: PPL_6,
    layout: WEEK_LAYOUTS[6],
  },
  {
    id: "summit_day",
    name: "Summit Day",
    style: "showprep",
    level: "advanced",
    tagline: "The last four weeks.",
    description: "The closing block of a prep: frequent, focused sessions that keep fullness and detail while recovery is at its lowest, ending in peak week.",
    whoFor: ["Four weeks or less out from a show", "Deep in a diet", "Six days a week"],
    sessionMinutes: 70,
    equipment: "full_gym",
    phases: [{ name: "Peak", weeks: 4, finalWeek: "peak" }],
    days: PPL_6,
    layout: WEEK_LAYOUTS[6],
  },
];

export const STYLE_LABELS = { physique: "Physique", performance: "Performance", showprep: "Show Prep" };

export function getProgramTemplate(id) {
  return PROGRAMS.find((p) => p.id === id) || null;
}
