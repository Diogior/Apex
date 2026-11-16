// The three daily rings (Train, Fuel, Track) and the one "Next" action, built on the phone's own data.
// (The web app keeps its own rings.js while it is live.) Pure functions.
//
//   Train  closes when today's program day is done, or it's a rest day. The fraction is sets logged over sets planned.
//   Fuel   tracks protein against target; it closes only when calories are also within 10% of target.
//   Track  is three equal parts: weigh-in today, food logged today, and a check-in in the last 7 days.

const DAY = 86400000;
const clamp01 = (x) => Math.max(0, Math.min(1, Number.isFinite(x) ? x : 0));

export function trainRing({ rest = false, plannedSets = 0, setsDone = 0, complete = false }) {
  if (rest) return { fraction: 1, closed: true, rest: true, label: 'Rest day', detail: 'Recover well' };
  if (complete) return { fraction: 1, closed: true, rest: false, label: plannedSets ? `${Math.max(setsDone, plannedSets)} of ${plannedSets} sets` : 'Done', detail: 'Trained today' };
  const fraction = plannedSets ? clamp01(setsDone / plannedSets) : 0;
  return { fraction, closed: false, rest: false, label: plannedSets ? `${setsDone} of ${plannedSets} sets` : 'Not trained yet', detail: setsDone ? 'Finish the session to close it' : 'Not trained yet' };
}

export function fuelRing({ protein = 0, proteinTarget = 0, kcal = 0, kcalTarget = 0 }) {
  const calOk = kcalTarget > 0 && Math.abs(kcal - kcalTarget) / kcalTarget <= 0.1;
  const fraction = proteinTarget ? clamp01(protein / proteinTarget) : 0;
  const closed = proteinTarget > 0 && protein >= proteinTarget && calOk;
  return { fraction, closed, calOk, protein: Math.round(protein), proteinTarget: Math.round(proteinTarget), kcal: Math.round(kcal), kcalTarget: Math.round(kcalTarget), label: `${Math.round(protein)} of ${Math.round(proteinTarget)} g` };
}

export function trackRing({ weighedIn = false, foodLogged = false, checkedIn = false }) {
  const count = [weighedIn, foodLogged, checkedIn].filter(Boolean).length;
  return { fraction: count / 3, closed: count === 3, parts: { weighedIn, foodLogged, checkedIn }, label: `${count} of 3 logged` };
}

/** A check-in counts toward Track for the 7 days after it (and not before it was made). */
export const checkedInRecently = (lastCheckInTs, now) => typeof lastCheckInTs === 'number' && lastCheckInTs <= now + DAY && now - lastCheckInTs < 7 * DAY;

/** A check-in made at any of these times counts toward Track at `now`. */
export const checkedInWithin = (times, now) => times.some((t) => checkedInRecently(t, now));

const noonOf = (date) => new Date(Number(date.slice(0, 4)), Number(date.slice(5, 7)) - 1, Number(date.slice(8)), 12).getTime();

/**
 * Rings for a day that is over. The program doesn't record which calendar day a rest day fell on, so
 * Train closes only if a workout was logged that day.
 * @param {object} a
 * @param {string} a.date             YYYY-MM-DD
 * @param {boolean} a.trained         a workout was logged that day
 * @param {{ p: number, kcal: number }|undefined} a.food  the day's food totals, or undefined when nothing was logged
 * @param {boolean} a.weighed
 * @param {number[]} a.checkInTimes   every check-in
 * @param {{ p: number, kcal: number }} a.goal
 */
export function pastRings({ date, trained, food, weighed, checkInTimes, goal }) {
  return computeRings({
    train: { complete: trained },
    fuel: { protein: food?.p ?? 0, proteinTarget: goal.p, kcal: food?.kcal ?? 0, kcalTarget: goal.kcal },
    track: { weighedIn: weighed, foodLogged: !!food, checkedIn: checkedInWithin(checkInTimes, noonOf(date)) },
  });
}

export function computeRings({ train, fuel, track }) {
  const t = trainRing(train);
  const f = fuelRing(fuel);
  const k = trackRing(track);
  return { train: t, fuel: f, track: k, allClosed: t.closed && f.closed && k.closed };
}

/**
 * The one thing most worth doing now, in this order: resume a running workout, finish setup, weigh in,
 * train, weekly check-in, close Fuel, all done.
 * @param {object} a
 * @param {object} a.rings          from computeRings
 * @param {boolean} a.liveSession   a workout is running
 * @param {boolean} a.setUp         onboarding is finished
 * @param {{title: string, rest: boolean}|null} a.todayDay  today's program day
 * @param {number|null} a.lastCheckInTs
 * @param {number} a.firstSeenTs    when the account's data begins (no check-in nag in the first week)
 * @param {number} a.now
 * @param {boolean} [a.weighOnCard]  the Bodyweight card already asks for today's weigh-in, so Next moves on to the step after
 */
export function nextAction({ rings, liveSession, setUp, todayDay, lastCheckInTs, firstSeenTs, now, weighOnCard = false }) {
  if (liveSession) return { kind: 'resume', title: 'Resume your workout', detail: 'Your session is still running.', cta: 'Resume' };
  if (!setUp) return { kind: 'setup', title: 'Finish setting up', detail: 'Answer a few questions and APEX builds your plan.', cta: 'Set up' };
  if (!weighOnCard && !rings.track.parts.weighedIn) return { kind: 'weigh', title: 'Log today’s weigh-in', detail: 'Regular weigh-ins keep your trend and your targets accurate.', cta: 'Log weight' };
  if (todayDay && !todayDay.rest && !rings.train.closed) return { kind: 'train', title: `Start ${todayDay.title}`, detail: rings.train.detail, cta: 'Open workout' };
  const sinceCheckIn = typeof lastCheckInTs === 'number' ? (now - lastCheckInTs) / DAY : Infinity;
  const accountDays = (now - firstSeenTs) / DAY;
  if (sinceCheckIn >= 7 && accountDays >= 7) return { kind: 'checkin', title: 'Weekly check-in', detail: 'Ten seconds on sleep, stress and energy keeps your plan tuned.', cta: 'Check in' };
  if (!rings.fuel.closed && rings.fuel.proteinTarget > 0) {
    const left = Math.max(0, rings.fuel.proteinTarget - rings.fuel.protein);
    return left > 0
      ? { kind: 'fuel', title: `${left} g protein to go`, detail: 'Log your next meal to close Fuel.', cta: 'Open nutrition' }
      : { kind: 'fuel', title: 'Protein done', detail: `Calories are ${rings.fuel.kcal} of ${rings.fuel.kcalTarget}. Land within 10% to close Fuel.`, cta: 'Open nutrition' };
  }
  if (rings.allClosed) return { kind: 'done', title: 'All three rings closed', detail: 'That’s the day. Recover well.', cta: null };
  return { kind: 'track', title: 'Finish today’s log', detail: rings.track.label, cta: null };
}
