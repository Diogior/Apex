// Calendar views over a set of days: streaks, the yearly heatmap, 30-day dot grids. Pure functions.
// Days are local calendar dates, "YYYY-MM-DD", the same as the food log and the weight log use.
import { addDays } from '../nutrition/totals.js';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** Monday is 0. */
const weekday = (date) => (new Date(Number(date.slice(0, 4)), Number(date.slice(5, 7)) - 1, Number(date.slice(8)), 12).getDay() + 6) % 7;

/** The last n days ending today, oldest first. */
export const lastDays = (today, n) => Array.from({ length: n }, (_, i) => addDays(today, i - (n - 1)));

/**
 * Consecutive days with an entry. The current streak counts back from today, or from yesterday when
 * today has none yet (so it doesn't read zero before you've logged). Days after today are ignored.
 */
export function streaks(days, today) {
  const set = new Set([...days].filter((d) => d <= today));
  let current = 0;
  let cursor = set.has(today) ? today : addDays(today, -1);
  while (set.has(cursor)) {
    current++;
    cursor = addDays(cursor, -1);
  }
  let best = 0;
  let run = 0;
  let prev = null;
  for (const d of [...set].sort()) {
    run = prev && addDays(prev, 1) === d ? run + 1 : 1;
    if (run > best) best = run;
    prev = d;
  }
  return { current, best };
}

/** How many of the last seven days (today included) are in the set. */
export const thisWeek = (days, today) => lastDays(today, 7).filter((d) => days.has(d)).length;

/** The last n days as dots, oldest first. */
export const dotGrid = (days, today, n = 30) => lastDays(today, n).map((date) => ({ date, on: days.has(date), today: date === today }));

/**
 * A year of days as week columns (Monday to Sunday, oldest column first), the last column holding today.
 * Days after today are marked `future`. `months` says where to write a month name above a column.
 */
export function heatmap(days, today, weeks = 53) {
  const start = addDays(addDays(today, -weekday(today)), -(weeks - 1) * 7);
  const columns = Array.from({ length: weeks }, (_, w) =>
    Array.from({ length: 7 }, (_, d) => {
      const date = addDays(start, w * 7 + d);
      return { date, on: days.has(date), future: date > today };
    }),
  );
  const months = [];
  let lastMonth = -1;
  columns.forEach((col, i) => {
    const m = Number(col[0].date.slice(5, 7)) - 1;
    if (m !== lastMonth) {
      // A name too close to the previous one would overlap it.
      if (!months.length || i - months[months.length - 1].col >= 4) months.push({ col: i, label: MONTHS[m] });
      lastMonth = m;
    }
  });
  return { columns, months, total: columns.flat().filter((c) => c.on).length };
}
