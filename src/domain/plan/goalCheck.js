// Goal validation (docs/weight-goal-validation.md): the one place that decides where you really are on your goal.
// It reads your 7- and 14-day averages instead of one morning, watches a sudden jump until it settles, and only calls
// a weight target confirmed when the trend has held there with enough weigh-ins. A new physique scan and your own
// review then close the goal. Recomp is judged by physique scans and lifts, not by the scale.
// Pure: everything is worked out again from the logs, so a late or edited weigh-in just changes the answer, and raw
// weigh-ins are never changed. Every threshold is in planConfig.js (`check`).

import { e1rm } from '../programs/progression.js';
import { dayOf, realWeighIns } from '../progress/weight.js';
import { PLAN_CONFIG } from './planConfig.js';

const V = PLAN_CONFIG.check;
const DAY = 86400000;
const r1 = (n) => Math.round(n * 10) / 10;
const r2 = (n) => Math.round(n * 100) / 100;
const mean = (xs) => xs.reduce((a, b) => a + b, 0) / xs.length;
const pctOf = (a, b) => ((a - b) / b) * 100;

/** The goal states, in order. */
export const GOAL_STATES = ['in_progress', 'approaching', 'pending', 'weight_confirmed', 'physique_review', 'completed'];
/** States where the weight target has been confirmed. */
export const isConfirmed = (state) => state === 'weight_confirmed' || state === 'physique_review' || state === 'completed';

/** One weigh-in a day: the earliest one (the morning weigh-in, if you weigh more than once). */
export function dailyWeighIns(entries, now = Infinity) {
  const byDay = new Map();
  for (const e of realWeighIns(entries)) {
    if (!(e.lb > 0) || !Number.isFinite(e.ts) || e.ts > now + DAY) continue;
    const day = e.date || dayOf(e.ts);
    const had = byDay.get(day);
    if (!had || e.ts < had.ts) byDay.set(day, { id: e.id, day, ts: e.ts, lb: e.lb });
  }
  return [...byDay.values()].sort((a, b) => a.ts - b.ts);
}

/** Least-squares line through weigh-ins: lb a week, and how far they scatter around it. */
function fitLine(pts) {
  if (pts.length < 2) return null;
  const t0 = pts[0].ts;
  const xs = pts.map((p) => (p.ts - t0) / DAY);
  const span = xs[xs.length - 1];
  if (span <= 0) return null;
  const mx = mean(xs);
  const my = mean(pts.map((p) => p.lb));
  let sxx = 0;
  let sxy = 0;
  xs.forEach((x, i) => {
    sxx += (x - mx) ** 2;
    sxy += (x - mx) * (pts[i].lb - my);
  });
  const perDay = sxx > 0 ? sxy / sxx : 0;
  const sd = Math.sqrt(mean(pts.map((p, i) => (p.lb - (my + perDay * (xs[i] - mx))) ** 2)));
  return { perWeek: perDay * 7, sd, count: pts.length, spanDays: span, mean: my };
}

/** How big a day-to-day change is, by % of body weight. */
export const changeLevel = (pct) => (Math.abs(pct) > V.significantPct ? 'significant' : Math.abs(pct) >= V.elevatedPct ? 'elevated' : 'normal');

/**
 * Each daily weigh-in marked clean, watch (part of a jump still being watched) or excluded (part of a jump that went
 * back), with the jumps themselves. See `check` in planConfig.js for the rules.
 */
export function markJumps(days) {
  const marks = days.map((d) => ({ ...d, status: 'clean', change24: null, level: 'normal' }));
  const events = [];
  let open = null;
  const baselineAt = (i) => {
    const from = marks[i].ts - V.baselineDays * DAY;
    const pts = marks.slice(0, i).filter((m) => m.status === 'clean' && m.ts >= from);
    return pts.length >= V.baselineMinDays ? mean(pts.map((m) => m.lb)) : null;
  };

  for (let i = 0; i < marks.length; i++) {
    const m = marks[i];
    const prev = marks[i - 1];
    if (prev && m.ts - prev.ts <= 1.5 * DAY) {
      m.change24 = r2(pctOf(m.lb, prev.lb));
      m.level = changeLevel(m.change24);
    }

    if (open) {
      open.idx.push(i);
      m.status = 'watch';
      const elapsed = m.ts - open.detectTs;
      const after = open.idx.length - open.lead;
      open.weighInsSince = after;
      if (elapsed >= V.observeHours * 3600000 && after >= V.minNewWeighIns) {
        const recent = mean(open.idx.slice(-V.returnWindow).map((j) => marks[j].lb));
        if (Math.abs(pctOf(recent, open.baseline)) <= V.returnPct) {
          for (const j of open.idx) marks[j].status = Math.abs(pctOf(marks[j].lb, open.baseline)) > V.returnPct ? 'excluded' : 'clean';
          open.resolution = 'returned';
          open.resolvedTs = m.ts;
          open = null;
        } else if (elapsed >= V.sustainDays * DAY) {
          for (const j of open.idx) marks[j].status = 'clean';
          open.resolution = 'sustained';
          open.resolvedTs = m.ts;
          open = null;
        }
      }
      continue;
    }

    let base = baselineAt(i);
    // Too few weigh-ins for an average: a big change from yesterday still counts.
    if (base == null && prev && m.change24 != null && Math.abs(m.change24) > V.significantPct) base = prev.lb;
    if (base == null) continue;
    const dev = pctOf(m.lb, base);
    if (Math.abs(dev) > V.significantPct) {
      // The climb's first days (elevated, same way, within `observeHours`) belong to the jump too, and the earlier
      // average is taken from before them.
      const dir = Math.sign(dev);
      const idx = [i];
      for (let j = i - 1; j >= 0; j--) {
        const p = marks[j];
        if (p.status !== 'clean' || m.ts - p.ts > V.observeHours * 3600000 || dir * pctOf(p.lb, base) < V.elevatedPct) break;
        idx.unshift(j);
      }
      if (idx.length > 1) {
        const first = marks[idx[0]];
        const pts = marks.slice(0, idx[0]).filter((p) => p.status === 'clean' && p.ts >= first.ts - V.baselineDays * DAY);
        if (pts.length >= V.baselineMinDays) base = mean(pts.map((p) => p.lb));
      }
      for (const j of idx) marks[j].status = 'watch';
      const first = marks[idx[0]];
      open = { startTs: first.ts, day: first.day, baseline: r1(base), lb: m.lb, deviationPct: r1(pctOf(m.lb, base)), direction: dir > 0 ? 'up' : 'down', resolution: 'watching', resolvedTs: null, weighInsSince: 0, watchUntil: m.ts + V.observeHours * 3600000, idx, detectTs: m.ts, lead: idx.length };
      events.push(open);
    }
  }
  return { marks, events: events.map(({ idx, detectTs, lead, ...e }) => e) };
}

const inWindow = (m, t, days) => m.ts <= t && m.ts > t - days * DAY;

function averageAt(clean, t, days) {
  const pts = clean.filter((m) => inWindow(m, t, days));
  return pts.length ? { lb: r1(mean(pts.map((m) => m.lb))), days: pts.length } : { lb: null, days: 0 };
}

function lineAt(clean, t, days, since = 0) {
  const pts = clean.filter((m) => inWindow(m, t, days) && m.ts >= since);
  const line = fitLine(pts);
  return line && line.count >= V.rateMinWeighIns && line.spanDays >= V.rateMinSpanDays ? line : null;
}

const watchingAt = (events, t) => events.find((e) => e.startTs <= t && (e.resolvedTs == null || e.resolvedTs > t)) ?? null;

/** The weekly range a goal is judged by, and where a rate (% a week) falls against it. */
export function paceVerdict(goal, ratePct) {
  const range = V.paceRanges[V.goalRange[goal] ?? 'maintain'];
  if (ratePct == null) return { range, verdict: null, tooFast: false };
  const [lo, hi] = range;
  const verdict = ratePct < lo ? 'below' : ratePct > hi ? 'above' : 'within';
  const tooFast = (hi > 0 && ratePct > hi * V.fastFactor) || (lo < 0 && ratePct < lo * V.fastFactor);
  return { range, verdict, tooFast };
}

const LEVELS = ['low', 'moderate', 'high'];

/** Low, moderate or high, from how often you weigh in, the gaps, and how steady the readings are. */
export function confidenceOf({ marks, clean, now, watching }) {
  const K = V.confidence;
  const recent = marks.filter((m) => inWindow(m, now, V.longDays));
  const days = recent.length;
  const data = days >= K.highDays ? 2 : days >= K.moderateDays ? 1 : 0;

  let gap = recent.length ? (now - recent[recent.length - 1].ts) / DAY : V.longDays;
  for (let i = 1; i < recent.length; i++) gap = Math.max(gap, (recent[i].ts - recent[i - 1].ts) / DAY);
  const steady = gap <= K.highGapDays ? 2 : gap <= K.moderateGapDays ? 1 : 0;

  const line = fitLine(clean.filter((m) => inWindow(m, now, V.longDays)));
  const sdPct = line && line.count >= 3 ? (line.sd / line.mean) * 100 : null;
  const stable = sdPct == null ? 0 : sdPct <= K.highSdPct ? 2 : sdPct <= K.moderateSdPct ? 1 : 0;

  const score = watching ? 0 : Math.min(data, steady, stable);
  const reasons = [];
  if (watching) reasons.push('watching');
  if (data < 2) reasons.push('few_weigh_ins');
  if (steady < 2) reasons.push('gaps');
  if (stable < 2) reasons.push('scatter');

  const hours = recent.map((m) => new Date(m.ts).getHours() + new Date(m.ts).getMinutes() / 60);
  const spread = hours.length >= 3 ? Math.sqrt(mean(hours.map((h) => (h - mean(hours)) ** 2))) : 0;
  return { level: LEVELS[score], reasons, days, maxGapDays: r1(gap), scatterPct: sdPct == null ? null : r2(sdPct), tip: spread > K.timeSpreadHours ? 'same_time' : null };
}

// ── Recomp: physique scans and lifts, not the scale ───────────────────────────

const isWorkingLift = (s) => s && s.type !== 'WRM' && s.kind !== 'warmup' && s.kind !== 'feeder' && s.type !== 'DRP' && s.type !== 'RPS' && s.kind !== 'dropSet' && s.kind !== 'restPause' && s.kind !== 'myoRep';

/** Median change in your best e1RM per lift: the goal's first weeks against the latest, lifts done in both. */
export function strengthChange(records, startTs, now) {
  const R = V.recomp;
  if (now - startTs < R.minWeeks * 7 * DAY) return null;
  const best = (from, to) => {
    const out = new Map();
    for (const r of records ?? []) {
      if (!(r.ts >= from && r.ts <= to)) continue;
      for (const ex of r.exercises ?? []) {
        for (const s of ex.sets ?? []) {
          const reps = Number(s.reps);
          const load = Number(s.weightKg);
          if (!isWorkingLift(s) || !(reps > 0) || reps > R.maxReps || !(load > 0)) continue;
          out.set(ex.exerciseId, Math.max(out.get(ex.exerciseId) ?? 0, e1rm(load, reps)));
        }
      }
    }
    return out;
  };
  const first = best(startTs, startTs + R.strengthWindowDays * DAY);
  const last = best(now - R.strengthWindowDays * DAY, now);
  const changes = [...first].filter(([id, v]) => v > 0 && last.has(id)).map(([id, v]) => pctOf(last.get(id), v));
  if (!changes.length) return null;
  changes.sort((a, b) => a - b);
  const mid = changes.length >> 1;
  const median = changes.length % 2 ? changes[mid] : (changes[mid - 1] + changes[mid]) / 2;
  return { changePct: r1(median), lifts: changes.length };
}

/** Body fat and lean mass from your scans: the one nearest the goal's start against the latest. */
export function bodyCompChange(scans, startTs) {
  const R = V.recomp;
  const list = (scans ?? []).filter((s) => Number.isFinite(s?.ts) && s.bodyFatPct > 0).sort((a, b) => a.ts - b.ts);
  const before = list.filter((s) => s.ts <= startTs && s.ts >= startTs - R.scanLookbackDays * DAY);
  const first = before.length ? before[before.length - 1] : list.find((s) => s.ts >= startTs);
  if (!first) return null;
  const last = list[list.length - 1];
  if (!last || last.ts - first.ts < R.minScanGapDays * DAY) return null;
  return { from: { ts: first.ts, bodyFatPct: first.bodyFatPct, leanLb: first.leanLb }, to: { ts: last.ts, bodyFatPct: last.bodyFatPct, leanLb: last.leanLb }, bodyFatChange: r1(last.bodyFatPct - first.bodyFatPct), leanChangeLb: r1((last.leanLb ?? 0) - (first.leanLb ?? 0)) };
}

/** Whether a recomp is working: improving, likely_improving, unclear, not_improving or not_enough_data. */
export function recompVerdict(comp, strength) {
  const R = V.recomp;
  if (!comp && !strength) return 'not_enough_data';
  const compGood = !!comp && (comp.bodyFatChange <= -R.bfDropPct || comp.leanChangeLb >= R.leanGainLb);
  const compBad = !!comp && comp.bodyFatChange >= R.bfDropPct && comp.leanChangeLb <= 0;
  const strGood = !!strength && strength.changePct >= R.strengthChangePct;
  const strBad = !!strength && strength.changePct <= -R.strengthChangePct;
  if (compGood && strGood) return 'improving';
  if ((compGood && !strBad) || (strGood && !compBad)) return 'likely_improving';
  if (compBad || strBad) return 'not_improving';
  return 'unclear';
}

// ── The check ────────────────────────────────────────────────────────────────

/**
 * Where you are on your goal.
 * @param {object} a
 * @param {string} a.goal       plan goal id (bulk, cut, recomp, maintain…)
 * @param {number} a.startTs    when this goal started
 * @param {number} a.startWeight
 * @param {number} a.target     target weight, lb (the start weight for a hold goal)
 * @param {boolean} a.hold      maintain/lifestyle: hold the weight
 * @param {object[]} a.weights  weigh-ins ({ id, ts, date, lb })
 * @param {object[]} [a.scans]  physique scans ({ id, ts, bodyFatPct, leanLb })
 * @param {object[]} [a.records] workouts ({ ts, exercises: [{ exerciseId, sets: [{ reps, weightKg, type, kind }] }] })
 * @param {object|null} [a.accepted] your review of the outcome ({ target, startTs, ts })
 * @param {number} a.now
 */
export function goalCheck({ goal, startTs, startWeight, target, hold, weights, scans = [], records = [], accepted = null, now }) {
  const days = dailyWeighIns(weights, now);
  const { marks, events } = markJumps(days);
  const clean = marks.filter((m) => m.status === 'clean');
  const watching = watchingAt(events, now);
  const latest = days.length ? days[days.length - 1] : null;
  const allRaw = realWeighIns(weights).filter((e) => e.ts <= now + DAY).sort((a, b) => a.ts - b.ts);
  const recorded = allRaw.length ? { lb: allRaw[allRaw.length - 1].lb, ts: allRaw[allRaw.length - 1].ts } : null;

  const average7 = averageAt(clean, now, V.shortDays);
  const average14 = averageAt(clean, now, V.longDays);
  const lastClean = clean.length ? clean[clean.length - 1] : null;
  const trendWeight = average7.lb ?? (lastClean ? r1(lastClean.lb) : null);
  const loggedDays = { d7: marks.filter((m) => inWindow(m, now, V.shortDays)).length, d14: marks.filter((m) => inWindow(m, now, V.longDays)).length };

  const line14 = lineAt(clean, now, V.longDays, startTs);
  const ratePct = line14 && trendWeight ? r2((line14.perWeek / trendWeight) * 100) : null;
  const pace = paceVerdict(goal, ratePct);
  const rate = line14 ? { lbWeek: r2(line14.perWeek), pctWeek: ratePct, range: pace.range, verdict: pace.verdict, tooFast: pace.tooFast } : null;
  const confidence = confidenceOf({ marks, clean, now, watching });

  const base = {
    kind: hold ? 'hold' : goal === 'recomp' ? 'recomp' : 'weight',
    recorded,
    latestDay: latest ? { lb: latest.lb, ts: latest.ts, status: marks[marks.length - 1].status, change24: marks[marks.length - 1].change24, level: marks[marks.length - 1].level } : null,
    trendWeight,
    average7,
    average14,
    loggedDays,
    rate,
    watching,
    jumps: events.filter((e) => e.startTs >= now - 28 * DAY),
    confidence,
    cleanEntries: clean.map((m) => ({ id: m.id, ts: m.ts, lb: m.lb })),
    checks: null,
    confirmedSince: null,
    physique: { scan: null, outcome: 'unverified' },
    holdDays: null,
    recomp: null,
    eta: null,
    etaReason: null,
  };

  // Maintenance: the 7-day average inside the band, day after day, with steady logging.
  if (hold) {
    let streak = 0;
    for (let k = 0; k < V.holdDays + 1; k++) {
      const t = now - k * DAY;
      if (t < startTs) break;
      const a = averageAt(clean, t, V.shortDays);
      const n = marks.filter((m) => inWindow(m, t, V.shortDays)).length;
      if (a.lb == null || n < V.holdMinDays7 || Math.abs(pctOf(a.lb, target)) > V.holdPct || watchingAt(events, t)) break;
      streak++;
    }
    const steady = pace.verdict === 'within';
    const state = streak >= V.holdDays && steady && !watching ? 'weight_confirmed' : 'in_progress';
    return { ...base, state, holdDays: { days: Math.min(streak, V.holdDays), needed: V.holdDays, steady } };
  }

  const ok = (s) => !!accepted && accepted.startTs === startTs && accepted.target === target && (s == null || accepted.ts >= s);

  // Recomp: physique scans and lifts decide, the scale only has to stay about level.
  if (goal === 'recomp') {
    const comp = bodyCompChange(scans, startTs);
    const strength = strengthChange(records, startTs, now);
    const verdict = recompVerdict(comp, strength);
    const good = verdict === 'improving' || verdict === 'likely_improving';
    const state = good && ok(null) ? 'completed' : good ? 'physique_review' : 'in_progress';
    return { ...base, state, recomp: { verdict, bodyComp: comp, strength }, physique: { scan: comp ? comp.to : null, outcome: state === 'completed' ? 'verified' : 'unverified' } };
  }

  // Weight goals: the averages have to get there and hold, with enough weigh-ins and nothing being watched.
  const up = target >= startWeight;
  const reached = (lb) => lb != null && (up ? lb >= target : lb <= target);
  const confirmedAt = (t) => {
    const a7 = averageAt(clean, t, V.shortDays);
    const a14 = averageAt(clean, t, V.longDays);
    const d7 = marks.filter((m) => inWindow(m, t, V.shortDays)).length;
    const d14 = marks.filter((m) => inWindow(m, t, V.longDays)).length;
    const line = lineAt(clean, t, V.longDays, startTs);
    const r = line && a14.lb ? (line.perWeek / a14.lb) * 100 : null;
    const checks = {
      average7: reached(a7.lb),
      average14: reached(a14.lb),
      logging: d7 >= V.minDays7 && d14 >= V.minDays14,
      settled: !watchingAt(events, t),
      pace: r != null && !paceVerdict(goal, r).tooFast,
    };
    return { ok: Object.values(checks).every(Boolean), checks };
  };

  const nowCheck = confirmedAt(now);
  let confirmedSince = null;
  if (nowCheck.ok) {
    confirmedSince = now;
    for (let k = 1; k <= V.replayDays; k++) {
      const t = now - k * DAY;
      if (t < startTs || !confirmedAt(t).ok) break;
      confirmedSince = t;
    }
  }

  let state;
  let scan = null;
  if (nowCheck.ok) {
    scan = (scans ?? []).filter((s) => s.ts >= confirmedSince).sort((a, b) => b.ts - a.ts)[0] ?? null;
    state = ok(confirmedSince) && scan ? 'completed' : scan ? 'physique_review' : 'weight_confirmed';
  } else if (marks.some((m) => m.status !== 'excluded' && inWindow(m, now, V.shortDays) && reached(m.lb)) || reached(average7.lb)) {
    // One weigh-in (even one being watched) or the 7-day average got there: reached, still checking.
    state = 'pending';
  } else if (trendWeight != null && Math.abs(pctOf(trendWeight, target)) <= V.approachPct) {
    state = 'approaching';
  } else {
    state = 'in_progress';
  }

  // ETA from the settled trend, as a range; none when there isn't one or it is heading the other way.
  let eta = null;
  let etaReason = null;
  if (!isConfirmed(state) && trendWeight != null) {
    const remaining = target - trendWeight;
    if (reached(trendWeight)) etaReason = 'reached';
    else {
      const rates = V.eta.windows.map((w) => lineAt(clean, now, w, startTs)).filter(Boolean).map((l) => l.perWeek);
      const toward = rates.filter((r) => Math.sign(r) === Math.sign(remaining) && Math.abs(r) >= V.eta.minRateLbWk);
      if (!rates.length) etaReason = 'not_enough_data';
      else if (!toward.length) etaReason = rates.every((r) => Math.abs(r) < V.eta.minRateLbWk) ? 'stalled' : 'moving_away';
      else {
        const weeks = toward.map((r) => remaining / r);
        let lo = Math.min(...weeks);
        let hi = Math.max(...weeks);
        if (weeks.length === 1 || hi - lo < 0.5) {
          lo *= 1 - V.eta.singleSpread;
          hi *= 1 + V.eta.singleSpread;
        }
        if (hi > V.eta.maxWeeks) etaReason = 'too_far';
        else eta = { weeksLo: Math.max(1, Math.round(lo)), weeksHi: Math.max(1, Math.ceil(hi)), fromTs: now + lo * 7 * DAY, toTs: now + hi * 7 * DAY };
      }
    }
  }

  return {
    ...base,
    state,
    checks: { ...nowCheck.checks, loggedNeeded: { d7: V.minDays7, d14: V.minDays14 } },
    confirmedSince,
    physique: { scan, outcome: state === 'completed' ? 'verified' : 'unverified' },
    eta,
    etaReason,
  };
}
