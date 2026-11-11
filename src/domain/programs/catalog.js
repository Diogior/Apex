// APEX program catalogue. Each program is a split template (APEX_TRAINING_SPEC §9)
// that the generator turns into phases → weeks → days → series → exercises → sets.
//
// Days are ordered movement slots, not fixed exercises:
//   { m: muscle, p: [patterns in order of preference], req?: true }
//   { m: muscle, ex: exerciseId, top: true }  → a pinned main lift run as a top set + back-offs
//   { m: "$priority" }                        → expands to the user's priority muscles (specialization)
// `kind` marks push and pull days, which must hold both press or pull directions (§6.3).

/**
 * @typedef {{ m: string, p?: string[], ex?: string, top?: boolean, req?: boolean, light?: boolean }} Slot
 * @typedef {{ key: string, title: string, kind?: "push"|"pull"|"legs"|"upper"|"lower"|"full"|"arms"|"priority"|"maintenance", emphasis?: string, repRange?: [number, number], slots: Slot[] }} DayTemplate
 * @typedef {{ name: string, weeks: number, finalWeek?: "deload"|"peak" }} PhaseTemplate
 */

/** Patterns a muscle can be trained with, in default order. Used to add slots and enforce §6.2. */
export const MUSCLE_PATTERNS = {
  chest: ["inclinePress", "horizontalPress", "fly"],
  frontDelts: ["verticalPress", "frontRaise"],
  sideDelts: ["lateralRaise"],
  rearDelts: ["rearDeltFly"],
  lats: ["verticalPull", "pullover"],
  upperBack: ["horizontalPull"],
  traps: ["shrug"],
  erectors: ["hinge"],
  biceps: ["curl"],
  triceps: ["tricepsExtension"],
  forearms: ["wrist"],
  neck: ["neck"],
  quads: ["squat", "lunge", "legExtension"],
  hamstrings: ["hinge", "legCurl"],
  glutes: ["hipThrust", "lunge"],
  adductors: ["squat"],
  calves: ["calfRaise"],
  abs: ["abFlexion"],
};

// Training-day positions in a 7-day week (true = train).
export const WEEK_LAYOUTS = {
  3: [true, false, true, false, true, false, false],
  4: [true, true, false, true, true, false, false],
  5: [true, true, true, false, true, true, false],
  // Jeff's 5-day: Upper / Lower / Rest / Upper / Lower / Arms+Delts / Rest
  "5ul": [true, true, false, true, true, true, false],
  "5fb": [true, true, true, true, true, false, false],
  6: [true, true, true, false, true, true, true],
};

// ── Templates ────────────────────────────────────────────────────────────────

/** Full body 3x: beginners. [JN] */
const FULL_BODY_3 = [
  { key: "fb_a", title: "Full Body A", kind: "full", slots: [
    { m: "quads", p: ["squat"] }, { m: "chest", p: ["inclinePress", "horizontalPress"] }, { m: "lats", p: ["verticalPull"] },
    { m: "hamstrings", p: ["legCurl"] }, { m: "sideDelts", p: ["lateralRaise"] }, { m: "biceps", p: ["curl"] }, { m: "calves", p: ["calfRaise"] },
  ] },
  { key: "fb_b", title: "Full Body B", kind: "full", slots: [
    { m: "hamstrings", p: ["hinge"] }, { m: "chest", p: ["horizontalPress", "inclinePress"] }, { m: "upperBack", p: ["horizontalPull"] },
    { m: "glutes", p: ["hipThrust", "lunge"] }, { m: "rearDelts", p: ["rearDeltFly"] }, { m: "triceps", p: ["tricepsExtension"] }, { m: "abs", p: ["abFlexion"] },
  ] },
  { key: "fb_c", title: "Full Body C", kind: "full", slots: [
    { m: "quads", p: ["squat", "lunge"] }, { m: "frontDelts", p: ["verticalPress"] }, { m: "lats", p: ["verticalPull"] }, { m: "upperBack", p: ["horizontalPull"] },
    { m: "sideDelts", p: ["lateralRaise"] }, { m: "triceps", p: ["tricepsExtension"] }, { m: "biceps", p: ["curl"] }, { m: "calves", p: ["calfRaise"] }, { m: "abs", p: ["abFlexion"] },
  ] },
];

/** Upper / Lower / Rest / Upper / Lower / Arms+Delts / Rest. [JN] */
const UL_ARMS_5 = [
  { key: "upper_a", title: "Upper A", kind: "upper", slots: [
    { m: "chest", p: ["inclinePress"] }, { m: "lats", p: ["verticalPull"] }, { m: "upperBack", p: ["horizontalPull"] },
    { m: "chest", p: ["fly"] }, { m: "sideDelts", p: ["lateralRaise"] }, { m: "triceps", p: ["tricepsExtension"] }, { m: "biceps", p: ["curl"] },
  ] },
  { key: "lower_a", title: "Lower A", kind: "lower", slots: [
    { m: "quads", p: ["squat"] }, { m: "hamstrings", p: ["legCurl"] }, { m: "glutes", p: ["hipThrust"] }, { m: "quads", p: ["legExtension"] },
    { m: "calves", p: ["calfRaise"] }, { m: "abs", p: ["abFlexion"] },
  ] },
  { key: "upper_b", title: "Upper B", kind: "upper", slots: [
    { m: "upperBack", p: ["horizontalPull"] }, { m: "chest", p: ["horizontalPress"] }, { m: "lats", p: ["verticalPull", "pullover"] },
    { m: "frontDelts", p: ["verticalPress"] }, { m: "rearDelts", p: ["rearDeltFly"] }, { m: "triceps", p: ["tricepsExtension"] }, { m: "biceps", p: ["curl"] },
  ] },
  { key: "lower_b", title: "Lower B", kind: "lower", slots: [
    { m: "hamstrings", p: ["hinge"] }, { m: "quads", p: ["lunge", "squat"] }, { m: "glutes", p: ["hipThrust", "lunge"] }, { m: "hamstrings", p: ["legCurl"] },
    { m: "calves", p: ["calfRaise"] }, { m: "abs", p: ["abFlexion"] },
  ] },
  { key: "arms_delts", title: "Arms & Delts", kind: "arms", slots: [
    { m: "sideDelts", p: ["lateralRaise"] }, { m: "biceps", p: ["curl"] }, { m: "triceps", p: ["tricepsExtension"] }, { m: "rearDelts", p: ["rearDeltFly"] },
  ] },
];

/** 4-day aesthetic: Chest+Back, Delts+Arms, twice, with light legs. V-taper focus. [MI] */
const AESTHETIC_4 = [
  { key: "chest_back_a", title: "Chest & Back A", kind: "upper", slots: [
    { m: "chest", p: ["inclinePress"], req: true }, { m: "lats", p: ["verticalPull"] }, { m: "upperBack", p: ["horizontalPull"] },
    { m: "chest", p: ["fly"] }, { m: "lats", p: ["pullover"] },
  ] },
  { key: "delts_arms_a", title: "Delts, Arms & Legs A", kind: "arms", slots: [
    { m: "sideDelts", p: ["lateralRaise"] }, { m: "frontDelts", p: ["verticalPress"] }, { m: "biceps", p: ["curl"] }, { m: "triceps", p: ["tricepsExtension"] },
    { m: "rearDelts", p: ["rearDeltFly"] }, { m: "quads", p: ["squat"], light: true }, { m: "hamstrings", p: ["legCurl"], light: true }, { m: "calves", p: ["calfRaise"] }, { m: "abs", p: ["abFlexion"] },
  ] },
  { key: "chest_back_b", title: "Chest & Back B", kind: "upper", slots: [
    { m: "upperBack", p: ["horizontalPull"] }, { m: "chest", p: ["horizontalPress", "inclinePress"], req: true }, { m: "lats", p: ["verticalPull"] },
    { m: "chest", p: ["fly"] },
  ] },
  { key: "delts_arms_b", title: "Delts, Arms & Legs B", kind: "arms", slots: [
    { m: "sideDelts", p: ["lateralRaise"] }, { m: "rearDelts", p: ["rearDeltFly"] }, { m: "triceps", p: ["tricepsExtension"] }, { m: "biceps", p: ["curl"] },
    { m: "hamstrings", p: ["hinge"], light: true }, { m: "quads", p: ["legExtension", "lunge"], light: true }, { m: "glutes", p: ["hipThrust"], light: true }, { m: "calves", p: ["calfRaise"] }, { m: "abs", p: ["abFlexion"] },
  ] },
];

/** Floating PPL: Pull A, Legs A, Push A, Pull B, Legs B, Push B. Sessions run in order. [MI] */
const FLOATING_PPL = [
  { key: "pull_a", title: "Pull A", kind: "pull", slots: [
    { m: "lats", p: ["verticalPull"], req: true }, { m: "upperBack", p: ["horizontalPull"], req: true }, { m: "rearDelts", p: ["rearDeltFly"] },
    { m: "sideDelts", p: ["lateralRaise"] }, { m: "biceps", p: ["curl"] },
  ] },
  { key: "legs_a", title: "Legs A", kind: "legs", slots: [
    { m: "quads", p: ["squat"] }, { m: "hamstrings", p: ["legCurl"] }, { m: "quads", p: ["legExtension"] }, { m: "glutes", p: ["hipThrust"] },
    { m: "calves", p: ["calfRaise"] }, { m: "abs", p: ["abFlexion"] },
  ] },
  { key: "push_a", title: "Push A", kind: "push", slots: [
    { m: "chest", p: ["inclinePress"], req: true }, { m: "frontDelts", p: ["verticalPress"], req: true }, { m: "chest", p: ["fly"] },
    { m: "sideDelts", p: ["lateralRaise"] }, { m: "triceps", p: ["tricepsExtension"] },
  ] },
  { key: "pull_b", title: "Pull B", kind: "pull", slots: [
    { m: "upperBack", p: ["horizontalPull"], req: true }, { m: "lats", p: ["verticalPull"], req: true }, { m: "lats", p: ["pullover"] },
    { m: "rearDelts", p: ["rearDeltFly"] }, { m: "biceps", p: ["curl"] }, { m: "sideDelts", p: ["lateralRaise"] },
  ] },
  { key: "legs_b", title: "Legs B", kind: "legs", slots: [
    { m: "hamstrings", p: ["hinge"] }, { m: "quads", p: ["lunge", "squat"] }, { m: "hamstrings", p: ["legCurl"] }, { m: "glutes", p: ["hipThrust", "lunge"] },
    { m: "calves", p: ["calfRaise"] }, { m: "abs", p: ["abFlexion"] },
  ] },
  { key: "push_b", title: "Push B", kind: "push", slots: [
    { m: "chest", p: ["horizontalPress"], req: true }, { m: "frontDelts", p: ["verticalPress"], req: true }, { m: "chest", p: ["fly"] },
    { m: "sideDelts", p: ["lateralRaise"] }, { m: "triceps", p: ["tricepsExtension"] },
  ] },
];

/** Upper / lower with a pinned main lift each day (powerbuilding). */
const STRENGTH_UL_4 = [
  { key: "squat", title: "Squat Day", kind: "lower", emphasis: "quads", slots: [
    { m: "quads", ex: "back_squat", top: true }, { m: "hamstrings", p: ["legCurl"] }, { m: "glutes", p: ["hipThrust", "lunge"] }, { m: "quads", p: ["legExtension", "lunge"] }, { m: "abs", p: ["abFlexion"] },
  ] },
  { key: "bench", title: "Bench Day", kind: "upper", emphasis: "chest", slots: [
    { m: "chest", ex: "barbell_bench_press", top: true }, { m: "upperBack", p: ["horizontalPull"] }, { m: "lats", p: ["verticalPull"] }, { m: "triceps", p: ["tricepsExtension"] }, { m: "sideDelts", p: ["lateralRaise"] }, { m: "rearDelts", p: ["rearDeltFly"] },
  ] },
  { key: "deadlift", title: "Deadlift Day", kind: "lower", emphasis: "hamstrings", slots: [
    { m: "hamstrings", ex: "deadlift", top: true }, { m: "quads", p: ["squat", "lunge"] }, { m: "glutes", p: ["hipThrust", "lunge"] }, { m: "calves", p: ["calfRaise"] }, { m: "abs", p: ["abFlexion"] },
  ] },
  { key: "press", title: "Press Day", kind: "upper", emphasis: "frontDelts", slots: [
    { m: "frontDelts", ex: "overhead_press", top: true }, { m: "upperBack", p: ["horizontalPull"] }, { m: "lats", p: ["verticalPull"] }, { m: "chest", p: ["inclinePress"] }, { m: "sideDelts", p: ["lateralRaise"] }, { m: "biceps", p: ["curl"] }, { m: "calves", p: ["calfRaise"] },
  ] },
];

/**
 * Full body 5x with a daily emphasis, for stalled intermediates and advanced lifters. [JN]
 * Built to the high-frequency rules: nothing direct the day after a muscle's hardest
 * session, vertical and horizontal pulls alternate, biceps and triceps alternate.
 */
const FULL_BODY_5 = [
  { key: "fb_squat", title: "Squat Emphasis", kind: "full", emphasis: "quads", slots: [
    { m: "quads", ex: "back_squat", top: true }, { m: "chest", p: ["inclinePress"] }, { m: "lats", p: ["verticalPull"] }, { m: "sideDelts", p: ["lateralRaise"] }, { m: "biceps", p: ["curl"] }, { m: "calves", p: ["calfRaise"] },
  ] },
  { key: "fb_bench", title: "Bench Emphasis", kind: "full", emphasis: "chest", slots: [
    { m: "chest", ex: "barbell_bench_press", top: true }, { m: "upperBack", p: ["horizontalPull"] }, { m: "glutes", p: ["hipThrust"] }, { m: "rearDelts", p: ["rearDeltFly"] }, { m: "triceps", p: ["tricepsExtension"] }, { m: "abs", p: ["abFlexion"] },
  ] },
  { key: "fb_deadlift", title: "Deadlift Emphasis", kind: "full", emphasis: "hamstrings", slots: [
    { m: "hamstrings", ex: "deadlift", top: true }, { m: "lats", p: ["verticalPull"] }, { m: "sideDelts", p: ["lateralRaise"] }, { m: "biceps", p: ["curl"] }, { m: "calves", p: ["calfRaise"] },
  ] },
  { key: "fb_press", title: "Press Emphasis", kind: "full", emphasis: "frontDelts", slots: [
    { m: "frontDelts", ex: "overhead_press", top: true }, { m: "upperBack", p: ["horizontalPull"] }, { m: "quads", p: ["squat", "lunge"] }, { m: "rearDelts", p: ["rearDeltFly"] }, { m: "triceps", p: ["tricepsExtension"] }, { m: "abs", p: ["abFlexion"] },
  ] },
  { key: "fb_volume", title: "Upper Volume", kind: "full", emphasis: "lats", slots: [
    { m: "chest", p: ["horizontalPress", "fly"] }, { m: "lats", p: ["verticalPull", "pullover"] }, { m: "hamstrings", p: ["legCurl"] }, { m: "sideDelts", p: ["lateralRaise"] }, { m: "biceps", p: ["curl"] }, { m: "calves", p: ["calfRaise"] },
  ] },
];

/**
 * Specialization block: Mon/Wed/Fri the priority muscles at heavy, moderate and light
 * reps; Tue/Thu full-body maintenance at about 2 sets per muscle. [MI]
 */
const SPECIALIZATION_5 = [
  { key: "spec_heavy", title: "Priority · Heavy", kind: "priority", repRange: [5, 10], slots: [{ m: "$priority" }] },
  { key: "maint_a", title: "Maintenance A", kind: "maintenance", slots: [
    { m: "quads", p: ["squat"] }, { m: "chest", p: ["inclinePress"] }, { m: "lats", p: ["verticalPull"] }, { m: "hamstrings", p: ["legCurl"] }, { m: "sideDelts", p: ["lateralRaise"] }, { m: "biceps", p: ["curl"] }, { m: "calves", p: ["calfRaise"] },
  ] },
  { key: "spec_moderate", title: "Priority · Moderate", kind: "priority", repRange: [10, 20], slots: [{ m: "$priority" }] },
  { key: "maint_b", title: "Maintenance B", kind: "maintenance", slots: [
    { m: "hamstrings", p: ["hinge"] }, { m: "chest", p: ["horizontalPress"] }, { m: "upperBack", p: ["horizontalPull"] }, { m: "glutes", p: ["hipThrust"] }, { m: "rearDelts", p: ["rearDeltFly"] }, { m: "triceps", p: ["tricepsExtension"] }, { m: "abs", p: ["abFlexion"] },
  ] },
  { key: "spec_light", title: "Priority · Light", kind: "priority", repRange: [20, 30], slots: [{ m: "$priority" }] },
];

export const SPLITS = { FULL_BODY_3, UL_ARMS_5, AESTHETIC_4, FLOATING_PPL, STRENGTH_UL_4, FULL_BODY_5, SPECIALIZATION_5 };

/** @type {object[]} */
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
    phases: [{ name: "Foundation", weeks: 5 }, { name: "Build", weeks: 5 }],
    days: FULL_BODY_3,
    layout: WEEK_LAYOUTS[3],
  },
  {
    id: "the_ascent",
    name: "The Ascent",
    style: "physique",
    level: "intermediate",
    tagline: "Five days. Every muscle twice.",
    description: "Two upper and two lower days, then a day for arms and delts, so every muscle is trained twice a week and the show muscles get a third hit. Volume climbs through each phase, then a deload resets you.",
    whoFor: ["A year or more of consistent training", "Building size with balanced proportions", "Five days a week"],
    sessionMinutes: 75,
    equipment: "full_gym",
    phases: [{ name: "Acclimatise", weeks: 5 }, { name: "Climb", weeks: 5 }, { name: "Push", weeks: 5 }],
    days: UL_ARMS_5,
    layout: WEEK_LAYOUTS["5ul"],
  },
  {
    id: "ridgeline",
    name: "Ridgeline",
    style: "physique",
    level: "intermediate",
    tagline: "Build the V.",
    description: "Four days: chest and back, then delts and arms, twice a week, with light leg work to hold what you have. Built for width and upper-body shape.",
    whoFor: ["Upper body is the priority", "Busy schedules", "Four days a week"],
    sessionMinutes: 70,
    equipment: "full_gym",
    phases: [{ name: "Traverse", weeks: 5 }, { name: "Ridge", weeks: 5 }],
    days: AESTHETIC_4,
    layout: WEEK_LAYOUTS[4],
  },
  {
    id: "summit",
    name: "Summit",
    style: "physique",
    level: "advanced",
    tagline: "High volume for those who've earned it.",
    description: "Push, pull and legs twice through, run in order rather than tied to weekdays: take a rest day when you need one and pick up where you left off. Myo-reps and drop sets late in each phase.",
    whoFor: ["Three or more years of hard training", "Recovers well from high volume", "Six days a week"],
    sessionMinutes: 80,
    equipment: "full_gym",
    phases: [{ name: "Approach", weeks: 5 }, { name: "Ascent", weeks: 5 }, { name: "Summit", weeks: 5 }],
    days: FLOATING_PPL,
    floating: true,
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
    phases: [{ name: "Base", weeks: 5 }, { name: "Strength", weeks: 5 }, { name: "Peak", weeks: 5 }],
    days: STRENGTH_UL_4,
    layout: WEEK_LAYOUTS[4],
  },
  {
    id: "altitude",
    name: "Altitude",
    style: "performance",
    level: "advanced",
    tagline: "Heavier, faster, more often.",
    description: "Five full-body days, each led by one main lift with a heavy top set. Every muscle three times a week at manageable doses, arranged so nothing is hammered two days running.",
    whoFor: ["Experienced lifters who've stalled", "Chasing new maxes", "Five days a week"],
    sessionMinutes: 85,
    equipment: "full_gym",
    phases: [{ name: "Base", weeks: 5 }, { name: "Intensify", weeks: 5 }, { name: "Peak", weeks: 5 }],
    days: FULL_BODY_5,
    layout: WEEK_LAYOUTS["5fb"],
  },
  {
    id: "crux",
    name: "Crux",
    style: "physique",
    level: "intermediate",
    tagline: "Bring up what's lagging.",
    description: "A three-block specialization: your priority muscles three times a week at heavy, moderate and light reps, with two short full-body days that hold everything else.",
    whoFor: ["A clear weak point to fix", "Willing to put the rest on maintenance", "Five days a week"],
    sessionMinutes: 70,
    equipment: "full_gym",
    phases: [{ name: "First Pitch", weeks: 5 }, { name: "Second Pitch", weeks: 5 }, { name: "The Crux", weeks: 5 }],
    days: SPECIALIZATION_5,
    specialization: true,
    layout: WEEK_LAYOUTS["5fb"],
  },
  {
    id: "final_ascent",
    name: "Final Ascent",
    style: "showprep",
    level: "advanced",
    tagline: "Sixteen weeks to the stage.",
    description: "A full contest prep: push, pull and legs in order, volume that tapers as the diet deepens, myo-reps to keep the stimulus high on less recovery, and a peak week to finish.",
    whoFor: ["Competing on stage", "Already lean and experienced", "Six days a week with a coach or a plan for food"],
    sessionMinutes: 80,
    equipment: "full_gym",
    phases: [{ name: "Prep", weeks: 6 }, { name: "Refine", weeks: 6 }, { name: "Final", weeks: 4, finalWeek: "peak" }],
    days: FLOATING_PPL,
    floating: true,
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
    days: FLOATING_PPL,
    floating: true,
    layout: WEEK_LAYOUTS[6],
  },
];

export const STYLE_LABELS = { physique: "Physique", performance: "Performance", showprep: "Show Prep" };

export function getProgramTemplate(id) {
  return PROGRAMS.find((p) => p.id === id) || null;
}
