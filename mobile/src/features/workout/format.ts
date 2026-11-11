// Display helpers for workouts (pure, unit-tested).

/** "3/1/1/0" → plain-English tempo: lowering, pause, lifting, pause at the top. */
export function describeTempo(tempo: string): string {
  const [down, bottom, up, top] = tempo.split('/');
  const part = (v: string | undefined, what: string) => (v === 'X' ? `explode ${what}` : v === '0' ? null : `${v} s ${what}`);
  return [part(down, 'down'), part(bottom, 'pause at the bottom'), up === 'X' ? 'explode up' : part(up, 'up'), part(top, 'squeeze at the top')]
    .filter(Boolean)
    .join(', ');
}

/** "90s", "2 min", "2:30". */
export function formatRest(sec: number): string {
  if (sec < 60) return `${sec}s`;
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return s ? `${m}:${String(s).padStart(2, '0')}` : `${m} min`;
}

/** "Stop 2 reps short of failure" style guidance for a week. */
export function effortLine(rir: { compound: number; isolation: number }, type: 'build' | 'deload' | 'peak', model: 'perSet' | 'mesoRamp' = 'mesoRamp'): string {
  if (type === 'deload') return 'Deload week: half the sets, light and crisp. Leave plenty in the tank so next phase starts fresh.';
  if (type === 'peak') return 'Peak week: lower volume to stay full and sharp. Nothing to failure.';
  if (model === 'perSet') return 'Early sets 1–2 reps short of failure, last set of machine and isolation work to failure. Heavy barbell lifts always stop 1–2 short.';
  const reps = (n: number) => (n === 0 ? 'to failure' : `${n} rep${n === 1 ? '' : 's'} short of failure`);
  return `Big lifts ${reps(rir.compound)}, isolation work ${reps(rir.isolation)}.`;
}

export const LEVEL_LABEL: Record<string, string> = {
  beginner: 'Beginner',
  intermediate: 'Intermediate',
  advanced: 'Advanced',
  competitor: 'Competitor',
};
