// Copy for the onboarding questions. All APEX-written; goals map straight onto
// the calorie engine's ids and the program generator's GOAL_SCALE.
import type { Activity, GoalId, LevelId, StyleId } from '@/state/profile';

export type GoalOption = { id: GoalId; name: string; delta: string; desc: string };

/** Slider stops, leanest to biggest. Deltas are the nominal daily targets; the plan screen shows the real ones. */
export const GOALS: GoalOption[] = [
  { id: 'cut', name: 'Cut', delta: '−500 kcal', desc: 'Drop fat while holding on to muscle. Protein stays high so the scale moves for the right reason.' },
  { id: 'recomp', name: 'Recomp', delta: '−250 kcal', desc: 'Trade fat for muscle at roughly the same bodyweight. Slow on the scale, obvious in the mirror.' },
  { id: 'maintain', name: 'Maintain', delta: '±0 kcal', desc: 'Hold your weight and build strength at maintenance calories.' },
  { id: 'lifestyle', name: 'Lifestyle', delta: '±0 kcal', desc: 'Stay in shape without chasing a number. Flexible targets, no pressure weeks.' },
  { id: 'perform', name: 'Perform', delta: '+100 kcal', desc: 'A small surplus to fuel heavy training. Strength first, minimal fat gain.' },
  { id: 'bulk', name: 'Lean Bulk', delta: '+200 kcal', desc: 'Build muscle with a controlled surplus. Steady gain, not a bulk-and-regret.' },
];

export const ACTIVITIES: { id: Activity; name: string; desc: string; icon: 'rest' | 'person' | 'workout' | 'mountain' | 'timer' }[] = [
  { id: 'sedentary', name: 'Sedentary', desc: 'Desk job, little walking outside the gym', icon: 'rest' },
  { id: 'lightly_active', name: 'Lightly active', desc: 'On your feet part of the day, some walking', icon: 'person' },
  { id: 'moderately_active', name: 'Moderately active', desc: 'Regular walking or an active job', icon: 'workout' },
  { id: 'very_active', name: 'Very active', desc: 'Physical job or sport most days', icon: 'mountain' },
  { id: 'extra_active', name: 'Extremely active', desc: 'Hard labour or two-a-day training', icon: 'timer' },
];

export const LEVELS: { id: LevelId; name: string; desc: string }[] = [
  { id: 'beginner', name: 'Beginner', desc: 'Under a year of structured training' },
  { id: 'intermediate', name: 'Intermediate', desc: '1–3 years, comfortable with the big lifts' },
  { id: 'advanced', name: 'Advanced', desc: '3+ years of consistent progressive overload' },
  { id: 'competitor', name: 'Competitor', desc: 'Contest experience or currently in prep' },
];

export const STYLES: { id: StyleId; name: string; desc: string }[] = [
  { id: 'physique', name: 'Physique', desc: 'Build muscle and shape. Hypertrophy-first programming.' },
  { id: 'performance', name: 'Performance', desc: 'Get strong. Main lifts with top sets and back-offs.' },
  { id: 'showprep', name: 'Show Prep', desc: 'Contest-season training with a planned peak.' },
];
