import type { Activity, GoalId, LevelId, Sex, WebProfile } from '@/state/profile';

// The editable part of the profile on the Profile screen. Weight is not here: it only changes through Log weight.

export type ProfileDraft = { name: string; sex: Sex; age: number; heightIn: number; activity: Activity; goal: GoalId; level: LevelId; bodyFat: number | null };

export const AGE_RANGE = { min: 14, max: 90 };
export const HEIGHT_RANGE = { min: 48, max: 90 };

/** A body fat you entered (3–60%), or null when you haven't. */
export function knownBodyFat(x: unknown): number | null {
  const n = parseFloat(String(x ?? ''));
  return n >= 3 && n <= 60 ? Math.round(n * 2) / 2 : null;
}

export function draftFromProfile(web: WebProfile | null): ProfileDraft {
  return {
    name: String(web?.name ?? '').trim(),
    sex: web?.sex === 'female' ? 'female' : 'male',
    age: Math.round(Number(web?.age)) || 25,
    heightIn: Math.round(Number(web?.height)) || 70,
    activity: web?.activity ?? 'moderately_active',
    goal: web?.goal ?? 'bulk',
    level: web?.level ?? 'intermediate',
    bodyFat: knownBodyFat(web?.bfPct),
  };
}

export const draftChanged = (a: ProfileDraft, b: ProfileDraft) => (Object.keys(a) as (keyof ProfileDraft)[]).some((k) => a[k] !== b[k]);

export const draftValid = (d: ProfileDraft) =>
  d.name.trim().length > 0 && d.age >= AGE_RANGE.min && d.age <= AGE_RANGE.max && d.heightIn >= HEIGHT_RANGE.min && d.heightIn <= HEIGHT_RANGE.max;

/** The fields to write back, in the web profile's shape (numbers as strings). Anything not edited here is left alone. */
export const draftPatch = (d: ProfileDraft): WebProfile => ({ name: d.name.trim(), sex: d.sex, age: String(d.age), height: String(d.heightIn), activity: d.activity, goal: d.goal, level: d.level, bfPct: d.bodyFat });

/** Up to two capital letters for the avatar: "Dio Rosa" is "DR", "dio" is "D", nothing is "A". */
export function initials(name: unknown): string {
  const parts = String(name ?? '').trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return 'A';
  const letters = parts.length === 1 ? parts[0].slice(0, 1) : parts[0].slice(0, 1) + parts[parts.length - 1].slice(0, 1);
  return letters.toUpperCase();
}

/** 70 inches as 5 feet 10 inches, written 5'10". */
export const heightLabel = (inches: number) => `${Math.floor(inches / 12)}'${inches % 12}"`;
