// Which local notifications to schedule, decided from the app's current state.
// Rebuilt whenever the app opens or data changes, so reminders never nag about
// something already done. Pure: returns plain objects, schedules nothing.

const DAY = 86400000;

export const DEFAULT_REMINDERS = {
  weighIn: true,
  weighInTime: "07:30",
  checkIn: true,
  checkInTime: "18:00",
  fuel: true,
  fuelTime: "19:30",
};

// Stable ids so a reschedule replaces rather than duplicates.
export const REMINDER_IDS = { weighInBase: 1000, checkIn: 2000, fuel: 3000 };

/** Today's date at "HH:MM" local time. */
export function atTime(dayMs, hhmm) {
  const [h, m] = String(hhmm || "00:00").split(":").map(Number);
  const d = new Date(dayMs);
  d.setHours(h || 0, m || 0, 0, 0);
  return d.getTime();
}

/** Move an "HH:MM" time by some minutes (wrapping past midnight). */
export function shiftTime(hhmm, minutes) {
  const [h, m] = String(hhmm || "00:00").split(":").map(Number);
  const total = (((h || 0) * 60 + (m || 0) + minutes) % 1440 + 1440) % 1440;
  return `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
}

/** "07:30" as "7:30 AM". */
export function timeLabel(hhmm) {
  const [h, m] = String(hhmm || "00:00").split(":").map(Number);
  return `${(h % 12) || 12}:${String(m || 0).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`;
}

/**
 * @param now               current time (ms)
 * @param settings          reminder settings (see DEFAULT_REMINDERS)
 * @param weighedInToday    a weigh-in exists for today
 * @param lastCheckInTs     last weekly check-in, or null
 * @param firstSeenTs       when the account started using Apex
 * @param proteinLeft       grams of protein still to go today (0 when done)
 * @returns [{ id, title, body, at }] sorted by time, at most 7 days ahead
 */
export function buildReminders({ now, settings = DEFAULT_REMINDERS, weighedInToday = false, lastCheckInTs = null, firstSeenTs = now, proteinLeft = 0 }) {
  const s = { ...DEFAULT_REMINDERS, ...settings };
  const out = [];

  if (s.weighIn) {
    for (let i = 0; i < 7; i++) {
      const at = atTime(now + i * DAY, s.weighInTime);
      if (at <= now) continue;
      if (i === 0 && weighedInToday) continue;
      out.push({ id: REMINDER_IDS.weighInBase + i, title: "Morning weigh-in", body: "Step on the scale before breakfast to keep your trend accurate.", at });
    }
  }

  if (s.checkIn && now - firstSeenTs >= 7 * DAY) {
    const due = lastCheckInTs ? lastCheckInTs + 7 * DAY : now;
    let at = atTime(Math.max(due, now), s.checkInTime);
    if (at <= now) at = atTime(now + DAY, s.checkInTime);
    out.push({ id: REMINDER_IDS.checkIn, title: "Weekly check-in", body: "Ten seconds on sleep, stress and energy keeps your plan tuned.", at });
  }

  if (s.fuel && proteinLeft > 0) {
    const at = atTime(now, s.fuelTime);
    if (at > now) out.push({ id: REMINDER_IDS.fuel, title: `${Math.round(proteinLeft)} g protein to go`, body: "Log your next meal to close your Fuel ring.", at });
  }

  return out.sort((a, b) => a.at - b.at);
}
