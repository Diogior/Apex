// Typed entry point to the shared program engine in ../src/domain/programs (plain JS).
import * as calorieEngine from '@apex/domain/engine.js';
import * as engine from '@apex/domain/programs/index.js';

/** Badge on a logger row: warm-up, working, myo-rep mini-set, drop set. */
export type SetType = 'WRM' | 'WRK' | 'RPS' | 'DRP';
/** The spec's set kinds (docs/APEX_TRAINING_SPEC.md §2). */
export type SetKind =
  | 'warmup'
  | 'feeder'
  | 'working'
  | 'topSet'
  | 'backOff'
  | 'myoRep'
  | 'myoRepMatch'
  | 'dropSet'
  | 'lengthenedPartial'
  | 'integratedPartial';
export type Reps = { min: number; max: number } | { seconds: number } | 'AMRAP';
export type PrescribedSet = {
  type: SetType;
  kind?: SetKind;
  reps: Reps;
  rir?: number;
  restSec: number;
  loadPct?: number;
  note?: string;
  countsTowardVolume?: boolean;
};
export type PrescribedExercise = {
  slot: string;
  exerciseId: string;
  name: string;
  /** Main target muscle (first primary). */
  primary: string;
  primaryMuscles?: string[];
  secondary?: string[];
  equipmentType?: string;
  role: 'main' | 'compound' | 'isolation';
  tempo: string;
  cues?: string[];
  interSetStretchSec?: number;
  sets: PrescribedSet[];
};
export type Series = { label: string; kind: 'straight' | 'superset' | 'triset'; exercises: PrescribedExercise[] };
export type GeneralWarmup = { cardioMin: [number, number]; mobilityMin: [number, number]; joints: string[]; text: string };
export type TrainingDay = {
  key: string;
  title: string;
  rest: false;
  kind?: string;
  dayNumber?: number;
  muscles: string[];
  equipment: string[];
  warmup?: GeneralWarmup;
  series: Series[];
  stats: { exercises: number; sets: number; minutes: number };
  level?: string;
  category?: string;
};
export type RestDay = { key: string; title: string; rest: true; dayNumber: number };
export type Day = TrainingDay | RestDay;
export type EffortModel = 'perSet' | 'mesoRamp';
export type Week = {
  number: number;
  phaseIndex: number;
  weekInPhase: number;
  type: 'build' | 'deload' | 'peak';
  effortModel: EffortModel;
  rir: { compound: number; isolation: number };
  targets: Record<string, number>;
  days: Day[];
};
export type Level = 'beginner' | 'intermediate' | 'advanced' | 'competitor';
export type TrainingPhase = 'cut' | 'maintain' | 'bulk';
export type Plan = {
  id: string;
  name: string;
  style: 'physique' | 'performance' | 'showprep';
  level: Level;
  tagline: string;
  description: string;
  whoFor: string[];
  daysPerWeek: number;
  floating: boolean;
  specialization: boolean;
  totalWeeks: number;
  settings: {
    level: Level;
    goal: string;
    phase: TrainingPhase;
    experience: 'beginner' | 'intermediate' | 'advanced';
    equipment: string | string[];
    sessionMinutes: number | null;
    lagging: string[];
    priorityMuscles: string[];
    targetLook: string;
    effortModel: EffortModel;
  };
  phases: { index: number; name: string; weeks: Week[] }[];
};
export type ProgramTemplate = {
  id: string;
  name: string;
  style: Plan['style'];
  level: Level;
  tagline: string;
  description: string;
  sessionMinutes: number;
  floating?: boolean;
  specialization?: boolean;
  phases: { name: string; weeks: number }[];
  days: unknown[];
  layout: boolean[];
};
export type FeedbackEntry = { tension: 1 | 2 | 3; pump: 1 | 2 | 3; jointPain: 0 | 1 | 2; soreNextDay?: 0 | 1 | 2 };
export type GenerateOptions = {
  programId: string;
  level?: Level;
  goal?: string;
  phase?: TrainingPhase;
  equipment?: string | string[];
  sessionMinutes?: number | null;
  lagging?: string[];
  weakPoints?: string[];
  priorityMuscles?: string[];
  targetLook?: string;
  effortModel?: EffortModel;
  feedback?: Record<string, FeedbackEntry[]>;
};

export const generatePlan = engine.generatePlan as (o: GenerateOptions) => Plan;
export const allWeeks = engine.allWeeks as (p: Plan) => Week[];
export const formatReps = engine.formatReps as (r: Reps) => string;
export const summarizeSets = engine.summarizeSets as (s: PrescribedSet[]) => string;
export const getOnDemand = engine.getOnDemand as (id: string) => TrainingDay | null;
export const ON_DEMAND = engine.ON_DEMAND as TrainingDay[];
export const ON_DEMAND_CATEGORIES = engine.ON_DEMAND_CATEGORIES as { id: string; label: string }[];
export const PROGRAMS = engine.PROGRAMS as ProgramTemplate[];
export const STYLE_LABELS = engine.STYLE_LABELS as Record<Plan['style'], string>;
export const EXERCISE_COUNT = (engine.EXERCISE_LIST as { kind: string }[]).filter((e) => e.kind !== 'mobility').length;
/** Days a program trains per week (from its layout). */
export const programDays = (p: ProgramTemplate) => p.layout.filter(Boolean).length;

export type Muscle =
  | 'chest'
  | 'frontDelts'
  | 'sideDelts'
  | 'rearDelts'
  | 'lats'
  | 'upperBack'
  | 'traps'
  | 'erectors'
  | 'biceps'
  | 'triceps'
  | 'forearms'
  | 'neck'
  | 'quads'
  | 'hamstrings'
  | 'glutes'
  | 'adductors'
  | 'calves'
  | 'abs'
  | 'mobility';
export type CatalogExercise = {
  id: string;
  name: string;
  pattern: string;
  primary: Muscle[];
  secondary: Muscle[];
  equipment: string;
  needs: string[];
  isCompound: boolean;
  fatigueCost: number;
  stretchBiased: boolean;
  noFailure: boolean;
  tier?: number;
  defaultWarmupStyle: 'loadScaled' | 'feeder' | 'none';
  repRange: [number, number];
  allowedSetTypes: SetKind[];
  substitutes: string[];
  cues: string[];
  kind: 'compound' | 'isolation' | 'mobility';
  stim: number;
};
export const EXERCISES = engine.EXERCISES as Record<string, CatalogExercise>;
export const EXERCISE_LIST = engine.EXERCISE_LIST as CatalogExercise[];
export const MUSCLE_LABELS = engine.MUSCLE_LABELS as Record<Muscle, string>;
export const EQUIPMENT_LABELS = engine.EQUIPMENT_LABELS as Record<string, string>;
export const MUSCLES = engine.MUSCLES as Exclude<Muscle, 'mobility'>[];

// ── Training logic (warm-ups, progression, feedback) ─────────────────────────
type HistSet = { reps: number; load: number; type?: string; kind?: string; techniqueStandard?: boolean };
export type NextTarget = { kind: 'up' | 'reps' | 'hold' | 'technique'; load: number; text: string };
export const warmupSets = engine.warmupSets as (
  ex: CatalogExercise,
  work: { firstWorkingSet?: PrescribedSet; firstWorkingLoad?: number; e1RM?: number },
  warm: Set<string>,
) => PrescribedSet[];
export const markWarm = engine.markWarm as (ex: CatalogExercise, warm: Set<string>) => void;
export const nextTarget = engine.nextTarget as (
  ex: { repRange: [number, number]; equipment: string; phase: TrainingPhase; unit: 'kg' | 'lbs' },
  sets: HistSet[],
  previous?: HistSet[] | null,
) => NextTarget | null;
export const findPRs = engine.findPRs as (
  exercises: { exerciseId: string; name: string; sets: HistSet[] }[],
  prior: { exercises: { exerciseId: string; name: string; sets: HistSet[] }[] }[],
) => { exerciseId: string; name: string; e1rm: number; previous: number; load: number; reps: number }[];
export const e1rm = engine.e1rm as (load: number, reps: number) => number;
export const shouldSuggestSwap = engine.shouldSuggestSwap as (entries: FeedbackEntry[] | undefined) => 'joint' | 'tension' | null;
export const PHASE_FOR_GOAL = engine.PHASE_FOR_GOAL as Record<string, TrainingPhase>;

// ── Calorie engine (shared with the web app) ─────────────────────────────────
// Plain-JS engine; the profile object uses the web shape (lbs, inches, strings OK).
export type EngineUser = Record<string, unknown>;
export type BodyComp = { bfPct: number; lbmKg: number; lbmLbs: number; fatKg: number; ffmi: number; weightKg: number; bmi: number };
export type UserState = {
  bodyComp: BodyComp;
  bmr: number;
  tdee: number;
  pal: number;
  rcs: number;
  goalVec: { fatLoss: number; muscleGain: number; performance: number };
};
export type NutritionTargets = {
  cal: number;
  p: number;
  c: number;
  f: number;
  trainCal: number;
  restCal: number;
  weeklyAvg: number;
  weeklyDelta: number;
  tdee: number;
  pal: number;
  sessPerWeek: number;
  cyclingActive: boolean;
  floorsApplied: boolean;
};

export const computeUserState = calorieEngine.computeUserState as (user: EngineUser, weightLog: unknown[], checkIn: unknown) => UserState;
export const computeNutritionTargets = calorieEngine.computeNutritionTargets as (
  user: EngineUser,
  state: UserState,
  isTrainingDay?: boolean,
  calAdjustment?: number,
) => NutritionTargets;
export const computeBMR = calorieEngine.computeBMR as (user: EngineUser) => number;
export const getGoalRateInfo = calorieEngine.getGoalRateInfo as (goal: string) => { label: string; min: number; max: number; dir: number } | null;
