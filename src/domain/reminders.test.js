import { describe, expect, it } from "vitest";
import { atTime, buildReminders, REMINDER_IDS, shiftTime, timeLabel } from "./reminders.js";

const DAY = 86400000;
const morning = new Date(2026, 9, 19, 6, 0).getTime();   // 06:00
const evening = new Date(2026, 9, 19, 20, 0).getTime();  // 20:00

describe("reminders", () => {
  it("schedules a weigh-in each morning for the next week", () => {
    const r = buildReminders({ now: morning }).filter((x) => x.title === "Morning weigh-in");
    expect(r).toHaveLength(7);
    expect(new Date(r[0].at).getHours()).toBe(7);
    expect(new Date(r[0].at).getMinutes()).toBe(30);
    expect(r[0].id).toBe(REMINDER_IDS.weighInBase);
  });

  it("skips today's weigh-in once it's logged, or once the time has passed", () => {
    const logged = buildReminders({ now: morning, weighedInToday: true }).filter((x) => x.title === "Morning weigh-in");
    expect(logged).toHaveLength(6);
    expect(logged[0].at).toBe(atTime(morning + DAY, "07:30"));
    const late = buildReminders({ now: evening }).filter((x) => x.title === "Morning weigh-in");
    expect(late[0].at).toBe(atTime(evening + DAY, "07:30"));
  });

  it("only asks for a check-in after the first week, when one is due", () => {
    expect(buildReminders({ now: morning, firstSeenTs: morning - 3 * DAY }).some((x) => x.id === REMINDER_IDS.checkIn)).toBe(false);
    const due = buildReminders({ now: morning, firstSeenTs: morning - 30 * DAY, lastCheckInTs: morning - 8 * DAY }).find((x) => x.id === REMINDER_IDS.checkIn);
    expect(new Date(due.at).getHours()).toBe(18);
    const later = buildReminders({ now: morning, firstSeenTs: morning - 30 * DAY, lastCheckInTs: morning - 2 * DAY }).find((x) => x.id === REMINDER_IDS.checkIn);
    expect(later.at).toBe(atTime(morning - 2 * DAY + 7 * DAY, "18:00"));
  });

  it("nudges about protein in the evening only while there's protein left", () => {
    const r = buildReminders({ now: morning, proteinLeft: 62.4 }).find((x) => x.id === REMINDER_IDS.fuel);
    expect(r.title).toBe("62 g protein to go");
    expect(buildReminders({ now: morning, proteinLeft: 0 }).some((x) => x.id === REMINDER_IDS.fuel)).toBe(false);
    expect(buildReminders({ now: evening, proteinLeft: 50 }).some((x) => x.id === REMINDER_IDS.fuel)).toBe(false);
  });

  it("respects each setting and returns reminders in time order", () => {
    const r = buildReminders({ now: morning, settings: { weighIn: false, fuel: true }, proteinLeft: 40 });
    expect(r.map((x) => x.id)).toEqual([REMINDER_IDS.fuel]);
    const all = buildReminders({ now: morning, proteinLeft: 40, firstSeenTs: 0 });
    expect(all.map((x) => x.at)).toEqual([...all.map((x) => x.at)].sort((a, b) => a - b));
  });
});

describe("reminder times", () => {
  it("uses the check-in time from settings", () => {
    const due = buildReminders({ now: morning, firstSeenTs: morning - 30 * DAY, lastCheckInTs: morning - 8 * DAY, settings: { checkInTime: "09:15" } }).find((x) => x.id === REMINDER_IDS.checkIn);
    expect(new Date(due.at).getHours()).toBe(9);
    expect(new Date(due.at).getMinutes()).toBe(15);
  });

  it("moves a time by minutes and wraps past midnight", () => {
    expect(shiftTime("07:30", 15)).toBe("07:45");
    expect(shiftTime("07:45", 15)).toBe("08:00");
    expect(shiftTime("23:50", 15)).toBe("00:05");
    expect(shiftTime("00:05", -15)).toBe("23:50");
    expect(shiftTime("07:30", 0)).toBe("07:30");
  });

  it("writes a time of day", () => {
    expect(timeLabel("07:30")).toBe("7:30 AM");
    expect(timeLabel("00:00")).toBe("12:00 AM");
    expect(timeLabel("12:05")).toBe("12:05 PM");
    expect(timeLabel("19:30")).toBe("7:30 PM");
  });
});
