// Physique check-in: three photos (front, side, back) read by the AI for body fat, strong and lagging areas, and a
// short assessment against your goal. The photos are only sent for that one reading and never stored; what is kept
// is the result. A scan only suggests a body fat: you choose to make it your body fat (on the profile), which is what
// the plan uses. Pure functions.

export const POSES = [
  { key: 'front', label: 'Front', tip: 'Face the camera, arms a little out from your sides, feet hip-width apart.' },
  { key: 'side', label: 'Side', tip: 'Turn side-on, arms relaxed at your sides, standing tall.' },
  { key: 'back', label: 'Back', tip: 'Turn your back to the camera and stand the same way as the front photo.' },
];

export const CATEGORIES = ['beginner', 'recreational', 'intermediate', 'athletic', 'advanced', 'competitor'];

/** Words a person reads for each category. */
export const CATEGORY_LABEL = { beginner: 'Beginner', recreational: 'Recreational', intermediate: 'Intermediate', athletic: 'Athletic', advanced: 'Advanced', competitor: 'Competitor' };

const GOAL_WORDS = { cut: 'cutting (losing fat, keeping muscle)', contest: 'contest prep', recomp: 'recomposition (losing fat, gaining muscle at about the same weight)', maintain: 'maintaining', lifestyle: 'staying in shape', perform: 'performance (strength first)', bulk: 'a lean bulk (gaining muscle with little fat)' };

/**
 * What the AI is asked. It gets your stats so it can judge proportions, and your goal so the assessment is about it.
 * @param {{ sex?: string, age?: number|string, heightIn?: number|string, weightLb: number, goal?: string, level?: string }} a
 */
export function physiquePrompt({ sex = 'male', age, heightIn, weightLb, goal = 'bulk', level = 'intermediate' }) {
  const cm = Number(heightIn) ? Math.round(Number(heightIn) * 2.54) : null;
  return `You assess physiques from photos for a training app. These are front, side and back photos of the same person.

Their stats: ${sex}, ${age || 'unknown'} years old, ${Math.round(weightLb)} lb${cm ? `, ${cm} cm tall` : ''}, ${level} lifter, currently on ${GOAL_WORDS[goal] ?? goal}.

Respond with ONLY valid JSON, no prose, no markdown fences:
{"usable":boolean,"bodyFatPct":number,"category":"beginner|recreational|intermediate|athletic|advanced|competitor","strengths":["muscle group"],"lagging":["muscle group"],"goalFit":"one sentence on how their physique fits their goal","summary":"two short paragraphs: what you see, and what to prioritise in training and food for their goal"}

Rules:
- usable is false if the photos don't show a full body clearly enough to judge (then the other fields can be empty).
- bodyFatPct is your best whole-number estimate from what you see, between 4 and 45.
- strengths and lagging: 1 to 3 muscle groups each, in plain words (e.g. "shoulders", "upper chest").
- Be honest and specific, not flattering. No medical advice.`;
}

const words = (list) =>
  (Array.isArray(list) ? list : [])
    .map((x) => String(x ?? '').trim().toLowerCase())
    .filter((x) => x && x.length <= 40)
    .slice(0, 3);

/**
 * The AI's reply as a result, or null when it isn't usable.
 * @returns {null | { bodyFatPct: number, category: string, strengths: string[], lagging: string[], goalFit: string, summary: string }}
 */
export function parsePhysiqueJson(text) {
  try {
    const body = String(text).replace(/```json|```/g, '').trim();
    const raw = JSON.parse(body.match(/\{[\s\S]*\}/)?.[0] ?? body);
    if (!raw || raw.usable === false) return null;
    const bf = Math.round(Number(raw.bodyFatPct ?? raw.estimatedBfPct));
    if (!Number.isFinite(bf) || bf < 3 || bf > 50) return null;
    const category = CATEGORIES.includes(String(raw.category).toLowerCase()) ? String(raw.category).toLowerCase() : 'intermediate';
    return {
      bodyFatPct: bf,
      category,
      strengths: words(raw.strengths),
      lagging: words(raw.lagging),
      goalFit: String(raw.goalFit ?? '').trim().slice(0, 240),
      summary: String(raw.summary ?? '').trim().slice(0, 1600),
    };
  } catch {
    return null;
  }
}

/** A scan to keep: the result, your weight then, and the lean mass that body fat means. */
export function physiqueEntry(result, { weightLb, ts, id }) {
  return {
    id: id ?? `p_${ts}_${Math.random().toString(36).slice(2, 6)}`,
    ts,
    weightLb: Math.round(weightLb * 10) / 10,
    bodyFatPct: result.bodyFatPct,
    leanLb: Math.round(weightLb * (1 - result.bodyFatPct / 100) * 10) / 10,
    category: result.category,
    strengths: result.strengths,
    lagging: result.lagging,
    goalFit: result.goalFit,
    summary: result.summary,
  };
}

/** The web app's scan history (apex_physique_v1) as entries, with stable ids so a deletion here is remembered. */
export function physiqueFromV1(list) {
  if (!Array.isArray(list)) return [];
  const out = [];
  for (const e of list) {
    const ts = Number(e?.ts);
    const bf = Number(e?.estimatedBfPct);
    const weightLb = Number(e?.weight);
    if (!Number.isFinite(ts) || ts <= 0 || !(bf >= 3 && bf <= 50)) continue;
    const w = weightLb > 20 && weightLb < 800 ? weightLb : 0;
    out.push({
      id: `p1_${e.id ?? ts}`,
      ts,
      weightLb: Math.round(w * 10) / 10,
      bodyFatPct: Math.round(bf),
      leanLb: w ? Math.round(w * (1 - bf / 100) * 10) / 10 : 0,
      category: CATEGORIES.includes(String(e.physiqueCategory)) ? e.physiqueCategory : 'intermediate',
      strengths: words(e.primaryStrengths),
      lagging: words(e.primaryWeaknesses),
      goalFit: '',
      summary: String(e.coachAssessment ?? '').trim().slice(0, 1600),
    });
  }
  return out;
}

/** Newest first. */
export const scansNewestFirst = (entries) => [...entries].sort((a, b) => b.ts - a.ts);
