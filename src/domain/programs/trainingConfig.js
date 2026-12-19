// Every tunable number in the training logic, in one place (APEX_TRAINING_SPEC §0.6).
// The coach can change values here without touching the logic.
// Plain JS rather than trainingConfig.ts: src/domain is shared with the web app and
// must stay dependency-free JavaScript (see CLAUDE.md).
//
// Source tags: [MI] Mike Israetel, [JN] Jeff Nippard, [CB] Chris Bumstead.
// `COACH DECISION:` marks a default the spec left open (§13) or ambiguous.

export const TRAINING_CONFIG = {
  // ── Warm-ups (§4) ──────────────────────────────────────────────────────────
  warmup: {
    /** Working load ÷ e1RM at or above which a compound counts as near-max / heavy. [JN] */
    nearMax: 0.85,
    heavy: 0.75,
    /** Ramp loads as a fraction of the first working load, with reps, by number of sets. */
    ramps: {
      1: [{ pct: 0.6, reps: [6, 8] }],
      2: [{ pct: 0.5, reps: [6, 6] }, { pct: 0.75, reps: [4, 4] }],
      3: [{ pct: 0.45, reps: [6, 6] }, { pct: 0.65, reps: [4, 4] }, { pct: 0.85, reps: [2, 2] }],
      4: [{ pct: 0.4, reps: [5, 5] }, { pct: 0.6, reps: [3, 3] }, { pct: 0.75, reps: [2, 2] }, { pct: 0.9, reps: [1, 1] }],
    },
    restSec: 60,
    /** Session-level general warm-up (§4.1), shown as one checklist item. */
    general: { cardioMin: [5, 10], mobilityMin: [2, 4] },
    /**
     * A muscle counts as warm when an earlier exercise in the session trained it.
     * COACH DECISION: secondary muscles count too (triceps are warm after pressing),
     * so arm and shoulder isolations after compounds don't get their own ramp.
     */
    warmIncludesSecondary: true,
  },

  /** Feeder sets (§4.3). COACH DECISION: off by default; the spec calls them optional. */
  feeder: { enabled: false, maxPerSession: 1, reps: 10, rpe: ["4–5", "6–7", "7–8"], restSec: 90 },

  /** Estimated %1RM for a set taken to failure at N reps (reps + RIR). Used when no e1RM is known. */
  rmPercent: { 1: 1, 2: 0.95, 3: 0.93, 4: 0.9, 5: 0.87, 6: 0.85, 7: 0.83, 8: 0.8, 9: 0.77, 10: 0.75, 11: 0.73, 12: 0.7, 13: 0.68, 14: 0.66, 15: 0.65, 20: 0.6 },

  // ── Volume (§5) ────────────────────────────────────────────────────────────
  volume: {
    /** A set counts 1 for each primary muscle and this much for each secondary. */
    secondaryWeight: 0.5,
    /** Weekly hard sets for a muscle held at maintenance (specialization blocks). [MI][JN] */
    maintenance: 4,
    /** Weekly sets per muscle by phase: [start of mesocycle, end of mesocycle] across the range. */
    phaseRange: { cut: [4, 10], maintain: [10, 20], bulk: [10, 20] },
    /** Where in the phase range each experience level starts and ends a mesocycle (0 = bottom, 1 = top). */
    experienceSpan: { beginner: [0, 0.3], intermediate: [0.15, 0.55], advanced: [0.35, 0.85] },
    /**
     * Priority muscles in a bulk: start and end of each block. [MI]
     * COACH DECISION (roadmap G6, 2026-12-16): every block restarts from the first range
     * instead of climbing 12→30; the weekly adjuster (`adapt`) and the carry-over from the
     * last block raise it for muscles that recover well. In maintain and cut they sit at
     * the top of the phase range instead.
     */
    priorityBlocks: [[12, 21]],
    /** Lighter extra for aesthetic-emphasis muscles (no weak points given). */
    emphasisBonus: 2,
    /** Muscle-specific ranges that override phaseRange (cut, maintain, bulk). */
    muscleRange: {
      // Direct arm work when compounds already hit them. [JN]
      biceps: { cut: [4, 8], maintain: [6, 10], bulk: [6, 10] },
      triceps: { cut: [4, 8], maintain: [6, 10], bulk: [6, 10] },
      // Pressing covers front delts; direct work stays small. [MI][JN]
      frontDelts: { cut: [2, 4], maintain: [3, 6], bulk: [3, 6] },
      // Side delts tolerate and need more. [MI]
      sideDelts: { cut: [6, 12], maintain: [12, 20], bulk: [14, 24] },
      rearDelts: { cut: [4, 6], maintain: [6, 10], bulk: [6, 12] },
      calves: { cut: [4, 8], maintain: [8, 12], bulk: [8, 14] },
      abs: { cut: [4, 8], maintain: [6, 10], bulk: [6, 10] },
      glutes: { cut: [2, 6], maintain: [4, 8], bulk: [4, 10] },
    },
    /** Side delts may go far higher when they're a priority muscle, by experience. [MI] */
    sideDeltPriorityMax: { beginner: 20, intermediate: 30, advanced: 40 },
    /** Side delts' share of direct front + side delt sets. [MI][JN] */
    sideDeltShare: 0.7,
    /**
     * Muscles that get no direct slots by default; compounds train them as secondaries.
     * COACH DECISION: neck and forearm work (Jeff tiers 21–22) are opt-in.
     */
    optionalMuscles: ["traps", "erectors", "forearms", "neck", "adductors"],
  },

  // ── Session limits (§5.3, §6) ──────────────────────────────────────────────
  session: {
    /** Hard sets per muscle per session; priority muscles may use the higher figure. [MI] */
    maxSetsPerMuscle: 10,
    maxSetsPerMusclePriority: 12,
    /** Hard sets on one exercise before switching movement. [MI] Cut: 1–2 per exercise. [JN] */
    maxSetsPerExercise: { cut: 2, maintain: 6, bulk: 6 },
    minSetsPerExercise: { cut: 1, maintain: 2, bulk: 2 },
    /** Exercises per muscle per session by weekly frequency (§6.1). Hard ceiling 3 (§12 test 5). */
    exercisesByFrequency: { high: 1, low: 2 }, // high = trained 3+ times a week
    maxExercisesPerMuscle: 3,
    /** Default session cap; in a cut it never exceeds 90. [MI] */
    minutesCap: 90,
    /** Put calves mid-session for people who skip them. [JN] */
    calvesMidSession: false,
    /** Working seconds per set type, for the time estimate. */
    workSeconds: { warmup: 35, feeder: 40, working: 45, topSet: 50, backOff: 45, myoRep: 20, myoRepMatch: 20, dropSet: 35 },
    setupSeconds: 6 * 60,
  },

  // ── Exercise selection (§6.5) ──────────────────────────────────────────────
  selection: {
    /** tierWeight = (tierBase − tier) / tierDivisor; untiered exercises score 0. */
    tierBase: 26,
    tierDivisor: 5,
    stretchBonus: 2,
    /** Fatigue weight: higher in a cut and at high frequency. */
    fatigueWeight: { base: 0.5, cut: 1, highFrequency: 0.5 },
    jointPainPenalty: 3,
    /** Prefer machines and cables for second and later exercises on a muscle. [MI][JN] */
    machineVolumeBonus: 1,
    /** Choose among this many best-scoring exercises when rotating variations. */
    rotationPool: 3,
  },

  // ── Rest (§6.6), in seconds ────────────────────────────────────────────────
  rest: { topSet: 180, heavyCompound: 180, compound: 150, isolation: 90, armsDelts: 75, supersetTransition: 10, myoRep: 15, dropSet: 10 },

  /** Inter-set stretching (§6.7): on by default for these muscles. [JN] */
  interSetStretch: { sec: 25, muscles: ["lats", "chest", "hamstrings"] },

  // ── Effort (§7) ────────────────────────────────────────────────────────────
  effort: {
    /** COACH DECISION (§13): Jeff's per-set model is the default; Mike's meso ramp is the alternative. */
    defaultModel: "perSet",
    perSet: {
      earlier: { isolation: 1, machineCompound: 2, freeCompound: 2 },
      last: { isolation: 0, machineCompound: 0, freeCompound: 1 },
    },
    /** Heavy free-weight compounds never go below this; at 5+ days a week they sit higher. [JN] */
    noFailureMinRIR: 1,
    noFailureHighFrequency: { earlier: 3, last: 2, daysPerWeek: 5 },
    /** Rows and other technique-dependent free-weight compounds stay at RIR 2–3. [JN] */
    techniqueDependent: { earlier: 3, last: 2 },
    topSetRIR: 1, // RPE ~9
    backOffRIR: 2,
    backOffLoadPct: 0.75,
    /** Back-off reps = top-set reps + this range (lighter load, more reps). */
    backOffRepsAdd: [3, 5],
    /** Meso ramp: start RIR (capped at weeks − 1) and drop ~1 per week to 0. [MI] */
    mesoRampStart: 4,
    deload: { setFraction: 0.5, rir: 4 },
  },

  /** Reps on top sets across successive weeks of a performance block. */
  topSetWave: [5, 4, 3],
  /** Rep ranges by training style; physique uses each exercise's own repRange. */
  styleReps: {
    performance: { compound: [5, 8], isolation: [8, 12] },
    showprep: { compound: [8, 12], isolation: [12, 15] },
  },

  // ── Advanced set types (§11) ───────────────────────────────────────────────
  techniques: {
    /** COACH DECISION (§13): beginners don't see advanced set types. [CB] */
    minExperience: "intermediate",
    myoRep: { miniSets: 3, miniReps: [3, 5], maxPerSession: { cut: 2, maintain: 1, bulk: 1 }, advancedOnlyOutsideCut: true },
    dropSet: { loadDrop: 0.3, maxPerSession: 1, minExperience: "advanced" },
    lengthenedPartial: { reps: [3, 6], maxPerSession: 1 },
  },

  // ── Progression (§8) ───────────────────────────────────────────────────────
  progression: {
    /** Below this top-of-range, add load at a fixed rep target instead of double progression. */
    doubleProgressionMinTop: 8,
    /** Smallest load jump by equipment and unit. */
    increment: {
      kg: { barbell: 2.5, smith: 2.5, dumbbell: 2, machine: 2.5, cable: 2.5, plateLoaded: 2.5, bodyweight: 2.5 },
      lbs: { barbell: 5, smith: 5, dumbbell: 5, machine: 5, cable: 5, plateLoaded: 5, bodyweight: 5 },
    },
    /** Weekly load-increase cap in a cut. [MI] */
    cutCap: { kg: 1, lbs: 2.5 },
    /** Sessions in a row of low tension or joint pain before suggesting a substitute. */
    swapAfter: 2,
    /** Reps-in-reserve rules (roadmap T2, G2). Ratings only steer loads once the user has
     *  rated sets for a while: Helms says practise rating before acting on it. [S4 59:48] */
    rir: {
      /** COACH DECISION: finished workouts with rated sets before RIR changes targets. */
      minRatedSessions: 3,
      /** COACH DECISION: average reps left this far above target → a bigger jump. */
      easyBy: 2,
      /** COACH DECISION: this far below target (closer to failure than planned) → hold the load. */
      hardBy: 2,
      /** The bigger jump, in smallest increments. */
      bigJump: 2,
    },
    /** An occasional set to failure to check RIR guesses (G1). [S4 36:54] */
    calibration: {
      /** COACH DECISION: at most one calibration set this often. */
      everyDays: 14,
      /** Only on low-effort-to-fail lifts: isolation, not heavy free-weight compounds. */
      equipment: ["machine", "cable", "plateLoaded", "dumbbell", "smith"],
      /** Skip in low-effort weeks (deloads, early ramp weeks). */
      maxTargetRir: 2,
      /** A guess within this many reps counts as accurate. */
      tolerance: 1,
    },
  },

  // ── Adaptive volume and deloads (roadmap T3: G3, G4, G6) ─────────────────
  // Israetel's weekly per-muscle adjustment [S1 12:32] [S3 4:30] [S3 7:32], applied
  // automatically with a reason (decision 2). Planned deloads stay; reactive ones are added.
  adapt: {
    /** COACH DECISION: set change per muscle per week, by signal. */
    step: { recoveredLowPump: 2, recovered: 1, repsFell: -1, harder: -1, repsFellHarder: -2 },
    /** COACH DECISION: how far the weekly changes may move a muscle from the plan. */
    maxOffset: 6,
    minOffset: -6,
    /** Never below this many weekly sets (or the muscle's own range bottom, if lower). */
    floor: 4,
    /** Same load, average reps down by at least this much → "reps fell". */
    repsDrop: 1,
    /** Rated RIR at least this far under target → "harder than planned". */
    harderBy: 1,
    /** Fatigue flags (reps fell + harder) for one muscle in a week → that muscle deloads next week. */
    muscleDeloadFlags: 2,
    /** Share of the muscles trained last week that need a deload before the whole week deloads. */
    earlyDeloadShare: 0.5,
    earlyDeloadMinMuscles: 2,
    /** COACH DECISION (G6): a new block keeps this share of last block's change, capped. */
    carryShare: 0.5,
    carryMax: 2,
    /** In-session (Henselmans): a set this many reps under the range bottom offers to drop the rest. */
    localDeloadRepsShort: 3,
  },

  // ── Check-ins (training-intelligence roadmap T1: G1, G5) ───────────────────
  checkIns: {
    /** Reps-in-reserve chips after each working set; the last chip means "this many or more". */
    rirChoices: [0, 1, 2, 3, 4],
    /** COACH DECISION: ask "still sore?" for a muscle only if it was trained within this many days. */
    sorenessLookbackDays: 10,
    /** COACH DECISION: a lighter session after heavy-feeling warm-ups (Helms): one working set fewer
     *  per exercise (never below one) and one more rep in reserve, capped. */
    lighter: { dropSets: 1, addRIR: 1, maxRIR: 4 },
  },

  /** Training days per week at which a split counts as high frequency (§7.1, §9). */
  highFrequencyDays: 5,
};

/** Goal ids from onboarding → spec phase. */
export const PHASE_FOR_GOAL = { cut: "cut", contest: "cut", recomp: "maintain", maintain: "maintain", lifestyle: "maintain", perform: "bulk", bulk: "bulk" };

/** Onboarding levels → spec experience (competitor trains as advanced). */
export const EXPERIENCE_FOR_LEVEL = { beginner: "beginner", intermediate: "intermediate", advanced: "advanced", competitor: "advanced" };

/** Aesthetic default emphasis when no weak points are given. [MI][CB] */
export const DEFAULT_EMPHASIS = { classic: ["sideDelts", "lats"], bodybuilder: ["sideDelts", "lats"], athletic: [], custom: [] };
