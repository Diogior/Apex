// Body weight: the log, its ranges and averages. Pure functions, no storage.
// Weights are stored in pounds, the unit the calorie engine and the web app use, and converted for display.

const DAY = 86400000;
export const LB_PER_KG = 2.20462;

const pad = (n) => String(n).padStart(2, '0');
/** Local calendar day of a timestamp, YYYY-MM-DD. */
export const dayOf = (ts) => {
  const d = new Date(ts);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

const r1 = (n) => Math.round(n * 10) / 10;

/** Pounds to the display unit ('kg' or 'lb'), one decimal. */
export const toDisplay = (lb, unit) => r1(unit === 'kg' ? lb / LB_PER_KG : lb);
/** A typed amount in the display unit back to pounds, two decimals so a round trip keeps the number you typed. */
export const fromDisplay = (value, unit) => Math.round((unit === 'kg' ? value * LB_PER_KG : value) * 100) / 100;

/** A weigh-in entry. The id is stable for a given web weigh-in so a deletion here is remembered. */
export const weightEntry = (lb, ts, id) => ({ id: id ?? `w_${ts}_${Math.random().toString(36).slice(2, 6)}`, ts, date: dayOf(ts), lb: Math.round(lb * 100) / 100 });

/** The web app's weight log ([{ ts, weight }] in pounds) as entries, skipping anything unusable. */
export function weightsFromV1(list) {
  if (!Array.isArray(list)) return [];
  const out = [];
  for (const e of list) {
    const ts = Number(e?.ts);
    const lb = Number(e?.weight);
    if (Number.isFinite(ts) && ts > 0 && Number.isFinite(lb) && lb > 20 && lb < 800) out.push(weightEntry(lb, ts, `w1_${ts}`));
  }
  return out;
}

const bySorted = (entries) => [...entries].sort((a, b) => a.ts - b.ts);

/** The starting weight added from the profile when the log is empty. It isn't a weigh-in you made, so streaks, heatmaps and XP skip it. */
export const isStartWeight = (e) => e.id === 'w_start';
export const realWeighIns = (entries) => entries.filter((e) => !isStartWeight(e));

export const latestWeight = (entries) => (entries.length ? bySorted(entries)[entries.length - 1] : null);

export const weighedToday = (entries, now) => entries.some((e) => e.date === dayOf(now));

export const RANGES = { '1W': 7, '1M': 30, '3M': 91, '6M': 183, '1Y': 365, All: null };

/** Entries within a range ending now, oldest first. */
export function rangeEntries(entries, range, now) {
  const days = RANGES[range];
  const from = days == null ? -Infinity : now - days * DAY;
  return bySorted(entries).filter((e) => e.ts >= from && e.ts <= now + DAY);
}

/** Each weigh-in with the average of the weigh-ins in the seven days up to it. */
export function movingAverage(entries, windowDays = 7) {
  const sorted = bySorted(entries);
  return sorted.map((e) => {
    const near = sorted.filter((x) => x.ts <= e.ts && x.ts > e.ts - windowDays * DAY);
    return { ...e, avg: near.reduce((a, x) => a + x.lb, 0) / near.length };
  });
}

/** Change from the weigh-in about a week before the latest one, in pounds. Null when there isn't one. */
export function weekChange(entries) {
  const sorted = bySorted(entries);
  const last = sorted[sorted.length - 1];
  if (!last) return null;
  const before = [...sorted].reverse().find((e) => e.ts <= last.ts - 6 * DAY);
  return before ? Math.round((last.lb - before.lb) * 10) / 10 : null;
}

/** "Today", "Yesterday", "3 days ago" for a weigh-in. */
export function ago(ts, now) {
  const days = Math.round((Date.parse(`${dayOf(now)}T12:00:00`) - Date.parse(`${dayOf(ts)}T12:00:00`)) / DAY);
  return days <= 0 ? 'Today' : days === 1 ? 'Yesterday' : `${days} days ago`;
}

/** Whether a typed weight is believable in the display unit. */
export const plausibleWeight = (value, unit) => {
  const lb = unit === 'kg' ? value * LB_PER_KG : value;
  return Number.isFinite(lb) && lb >= 40 && lb <= 700;
};
