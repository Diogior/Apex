// Day order for the program (step 7f-1). Everything the phone stores about a program position (done ticks, pinned
// dates, the selected day) is keyed by the day's *position* in the week, so a reorder moves those keys along with the
// workouts instead of leaving them on the old positions. `order[p]` is the original day index shown at position p.

export const WEEK_DAYS = 7;

export const identityOrder = (): number[] => Array.from({ length: WEEK_DAYS }, (_, i) => i);

export const isIdentity = (order: number[] | null | undefined) => !order || order.every((v, i) => v === i);

/** True for a permutation of 0..6. */
export function validOrder(order: unknown): order is number[] {
  return Array.isArray(order) && order.length === WEEK_DAYS && [...order].sort((a, b) => a - b).every((v, i) => v === i);
}

/** A week's days in the user's order. Weeks that aren't 7 days long are left as they are. */
export function applyOrder<T>(days: T[], order: number[] | null | undefined): T[] {
  if (!order || !validOrder(order) || days.length !== WEEK_DAYS) return days;
  return order.map((i) => days[i]);
}

/** Where the day that sat at position p under `from` sits under `to`. */
export const movePosition = (from: number[], to: number[]) => (p: number) => to.indexOf(from[p]);

/** Re-key `${week}-${day}` records after the day order changes. */
export function remapKeyed<T>(record: Record<string, T>, from: number[], to: number[]): Record<string, T> {
  const move = movePosition(from, to);
  const out: Record<string, T> = {};
  for (const [key, value] of Object.entries(record)) {
    const m = /^(\d+)-(\d+)$/.exec(key);
    if (!m) {
      out[key] = value;
      continue;
    }
    out[`${m[1]}-${move(Number(m[2]))}`] = value;
  }
  return out;
}
