# Training intelligence: evidence review and roadmap

Status: **proposal, for Dio's review. No code has changed.**
Date: 2026-12-16

## Where this comes from

- **The videos:** 14 educational videos (8.2 hours), each transcript read in full and noted. The educators:

  | Educator | Videos |
  | --- | --- |
  | Mike Israetel (RP) | 4 |
  | Brad Schoenfeld | 2 |
  | Greg Nuckols | 1 |
  | Eric Helms | 2 (one is a panel shared with Israetel and Henselmans) |
  | Menno Henselmans | 1 (that panel) |
  | Milo Wolf | 2 |
  | Jeff Nippard | 3 |
  | Flow High Performance | 1 |

- **The evidence file:** `C:\Users\micha\yt2agent-work\apex-training-intelligence\CORE.md`. Every claim there is tagged with the video and minute it came from, for example `[S3 8:16]`. The same tags are used below.
- **The source list:** `SELECTION.md` in the same folder lists the videos and why each was chosen.
- **What the evidence grades mean:**
  - **Established:** studies or meta-analyses back it, and two or more educators agree.
  - **Consensus practice:** several educators agree, but it rests on coaching experience rather than studies.
  - **Philosophy:** one school's method. Other credible coaches do it differently.
- **Limits of the set:**
  - Israetel supplies 4 of the 14 videos, so his autoregulation model is over-represented.
  - Every educator sells something: apps, programmes or coaching.
  - No video covers women-specific training, older lifters, injury rehab, or how to diagnose imbalances. Those stay gaps, and nothing below fills them from guesswork.

## The headline

APEX's generator is already sound on the **static** science. Its volume ranges, effort targets, split rules, stretch-biased selection and per-session caps all match the consensus.

What it lacks is the thing every source returns to: **the right dose differs per person and per muscle, and you find it by reading the person's response** `[S10 57:30]` `[S1 9:53]` `[S15 2:08:15]`.

Today APEX writes a plan from settings and then mostly ignores what happens in it:
- Feedback only changes which exercise gets picked.
- Volume follows a fixed ramp.
- Deloads come on a fixed week.
- The logger never records how hard a set actually was.

So the app tracks well but does not adapt. Closing that loop is the roadmap.

## What APEX already gets right (keep)

| Area | APEX today | Evidence |
| --- | --- | --- |
| Volume unit | Hard sets per muscle per week, secondary = 0.5, warm-ups excluded (`progress/volume.js`, `generate.js weeklyVolume`) | C1, established `[S15 14:33]` |
| Weekly ranges | Maintain and bulk 10–20 per muscle, with higher side-delt ranges (`trainingConfig.js volume`) | C2, established `[S11 7:59]` `[S8 14:30]` |
| Maintenance | 4 sets for non-priority muscles | C4, established `[S10 58:16]` |
| Per-session cap | 10, or 12 for a priority muscle | C5 says 8–10 `[S11 0:33]`. Fine; 12 is slightly above. |
| Effort | 0–2 RIR, with heavy free-weight lifts never taken to failure | C6, established `[S10 42:02]` `[S8 12:50]` |
| Two effort models | `perSet` (Nippard) and `mesoRamp` (Israetel) | Disagreement T1. Keeping both is the correct ruling. |
| Exercise choice | Tier, stretch bias, fatigue cost, joint-pain penalty | C12, C13 `[S7 5:29]` `[S13 2:32]` |
| Rep ranges | Mostly 6–15, double progression | C8, C17 `[S10 31:39]` `[S3 3:44]` |
| Stall response | Technique target (slower lowering, pause in the stretch) | Consistent with `[S8 4:22]` and `[S7 18:02]` |
| Swaps | Suggested after 2 sessions of joint pain or low tension | C14 `[S6 2:30]` `[S5 30:57]` |
| Floating split | Sessions run in order, not on set weekdays | Helms's order-based scheduling `[S4 1:03:29]` |

## Gaps and proposals

Each gap lists the evidence grade, the scientific reason, what it gives the user, what it takes to build, and how it changes the experience.

### G1. The logger doesn't record how hard each set was (RIR)

- **APEX today:** each logged set saves reps and weight only (`HistorySet` in `mobile/src/features/session/logic.ts`). RIR is prescribed but never captured. A session-level effort number exists, but nothing per set.
- **Evidence:**
  - Effort is a primary driver of growth. C6 is established `[S9 13:19]` `[S10 42:02]`.
  - People misjudge RIR, usually by thinking they're further from failure than they are. C7 is consensus practice `[S8 12:50]`.
  - The ability to rate RIR improves with practice and with going to failure now and then `[S4 36:54]`.
  - Helms: rate sets for a few weeks before letting the ratings change loads `[S4 59:48]`.
- **Proposal:**
  - After each working set, one optional tap: **0 · 1 · 2 · 3 · 4+ left**. It is pre-filled with the prescribed RIR, so ignoring it costs nothing.
  - On isolation and machine lifts only, the app sometimes asks for one calibration set: "take this last set to true failure and see how close your guess was."
- **Practical value:** this is the input that every later feature needs. Without it the app can't tell "progressing" from "sandbagging" or from "grinding into fatigue".
- **Build:**
  - Add `rir?: number` to `SetLog` and `HistorySet`, and a chip row in the set table.
  - Sync stays backward compatible, because older records simply have no `rir`.
  - Small.
- **UX impact:** one tap per set, skippable. Users who ignore it keep today's behaviour.

### G2. Progression ignores effort and fatigue

- **APEX today:** `nextTarget` (`programs/progression.js`) looks only at reps against the rep range.
  - If the user hits the top of the range, it adds load.
  - If the user stalls twice, it gives a technique tip.
  - It can't tell a set finished with 4 reps left from one finished at failure. It can't tell a fatigue stall from a technique stall.
- **Evidence:**
  - Progress means more load or reps at the same effort. C8 is consensus practice `[S3 3:00]`.
  - On a mesocycle ramp, pick the load that lands this week's lower RIR target at similar reps `[S3 2:15]`.
  - Reps falling at the same load (10, 9, 8) is fatigue, not technique, and needs less volume `[S3 8:16]`.
  - Fixed percentage-to-reps tables fit individuals badly: at 70% of 1RM, people manage anywhere from 6 to 29 reps. This is established `[S4 27:09]`.
- **Proposal:**
  - Once G1 has data, `nextTarget` reads the logged RIR:
    - If the set was easier than prescribed by 2 or more reps, take a bigger jump.
    - If it was harder than prescribed, hold the load.
    - If reps dropped at the same load across 2 exposures **and** the RIR got harder, classify it as **fatigue**, which feeds G4. Today that case gets a technique tip.
  - Learn each person's reps-at-%1RM per exercise from their own sets that carry RIR, in place of the fixed `rmPercent` table. The warm-up engine uses that table.
- **Practical value:** loads that track the real person; fewer "too easy" weeks and fewer grinding stalls.
- **Build:** domain only (`progression.js` plus tests), medium. It depends on G1.
- **UX impact:** the next-session target text explains itself, for example "Last week's sets ended with 3 left, so +5 lb."

### G3. Volume never adapts to the person

- **APEX today:**
  - `weeklyTarget` in `generate.js` ramps sets from a fixed start to a fixed end, set by experience and phase.
  - The pump, tension and joint-pain ratings only change exercise *selection* (`feedbackScore`).
  - `needsMoreStimulus` exists in `progression.js` but nothing calls it.
- **Evidence:**
  - The best volume is individual and the curve has a peak. C3 is established for the curve and consensus practice for the individual part `[S11 5:20]` `[S15 2:08:15]`.
  - Start low and move volume by ±1–2 sets per muscle per week according to:
    - recovery (whether soreness had healed by the next session),
    - pump,
    - performance.
  - Performance overrides the other signals `[S1 12:32]` `[S3 4:30]` `[S3 7:32]`.
  - This is Israetel's method. Schoenfeld and Nuckols agree with the principle (start from guidelines, adjust), but don't give an algorithm. **Grade: the principle is consensus practice; the exact rules are RP philosophy.**
- **Proposal:** a per-muscle **volume adjuster** that runs once a week.
  - Keep the plan deterministic: store only per-muscle offsets, for example `{ chest: +2, quads: -1 }`, in a new doc `apex_adapt_v1`.
  - `generatePlan` takes those offsets as one more input, alongside settings. The plan is still regenerated from inputs, never stored.
  - Weekly rules:

    | Signal for the muscle | Change next week |
    | --- | --- |
    | Healed well before the next session, good pump, reps on target | +1, or +2 if nothing was felt at all |
    | Healed just in time | Hold |
    | Still sore at the next session | Hold |
    | Rep loss or harder-than-planned RIR | −1 to −2 |

  - Clamp to the muscle's phase range and the per-session cap.
- **Practical value:** this is the main step from tracking to coaching. Two users on the same programme diverge sensibly within weeks.
- **Build:**
  - Domain: `src/domain/programs/adapt.js` plus tests. The numbers go in `trainingConfig.js` as COACH DECISIONs.
  - A store and sync doc.
  - A plan-input change.
  - Medium to large. It depends on G1 and G5.
- **UX impact:** a weekly line per changed muscle in the Week view or the weekly report, for example "Chest +1 set: recovered early and reps went up."

### G4. Deloads are fixed, never reactive

- **APEX today:** every phase is 5 weeks with a deload in the last week. Nothing reacts to fatigue earlier, and nothing lets a lifter who is recovering well keep going.
- **Evidence:**
  - Falling performance is the clearest fatigue sign, and it shows up late. C9 is consensus practice `[S11 6:30]` `[S10 13:26]`.
  - Deloads should cut volume and keep the load. C10 is established for strength tapers `[S5 3:23]`.
  - Natural physique lifters can usually go 4–6 weeks, sometimes up to 8, before needing a deload. That's Israetel's philosophy `[S5 18:45]`.
  - Planned versus reactive deloads is disagreement T2. The ruling for an app with no coach is planned deloads **plus** reactive ones `[S5 23:42]` `[S5 34:33]`.
  - Henselmans deloads only the struggling exercise for one session, then rebuilds `[S5 9:25]`.
- **Proposal:**
  1. **Local deload (Henselmans):** when an exercise's reps fall far short of target mid-session, the logger offers "drop the remaining sets today". The next session builds back in small steps.
  2. **Muscle deload:** the G2 fatigue flag twice in one week cuts that muscle to about half volume for a week `[S3 9:00]`.
  3. **Early whole-body deload:** if about half the trained muscles are flagged, bring the deload forward.
  4. **Extension:** if no muscle is flagged and RIR targets are being hit, offer to extend the block by 1 week, up to 6 accumulation weeks.
  5. Keep the planned deload otherwise.
- **Practical value:** fewer wasted grinding weeks for people who are run down, and fewer unneeded deloads for people who are fine.
- **Build:**
  - Program store: a deload event and a block-length override.
  - The generator respects the event.
  - A logger prompt.
  - Medium. It depends on G1 and G2.
- **UX impact:** the app says "You're carrying fatigue: deload this week" with the reasons listed, and the user can accept or decline.

### G5. Soreness and readiness are never asked

- **APEX today:** `FeedbackEntry.soreNextDay` exists in the type, but no screen collects it. There is no readiness check before a session.
- **Evidence:**
  - Israetel uses one soreness question, asked at the **next session for that muscle**: had it healed in time? It drives set changes `[S3 5:14]`. Soreness itself is never the goal `[S10 49:15]` (disagreement T4).
  - Helms judges readiness after warm-ups. If warm-ups feel far harder than usual, he makes the session easier or delays it by a day. Stretching a 4-week block to 4½ weeks is fine `[S4 1:02:45]` `[S4 1:03:29]`.
- **Proposal:**
  - When a session starts, ask about each muscle trained in the last session that hit it: **"Still sore from last time? Not at all · A bit · Yes"**. This is one sheet with a few chips.
  - After the first warm-ups, one optional chip: **"Warm-ups felt: easy · normal · heavy"**. If the answer is heavy, offer a lighter session (−1 set per exercise, +1 RIR) or "do it tomorrow". The floating split already supports moving a day.
- **Practical value:** this supplies G3's recovery signal, and lets the app respond to bad days without breaking the plan.
- **Build:** small. Session start sheet, store field, a "lighter today" transform in `logic.ts`.
- **UX impact:** two quick taps at most, both skippable.

### G6. Priority volume keeps climbing across blocks

- **APEX today:** priority muscles in a bulk climb block over block: 12→21, then 16→25, then 21→30 (`priorityBlocks`). The specialisation template runs about 3 months.
- **Evidence:**
  - Israetel: after a deload, restart near the starting volume, because the deload restores sensitivity. No rule says volume must rise across blocks `[S1 19:56]` `[S1 20:40]`.
  - Schoenfeld and Nippard: very high volume (25–30 sets) only for short blocks of about 4–8 weeks, with other muscles lowered `[S11 8:40]` `[S8 15:14]`.
  - This is disagreement T3. The ruling is short peaks, then a reset. **Consensus practice.**
- **Proposal:**
  - Each block restarts from the muscle's **learned** starting volume: last block's week-1 sets, adjusted by G3's overall verdict.
  - High-volume priority work becomes a **Specialise** option of 4–8 weeks:
    - up to 2 muscles go to 20–30 sets,
    - everything else drops to maintenance,
    - then the muscles reset.
- **Practical value:** less risk of a long grind at maximum recoverable volume, and the same growth intent.
- **Build:** a config and generator change, small to medium. Specialise as a user option is medium.
- **UX impact:** a "Specialise a muscle" action in the Workout menu that shows end dates.

### G7. Exercise intelligence is shallow on biomechanics

- **APEX today:** each exercise has `tier`, a yes/no `stretchBiased`, `fatigueCost`, a pattern and muscles.
  - No muscle-head or region coverage.
  - No "which muscle gives out first".
  - No stability rating.
  - No personal likes or bans.
- **Evidence:**
  - A good exercise is stable, has the target muscle as the thing that gives out, progresses simply, is comfortable, and loads the stretch. C12 and C13 `[S13 2:32]` `[S12 0:00]`.
  - **Two-joint muscle heads need their own stretched-position exercise:**
    - Rectus femoris (one of the quad heads): seat-back leg extension or reverse Nordic. Squats don't cover it `[S12 7:05]`.
    - Triceps long head: an overhead extension, about 50–75% of triceps volume. This is Wolf's philosophy `[S13 10:02]`.
    - Avoid lifts that shorten a two-joint muscle at one joint while stretching it at the other `[S13 1:35]`.
  - Rankings are averages. Anatomy, joints and preference decide for the person, and adherence beats optimality. C14 and C15 `[S6 4:04]` `[S8 15:34]`.
  - Combining machine and free-weight work for one muscle may beat either alone. Schoenfeld's view `[S10 37:50]`.
- **Proposal:**
  1. Add exercise fields:
     - `stretchScore` 0–3, replacing the yes/no flag;
     - `stability` 1–3;
     - `limiter`, the muscle likely to give out first;
     - `covers`, the heads or regions trained, for example `tricepsLong` and `rectusFemoris`.
  2. Add a **coverage rule** in the weekly plan: each multi-head muscle gets at least one stretched-position exercise for its two-joint head.
  3. Add **favourite and never** buttons on exercises. They feed the selection score, and a "never" removes the exercise.
  4. Add **"of choice" accessory slots:** the swap sheet ranks same-pattern options, with a reason for each, for example "loads the stretch, machine stability". Main lifts stay fixed `[S4 49:21]`.
  5. For joint pain, before swapping: first suggest more reps or a slower lowering on the same lift, then a same-pattern swap `[S5 30:57]`.
- **Practical value:** better default picks, and the app can explain *why* an exercise was chosen, which is where its expertise shows.
- **Build:**
  - Data entry for about 140 exercises: medium, and mostly authoring.
  - Generator rule and score tweak: small.
  - UI: small.
- **UX impact:** an exercise detail line like "Why this: long-head stretch, stable, triceps limit the set".

### G8. Lengthened partials are prescribed but can't be logged

- **APEX today:** the generator adds "+ stretch partials" to some last sets, but the logger has nowhere to enter partial reps, so that work disappears from history.
- **Evidence:**
  - Training at long muscle lengths gives equal or better growth. **Established:** about 40 studies, never losing to the shortened position `[S7 5:29]`.
  - Lengthened partials versus full range: 5 of 9 studies favour partials and 4 find no difference. Wolf's newest count wins, so the claim is "equal or better", not "better" `[S7 4:45]`.
  - Use them only where failing is safe `[S7 17:28]`.
- **Proposal:**
  - Add a `partialReps` field on the set and a "+ partials" stepper on sets prescribed partials.
  - Never prescribe partials on `noFailure` lifts.
- **Build:** small.
- **UX impact:** the logged history matches what the user actually did.

### G9. The app doesn't learn who responds to what

- **APEX today:** no notion of a person's response to volume.
- **Evidence:**
  - People respond differently to volume, and the same person can differ by muscle `[S10 56:17]`.
  - Nuckols's test: raise volume about 25% for 12–16 weeks, or double it for 2 muscles only, then compare progress `[S15 2:10:19]` `[S15 2:12:15]`.
  - For experienced lifters, strength trends on familiar lifts are a fair proxy for growth over long periods. For novices they are not `[S15 1:41:00]`.
  - **Grade:** the variation is established, but the test method is Nuckols's own suggestion (philosophy).
- **Proposal:** when a Specialise block (G6) ends, show a **response read-out**:
  - e1RM trend on the specialised muscles' main lifts against the other muscles,
  - bodyweight-adjusted,
  - plus physique-scan changes if any.
  - Store the verdict per muscle ("responds to more volume: yes / unclear / no"). G3 uses it as a prior.
- **Build:** medium. Mostly maths on existing logs, plus a report card.
- **UX impact:** this is the "it knows my body" moment. It is honest about uncertainty, because it shows "unclear" when it is unclear.

### G10. Phase-specific rules

- **APEX today:** a cut means 4–10 sets per muscle, 1–2 per exercise, and smaller load jumps.
- **Evidence:** this is a real disagreement.
  - Nippard: low volume at very high effort held his muscle over a 100-day cut. That is one person `[S9 14:39]`, though the maintenance-volume studies support it `[S9 12:09]`.
  - Israetel and Helms: on a cut, protect volume rather than intensity, and drop sets from the most fatiguing lifts first `[S5 48:48]` `[S5 46:30]`.
- **Proposal:** keep APEX's current cut rule, which is evidence-compatible. Add Israetel and Helms's "drop sets from the most fatiguing lifts first" to the cut session builder. Decision 3 below.
- **Build:** small.

### G11. No yearly active rest

- **Evidence:** at least once a year, take 1–4 weeks of much easier training. Joints and tendons recover more slowly than muscle `[S2 13:41]` `[S5 19:29]`. **Consensus practice.**
- **Proposal:** after about 10–12 months of continuous blocks, suggest a 1–2 week active-rest block (maintenance volume, RIR 4+).
- **Build:** small.

### G12. Explain every decision

- **Evidence:** this is my product suggestion, not from the sources. It applies their findings so the user can see them.
- **Proposal:** every automatic change (set added, deload, load jump, swap) carries a one-line reason built from the rule that fired. The coach chat context (`src/domain/coach/`) receives the same reasons, so the AI coach explains the plan consistently instead of improvising.
- **Build:** small per feature, because each rule already produces its reason. This is what makes the app *show* that it understands the science.

## Roadmap

The phases are ordered by dependency. Each phase follows the usual rhythm: build, tests, Dio's phone check, commit.

| Phase | Contents | Why first | Size |
| --- | --- | --- | --- |
| **T1: Capture** | G1 RIR chips, G5 soreness and warm-up readiness, G8 partial reps. Data only: nothing changes loads yet, as Helms recommends `[S4 59:48]` | Every later feature needs this data, and weeks of it | Small |
| **T2: Smarter progression** | G2 RIR-aware `nextTarget`, fatigue-versus-technique stall, personal reps-at-%1RM; G12 reasons on targets | Uses T1 data, and the user sees it on the next session | Medium |
| **T3: Adaptive volume and deloads** | G3 weekly per-muscle adjuster (`apex_adapt_v1`), G4 local, muscle and early or extended deloads, G6 reset after deload | The core of "coaching, not tracking" | Large |
| **T4: Exercise intelligence** | G7 attributes, head coverage, favourites and bans, ranked same-pattern swaps, joint-pain ladder | Independent; can run alongside T2 and T3 | Medium (mostly data) |
| **T5: Personal response** | G6 Specialise block, G9 response read-out, G11 active rest, G10 cut tweak | Needs months of T1–T3 data to mean anything | Medium |

Architecture stays as CLAUDE.md requires:
- **Shared engine:** all logic in plain JS in `src/domain/programs/`.
- **Settings:** every number in `trainingConfig.js`, with COACH DECISION marks.
- **Plans:** still regenerated from inputs. The new input is the small per-muscle adapt doc.
- **Old data:** keeps working, because the new fields are optional and the doc keys are versioned.

## Status

- **2026-12-16:** Dio accepted every recommendation below (per-set RIR, automatic changes with reasons, keep the cut rule plus "drop fatiguing lifts first", reset-after-deload plus Specialise, planned plus reactive deloads, build the review agent).
- **T1 built, awaiting Dio's phone check:**
  - RIR chips under each logged working set, pre-filled with the target. The pre-fill shows outlined until tapped, and `rirRated` records whether the user picked it.
  - A partial-reps stepper on lengthened-partial sets.
  - A "still sore?" card at session start for muscles trained in the last 10 days.
  - "Warm-ups felt" chips after the first exercise's warm-ups. Heavy offers a lighter session or stopping for today.
  - Numbers live in `trainingConfig.js` under `checkIns`.
  - Deferred to T2: the occasional calibration set to failure (G1).
- **T1 committed** (4169d38) after Dio's pass.
- **T2 built, awaiting Dio's phone check:**
  - `nextTarget` reads rated RIR once the user has 3 workouts with rated sets (Helms: practise rating first). Easier by 2+ means a double jump (never in a cut). Reps hit but 2+ closer to failure than planned means hold. Fewer reps at the same load with harder sets is `fatigue`, not `technique`.
  - Every target carries a `reason`. It shows on the summary and goes into the coach recap (G12).
  - Each history set stores its prescribed `rirTarget`.
  - Calibration set (G1): at most every 14 days, the last working set of one safe isolation lift goes to failure. The user logs reps past their usual stop and sees how close the guess was. A lighter session cancels it.
  - Personal reps-at-%1RM: there is no measured 1RM to learn a curve against, so warm-ups instead size from an RIR-adjusted e1RM (reps + rated RIR). PRs still use the reps actually done.
  - Numbers are in `trainingConfig.js` under `progression.rir` and `progression.calibration`.
- **T2 committed** (6f9c130) and pushed after Dio's pass.
- **T3 built, awaiting Dio's phone check:**
  - `src/domain/programs/adapt.js` turns each plan week's workouts into per-muscle signals and the next week's ±1–2 set change, with a reason. `generatePlan` takes `adaptation: { records, trusted }`. There's no new sync doc: the plan is still regenerated from settings plus history.
  - Records carry `plan: { programId, week, day }`. Older records are matched by route id and program name.
  - Muscle deload after 2 fatigue flags. The whole week deloads early when at least half the trained muscles (minimum 2) need one, unless a planned deload is within a week. A new block keeps half the last block's change, up to ±2.
  - Priority blocks no longer climb (one range, `[12, 21]`).
  - The logger offers "drop the rest" when a set ends 3+ reps under the range.
  - The Workout tab shows "Adjusted for you this week" with a reason per change.
  - Not done: extending a block by a week (G4.4). It would shift every later week index, and with it the done ticks and pinned dates. That's left for T5.

## Decisions for Dio

1. **RIR logging (G1):** one optional chip row per working set, pre-filled with the target. Alternatively, ask once per exercise after its last set, which is fewer taps but gives worse data. **Recommended: per set, pre-filled.**
2. **How much the app adapts on its own (G3, G4):**
   - (a) apply changes automatically and show the reasons, **recommended**;
   - (b) suggest each change and wait for the user to accept;
   - (c) (a) for volume, (b) for deloads.
3. **Volume on a cut (G10):** keep Nippard's low-volume, high-effort rule (current), or move to Israetel and Helms's "keep volume, cut fatiguing lifts first". **Recommended: keep current and add "drop sets from the most fatiguing lifts first".**
4. **Priority blocks (G6):** replace the climbing 12→30 block ramp with reset-after-deload plus an optional 4–8 week Specialise. **Recommended: yes.**
5. **Deloads (G4):** keep the planned deload and add reactive ones. **Recommended**, and it is what Israetel and Helms do. The alternative is reactive-only, Henselmans's way.
6. **The youtube-to-agent build:** the skill's next step turns this evidence into either:
   - an **agent** that reviews future training-logic changes against the evidence (**recommended**), or
   - a **skill**, or
   - nothing for now. The roadmap above stands without it.
