# APEX Training Logic Spec

Version 1.0 · 2026-11-10 · Owner: Dio

Sources: Dr. Mike Israetel (Renaissance Periodization), Jeff Nippard and Chris Bumstead. Rules are tagged **[MI]**, **[JN]** or **[CB]**. Where the coaches disagree, the app exposes a setting instead of picking a side.

---

## 0. Instructions for Claude Code

1. Read this whole file before touching code.
2. Find the current workout/session generator, exercise data and set logging in the APEX repo.
3. Audit first: produce a short list of every place the current code contradicts this spec. Known bug: sessions prescribe ~4 warm-up sets before every working set. Section 4 replaces that logic.
4. Then implement in this order: data model (§2) → warm-up engine (§4) → volume and session builder (§5–7) → progression (§8) → splits (§9) → exercise seed data (§10) → tests (§12).
5. Do not change UI design or navigation. Only add UI where this spec requires new input (onboarding questions in §3, post-set feedback in §8.4).
6. Keep all numbers in one config file (e.g. `trainingConfig.ts`) so the coach can tune them without touching logic.
7. Anything ambiguous: implement the default listed here and leave a `// COACH DECISION:` comment.

---

## 1. Glossary

| Term | Meaning |
| --- | --- |
| Hard set / working set | A set taken within ~0–4 reps of failure. The only sets that count toward volume. |
| Warm-up set | Any lighter set before working sets. **Never counts toward volume.** |
| RIR | Reps in reserve. RIR 2 = could have done 2 more reps. RPE ≈ 10 − RIR. |
| Top set | One heavy working set of a compound at RPE 8–9 (low reps). |
| Back-off set | Lighter sets after a top set, usually ~75% of the top-set load (often a variation, e.g. paused squat). |
| Feeder sets | Optional warm-up style: 4 climbing sets of 10 reps (RPE 4–5 → 6–7 → 7–8 → failure). |
| Myo-reps | Activation set near failure, then short rests (~3–5 breaths) with mini-sets of a few reps. Myo-rep match = match the activation set's total reps across mini-sets. |
| Long-length partial (LLP) | Half rep in the stretched half of a movement (bottom half of a curl or squat, top half of a pulldown). |
| Mesocycle | A 4–6 week training block followed by a 1-week deload. |
| Maintenance volume | ~4 hard sets per muscle per week, split over 2 sessions. |
| SFR | Stimulus-to-fatigue ratio: how hard an exercise hits the target muscle versus its systemic and joint cost. |

---

## 2. Data model (TypeScript)

```ts
export type Muscle =
  | 'chest' | 'frontDelts' | 'sideDelts' | 'rearDelts'
  | 'lats' | 'upperBack' | 'traps' | 'erectors'
  | 'biceps' | 'triceps' | 'forearms' | 'neck'
  | 'quads' | 'hamstrings' | 'glutes' | 'adductors' | 'calves' | 'abs';

export type Pattern =
  | 'squat' | 'hinge' | 'lunge' | 'horizontalPress' | 'inclinePress'
  | 'verticalPress' | 'verticalPull' | 'horizontalPull' | 'pullover'
  | 'fly' | 'lateralRaise' | 'frontRaise' | 'rearDeltFly' | 'shrug'
  | 'curl' | 'tricepsExtension' | 'legCurl' | 'legExtension'
  | 'hipThrust' | 'calfRaise' | 'abFlexion' | 'wrist' | 'neck';

export type Equipment = 'barbell' | 'dumbbell' | 'machine' | 'cable' | 'smith' | 'bodyweight' | 'plateLoaded';

export type SetType =
  | 'warmup' | 'feeder' | 'working' | 'topSet' | 'backOff'
  | 'myoRep' | 'myoRepMatch' | 'dropSet' | 'lengthenedPartial' | 'integratedPartial';

export type WarmupStyle = 'loadScaled' | 'feeder' | 'none';

export interface Exercise {
  id: string;
  name: string;
  pattern: Pattern;
  primary: Muscle[];
  secondary: Muscle[];
  equipment: Equipment;
  isCompound: boolean;
  /** 1 = trivial systemic cost (cable curl) … 5 = very high (barbell deadlift). [MI] */
  fatigueCost: 1 | 2 | 3 | 4 | 5;
  /** Loads the muscle hard in its stretched position. [JN][MI] */
  stretchBiased: boolean;
  /** Free-weight heavy compound: never programmed to failure. [JN] */
  noFailure: boolean;
  /** Jeff's ranking (1 = best). Used as a default priority. [JN] */
  tier?: number;
  defaultWarmupStyle: WarmupStyle;
  repRange: [number, number];
  allowedSetTypes: SetType[];
  substitutes: string[];        // exercise ids for the same slot
  cues: string[];
}

export type Phase = 'cut' | 'maintain' | 'bulk';
export type Experience = 'beginner' | 'intermediate' | 'advanced';
export type EffortModel = 'perSet' | 'mesoRamp'; // see §7.2

export interface UserTrainingProfile {
  experience: Experience;
  phase: Phase;
  daysPerWeek: number;              // 3–7
  sessionMinutesCap: number;        // default 90, cut ≤ 90 [MI]
  targetLook: 'classic' | 'bodybuilder' | 'athletic' | 'custom'; // [CB]
  weakPoints: Muscle[];             // [CB]
  priorityMuscles: Muscle[];        // 0–2 at a time for specialization [MI][JN]
  availableEquipment: Equipment[];
  effortModel: EffortModel;
  estimatedMax: Record<string, number>; // exerciseId -> e1RM
}

export interface PlannedSet {
  type: SetType;
  targetReps: [number, number];
  targetLoad?: number;
  targetRIR?: number;          // 0 = failure
  tempo?: string;              // e.g. "3-0-1-0" (lower-pause-lift-pause)
  restSec: number;
  countsTowardVolume: boolean; // false for warmup and feeder (except the final feeder set to failure)
}

export interface PlannedExercise {
  exerciseId: string;
  slot: Pattern;
  sets: PlannedSet[];
  supersetWith?: string;
  interSetStretchSec?: number; // 20–30 s for selected muscles [JN]
}

export interface Session {
  id: string;
  label: string;               // "Pull A", "Full Body – Back emphasis"
  emphasis?: Muscle;
  exercises: PlannedExercise[];
}

export interface SetLog {
  sessionId: string;
  exerciseId: string;
  type: SetType;
  load: number;
  reps: number;
  rir?: number;
  partialReps?: number;
  techniqueStandard: boolean;  // PR only counts if true [JN]
}

export interface ExerciseFeedback {   // §8.4
  exerciseId: string;
  tension: 1 | 2 | 3;     // was the target muscle doing the work?
  pump: 1 | 2 | 3;
  jointPain: 0 | 1 | 2;
  soreNextDay?: 0 | 1 | 2;
}
```

---

## 3. Onboarding inputs [CB][JN][MI]

Ask during onboarding and store in `UserTrainingProfile`:

1. Experience (beginner < ~1–2 years, intermediate, advanced).
2. Current phase: cut, maintain or bulk.
3. Days per week and max session length.
4. Target look (classic, bodybuilder, athletic, custom). [CB]
5. Weak points: multi-select muscles the user thinks lag. [CB]
6. Equipment available at their gym. [MI]

---

## 4. Warm-up engine (replaces current logic)

**Rule: warm-up count scales with how heavy the working set is relative to the lifter's max. It is never a fixed number per exercise.** [JN]

### 4.1 Session-level warm-up

Once per session, before the first exercise: 5–10 min easy cardio + 2–4 min dynamic mobility for the joints being trained. [JN] Shown as a single checklist item, not as sets.

### 4.2 Exercise-level ramp (`loadScaled`)

```ts
function warmupSets(ex: Exercise, firstWorkingLoad: number, e1RM: number | undefined,
                    musclesAlreadyWarm: Set<Muscle>): PlannedSet[] {
  if (ex.defaultWarmupStyle === 'none') return [];
  const intensity = e1RM ? firstWorkingLoad / e1RM : estimateIntensity(ex);
  const warm = ex.primary.every(m => musclesAlreadyWarm.has(m));

  let count: number;
  if (!ex.isCompound) count = warm ? 0 : 1;          // isolation: 0–1 [JN]
  else if (intensity >= 0.85) count = 4;             // near-max top set: 4–5 [JN leg day]
  else if (intensity >= 0.75) count = warm ? 1 : 3;
  else count = warm ? 1 : 2;                         // moderate compound: 1–2 [JN back day]

  return buildRamp(count, firstWorkingLoad);
}
```

Ramp loads (percent of first working load), reps decreasing as load climbs:

| Count | Loads | Reps |
| --- | --- | --- |
| 1 | 60% | 6–8 |
| 2 | 50%, 75% | 6, 4 |
| 3 | 45%, 65%, 85% | 6, 4, 2 |
| 4 | 40%, 60%, 75%, 90% | 5, 3, 2, 1 |

Notes:
- "Already warm" = a previous exercise in this session trained the same primary muscle. [JN: later exercises don't get a full pyramid]
- For bodyweight work, the first warm-up can be bodyweight or assisted (e.g. pull-ups: BW × 6, then light added load × 4–5). [JN]
- Warm-up sets are not taken near failure, get short rests (≤ 60 s) and have `countsTowardVolume: false`.

### 4.3 Feeder sets (`feeder`) [JN]

Optional, for feel-based lifts where users struggle to connect (default: lat pulldown). 4 sets × 10, ~1–2 min rest:
RPE 4–5 → RPE 6–7 → RPE 7–8 → failure. The final set counts as a working set; the first three do not. Then normal working sets follow. Limit to at most 1 exercise per session (extra fatigue).

---

## 5. Volume rules

### 5.1 Counting
- Volume = hard working sets per muscle per week. Warm-ups never count. [MI][JN]
- A set counts fully for each `primary` muscle and 0.5 for each `secondary` muscle.

### 5.2 Weekly targets by phase (defaults in config)

| Situation | Sets / muscle / week | Source |
| --- | --- | --- |
| Maintenance (non-priority muscles during specialization) | ~4, split over 2 sessions | [MI][JN] |
| Cut | 4–10, 1–2 sets per exercise, nearly all near failure | [JN] |
| Maintain / standard growth | 10–20 | [JN][MI] |
| Bulk, priority muscle | 10–30, ramping across mesocycles (§7.3) | [MI][JN] |
| Side delts | may go higher (up to 20–40 for advanced) | [MI] |
| Biceps / triceps direct work | ~6–10 when compounds already hit them | [JN] |

### 5.3 Per-session caps [MI]
- Max ~10–12 hard sets per muscle per session. Above that, add a session instead.
- Max ~5–7 sets on one exercise, then switch movement.
- Session length ≤ `sessionMinutesCap` (default 90).

### 5.4 Distribution rules
- Each muscle trained ≥ 2x/week. [MI][JN]
- Shoulders: 70–90% of direct delt sets on side delts; at most 1 front-delt exercise (pressing covers them); rear delts 1 exercise, fewer sets if back volume is high. [MI][JN]
- Priority muscles come from `priorityMuscles`, defaulting to the top `weakPoints`. [CB]
- Aesthetic default emphasis (when no weak points given): side delts, lats, upper chest, arms; legs moderate. [MI][CB]

---

## 6. Session builder

### 6.1 Exercises per muscle per session [MI]

| Muscle frequency | Exercises for that muscle per session |
| --- | --- |
| 3+ sessions/week | 1 |
| 1–2 sessions/week | 2–3 |
| Never | 4+ |

### 6.2 No redundancy [MI]
Within a session, no two exercises for the same muscle may share the same `pattern`. (One row + one vertical pull, not two rows.)

### 6.3 Required pairs [JN]
- Push day: ≥ 1 horizontal/incline press and ≥ 1 vertical press.
- Pull day: ≥ 1 vertical pull and ≥ 1 horizontal pull.

### 6.4 Order [JN][MI]
1. Emphasis or priority muscle first.
2. Heaviest, most technical compound (top set) first, then back-off sets.
3. Other compounds.
4. Machine/cable work, then isolation.
5. Small muscles last; these may go to failure.
6. Place calves mid-session if the user tends to skip them (setting). [JN]

### 6.5 Exercise selection score

```
score = tierWeight(ex.tier)
      + 2 * (ex.stretchBiased ? 1 : 0)
      + userFeedbackScore(ex)          // §8.4
      - fatigueWeight * ex.fatigueCost // higher weight in a cut or at high frequency
      - 3 * (recent jointPain flags)
```
Only exercises whose equipment is available. Prefer machines/cables for volume work; keep 1–2 free-weight compounds when the user tolerates them. [MI][JN]

### 6.6 Rest defaults [JN]

| Exercise type | Rest |
| --- | --- |
| Heavy compound / top set | 2–4 min |
| Other compounds | 2–3 min |
| Isolation | 1–2 min (never < 1 min) |
| Arms, side delts | 1–1.5 min |

### 6.7 Inter-set stretching [JN]
Optional per exercise: 20–30 s stretch of the target muscle at ~7/10 intensity between sets (default on for lats, pecs, hamstrings). No added session time.

---

## 7. Effort and periodization

### 7.1 Hard rules
- Free-weight heavy compounds (`noFailure`): always RIR ≥ 1–2. [JN] At 5x/week frequency: RIR 2–3. [JN]
- Top sets: RPE 8–9. [JN]
- Rows/technique-dependent compounds: RIR 2–3 so form holds. [JN]
- Failure is allowed on isolation, machines and small muscles. [JN][MI]
- High-frequency (5x full body): max 1–2 highly demanding lifts per session. [JN]

### 7.2 Effort model (COACH DECISION; user/coach setting)
- `perSet` (default) [JN]: on each exercise, earlier sets at RIR 1–2, last set to failure (unless `noFailure`).
- `mesoRamp` [MI]: all working sets start the mesocycle at RIR 3–4 and drop ~1 RIR per week, reaching 0 RIR in the final accumulation week.

### 7.3 Mesocycles [MI][JN]
- 4–6 accumulation weeks + 1 deload week.
- Deload: ~50% of sets, RIR 4+, same exercises.
- Volume ramp: add ~1 set per exercise per week for priority muscles. Specialization example (sets/week): block 1 12→21, block 2 16→25, block 3 21→30. [MI]
- Rotate exercises when they go stale (after a block, or on repeated joint pain/low tension feedback). Don't use all variations in one session. [MI]

### 7.4 Phase adjustments [MI][JN]
- Cut: volume per §5.2, smallest load jumps (1.25–2.5 lb), every muscle ≥ 2x/week, favour exercises the user likes, sessions ≤ 90 min, more myo-reps.
- Bulk: normal jumps, specialization allowed.

---

## 8. Progression

### 8.1 Double progression [JN]
- Rep range ≥ 8 at the top: add reps at the same load until every working set hits the top of the range, then add the smallest load jump and reset to the bottom of the range.
- Rep range < 8 (strength-leaning, top sets): add load at a fixed rep target.
- If neither is possible: prompt a technique target (slower negative, pause in stretch, less momentum). [JN][CB]

### 8.2 Load jumps
Smallest available plate/stack increment. In a cut, cap at 1.25–2.5 lb (0.5–1 kg) per week. [MI]

### 8.3 PRs [JN]
A PR only counts when `techniqueStandard === true` (same range, same controlled lowering).

### 8.4 Per-exercise feedback [MI][JN]
After the last set of each exercise, a one-tap rating:
- Tension: where did you feel it? (target muscle / mixed / other muscles or joints)
- Pump: low / medium / high
- Joint pain: none / some / a lot

Next day (optional): soreness per trained muscle.
Use: feeds `userFeedbackScore`; two sessions in a row of low tension or joint pain → suggest a substitute. A muscle that's never pumped or sore AND not progressing for 2+ weeks → suggest +1–2 sets or harder effort. Soreness itself is never a target. [MI][JN]

---

## 9. Split templates

All templates are stored as ordered sessions with movement slots; the user picks exercises per slot. Support a **floating split**: sessions run in order, not tied to weekdays; the user taps "rest day" when needed. [MI]

| Template | Days | Use | Source |
| --- | --- | --- | --- |
| Floating PPL (Pull A, Legs A, Push A, Pull B, Legs B, Push B) | 5–7 | Default intermediate; great in a cut | [MI] |
| Upper / Lower / Rest / Upper / Lower / Arms+Delts / Rest | 5 | Low-volume cut | [JN] |
| 4-day aesthetic: Chest+Back, Delts+Arms, Chest+Back, Delts+Arms (+ light legs) | 4 | V-taper focus | [MI] |
| Full body 3x | 3 | Beginners | [JN] |
| Full body 5x with daily emphasis (legs, chest, back, …) | 5 | Stalled intermediates/advanced | [JN] |
| Specialization: Mon/Wed/Fri priority (heavy 5–10 / moderate 10–20 / light 20–30), Tue/Thu full-body maintenance (~2 sets per muscle) | 5 | 3-month priority block | [MI] |

High-frequency full-body constraints [JN]: no muscle loaded heavily the day before/after its hardest session (e.g. light hamstring curl the day before RDLs, nothing direct the day after); alternate vertical and horizontal pulls day to day; alternate biceps/triceps isolation days.

---

## 10. Exercise library seed

Seed from Jeff's ranked list ([JN], tier = rank) plus extras the sources recommend. Fill `fatigueCost`, `stretchBiased`, `noFailure`, `repRange` and `substitutes` per exercise.

| Tier | Exercise | Pattern | Notes |
| --- | --- | --- | --- |
| 1 | Squat (pendulum, hack, Smith, Bulgarian split squat are substitutes) | squat | King exercise [JN]; belt squat = low-fatigue sub [MI] |
| 2 | Pull-up / lat pulldown | verticalPull | Add load after 8–10 clean BW reps |
| 3 | Incline press (20–45°) | inclinePress | 6–8 reps; low incline = best single chest lift [MI] |
| 4 | Romanian deadlift | hinge | Default hinge |
| 5 | Chest-supported T-bar row | horizontalPull | Elbows ~45° |
| 6 | Lateral raise (cable, high handle preferred) | lateralRaise | |
| 7 | Preacher curl | curl | 6–12 reps |
| 8 | Overhead cable triceps extension | tricepsExtension | stretch-biased |
| 9 | Leg extension | legExtension | seat back for rectus femoris |
| 10 | Seated leg curl | legCurl | lean forward for stretch |
| 11 | Bench press | horizontalPress | noFailure |
| 12 | Walking lunge | lunge | |
| 13 | Overhead press | verticalPress | noFailure |
| 14 | Deadlift | hinge | fatigueCost 5, noFailure |
| 15 | Bayesian cable curl | curl | stretch-biased |
| 16 | Hip thrust (machine/barbell) | hipThrust | |
| 17 | Weighted dip | horizontalPress | limit depth if shoulders pinch |
| 18 | Reverse pec deck | rearDeltFly | reach forward, sweep out [MI] |
| 19 | Pec deck | fly | |
| 20 | Cable crunch | abFlexion | |
| 21 | Neck curl / extension | neck | 2x/week, 10–15 reps |
| 22 | Wrist curl + extension superset | wrist | |
| 23 | Standing calf raise | calfRaise | pause at bottom |
| 24 | Dumbbell shrug | shrug | |
| 25 | Machine lat pullover | pullover | |
| — | Cambered bar / deficit push-up / DB fly | horizontalPress / fly | stretch-biased chest [MI] |
| — | Cross-body cable Y-raise, super-ROM lateral raise | lateralRaise | [JN][MI] |
| — | Machine shoulder press | verticalPress | front delts, 6–10 [JN] |
| — | Lying DB curl, incline DB curl | curl | high SFR [MI] |
| — | Belt squat, leg press | squat | low spinal load [MI] |

---

## 11. Advanced set types

| Set type | Rule | Source |
| --- | --- | --- |
| Long-length partials | Full ROM is the default. LLP on the **last set** of selected exercises (back, hamstrings, rows, DB flies): after full reps fail, continue with stretched-half reps until you can't reach halfway (~3–6 reps), OR the whole last set as half reps. Fixed endpoint every week. Logged as `partialReps`. Never on every set. | [JN] |
| Integrated partials | Alternate full rep / stretched-half rep to failure (e.g. pec deck). | [JN] |
| Myo-reps / myo-rep match | Isolation and machines; especially in a cut. | [MI] |
| Drop set | ~30% load drop, last set only. | [JN] |
| Paired partials superset | e.g. squeeze-only pressdown + stretch-only overhead extension. | [JN] |
| Tempo | Default 2–4 s lowering. Tempo variations (slow negatives, 2–3 s pause in stretch) are a valid progression and variation tool. | [JN][CB] |

---

## 12. Acceptance tests

Write unit tests for at least:

1. An isolation exercise (e.g. cable curl) gets 0–1 warm-up sets, never more.
2. A compound whose first working load ≥ 85% of e1RM gets 4 warm-up sets.
3. A moderate compound (< 75% e1RM) gets 1–2 warm-up sets; 1 if the muscle is already warm.
4. Warm-up and feeder sets (except the final feeder set) have `countsTowardVolume: false` and are excluded from weekly volume totals.
5. No generated session has 4+ exercises for one muscle, or > 12 hard sets for one muscle.
6. No session contains two exercises for the same muscle with the same pattern.
7. Every muscle is scheduled ≥ 2x per week in every template except where the user overrides.
8. `noFailure` exercises never receive `targetRIR: 0`.
9. With `effortModel: 'mesoRamp'`, week 1 RIR is 3–4 and the final accumulation week is 0; with `perSet`, only the last set of non-`noFailure` exercises is RIR 0.
10. In a cut, weekly load increases never exceed the configured cap.
11. Push sessions contain a horizontal and a vertical press; pull sessions a vertical and a horizontal pull.
12. Side delts receive ≥ 70% of direct shoulder sets by default.
13. A PR is not recorded when `techniqueStandard` is false.

---

## 13. Open decisions for the coach

- Default effort model: `perSet` [JN] vs `mesoRamp` [MI].
- Whether beginners see advanced set types (LLP, myo-reps) or they unlock with experience. [CB: "don't major in the minors" as a beginner]
- Default split for new intermediate users.
