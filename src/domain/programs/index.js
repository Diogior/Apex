// Program generator v3 (used by the phone app). The web app still uses ../training.js.
// Training logic follows docs/APEX_TRAINING_SPEC.md; every number is in trainingConfig.js.
export { EQUIPMENT_LABELS, EQUIPMENT_PRESETS, EXERCISES, EXERCISE_LIST, MUSCLES, MUSCLE_LABELS, isAvailable } from "./exercises.js";
export { MUSCLE_PATTERNS, PROGRAMS, SPLITS, STYLE_LABELS, WEEK_LAYOUTS, getProgramTemplate } from "./catalog.js";
export { allWeeks, estimateMinutes, formatReps, generatePlan, mesoRampRIR, summarizeSets, weeklyFrequency, weeklyTarget, weeklyVolume } from "./generate.js";
export { ON_DEMAND, ON_DEMAND_CATEGORIES, getOnDemand, workoutToDay } from "./onDemand.js";
export { CUSTOM_EQUIPMENT, LEGACY_MUSCLES, allExercises, cleanWorkout, customExerciseList, customId, defaultEntry, defaultRestSec, getExercise, importWebCustom, makeCustomExercise, newWorkout, parseTagJson, setCustomExercises, tagPrompt } from "./custom.js";
export { estimateIntensity, feederSets, generalWarmup, markWarm, rmPercent, warmupCount, warmupSets } from "./warmup.js";
export { calibrationVerdict, e1rm, e1rmRir, feedbackScore, findPRs, jointPainFlags, loadIncrement, needsMoreStimulus, nextTarget, ratedRir, ratedSessionCount, rirGap, rirTrusted, shouldSuggestSwap } from "./progression.js";
export { DEFAULT_EMPHASIS, EXPERIENCE_FOR_LEVEL, PHASE_FOR_GOAL, TRAINING_CONFIG } from "./trainingConfig.js";
export { adaptWeeks, carryOver, exposureSignal, muscleDecision, muscleSignals } from "./adapt.js";
