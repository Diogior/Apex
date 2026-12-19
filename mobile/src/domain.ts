// Typed entry point to the shared program engine in ../src/domain/programs (plain JS).
import * as calorieEngine from '@apex/domain/engine.js';
import * as nutrition from '@apex/domain/nutrition/index.js';
import * as planEngine from '@apex/domain/plan/index.js';
import * as physiqueEngine from '@apex/domain/physique/index.js';
import * as coachEngine from '@apex/domain/coach/index.js';
import * as reboundEngine from '@apex/domain/rebound/index.js';
import * as prog from '@apex/domain/progress/index.js';
import * as remindersEngine from '@apex/domain/reminders.js';
import * as trends from '@apex/domain/trends.js';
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
  | 'integratedPartial'
  /** Added in the logger: same weight after a short pause, to failure. */
  | 'restPause'
  /** Added in the logger: a second exercise nested under a set. */
  | 'superset';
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
  /** What the weekly adjuster changed this week, and why (roadmap T3). */
  adapt?: WeekAdapt;
};
export type WeekAdapt = {
  changes: Record<string, { delta: number; reason: string }>;
  muscleDeload: Record<string, string>;
  earlyDeload: string | null;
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
  /** Finished workouts per plan week (indexes match the plan's weeks), for adaptive volume and deloads. */
  adaptation?: { records: unknown[][]; trusted?: boolean };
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
  /** True for exercises you created yourself (step 7f-2). */
  custom?: boolean;
  createdAt?: number;
  updatedAt?: number;
};
export const EXERCISES = engine.EXERCISES as Record<string, CatalogExercise>;
export const EXERCISE_LIST = engine.EXERCISE_LIST as CatalogExercise[];
/** A built-in or custom exercise by id. Use this wherever a logged exercise id is looked up. */
export const getExercise = engine.getExercise as (id: string) => CatalogExercise | undefined;
/** The few training-config numbers the logger reads when adding sets on the fly. */
export const TRAINING_CONFIG = engine.TRAINING_CONFIG as {
  effort: { backOffLoadPct: number };
  rest: { myoRep: number; dropSet: number };
  techniques: { dropSet: { loadDrop: number } };
  adapt: { localDeloadRepsShort: number };
  checkIns: { rirChoices: number[]; sorenessLookbackDays: number; lighter: { dropSets: number; addRIR: number; maxRIR: number } };
  progression: { calibration: { everyDays: number; equipment: string[]; maxTargetRir: number; tolerance: number } };
};
/** The built-in catalogue followed by your own exercises. */
export const allExercises = engine.allExercises as () => CatalogExercise[];
export const setCustomExercises = engine.setCustomExercises as (list: CatalogExercise[]) => void;
export const makeCustomExercise = engine.makeCustomExercise as unknown as (
  raw: { id?: string; name: string; primary: string[]; secondary?: string[]; equipment?: string; isCompound?: boolean; createdAt?: number },
  taken?: string[],
) => CatalogExercise | null;
export const importWebCustom = engine.importWebCustom as unknown as (v1: unknown, existingNames?: string[]) => CatalogExercise[];
export type ExerciseTag = { primary: Muscle[]; secondary: Muscle[]; equipment: string; isCompound: boolean };
export const tagPrompt = engine.tagPrompt as (name: string) => { system: string; user: string };
export const parseTagJson = engine.parseTagJson as (text: string) => ExerciseTag | null;
export const CUSTOM_EQUIPMENT = engine.CUSTOM_EQUIPMENT as string[];
export type CustomEntry = { exerciseId: string; sets: number; reps: { min: number; max: number } | { seconds: number } };
export type CustomWorkout = { id: string; title: string; createdAt: number; updatedAt: number; series: { exercises: CustomEntry[] }[] };
export const cleanWorkout = engine.cleanWorkout as (w: unknown) => CustomWorkout | null;
export const defaultEntry = engine.defaultEntry as (exerciseId: string) => CustomEntry;
export const workoutToDay = engine.workoutToDay as (w: CustomWorkout) => TrainingDay | null;
export const MUSCLE_LABELS = engine.MUSCLE_LABELS as Record<Muscle, string>;
export const EQUIPMENT_LABELS = engine.EQUIPMENT_LABELS as Record<string, string>;
export const MUSCLES = engine.MUSCLES as Exclude<Muscle, 'mobility'>[];
export const EQUIPMENT_PRESETS = engine.EQUIPMENT_PRESETS as Record<string, string[]>;
export const isAvailable = engine.isAvailable as (exercise: CatalogExercise, available: string[]) => boolean;

// ── Training logic (warm-ups, progression, feedback) ─────────────────────────
type HistSet = { reps: number; load: number; type?: string; kind?: string; techniqueStandard?: boolean; rir?: number; rirRated?: boolean; rirTarget?: number };
export type NextTarget = { kind: 'up' | 'reps' | 'hold' | 'technique' | 'fatigue'; load: number; text: string; reason: string };
export const warmupSets = engine.warmupSets as (
  ex: CatalogExercise,
  work: { firstWorkingSet?: PrescribedSet; firstWorkingLoad?: number; e1RM?: number },
  warm: Set<string>,
) => PrescribedSet[];
export const markWarm = engine.markWarm as (ex: CatalogExercise, warm: Set<string>) => void;
export const nextTarget = engine.nextTarget as (
  ex: { repRange: [number, number]; equipment: string; phase: TrainingPhase; unit: 'kg' | 'lbs'; targetRir?: number; rirTrusted?: boolean },
  sets: HistSet[],
  previous?: HistSet[] | null,
) => NextTarget | null;
type RatedRecord = { exercises: { sets: { rir?: number; rirRated?: boolean }[] }[] };
export const rirTrusted = engine.rirTrusted as (records: RatedRecord[]) => boolean;
export const e1rmRir = engine.e1rmRir as (load: number, reps: number, rir?: number) => number;
export const calibrationVerdict = engine.calibrationVerdict as (target: number, beyond: number) => { verdict: 'accurate' | 'under' | 'over'; text: string };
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

// ── Nutrition (shared engine in src/domain/nutrition) ────────────────────────
export type Macros = { kcal: number; p: number; c: number; f: number };
export type MealName = 'Breakfast' | 'Lunch' | 'Dinner' | 'Snack';
export type EntrySource = 'ai' | 'photo' | 'search' | 'barcode' | 'label' | 'quick' | 'created' | 'recipe' | 'copy' | 'plan' | 'v1';
export type EntryItem = { food: string; qty_g: number; kcal: number; p: number; c: number; f: number };
/** One logged food, meal or quick-calorie entry. Macros are per serving; `servings` scales them. */
export type NutritionEntry = {
  id: string;
  /** Local day, YYYY-MM-DD. */
  date: string;
  /** Hour slot 0-23. */
  hour: number;
  name: string;
  meal?: MealName;
  source: EntrySource;
  servings: number;
  per: Macros;
  items?: EntryItem[];
  confidence?: 'high' | 'medium' | 'low';
  notes?: string;
  rawInput?: string;
  /** Label of one serving, e.g. "1 slice (28 g)". */
  serving?: string;
  /** The library food this came from. */
  foodRef?: { source: string; id: string };
  /** The planned meal this entry logged: which day's plan, and which meal in it. */
  planRef?: { date: string; mealIndex: number };
  ts: number;
};
export type ParsedItem = { food: string; qty: number; unit: string; qty_g: number; protein_g: number; carbs_g: number; fat_g: number; calories: number };
export type ParsedMeal = {
  items: ParsedItem[];
  totals: { protein_g: number; carbs_g: number; fat_g: number; calories: number };
  confidence: 'high' | 'medium' | 'low';
  notes: string;
};
export type DayTargets = { train: Macros; rest: Macros; cycling: boolean; source: string };
export type Nudge = { type: 'warn' | 'alert' | 'info' | 'good'; text: string };
export type Progress = { eaten: Macros; goal: Macros; left: Macros; pct: Macros };
export type QuickPortion = { label: string; food: string; qty: number; unit: string };
type EntryCtx = { date: string; hour: number; meal?: MealName; name?: string; source: EntrySource; rawInput?: string; now?: number; id?: string };

export const dateKey = nutrition.dateKey as (ts?: number) => string;
export const monthKey = nutrition.monthKey as (date: string) => string;
export const addDays = nutrition.addDays as (date: string, n: number) => string;
export const weekOf = nutrition.weekOf as (date: string) => string[];
export const entryMacros = nutrition.entryMacros as (e: NutritionEntry) => Macros;
export const sumMacros = nutrition.sumMacros as (entries: NutritionEntry[]) => Macros;
export const progress = nutrition.progress as (eaten: Macros, goal: Macros) => Progress;
export const byHour = nutrition.byHour as (entries: NutritionEntry[]) => Record<number, NutritionEntry[]>;
export const visibleHours = nutrition.visibleHours as (entries: { hour: number }[], range?: { from?: number; to?: number; hideEmpty?: boolean }) => number[];
export const entryFromParsed = nutrition.entryFromParsed as (parsed: ParsedMeal, ctx: EntryCtx) => NutritionEntry;
export const setEntryItemGrams = nutrition.setEntryItemGrams as (e: NutritionEntry, index: number, grams: number) => NutritionEntry;
export const removeEntryItem = nutrition.removeEntryItem as (e: NutritionEntry, index: number) => NutritionEntry;
export const nameFromItems = nutrition.nameFromItems as (items: { food: string }[] | undefined, fallback?: string) => string;
export const macroSplit = nutrition.macroSplit as (m: { p?: number; c?: number; f?: number }) => { p: number; c: number; f: number };
export const quickEntry = nutrition.quickEntry as (m: Partial<Macros> & { kcal: number }, ctx: { date: string; hour: number; name?: string; now?: number; id?: string }) => NutritionEntry;
export const parseLocalFallback = nutrition.parseLocalFallback as (raw: string) => ParsedMeal;
export const parseAIJson = nutrition.parseAIJson as (text: string) => ParsedMeal | null;
export const rescaleItem = nutrition.rescaleItem as (item: ParsedItem, grams: number) => ParsedItem;
export const sumItems = nutrition.sumItems as (items: ParsedItem[]) => ParsedMeal['totals'];
export const textPrompt = nutrition.textPrompt as (raw: string, meal: string) => string;
export const photoPrompt = nutrition.photoPrompt as (meal: string) => string;
export const labelPrompt = nutrition.labelPrompt as () => string;
/** What the AI read off a nutrition label, per serving. `check` is true when the numbers don't add up. */
export type ParsedLabel = { name: string; brand: string; servingLabel: string; servingG: number; kcal: number; p: number; c: number; f: number; check: boolean };
export const parseLabelJson = nutrition.parseLabelJson as (text: string) => ParsedLabel | null;
export const barcodeVariants = nutrition.barcodeVariants as (code: string) => string[];
export const findByBarcode = nutrition.findByBarcode as (foods: LibraryFood[], code: string) => LibraryFood | null;
export const TEXT_MODEL = nutrition.TEXT_MODEL as string;
export const PHOTO_MODEL = nutrition.PHOTO_MODEL as string;
export const QUICK_PORTIONS = nutrition.QUICK_PORTIONS as QuickPortion[];
export const itemFromFood = nutrition.itemFromFood as (name: string, grams: number) => ParsedItem;
export const dayTargets = nutrition.dayTargets as (user: EngineUser, opts?: { weightLb?: number; daysPerWeek?: number; adjustment?: number }) => DayTargets;
export const targetFor = nutrition.targetFor as (t: DayTargets, isTrainDay: boolean) => Macros;
export const nutritionFeedback = nutrition.nutritionFeedback as (eaten: Macros, goal: Macros) => Nudge[];
export const convertV1 = nutrition.convertV1 as (state: unknown, existingIds?: Set<string>) => NutritionEntry[];

// Food library: search results, your own foods, saved meals, recipes.
export type FoodSource = 'usda' | 'off' | 'created' | 'recipe';
/** A food from api/food.js, macros per 100 g. */
export type ApiFood = { id: string; name: string; brand: string; servingG: number; servingLabel: string; per100: Macros; source: 'usda' | 'off' };
/** A loggable food. Macros are per serving; servingG is 0 when the serving has no known weight. */
export type LibraryFood = { id: string; name: string; brand: string; servingLabel: string; servingG: number; per: Macros; source: FoodSource; barcode?: string };
/** An ingredient or meal item: a food and how much of it. */
export type FoodLine = { name: string; servings: number; per: Macros; serving?: string };
export type Recipe = { id: string; name: string; yields: number; ingredients: FoodLine[]; per: Macros };
export type SavedMeal = { id: string; name: string; items: FoodLine[] };
type FoodCtx = { date: string; hour: number; meal?: MealName; source?: EntrySource; now?: number; id?: string };
type CreatedInput = { name: string; brand?: string; servingLabel?: string; servingG?: number | string; kcal: number | string; p?: number | string; c?: number | string; f?: number | string; barcode?: string };

export const newLibId = nutrition.newLibId as (prefix: string, now?: number) => string;
export const toLibraryFood = nutrition.toLibraryFood as (api: ApiFood) => LibraryFood;
export const createdFood = nutrition.createdFood as (f: CreatedInput, opts?: { id?: string; now?: number }) => LibraryFood;
export const servingsFromGrams = nutrition.servingsFromGrams as (food: LibraryFood, grams: number) => number | null;
export const gramsFromServings = nutrition.gramsFromServings as (food: LibraryFood, servings: number) => number | null;
export const entryFromFood = nutrition.entryFromFood as (food: LibraryFood, servings: number, ctx: FoodCtx) => NutritionEntry;
export const foodMacros = nutrition.foodMacros as (food: LibraryFood, servings: number) => Macros;
export const lineFromFood = nutrition.lineFromFood as (food: LibraryFood, servings: number) => FoodLine;
export const linesTotal = nutrition.linesTotal as (lines: FoodLine[]) => Macros;
export const makeRecipe = nutrition.makeRecipe as (r: { name: string; yields: number | string; ingredients: FoodLine[] }, opts?: { id?: string; now?: number }) => Recipe;
export const recipeAsFood = nutrition.recipeAsFood as (r: Recipe) => LibraryFood;
export const makeMeal = nutrition.makeMeal as (m: { name: string; items: FoodLine[] }, opts?: { id?: string; now?: number }) => SavedMeal;
export const mealEntries = nutrition.mealEntries as (m: SavedMeal, ctx: { date: string; hour: number; meal?: MealName; now?: number }) => NutritionEntry[];
export const mealFromEntries = nutrition.mealFromEntries as (name: string, entries: NutritionEntry[]) => SavedMeal;
export const foodFromEntry = nutrition.foodFromEntry as (e: NutritionEntry) => LibraryFood;
export const matchesFood = nutrition.matchesFood as (food: LibraryFood, text: string) => boolean;
export const pushRecent = nutrition.pushRecent as (list: LibraryFood[], food: LibraryFood, max?: number) => LibraryFood[];

// ── Meal planner (step 5d) ─────────────────────────────────────────────────────

export type PlanDiet = 'everything' | 'pescatarian' | 'vegetarian' | 'vegan';
export type PlanAvoid = 'dairy' | 'egg' | 'gluten' | 'nuts' | 'fish' | 'shellfish' | 'soy';
export type PlanDayType = 'train' | 'rest';
export type PlanVersion = 'A' | 'B';
export type PlanSlot = 'protein' | 'protein2' | 'carb' | 'carb2' | 'fruit' | 'veg' | 'fat';
export type PlanRole = 'breakfast' | 'main' | 'pre' | 'post' | 'snack';
export type PlanSettings = { meals: number; hours: number[]; trainHour: number | null; diet: PlanDiet; avoid: PlanAvoid[]; rotate: boolean; useMyFoods: boolean };
/** The only things stored about a meal: what you changed. Everything else is rebuilt. */
export type PlanMealEdit = { state: 'auto' | 'chosen' | 'locked'; foods?: Partial<Record<PlanSlot, string>>; grams?: Partial<Record<PlanSlot, number>>; seed?: number };
export type MealPlan = { seeds: Record<PlanDayType, Record<PlanVersion, number>>; meals: Record<string, PlanMealEdit> };
export type PlanItem = { slot: PlanSlot; id: string; name: string; grams: number; label: string; kcal: number; p: number; c: number; f: number };
export type PlanMeal = { index: number; key: string; hour: number; role: PlanRole; title: string; /** The meal shape it was built from, or null. */ template: string | null; state: 'auto' | 'chosen' | 'locked'; items: PlanItem[]; totals: Macros };
export type PlanIssue = { macro: 'kcal' | 'p' | 'c' | 'f'; diff: number };
export type PlanDay = { dayType: PlanDayType; version: PlanVersion; target: Macros; meals: PlanMeal[]; totals: Macros; ok: boolean; issues: PlanIssue[] };
export type PlanAlt = { id: string; name: string; grams: number; label: string; kcal: number; p: number; c: number; f: number; lib: boolean };

export const PLAN_DIETS = nutrition.DIETS as PlanDiet[];
export const PLAN_AVOID_TAGS = nutrition.AVOID_TAGS as PlanAvoid[];
export const PLAN_MEAL_COUNTS = (nutrition.PLAN_CONFIG as { mealCounts: number[] }).mealCounts;
export const defaultPlanSettings = nutrition.defaultSettings as () => PlanSettings;
export const defaultPlanHours = nutrition.defaultHours as (meals: number) => number[];
export const normalizePlanSettings = nutrition.normalizeSettings as (raw: unknown) => PlanSettings;
export const emptyMealPlan = nutrition.emptyPlan as () => MealPlan;
export const planVersionFor = nutrition.versionFor as (date: string, rotate: boolean) => PlanVersion;
export const buildPlanDay = nutrition.buildDay as (a: { settings: PlanSettings; plan?: MealPlan; dayType: PlanDayType; version?: PlanVersion; target: Macros; library?: LibraryFood[] }) => PlanDay;
export const planAlternatives = nutrition.alternatives as (a: { settings: PlanSettings; library?: LibraryFood[]; role: PlanRole; slot: PlanSlot; current: PlanItem; template?: string | null; limit?: number }) => PlanAlt[];
export const describePlanIssues = nutrition.describeIssues as (issues: PlanIssue[]) => string[];
export const planChooseFood = nutrition.chooseFood as (plan: MealPlan, key: string, built: PlanMeal, slot: PlanSlot, foodId: string) => MealPlan;
export const planLockMeal = nutrition.lockMeal as (plan: MealPlan, key: string, built: PlanMeal) => MealPlan;
export const planUnlockMeal = nutrition.unlockMeal as (plan: MealPlan, key: string) => MealPlan;
export const planRerollMeal = nutrition.rerollMeal as (plan: MealPlan, key: string) => MealPlan;
export const planResetMeal = nutrition.resetMeal as (plan: MealPlan, key: string) => MealPlan;
export const planNewDay = nutrition.newDayPlan as (plan: MealPlan, dayType: PlanDayType, version: PlanVersion) => MealPlan;

export const planEntryName = nutrition.planEntryName as (items: PlanItem[]) => string;
export const scalePlanMeal = nutrition.scalePlanMeal as (meal: PlanMeal, grams?: Partial<Record<PlanSlot, number>>) => PlanMeal;
export const planMealEntry = nutrition.planMealEntry as (meal: PlanMeal, ctx: { date: string; mealName?: MealName; grams?: Partial<Record<PlanSlot, number>>; hour?: number; now?: number; id?: string }) => NutritionEntry;
export const pendingPlanMeals = nutrition.pendingPlanMeals as (meals: PlanMeal[], entries: NutritionEntry[], date: string) => PlanMeal[];

// ── Progress: weight, check-ins, rings, workout totals (step 6a) ──────────────

/** The session store calls pounds 'lbs'; the domain accepts either. */
export type WeightUnit = 'kg' | 'lb' | 'lbs';
export type WeightEntry = { id: string; ts: number; date: string; lb: number };
export type WeightRange = '1W' | '1M' | '3M' | '6M' | '1Y' | 'All';
export type WeightPoint = WeightEntry & { avg: number };
export type CheckInEntry = { id: string; ts: number; sleep: number; stress: number; energy: number };

export const LB_PER_KG = prog.LB_PER_KG as number;
export const dayOf = prog.dayOf as (ts: number) => string;
export const toDisplay = prog.toDisplay as (lb: number, unit: WeightUnit) => number;
export const fromDisplay = prog.fromDisplay as (value: number, unit: WeightUnit) => number;
export const weightEntry = prog.weightEntry as (lb: number, ts: number, id?: string) => WeightEntry;
export const weightsFromV1 = prog.weightsFromV1 as (list: unknown) => WeightEntry[];
export const latestWeight = prog.latestWeight as (entries: WeightEntry[]) => WeightEntry | null;
export const weighedToday = prog.weighedToday as (entries: WeightEntry[], now: number) => boolean;
export const WEIGHT_RANGES = Object.keys(prog.RANGES) as WeightRange[];
export const rangeEntries = prog.rangeEntries as (entries: WeightEntry[], range: WeightRange, now: number) => WeightEntry[];
export const movingAverage = prog.movingAverage as (entries: WeightEntry[], windowDays?: number) => WeightPoint[];
export const weekChange = prog.weekChange as (entries: WeightEntry[]) => number | null;
export const agoLabel = prog.ago as (ts: number, now: number) => string;
export const plausibleWeight = prog.plausibleWeight as (value: number, unit: WeightUnit) => boolean;

export const CHECKIN_LIMITS = prog.CHECKIN_LIMITS as Record<'sleep' | 'stress' | 'energy', { min: number; max: number; step: number; default: number }>;
export const checkInEntry = prog.checkInEntry as (a: { sleep: number; stress: number; energy: number }, ts: number, id?: string) => CheckInEntry;
export const checkInsFromV1 = prog.checkInsFromV1 as (list: unknown) => CheckInEntry[];
export const lastCheckIn = prog.lastCheckIn as (entries: CheckInEntry[]) => number | null;
export const checkedInRecently = prog.checkedInRecently as (last: number | null, now: number) => boolean;

export type RingResult = { fraction: number; closed: boolean; label: string };
export type Rings = {
  train: RingResult & { rest: boolean; detail: string };
  fuel: RingResult & { calOk: boolean; protein: number; proteinTarget: number; kcal: number; kcalTarget: number };
  track: RingResult & { parts: { weighedIn: boolean; foodLogged: boolean; checkedIn: boolean } };
  allClosed: boolean;
};
export type RingInputs = {
  train: { rest?: boolean; plannedSets?: number; setsDone?: number; complete?: boolean };
  fuel: { protein?: number; proteinTarget?: number; kcal?: number; kcalTarget?: number };
  track: { weighedIn?: boolean; foodLogged?: boolean; checkedIn?: boolean };
};
export type NextAction = { kind: 'resume' | 'setup' | 'weigh' | 'train' | 'checkin' | 'fuel' | 'done' | 'track'; title: string; detail: string; cta: string | null };
export const computeRings = prog.computeRings as (a: RingInputs) => Rings;
export const nextAction = prog.nextAction as (a: { rings: Rings; liveSession: boolean; setUp: boolean; todayDay: { title: string; rest: boolean } | null; lastCheckInTs: number | null; firstSeenTs: number; now: number; weighOnCard?: boolean }) => NextAction;

export type SetLike = { type: string; reps: number; weightKg: number };
export type RecordLike = { id: string; ts: number; durationSec: number; exercises: { exerciseId: string; name?: string; sets: SetLike[] }[] };
export const totalSets = prog.totalSets as (records: RecordLike[]) => number;
export const totalVolumeKg = prog.totalVolumeKg as (records: RecordLike[]) => number;
export const setsIn = prog.setsIn as (record: RecordLike) => number;
export const legacyWorkouts = prog.legacyWorkouts as (history: unknown) => (RecordLike & { title: string; legacy: true })[];

/** The goal's healthy weight-change corridor from the first weigh-in: x is a timestamp, y pounds. Null when the goal has no band. */
export const weightCorridor = trends.weightCorridor as (points: { x: number; y: number }[], goal: string | undefined) => { x: number; lo: number; hi: number }[] | null;

// ── Progress: calendar views, lifetime stats, trends, medals and XP (step 6b) ─

export type Streaks = { current: number; best: number };
export const lastDays = prog.lastDays as (today: string, n: number) => string[];
export const streaks = prog.streaks as (days: Iterable<string>, today: string) => Streaks;
export const thisWeek = prog.thisWeek as (days: Set<string>, today: string) => number;
export type Dot = { date: string; on: boolean; today: boolean };
export const dotGrid = prog.dotGrid as (days: Set<string>, today: string, n?: number) => Dot[];
export type HeatCell = { date: string; on: boolean; future: boolean };
export type Heatmap = { columns: HeatCell[][]; months: { col: number; label: string }[]; total: number };
export const heatmap = prog.heatmap as (days: Set<string>, today: string, weeks?: number) => Heatmap;

export type Lifetime = { workouts: number; foodDays: number; perWeek: number; timeSec: number; programs: number; volumeKg: number };
export const lifetimeStats = prog.lifetimeStats as (a: { records: RecordLike[]; foodDays?: number; programsFinished?: number; now: number }) => Lifetime;

export type MedalTier = 'bronze' | 'silver' | 'gold';
export type Medal = { id: string; group: string; title: string; detail: string; tier: MedalTier; value: number; unit: string };
export type NextMedal = Medal & { current: number; progress: number };
export type Challenge = { id: string; title: string; detail: string; current: number; target: number; progress: number; earned: boolean };
export type XpPart = { id: string; label: string; count: number; each: number | null; xp: number };
export type XpLevel = { level: number; into: number; need: number; fraction: number; xp: number };
export type MedalsResult = { earned: Medal[]; next: NextMedal[]; challenge: Challenge; streaks: { weigh: Streaks; food: Streaks }; prs: number; xp: { total: number; parts: XpPart[] }; level: XpLevel };
export const computeMedals = prog.computeMedals as (a: { records: RecordLike[]; weighDays: Set<string>; foodDays: Set<string>; perfectDays?: number; checkIns?: number; programsFinished?: number; goalsReached?: number; frequency?: number; today: string }) => MedalsResult;
export const levelFor = prog.levelFor as (xp: number) => XpLevel;
export const MEDAL_CONFIG = prog.MEDAL_CONFIG as { xp: Record<string, number>; tierXp: Record<MedalTier, number>; level: { baseCost: number; step: number; maxCost: number } };

export type Trend = {
  id: 'weight' | 'protein' | 'sets' | 'sessions' | 'strength';
  /** How to write the numbers: pounds a week, a percentage, a plain count, or a load in kilograms. */
  measure: 'weightRate' | 'percent' | 'count' | 'load';
  label: string;
  value: number;
  baseline: number | null;
  direction: 'up' | 'down' | 'flat';
  good: boolean | null;
  band?: { lo: number; hi: number } | null;
  detail: string;
};
export const phoneTrends = prog.phoneTrends as (a: { now: number; weights?: { ts: number; lb: number }[]; proteinByDay?: Record<string, number>; proteinTarget?: number; records?: RecordLike[]; goal?: string }) => Trend[];

export const isStartWeight = prog.isStartWeight as (e: WeightEntry) => boolean;
export const realWeighIns = prog.realWeighIns as (entries: WeightEntry[]) => WeightEntry[];
export const checkedInWithin = prog.checkedInWithin as (times: number[], now: number) => boolean;
export const pastRings = prog.pastRings as (a: { date: string; trained: boolean; food: { p: number; kcal: number } | undefined; weighed: boolean; checkInTimes: number[]; goal: { p: number; kcal: number } }) => Rings;

// ── Reminders: which local notifications to schedule (step 6c) ────────────────

export type ReminderSettings = { weighIn: boolean; weighInTime: string; checkIn: boolean; checkInTime: string; fuel: boolean; fuelTime: string };
export type PlannedReminder = { id: number; title: string; body: string; at: number };
export const DEFAULT_REMINDERS = remindersEngine.DEFAULT_REMINDERS as ReminderSettings;
export const buildReminders = remindersEngine.buildReminders as (a: { now: number; settings?: Partial<ReminderSettings>; weighedInToday?: boolean; lastCheckInTs?: number | null; firstSeenTs?: number; proteinLeft?: number }) => PlannedReminder[];
export const shiftTime = remindersEngine.shiftTime as (hhmm: string, minutes: number) => string;
export const timeLabel = remindersEngine.timeLabel as (hhmm: string) => string;

// ── Your plan: calories, macros and the goal, from onboarding and weigh-ins (step 7a) ─────────────

export type PlanGoal = 'cut' | 'contest' | 'recomp' | 'maintain' | 'lifestyle' | 'perform' | 'bulk';
export type BodyFat = { pct: number; estimated: boolean; leanLb: number };
export type PlanTargets = {
  goal: PlanGoal;
  maintenance: { bmr: number; factor: number; kcal: number };
  delta: number;
  adjustment: number;
  average: number;
  train: Macros;
  rest: Macros;
  cycling: boolean;
  trainingDays: number;
  bodyFat: BodyFat;
  proteinPerKgLean: number;
};
export type GoalPhase = { goal: PlanGoal; startTs: number; startWeight: number; targetWeight: number; endTs: number; endWeight: number; outcome: 'completed' | 'revised' };
/** The stored goal (apex_goal_v2): when it started and at what weight, and your own target if you set one. */
export type GoalDoc = {
  v: 2;
  goal: PlanGoal;
  startTs: number;
  startWeight: number;
  targetWeight: number | null;
  dismissedReached: number | null;
  /** Your review of the physique outcome, for this goal and target (added with goal validation; older docs lack it). */
  accepted?: { target: number; startTs: number; ts: number } | null;
  history: GoalPhase[];
  updatedAt: number;
};
export type GoalState = 'in_progress' | 'approaching' | 'pending' | 'weight_confirmed' | 'physique_review' | 'completed';
export type WeightJump = { startTs: number; day: string; baseline: number; lb: number; deviationPct: number; direction: 'up' | 'down'; resolution: 'watching' | 'returned' | 'sustained'; resolvedTs: number | null; weighInsSince: number; watchUntil: number };
export type RecompVerdict = 'improving' | 'likely_improving' | 'unclear' | 'not_improving' | 'not_enough_data';
/** The goal validation engine's answer (src/domain/plan/goalCheck.js). */
export type GoalCheck = {
  kind: 'weight' | 'hold' | 'recomp';
  state: GoalState;
  recorded: { lb: number; ts: number } | null;
  trendWeight: number | null;
  average7: { lb: number | null; days: number };
  average14: { lb: number | null; days: number };
  loggedDays: { d7: number; d14: number };
  rate: { lbWeek: number; pctWeek: number | null; range: [number, number]; verdict: 'within' | 'below' | 'above' | null; tooFast: boolean } | null;
  watching: WeightJump | null;
  jumps: WeightJump[];
  confidence: { level: 'low' | 'moderate' | 'high'; reasons: string[]; days: number; maxGapDays: number; scatterPct: number | null; tip: 'same_time' | null };
  checks: { average7: boolean; average14: boolean; logging: boolean; settled: boolean; pace: boolean; loggedNeeded: { d7: number; d14: number } } | null;
  confirmedSince: number | null;
  physique: { scan: { id?: string; ts: number; bodyFatPct: number; leanLb?: number } | null; outcome: 'verified' | 'unverified' };
  holdDays: { days: number; needed: number; steady: boolean } | null;
  recomp: {
    verdict: RecompVerdict;
    bodyComp: { from: { ts: number; bodyFatPct: number; leanLb: number }; to: { ts: number; bodyFatPct: number; leanLb: number }; bodyFatChange: number; leanChangeLb: number } | null;
    strength: { changePct: number; lifts: number } | null;
  } | null;
  eta: { weeksLo: number; weeksHi: number; fromTs: number; toTs: number } | null;
  etaReason: 'reached' | 'not_enough_data' | 'moving_away' | 'stalled' | 'too_far' | null;
};
export type PaceStatus = 'on_track' | 'too_slow' | 'too_fast' | 'wrong_way' | 'drifting_up' | 'drifting_down' | 'not_enough_data';
export type WeightTrend = { rate: number | null; count: number; spanDays: number; paceReady: boolean; adjustReady: boolean };
export type GoalView = {
  goal: PlanGoal;
  hold: boolean;
  start: { ts: number; weight: number };
  /** Trend weight: the 7-day average of settled weigh-ins. */
  current: number;
  /** Your last weigh-in as recorded. */
  recorded: number | null;
  target: number;
  suggested: number;
  custom: boolean;
  pace: number;
  band: number;
  trend: WeightTrend;
  status: PaceStatus;
  nudge: number;
  /** A weigh-in jump is being watched, so this week's calorie change is held at zero. */
  nudgeHeld: boolean;
  progress: number | null;
  change: number;
  remaining: number;
  eta: number | null;
  weeksIn: number;
  bodyFat: BodyFat;
  targetBodyFat: number;
  state: GoalState;
  check: GoalCheck;
  /** The weight target is confirmed (weight_confirmed or later). */
  reached: boolean;
  showReached: boolean;
  phase: { number: number; completed: number };
};
export const PLAN_CONFIG = planEngine.PLAN_CONFIG as { dailyDelta: Record<PlanGoal, number>; weeklyPace: Record<PlanGoal, number>; phaseWeeks: Record<PlanGoal, number>; maxDayGap: number; [key: string]: unknown };
export const planTargets = planEngine.planTargets as (profile: EngineUser, opts?: { weightLb?: number; daysPerWeek?: number; adjustment?: number }) => PlanTargets | null;
export const goalView = planEngine.goalView as (a: { profile: EngineUser; doc: GoalDoc | null; weights: WeightEntry[]; scans?: { id?: string; ts: number; bodyFatPct: number; leanLb?: number }[]; records?: RecordLike[]; now: number }) => GoalView;
export const acceptOutcome = planEngine.acceptOutcome as (doc: GoalDoc, now: number) => GoalDoc;
export const newGoal = planEngine.newGoal as (goal: string, weightLb: number, now: number) => GoalDoc;
export const changeGoal = planEngine.changeGoal as (doc: GoalDoc, goal: string, weightLb: number, outcome: 'completed' | 'revised', now: number) => GoalDoc;
export const setGoalTarget = planEngine.setTarget as (doc: GoalDoc, lb: number | null, now: number) => GoalDoc;
export const dismissReached = planEngine.dismissReached as (doc: GoalDoc, now: number) => GoalDoc;
export const goalsReached = planEngine.goalsReached as (doc: GoalDoc | null) => number;
export const mergeGoalDoc = planEngine.mergeGoalDoc as (local: GoalDoc | null, remote: GoalDoc | null) => GoalDoc | null;
export const suggestedTarget = planEngine.suggestedTarget as (goal: string, startWeight: number) => number;
export const projectBodyFat = planEngine.projectBodyFat as (bfPct: number, fromLb: number, toLb: number) => number;
export const validTarget = planEngine.validTarget as (lb: number) => boolean;
export const goalOf = planEngine.goalOf as (goal: unknown) => PlanGoal;

// ── Physique check-in (step 7b) ────────────────────────────────────────────────

export type PoseKey = 'front' | 'side' | 'back';
export type PhysiqueCategory = 'beginner' | 'recreational' | 'intermediate' | 'athletic' | 'advanced' | 'competitor';
export type PhysiqueResult = { bodyFatPct: number; category: PhysiqueCategory; strengths: string[]; lagging: string[]; goalFit: string; summary: string };
export type PhysiqueEntry = PhysiqueResult & { id: string; ts: number; weightLb: number; leanLb: number };
export const POSES = physiqueEngine.POSES as { key: PoseKey; label: string; tip: string }[];
export const CATEGORY_LABEL = physiqueEngine.CATEGORY_LABEL as Record<PhysiqueCategory, string>;
export const physiquePrompt = physiqueEngine.physiquePrompt as (a: { sex?: string; age?: number | string; heightIn?: number | string; weightLb: number; goal?: string; level?: string }) => string;
export const parsePhysiqueJson = physiqueEngine.parsePhysiqueJson as (text: string) => PhysiqueResult | null;
export const physiqueEntry = physiqueEngine.physiqueEntry as (result: PhysiqueResult, a: { weightLb: number; ts: number; id?: string }) => PhysiqueEntry;
export const physiqueFromV1 = physiqueEngine.physiqueFromV1 as (list: unknown) => PhysiqueEntry[];
export const scansNewestFirst = physiqueEngine.scansNewestFirst as (entries: PhysiqueEntry[]) => PhysiqueEntry[];

// ── Coach chat (step 7c) ───────────────────────────────────────────────────────

export type ChatTurn = { role: 'user' | 'assistant'; content: string | unknown[] };
export type CoachWorkout = { ts: number; title: string; effort?: number | null; durationSec?: number; exercises: { name?: string; sets: SetLike[] }[] };
export type CoachFoodDay = { date: string; kcal: number; p: number };
export type CoachContextInput = {
  now: number;
  unit: 'kg' | 'lbs';
  profile: { name?: string; sex?: string; age?: number | string; heightIn?: number | string; level?: string; activity?: string; daysPerWeek?: number; sessionMinutes?: number; style?: string };
  plan?: PlanTargets | null;
  goal?: GoalView | null;
  program?: { name: string; phase: string; week: number; weeks: number; today?: string } | null;
  workouts?: CoachWorkout[];
  foodDays?: CoachFoodDay[];
  checkIn?: CheckInEntry | null;
  scan?: PhysiqueEntry | null;
  rebound?: { week: number; mode: string; phase: string; ceilingLb: number; stageLb: number } | null;
  report?: { ts: number; text: string } | null;
};
export type CoachSummary = { minutes: number; sets: number; volumeKg: number; prs: { name: string; weightKg: number; reps: number }[]; next: { name: string; text: string; reason?: string }[]; effort: number | null };
export const COACH_CONFIG = coachEngine.COACH_CONFIG as { model: string; maxTokens: number; keep: number; sendLast: number; maxPhotos: number; workouts: number; foodDays: number };
export const QUICK_PROMPTS = coachEngine.QUICK_PROMPTS as string[];
export const coachContext = coachEngine.coachContext as (d: CoachContextInput) => string;
export const coachSystem = coachEngine.coachSystem as (context: string) => string;
export const apiMessages = coachEngine.apiMessages as (history: { role: 'user' | 'coach'; text: string }[], next: string | unknown[], sendLast?: number) => ChatTurn[];
export const photoAsk = coachEngine.photoAsk as (count: number, goal?: string) => string;
export const trimMessages = coachEngine.trimMessages as <T>(list: T[], keep?: number) => T[];
export const recapText = coachEngine.recapText as (title: string, s: CoachSummary, unit?: 'kg' | 'lbs') => string;
export const weekKey = coachEngine.weekKey as (ts: number) => string;
export const weeklyText = coachEngine.weeklyText as (d: {
  now: number;
  unit: 'kg' | 'lbs';
  planned: number;
  workouts: { ts: number }[];
  foodDays: CoachFoodDay[];
  targets?: { kcal: number; p: number } | null;
  goal?: GoalView | null;
}) => string | null;

// ── Weekly report (step 7d) ────────────────────────────────────────────────────

export type ReportSection = { title: string; body: string };
export type WeeklyReport = { ts: number; text: string; weekKey: string };
export const REPORT_CONFIG = coachEngine.REPORT_CONFIG as { model: string; maxTokens: number; minDays: number; chatDays: number };
export const REPORT_ASK = coachEngine.REPORT_ASK as string;
export const reportSystem = coachEngine.reportSystem as (context: string) => string;
export const parseReport = coachEngine.parseReport as (text: string | null | undefined) => ReportSection[];
export const reportAgeDays = coachEngine.reportAgeDays as (report: { ts: number } | null, now: number) => number | null;
export const reportIsFresh = coachEngine.reportIsFresh as (report: { ts: number } | null, now: number) => boolean;
export const reportForChat = coachEngine.reportForChat as (report: WeeklyReport | null, now: number) => { ts: number; text: string } | null;

// ── Rebound calculator (step 7d) ───────────────────────────────────────────────

export type ReboundMode = 'reverse' | 'maintenance';
export type ReboundInputs = { stageLb: number; stageKcal: number; prepWeeks: number; mode: ReboundMode };
/** The stored rebound (apex_rebound_v4). `startTs` is null until the protocol is started. */
export type ReboundDoc = { v: 4; inputs: ReboundInputs; startTs: number | null; updatedAt: number };
export type ReboundColor = 'purple' | 'green' | 'accent' | 'blue';
export type ReboundPhase = { key: string; icon: string; label: string; name: string; color: ReboundColor; cals: number; p: number; c: number; f: number; desc: string };
export type ReboundProtocol = {
  stageWeight: number;
  stageCalories: number;
  ceiling: number;
  target: number;
  baselineCals: number;
  mainCals: number;
  surplusCals: number;
  phases: ReboundPhase[];
  vitals: { abbr: string; name: string; wks: number; pct: number }[];
  wks: number;
  mode: ReboundMode;
};
export type ReboundStatus = { protocol: ReboundProtocol; week: number; weekIndex: number; phaseIndex: number; phase: ReboundPhase; targets: Macros };
export const REBOUND_CONFIG = reboundEngine.REBOUND_CONFIG as { stageLb: { min: number; max: number }; stageKcal: { min: number; max: number }; prepWeeks: { min: number; max: number; default: number } };
export const REBOUND_MODES = reboundEngine.REBOUND_MODES as Record<ReboundMode, { label: string; color: ReboundColor; tagline: string; day1: string; day1Note: string; best: string[]; tradeoff: string }>;
export const validReboundInputs = reboundEngine.validInputs as (i: Partial<ReboundInputs> | null | undefined) => boolean;
export const buildRebound = reboundEngine.buildRebound as (inputs: ReboundInputs, sex?: string) => ReboundProtocol;
export const reboundDoc = reboundEngine.reboundDoc as (inputs: ReboundInputs, startTs: number | null, now: number) => ReboundDoc;
export const endRebound = reboundEngine.endRebound as (doc: ReboundDoc, now: number) => ReboundDoc;
export const reboundStatus = reboundEngine.reboundStatus as (doc: ReboundDoc | null, sex: string | undefined, now: number) => ReboundStatus | null;
export const mergeReboundDoc = reboundEngine.mergeReboundDoc as (local: ReboundDoc | null, remote: ReboundDoc | null) => ReboundDoc | null;
export const reboundFromWeb = reboundEngine.reboundFromWeb as (raw: unknown) => ReboundDoc | null;
export const reboundRules = reboundEngine.reboundRules as (mode: ReboundMode, protocol: ReboundProtocol | null) => { lead: string; text: string }[];

// ── Rebound guide: training and body, week by week (step 7d) ───────────────────

export type GuideLift = { exerciseId: string; name: string; equipment: string; sets: number; reps: number; load: number; unit: 'kg' | 'lbs'; e1rmKg: number };
export type GuideWeek = {
  week: number;
  phaseIndex: number;
  phase: ReboundPhase;
  volume: { fraction: number; total: number; sessions: number; perSession: number; muscles: { muscle: string; label: string; sets: number }[] };
  rir: number;
  strength: { pct: number; lifts: GuideLift[] };
  body: { startLb: number; endLb: number; lo: number; hi: number; fatLo: number; fatHi: number; ceilingLb: number };
  notes: { training: string; strength: string; body: string };
  checkIn: boolean;
};
export type ReboundGuide = { mode: ReboundMode; weeks: GuideWeek[]; hasVolume: boolean; hasLifts: boolean };
export type OffseasonVolume = { byMuscle: Record<string, number>; total: number; sessions: number };
export type LiftBaseline = { exerciseId: string; name: string; equipment: string; e1rmKg: number; sessions: number };
export type WeightTrack = { state: 'ahead' | 'on' | 'behind'; expectedLb: number; lo: number; hi: number; diffLb: number; text: string };
type GuideRecord = { ts: number; exercises: { exerciseId: string; sets: { type?: string; kind?: string; reps: number; weightKg: number; techniqueStandard?: boolean }[] }[] };
export const GUIDE_WEEKS = (reboundEngine.GUIDE_CONFIG as { weeks: number }).weeks;
export const offseasonVolume = reboundEngine.offseasonVolume as (options: GenerateOptions) => OffseasonVolume | null;
export const liftBaselines = reboundEngine.liftBaselines as (records: GuideRecord[], before: number) => LiftBaseline[];
export const liftsSince = reboundEngine.liftsSince as (records: GuideRecord[], ids: string[], since: number) => Record<string, number>;
export const liftProgress = reboundEngine.liftProgress as (baselines: LiftBaseline[], since: Record<string, number>) => { exerciseId: string; pct: number | null }[];
export const reboundGuide = reboundEngine.reboundGuide as (a: { mode: ReboundMode; protocol: ReboundProtocol; sex?: string; volume?: OffseasonVolume | null; lifts?: LiftBaseline[]; unit?: 'kg' | 'lbs' }) => ReboundGuide;
export const guideWeekAt = reboundEngine.guideWeekAt as (weekIndex: number) => { index: number; over: boolean };
export const trackWeight = reboundEngine.trackWeight as (guide: ReboundGuide, now: { weekIndex: number; elapsedMs: number; avgLb: number }) => WeightTrack | null;

// ── Weekly volume per muscle (step 7e) ──────────────────────────────────────────

export type VolumeStatus = 'none' | 'under' | 'over' | 'ok';
export type MuscleVolumeRow = { muscle: string; label: string; sets: number; target: number; lo: number; hi: number; status: VolumeStatus };
export const volumeRange = prog.volumeRange as (muscle: string, phase: TrainingPhase) => [number, number];
export const loggedVolume = prog.loggedVolume as (records: RecordLike[], now: number, windowDays?: number, opts?: { countIntensifiers?: boolean }) => Record<string, number>;
export const weeklyVolumeStatus = prog.weeklyVolumeStatus as (a: { logged: Record<string, number>; targets: Record<string, number>; phase: TrainingPhase }) => MuscleVolumeRow[];
