import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { kv } from '@/data/kv';

// The user profile, in the web app's `apex_user_v1` shape so existing accounts
// carry over untouched: weight in lbs, height in inches, strings parseFloat-ed
// by the engine. Unknown web fields are kept and written back as-is.

export type Sex = 'male' | 'female';
export type Activity = 'sedentary' | 'lightly_active' | 'moderately_active' | 'very_active' | 'extra_active';
export type GoalId = 'cut' | 'recomp' | 'maintain' | 'lifestyle' | 'perform' | 'bulk' | 'contest';
export type LevelId = 'beginner' | 'intermediate' | 'advanced' | 'competitor';
export type StyleId = 'physique' | 'performance' | 'showprep';
export type TargetLook = 'classic' | 'bodybuilder' | 'athletic' | 'custom';
/** Onboarding answers for the training engine (APEX_TRAINING_SPEC §3). */
export type TrainingAnswers = {
  daysPerWeek: number;
  sessionMinutes: number;
  equipment: 'full_gym' | 'barbell_home' | 'dumbbells';
  targetLook: TargetLook;
  weakPoints: string[];
};
export const DEFAULT_TRAINING: TrainingAnswers = { daysPerWeek: 4, sessionMinutes: 75, equipment: 'full_gym', targetLook: 'classic', weakPoints: [] };

/** The engine reads these; the web app may have written more, which we preserve. */
export type WebProfile = {
  name?: string;
  weight?: string | number;
  height?: string | number;
  age?: string | number;
  sex?: Sex;
  level?: LevelId;
  goal?: GoalId;
  activity?: Activity;
  [key: string]: unknown;
};

type ProfileState = {
  /** Full apex_user_v1 object (null until onboarding or a pull fills it). */
  web: WebProfile | null;
  /** Phone-side choices the web shape has no field for. */
  style: StyleId;
  path: 'coach' | 'program';
  training: TrainingAnswers;
  onboarded: boolean;
  /** Bumped on every local change; the sync layer pushes when it moves. */
  rev: number;
  update: (patch: WebProfile) => void;
  setStyle: (style: StyleId) => void;
  setPath: (path: 'coach' | 'program') => void;
  setTraining: (patch: Partial<TrainingAnswers>) => void;
  finishOnboarding: () => void;
  /** Replace local state with a profile pulled from Firestore (no push-back). */
  adopt: (web: WebProfile) => void;
  reset: () => void;
};

export const useProfileStore = create<ProfileState>()(
  persist(
    (set) => ({
      web: null,
      style: 'physique',
      path: 'program',
      training: DEFAULT_TRAINING,
      onboarded: false,
      rev: 0,
      update: (patch) => set((s) => ({ web: { ...s.web, ...patch }, rev: s.rev + 1 })),
      setStyle: (style) => set({ style }),
      setPath: (path) => set({ path }),
      setTraining: (patch) => set((s) => ({ training: { ...s.training, ...patch } })),
      finishOnboarding: () => set((s) => ({ onboarded: true, rev: s.rev + 1 })),
      adopt: (web) => set({ web, onboarded: true }),
      reset: () => set({ web: null, style: 'physique', path: 'program', training: DEFAULT_TRAINING, onboarded: false, rev: 0 }),
    }),
    {
      name: 'apex.profile.v1',
      storage: createJSONStorage(() => kv),
      partialize: ({ web, style, path, training, onboarded, rev }) => ({ web, style, path, training, onboarded, rev }),
    },
  ),
);

/** The profile as the calorie engine expects it, with safe defaults for previews. */
export function engineUser(web: WebProfile | null): WebProfile {
  return { sex: 'male', level: 'intermediate', goal: 'bulk', activity: 'moderately_active', ...web };
}
