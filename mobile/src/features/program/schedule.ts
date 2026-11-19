// Calendar and Schedule (step 7f-1). The program has no dates of its own: your place in it is the week and day you
// picked. The calendar lays the days still to do out from today (the selected day is today) and shows any day you pinned
// to a date where you pinned it. The Workout tab never moves by itself because of the date.
import { addDays } from '@/domain';

export type PlannedDay = { date: string; week: number; day: number; title: string; rest: boolean; pinned: boolean };

type WeekLike = { days: { title: string; rest: boolean }[] };

/**
 * The days still to do, with their dates. Pinned days sit on their pinned date (if it is today or later); the rest are
 * laid out one per day from today, in program order, starting at the selected day. Done days are left out.
 */
export function projectSchedule(a: {
  today: string;
  weeks: WeekLike[];
  weekIndex: number;
  dayIndex: number;
  completed: Record<string, true>;
  scheduled: Record<string, string>;
  horizon?: number;
}): PlannedDay[] {
  const { today, weeks, completed, scheduled } = a;
  const horizon = a.horizon ?? 60;
  const out: PlannedDay[] = [];
  const pinnedKeys = new Set<string>();
  for (const [key, date] of Object.entries(scheduled)) {
    const m = /^(\d+)-(\d+)$/.exec(key);
    if (!m || completed[key] || date < today) continue;
    const day = weeks[Number(m[1])]?.days[Number(m[2])];
    if (!day) continue;
    pinnedKeys.add(key);
    out.push({ date, week: Number(m[1]), day: Number(m[2]), title: day.title, rest: day.rest, pinned: true });
  }
  let n = 0;
  for (let w = Math.max(0, a.weekIndex); w < weeks.length && n < horizon; w++) {
    const days = weeks[w].days;
    for (let d = w === a.weekIndex ? a.dayIndex : 0; d < days.length && n < horizon; d++) {
      const key = `${w}-${d}`;
      if (completed[key] || pinnedKeys.has(key)) continue;
      out.push({ date: addDays(today, n), week: w, day: d, title: days[d].title, rest: days[d].rest, pinned: false });
      n++;
    }
  }
  return out.sort((x, y) => x.date.localeCompare(y.date) || x.week - y.week || x.day - y.day);
}

/** The days of a month as a grid, Sunday first: `YYYY-MM-DD` strings with null padding at the start and end. */
export function monthCells(year: number, month: number): (string | null)[] {
  const first = new Date(year, month, 1).getDay();
  const count = new Date(year, month + 1, 0).getDate();
  const cells: (string | null)[] = Array.from({ length: first }, () => null);
  for (let d = 1; d <= count; d++) cells.push(`${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`);
  while (cells.length % 7) cells.push(null);
  return cells;
}

/** The next `n` dates from today, for the Schedule picker. */
export const nextDates = (today: string, n = 28) => Array.from({ length: n }, (_, i) => addDays(today, i));
