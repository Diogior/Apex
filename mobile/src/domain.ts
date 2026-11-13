// Typed entry point to the shared program engine in ../src/domain/programs (plain JS).
import * as calorieEngine from '@apex/domain/engine.js';
import * as nutrition from '@apex/domain/nutrition/index.js';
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
export const dayTargets = nutrition.dayTargets as (user: EngineUser, opts?: { calAdjustment?: number; weightLog?: unknown[] }) => DayTargets;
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
