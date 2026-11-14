// Weekly check-ins: sleep, stress, energy. The web app's scales: sleep in hours, stress and energy 1-10.

export const CHECKIN_LIMITS = { sleep: { min: 3, max: 12, step: 0.5, default: 7 }, stress: { min: 1, max: 10, step: 1, default: 5 }, energy: { min: 1, max: 10, step: 1, default: 7 } };

const clamp = (v, { min, max, default: d }) => (Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : d);

/** A check-in entry from the three answers, clamped to the scales. */
export function checkInEntry({ sleep, stress, energy }, ts, id) {
  return {
    id: id ?? `c_${ts}_${Math.random().toString(36).slice(2, 6)}`,
    ts,
    sleep: clamp(Number(sleep), CHECKIN_LIMITS.sleep),
    stress: clamp(Number(stress), CHECKIN_LIMITS.stress),
    energy: clamp(Number(energy), CHECKIN_LIMITS.energy),
  };
}

/** The web app's check-ins ([{ ts, sleep, stress, energy }]) as entries. Ids are stable so a deletion here is remembered. */
export function checkInsFromV1(list) {
  if (!Array.isArray(list)) return [];
  const out = [];
  for (const e of list) {
    const ts = Number(e?.ts);
    if (Number.isFinite(ts) && ts > 0) out.push(checkInEntry(e, ts, `c1_${ts}`));
  }
  return out;
}

export const lastCheckIn = (entries) => entries.reduce((m, e) => (e.ts > m ? e.ts : m), 0) || null;
