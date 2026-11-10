// Typed entry point to the shared program engine in ../src/domain/programs (plain JS).
import * as engine from '@apex/domain/programs/index.js';

export type SetType = 'WRM' | 'WRK' | 'RPS';
export type Reps = { min: number; max: number } | { seconds: number } | 'AMRAP';
export type PrescribedSet = { type: SetType; reps: Reps; rir?: number; restSec: number; loadPct?: number; note?: string };
export type PrescribedExercise = {
  slot: string;
  exerciseId: string;
  name: string;
  primary: string;
  role: 'main' | 'compound' | 'isolation';
  tempo: string;
  sets: PrescribedSet[];
};
export type Series = { label: string; kind: 'straight' | 'superset' | 'triset'; exercises: PrescribedExercise[] };
export type TrainingDay = {
  key: string;
  title: string;
  rest: false;
  dayNumber?: number;
  muscles: string[];
  equipment: string[];
  series: Series[];
  stats: { exercises: number; sets: number; minutes: number };
  level?: string;
  category?: string;
};
export type RestDay = { key: string; title: string; rest: true; dayNumber: number };
export type Day = TrainingDay | RestDay;
export type Week = {
  number: number;
  phaseIndex: number;
  weekInPhase: number;
  type: 'build' | 'deload' | 'peak';
  rir: { compound: number; isolation: number };
  days: Day[];
};
export type Level = 'beginner' | 'intermediate' | 'advanced' | 'competitor';
export type Plan = {
  id: string;
  name: string;
  style: 'physique' | 'performance' | 'showprep';
  level: Level;
  tagline: string;
  description: string;
  whoFor: string[];
  daysPerWeek: number;
  totalWeeks: number;
  settings: { level: Level; goal: string; equipment: string | string[]; sessionMinutes: number | null; lagging: string[] };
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
  phases: { name: string; weeks: number }[];
  days: unknown[];
};
export type GenerateOptions = {
  programId: string;
  level?: Level;
  goal?: string;
  equipment?: string | string[];
  sessionMinutes?: number | null;
  lagging?: string[];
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

export type Muscle = 'chest' | 'back' | 'delts' | 'rear_delt' | 'traps' | 'biceps' | 'triceps' | 'quads' | 'hams' | 'glutes' | 'calves' | 'abs' | 'mobility';
export type CatalogExercise = {
  id: string;
  name: string;
  primary: Muscle;
  secondary: Muscle[];
  kind: 'compound' | 'isolation' | 'mobility';
  equipment: string[];
  stretch?: boolean;
  stim: number;
};
export const EXERCISES = engine.EXERCISES as Record<string, CatalogExercise>;
export const EXERCISE_LIST = engine.EXERCISE_LIST as CatalogExercise[];
export const MUSCLE_LABELS = engine.MUSCLE_LABELS as Record<Muscle, string>;
export const EQUIPMENT_LABELS = engine.EQUIPMENT_LABELS as Record<string, string>;
