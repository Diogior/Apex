# Step 7: The rest of the kept APEX features — design

Status: **approved by Dio 2026-11-13**: decisions 1–9 as recommended. Designed on Opus; built on Sonnet.

Sources:
- SPEC §4.2 and §5.2–5.5, and rebuild-plan §4 and §5.
- The web app's versions of each feature:
  - `DashboardScreen`, `PhysiqueCheckInModal`, `analyzePhysique`
  - `computeWeeklyDigest`, `generateIntelligenceReport`, `CoachScreen`, `PostPrepScreen`, `AdminScreen`, `generateGoalRationale`
  - in `src/domain/engine.js`: `computeGoalConfig`, `computeProgressSnapshot`, `evaluateGoalRevision`, `computeNutritionAdjustment`, `runProtocolDecision`, `calcProtocol`
- `api/chat.js` and `firestore.rules`.

## In short

- **Step 7 has three kinds of work:**
  - **The APEX features the phone doesn't have yet:** the Goal card, physique check-in, coach chat, the AI weekly report, the rebound calculator and the client roster.
  - **A gap in the calorie targets.** The phone's targets are simpler than the web's. They ignore your goal pacing, your weekly check-in, a saved rebound protocol, and part of the body-fat handling. The goal work fixes that, so it comes first.
  - **Workout-tab items still marked "Coming soon":**
    - Workout logs, Exercise library, Workout builder
    - Calendar, Reorder days, Restart phase
    - History and Schedule on workout detail
    - Weekly volume per muscle

    The audit kept these features, so they get built too.
- **Seven parts, each tested on the phone and committed on its own:**

| Part | What | Expo Go? |
| --- | --- | --- |
| **7a** | Goal card, goal pacing, and calorie targets that match the web | Yes |
| **7b** | Physique check-in (3 photos, AI analysis, body fat updates your goal and targets) | Yes |
| **7c** | Coach chat (More → Coach and "Train with coach") | Yes |
| **7d** | AI weekly report, and the rebound calculator (More → Tools) | Yes |
| **7e** | Workout logs, exercise library and per-exercise history, weekly volume per muscle | Yes |
| **7f** | Workout builder with custom exercises, Calendar/Schedule, Reorder days, Restart phase, client roster | Yes |
| **7g** | Apple Health | **No:** needs a development build |

## What I found

| Gap | Why it matters |
| --- | --- |
| **Phone targets ignore the goal.** The web adds a calorie adjustment, up to ±300 kcal a day, when your weight trend is off your goal's pace (`computeNutritionAdjustment`, or `runProtocolDecision` as a fallback). The phone passes 0. | Calories on the phone and the web can disagree, and the phone never corrects for a stalled cut or a too-fast bulk. |
| **Phone targets ignore the check-in.** The web feeds the latest check-in into `computeUserState`, through the recovery score. The phone passes `null`. | Sleep, stress and energy are collected on the phone (6a) but do nothing yet. |
| **No goal on the phone.** The goal target weight, goal body fat, ETA, weekly snapshots, revision suggestions and the "goal reached → maintain" switch exist only on the web. They live in `apex_goal_config_v1`, `apex_snapshots_v1` and `apex_goal_history_v1`. | SPEC §5.4 keeps the Goal card because "it drives the calorie targets". |
| **A saved rebound protocol isn't applied.** On the web, a saved protocol (`apex_rebound_v3`) replaces the calorie targets entirely. | A Show Prep user's targets would be wrong on the phone. |
| **The web roster only reads v1 data.** It reads `apex_weight_log_v1`, `apex_training_v2` and `apex_nutrition_v1`. | Clients who log on the phone (v2 docs) look inactive to the coach. |
| **The coach on the web knows only the profile.** The prompt has name, weight, height, age, goal and level, and nothing about recent training, food or weight trend. | The phone has all that data locally, so the coach can be much more useful at no extra cost. |
| **The AI proxy allows two models:** `claude-haiku-4-5-20251001` and `claude-sonnet-4-6`, with `max_tokens` up to 1,500 and a 4 MB body. | Every AI feature here has to use those. Changing the list means deploying `api/` from `main`. |

## Shared data

These docs keep the web app's shapes, so both apps read and write the **same v1 keys**, and the newest write wins:

| Key | Holds |
| --- | --- |
| `apex_goal_config_v1` | One goal config |
| `apex_snapshots_v1` | The last 52 progress snapshots |
| `apex_goal_history_v1` | Closed goal phases |
| `apex_physique_v1` | The last 24 physique analyses (results only; photos are never stored) |
| `apex_rebound_v3` | `{ inputs, protocol, savedAt }` |

CLAUDE.md asks for versioned keys only when a shape changes, and these shapes don't change. Sharing them means a goal set on the web shows on the phone and the other way round.

Phone-only data:
- **Coach chat history:** local only (decision 5).
- **Last weekly report:** local cache.

Sync for the shared docs follows the existing pattern: pull on sign-in, push a moment after a change.

## Built in 7a: your plan, from onboarding (replaces the 7a design that followed the web engine)

Dio, 2026-11-14: the web engine's goal logic didn't make sense on the phone (a lean-bulk target of 166 lb for someone at 175 lb and 10% body fat, and a rest day 900 kcal below a training day). Rule from now on: **onboarding answers and weigh-ins are the only inputs, and every screen shows the same numbers.** Decision 3 (shared web goal documents) is withdrawn.

**One plan, `src/domain/plan/` (numbers in `planConfig.js`, marked COACH DECISION):**
- **Maintenance** = Mifflin-St Jeor × your activity (no hidden extras).
- **Your goal's calories are the number on the goal slider:** Lean Bulk +200, Perform +100, Maintain and Lifestyle 0, Recomp −250, Cut −500. The slider now reads them from the config, so it can't drift.
- **Training and rest days** use the days per week you chose in onboarding (not your level). Training days get up to +150 kcal of carbs and rest days give it back, so the week averages out; the gap is capped at 400 kcal.
- **Protein** comes from your lean mass (your body fat, or an estimate when you haven't entered one); fat from body weight; carbs fill the rest.
- **Pace** follows from the goal's calories: +200 a day is +0.4 lb a week; −500 is −1 lb. Recomp is −0.25 (new muscle offsets about half on the scale).
- **Target** = your start weight + pace × the goal's phase length (16 weeks for a bulk, 12 for a cut). You can set your own, but a gain needs a target above where you are and a loss one below. ETA = distance ÷ pace.
- **Body fat** is entered in onboarding (optional) and on the Profile screen. Body fat at the target assumes half of a gain is lean mass and 85% of a loss is fat. When it isn't entered, the card says "estimated" and points to Profile.
- **Pace check:** your trend uses only the weigh-ins since this goal started (at most 14 days). It shows after 4 weigh-ins over a week; calories only move after 6 weigh-ins over 10 days, by (goal pace − your pace) × 500 kcal, in 50 kcal steps, at most ±250 a day.
- **Target reached** (within 1 lb, or past it): Maintain, New target, or Change goal.
- **Stored as one document, `apex_goal_v2`**: when the goal started, at what weight, your own target if any, and the goals before it. The newer copy wins. The web's `apex_goal_config_v1`, snapshots and goal history are not read. When the profile's goal changes (here or elsewhere) a new goal starts from that day's weight.
- **The weekly check-in no longer changes calories.** In the web engine it only fed advice that never changed calories, so nothing is lost.
- **plan-ready, the macro bar, the meal planner, Profile and the Goal card** all read this plan. plan-ready's "See how it's calculated" walks through the same five steps.

**Kept from the first 7a build:**
- **Engine bug fix:** in the shared `src/domain/engine.js`, `computeNutritionAdjustment` no longer adds calories to a cut that is on pace or stalled. The web app on `main` still has the bug until it gets this file.
- **"Goals reached" medals:** 1 earns silver and 3 earn gold.

## Built in 7b (what differs from the design below)

- **A scan suggests a body fat; you choose to use it.** The result screen offers "Use 11% as my body fat", which saves it on the profile (the one place the plan reads). Body fat can also be typed in from the Physique card ("Enter body fat") or Profile.
- **Scans are stored as `apex_physique_v2`** (entries + deleted, like the weigh-ins). The web app's `apex_physique_v1` scans are read in on sign-in with stable ids, so a deletion here sticks. Photos are never stored: they are shrunk to 1024 px, sent once, and dropped.
- **The AI reply is trimmed** to body fat, a level, up to 3 strong and 3 lagging areas, one sentence on how it fits your goal, and a short assessment (`src/domain/physique/`). Lean mass is worked out from your weight, not taken from the AI.
- **Photos:** in-app camera with a pose outline, front/back camera, and a 5 or 10 second self-timer; or choose from the library.
- **Scanning needs an account** (the reading runs on the APEX server); signed out, the screen says so.
- **The body-composition trend card** from the web is not built: the scan history and the Goal card's body fat cover it.

## Built in 7c (what differs from the design below)

- **Where:** a full-screen chat at `/coach`, opened from More → Coach (shows "N new" for unread coach notes) and Workout menu → Train with coach.
- **The coach knows what the app knows** (`src/domain/coach/`): your onboarding answers, your plan (targets, goal pace, target, body fat and whether it's measured), the program week, your last 3 workouts (best working set per exercise), 7 days of food, your latest check-in and physique scan. Everything is in your unit. It is told the plan is the source of truth: it coaches around it and points to Profile or the Goal card for changes, never invents its own targets. Missing data is stated, not guessed.
- **No web goal-analysis message.** That came from the web goal engine, which the plan replaced. Plan-ready already explains the plan.
- **Notes the coach posts on its own (no AI call):** a workout recap when you finish a session (sets, time, volume, new bests, next-time loads), and a weekly update the first time you open the chat in a new week (sessions vs plan, food average vs targets, weight pace, one focus).
- **Failed replies say why** (signed out, timeout, server error). The web's canned fallback answers are gone. Failed notes aren't sent back to the AI.
- **History:** kept on this phone only (`apex.coach.v1`, the last 100 messages), each question sends the last 20. Photos (up to 4) are shrunk, sent once and not kept. Clear chat is in the header.

## Built in 7d (what differs from the design below)

**Weekly report** (`src/domain/coach/report.js`, `state/report.ts`, route `dashboard/report`):
- **Built from your plan and logs, not the web engine.** It reuses the coach's context (onboarding answers, plan, goal pace, workouts, food, check-in, scan), so the numbers match every other screen. The web's report read the web goal config; that is gone.
- **Sonnet, four sections:** Current state, Progress assessment, Critical factor, This week's priority. About 350 words, plain text. The prompt says to report against the app's plan, say plainly when data is missing, and give one priority.
- **Dashboard card "Your week in review":** **Generate** (writes straight away), **Read again** while the report is under 7 days old. After 7 days it offers **Write this week's report** and **Read the last one**.
- **Inside the first 7 days** the screen asks first, because each report is a paid call.
- **Kept on this phone only** (`apex.report.v1`): one report, replaced by the next. A failed call keeps the old report and says why.
- **Ask the coach about it:** opens the chat with "Can we go through my weekly report?" filled in. The coach can see the report while it is under 14 days old.

**Rebound calculator** (`src/domain/rebound/`, `state/rebound.ts`, route `more/rebound`):
- **Where:** More → Tools → Rebound. Show Prep users get the row right under Coach instead.
- **Maths:** `calcProtocol` unchanged (ceiling = stage weight +10%, +8% for women; target = +7.2%; maintenance = target × 16.5 kcal/lb, women 14.5; reverse diet starts at prep calories +175). Weights are kept in pounds and shown in your unit.
- **Live preview:** the plan shows as soon as the inputs are valid. Stage weight fills from your latest weigh-in.
- **Start this protocol** (with a confirm) makes it set your calories and macros through the one plan hook, `usePlanTargets`. So Nutrition, the macro bar, the meal planner, Profile, the Goal card and the coach all follow it. The phase moves on by weeks since the start (reverse: weeks 1–2, 3–6, 7–12, 13+; maintenance: 1, 2–4, 5–12, 13+). Training and rest days are the same while it runs, and the weekly pace nudge is off.
- **While it runs:** a "Rebound: week N" badge on Nutrition and the Goal card, a note on Profile, and **End rebound** on the screen. Ending keeps your inputs.
- **Stored** as `apex_rebound_v4` = inputs + start date only; the plan is recalculated each time. The web's `apex_rebound_v3` is read once, for its inputs, as a draft that never counts as running (it has no start date).
- **Weekly update** (7c) skips the goal-pace line while a rebound runs, since gaining is the point.

**Fixed from 7c:** the coach was told "Expected around <date>" using the goal's ETA, which is a number of weeks. It now says "About N weeks to go at the planned pace."

## 7b: Physique check-in

- **Physique card (Dashboard):** last scan's body fat, lean mass, category, and the date. It has **New scan** and **Enter body fat**, the web's manual tab.
- **Flow (full screen):**
  1. **Intro:** tips for lighting, minimal clothing, no flexing, full body in frame.
  2. **Photos:** front, side and back in a `CameraView`, the same camera as the scanner, with a pose silhouette drawn over it. "Choose from library" uses `expo-image-picker`.
  3. **Resize:** each photo is cut down to about 1024 px JPEG with `expo-image-manipulator`, so all three stay well under the proxy's 4 MB.
  4. **Analysis:** Sonnet with the web's prompt and its JSON shape, parsed by a domain function (`parsePhysiqueJson`, with range checks).
  5. **Results:** body fat, lean mass, category, how your goal lines up, strengths, lagging areas, projected outcome, and the coach's assessment.
  6. **Update my profile:** saves the result. It sets `bfPct` and the current weight on the profile and rebuilds the goal config, so targets update straight away. This is the same path as the web's `applyBodyFat`.
- **Photos are never stored or uploaded anywhere** except in the one analysis request (decision 4).
- **History:** a list of past scans with the body-fat trend.

## 7c: Coach

- **Where:** More → Coach, and "Train with coach" in the Workout menu.
- **Chat screen:**
  - **Messages:** bubbles, a typing indicator, and quick-prompt chips. The chips are written fresh, based on the web's eight.
  - **Photos:** attach up to 4 for physique feedback.
  - **Keyboard:** the input sits above the keyboard and the tab bar.
- **Model:** Haiku (`claude-haiku-4-5-20251001`), 1,200 tokens, the web's coaching system prompt.
- **Context, added to the system prompt (decision 5):**
  - your profile
  - today's targets and what you've eaten
  - the last 14 days of weight trend and your goal pace
  - the last 3 workouts (top sets) and your program's week
  - your latest check-in and any physique scan
- **Messages the coach starts on its own, as on the web.** These are delivered once, when you next open the chat:
  - **Goal analysis:** when a new goal is set, Sonnet writes a short rationale (the web's `generateGoalRationale`).
  - **Weekly progress update:** the web's `computeWeeklyDigest`, plain text with no AI call.
  - **Post-workout recap:** built from the logger's summary (sets, PRs, next loads), with no AI call.
- **History:** kept on the phone, the last 100 messages, with **Clear chat** in the menu.
- **No account:** if you're signed out, the coach asks you to sign in, because the proxy needs your account.

## 7d: AI weekly report and rebound calculator

**Weekly report:**
- **Dashboard card:** "Your week in review" with **Generate**, and **Read again** once a report exists.
- **Content:** Sonnet, the web's four sections (Current state, Progress assessment, Critical factor, This week's priority), and the same numbers block, built from phone data.
- **Cadence:** one report is cached per week. A new one can be generated after 7 days, or sooner with a confirmation, because it is a paid call.
- **Ask the coach:** opens the coach with the report as context.

**Rebound calculator (More → Tools → Rebound):**
- **Inputs:** stage weight, stage calories, prep length, and mode (reverse diet or straight to maintenance). It runs `calcProtocol` as is.
- **Display:** the phases, the rules, the ceiling and the surplus, restyled. Phase colours come from the theme.
- **Start this protocol:** saves it and makes it **drive your targets**. Unlike the web, which is always stuck on phase 1, the phase moves on by weeks since the start (decision 7).
- **While it runs:** Nutrition and the Goal card show "Rebound: week N", and there's an **End rebound** button.
- **Show Prep users** see Tools → Rebound near the top of More.

**Rebound guide (week by week, added to the same screen; `src/domain/rebound/guide.js`):**
- **What it shows:** for each of the first 12 weeks, the sets, the effort, target weights, the strength you should be at, the weight band and body fat, plus a note for each. A 12-row table picks the week; the card below it shows the detail.
- **Sets:** your own program's offseason volume (the program built as a bulking block; a show-prep program is swapped for The Ascent). The reverse diet starts at 60% of it and builds to 100% by week 11, following the rule "cut volume but keep the intensity". Straight to maintenance starts at 80%. Shared out by muscle.
- **Weights:** only from your own logged lifts, never invented. Your best estimated one-rep max on your most-done compound lifts (up to 4) in the 8 weeks before you start. Each week's weight = that max × the week's strength share, at the week's reps left in the tank, rounded to the smallest plate jump. No logs means no weights, and the screen says so. Phone records only, like the logger.
- **Strength:** the share of your starting best you should be at (reverse diet: 100% to 110% by week 12; straight to maintenance: up to 112%). While running, each lift shows where you are so far.
- **Body:** expected weight by the end of each week, with a band (1.5 lb or 1% of stage weight, whichever is more), under the ceiling. Reverse diet reaches the target weight at week 12; straight to maintenance at week 4, then about 0.4 lb a week. Body fat is an estimate (stage 6% for men, 12% for women, plus 25% to 35% of the weight gained as fat).
- **How you're doing:** while running, your 7-day average is compared with the guide for today: on track, ahead (hold or trim carbs) or behind (add about 100 kcal). It only advises. It does not change your targets.
- **Physique check-ins:** weeks 4, 8 and 12 link to the check-in.
- **It is a guide, not a rewrite of your program.** The Workout tab still shows your program's own sets. Where they are higher than this week's number, do fewer.
- **Every number is in `GUIDE_CONFIG`**, tagged `COACH DECISION`. Nothing here comes from the web engine.

## 7e: Workout logs, exercise library, weekly volume

- **Workout logs** (Workout menu):
  - Finished workouts by date, with web workouts marked "Web".
  - A session detail screen: exercises, sets, volume, PRs and effort.
  - A **By exercise** view with notes and feedback over time. This is the web's feedback archive.
- **History** on workout detail opens the logs filtered to that day.
- **Exercise library** (Workout home tile):
  - Search and filter the catalogue by muscle and equipment.
  - An exercise page with muscles, equipment, cues and a placeholder clip.
  - Your history and estimated-max chart for that exercise.
- **Weekly volume per muscle** (Dashboard card): working sets per muscle this week against the volume landmarks in `trainingConfig.js`. It flags below MEV and above MRV, the same alerts as the web.

## 7f: Builder, schedule, roster

Planned on Opus 2026-11-18, after 7e. Split in three, each phone-tested and committed on its own.

### What I found

- **Your place in the program is a cursor, not a date.** The program store keeps `weekIndex` and `dayIndex`, and you pick the day yourself. Done ticks are keyed `week-day`, a finished workout records `{week, day}` and ticks that key, and routes are `plan-W-D`. Nothing in the program knows about calendar dates.
- **The program store lives on the phone only.** It isn't synced, so reordering, restarting and scheduling stay on this phone, the same as your current week and day today.
- **The web's AI tagger doesn't fit the phone.** It picks one muscle out of the web's 10 broad groups, with no secondary muscles. The phone's catalogue and volume use 18 muscles with primary and secondary lists.
- **The web roster reads only web docs**, and for the goal weight it reads the web engine's goal config. Phone clients log to v2 docs, and their goal comes from the plan (`apex_goal_v2` plus onboarding).
- **The roster needs no setup.** The phone already writes the `/users/{uid}` parent doc that the roster lists, and the rules already let an admin read every client's storage.

### 7f-1: Program tools

- **Reorder days** (Workout menu): move days with up and down arrows, the same control as Rearrange series in the logger, plus Reset order.
  - **One order for the whole program:** a permutation of the 7 day slots, rest days included. It applies to every week, so a rest day you move to Wednesday stays there.
  - **Nothing gets lost:** days keep their original index under the hood, so done ticks, `plan-W-D` routes, swaps and logged workouts follow the workout, not the position.
- **Restart phase / Restart program** (both in the menu, as in SPEC 4.2), each with a confirmation:
  - **What it does:** goes back to the first week of the phase (or week 1) on its first day, and clears the done ticks from there on.
  - **What stays:** workout history, PRs, load suggestions (they come from your logs), swaps and your day order.
- **Calendar** (menu) and **Schedule** (workout detail):
  - **The month view:** done workouts on the dates you did them, and upcoming program days laid out from today forward in your day order (the selected day = today).
  - **Schedule:** pins a workout to a date you pick, and the calendar shows it there. Tapping a planned day opens that workout.
  - **Today stays manual:** the Workout tab doesn't jump to a day because of the date.

### 7f-2: Workout builder and custom exercises

- **Builder** (Workout home tile):
  - **Building:** name the workout, add exercises from the library (custom ones included), set sets and a rep range for each, and group them into series (straight, superset, triset). Rest times come from the training config by exercise type.
  - **Saving:** stored in a new synced doc, `apex_custom_workouts_v1`. Saved workouts appear in On Demand under a new "Mine" chip, with "Sessions you save will show up here" as the empty state. They start in the logger like any On Demand session, through a new `cw-<id>` route.
- **Custom exercises:** add one by name.
  - **Tagging:** Haiku suggests primary and secondary muscles from the 18, plus equipment and compound or isolation, as JSON checked against the catalogue's lists. You can change the chips before saving; the AI only suggests.
  - **Storage:** `apex_custom_exercises_v2`, synced. The web's `apex_custom_exercises_v1` is read once and its old muscle names mapped (back to lats, delts to side delts, and so on).
  - **Where they show:** a "Custom" filter in the library, in the Swap sheet, and in weekly volume.

*Built (2026-11-18):* domain `src/domain/programs/custom.js` (registry so every screen finds custom exercises by id with `getExercise`; the generator never sees it, so plans stay deterministic), `onDemand.js` now builds days through one `buildDay` shared with custom workouts; store `mobile/src/state/custom.ts`; sync `data/customSync.ts` (docs `apex_custom_exercises_v2` and `apex_custom_workouts_v1`, merge by id with deletion times; web v1 exercises imported once, "custom"-tagged ones skipped because they have no muscle). Screens: `app/workout/builder.tsx`, `features/builder/{ExercisePicker,ExerciseForm,tagExercise}`. Added: "Mine" chip in On Demand, `cw-<id>` route with an Edit button, Custom filter in the library, Custom tab in the Swap sheet, edit/delete of a custom exercise from its library page. Weekly volume counts custom exercises. The AI tag uses the existing Haiku model through the proxy.

### 7f-3: Client roster (More → Clients, admin claim only) — DROPPED

> **Dropped 2026-11-22 at Dio's request: not needed for now.** It was built and checked in a browser, then removed before any commit. The plan below is kept in case it comes back.

- **Who sees it:** the row shows only when your sign-in token carries the `admin` claim.
- **Reading:** one read of each client's storage collection. It takes the profile (`apex_user_v1`), weigh-ins (v2, plus web v1), the goal (`apex_goal_v2`), workouts (v2 months, plus web history) and today's food (v2, plus web v1).
- **Goal and weight:** shown with the same plan logic the client sees on their own Goal card, not the web engine's goal config.
- **List:** name, goal, current weight and goal weight, the 7-day trend, sessions, and last workout.
- **Client detail:** weight chart, Goal card, today's food against targets, and recent workouts (opening the same log detail as 7e, read-only).
- **Read only:** no writes and no rules change. The web roster on `main` still reads only v1 docs; it's fixes-only, so it stays as it is unless Dio asks.

### Decisions for Dio (7f)

1. Up/down arrows for reordering rather than drag, and one order for every week. Recommended.
2. Restart keeps history, PRs, swaps and day order, and clears only the done ticks from the restart point on. Recommended.
3. The calendar projects upcoming days from your selected day, Schedule pins a day to a date, and the Workout tab stays manual. Recommended. The alternative makes the program date-driven, so today's workout follows the calendar.
4. Reorder, restart and schedule stay on this phone, like the rest of the program position. Recommended for now; syncing the program store can come later on its own.
5. The custom-exercise AI tag is rewritten for the 18 muscles, editable, with web custom exercises imported once. Recommended.
6. The roster on the phone reads v1 and v2 and uses the plan's goal, and the web roster is left alone. Recommended.
7. Three parts, each phone-tested and committed: 7f-1 program tools, 7f-2 builder, 7f-3 roster. Recommended.

## 7g: Apple Health

- **Package:** `@kingstinct/react-native-healthkit` in an **EAS development build**. From then on Dio tests with that build instead of Expo Go, and Expo Go still works for everything else.
- **Scope (decision 8):**
  - **Read** weight and body fat into the weight log, without duplicates and with the source marked.
  - **Write** finished workouts, and weigh-ins logged in APEX.
- **Needs from Dio:** an Apple Developer account (paid) and a one-time `eas build --profile development`. I'll write the steps.

## Tests

- **Domain (Vitest):**
  - **Calorie adjustment:** the data conversions and parity with the web engine on the same inputs.
  - **Goal card:** status and progress maths.
  - **Snapshots and revisions:** when they fire.
  - **Rebound:** which phase is active by date.
  - **Physique:** JSON parsing and range checks.
  - **Coach:** context building (no personal data beyond the profile and logs) and digest text.
  - **Weekly volume:** counts per muscle.
  - **Roster:** v1 and v2 merge.
- **Phone:** stores and sync for the shared docs, and chat history trimming.
- **Headless browser:**
  - Goal card states, physique flow with a stubbed AI response, coach send and receive (stubbed).
  - Rebound start and end changing the targets, logs and library navigation, builder save and start.
- **On the phone:** camera and photos, real AI calls, notifications from 6c still working, and Apple Health.

## Decisions for Dio

1. **The 7a–7g split and order.** Recommended:
   - Targets and goal first, because they change numbers you already rely on.
   - Then the AI features.
   - Then the Workout-tab items.
   - Apple Health last.
2. **Calorie targets start adjusting** by goal pace (at most ±300 kcal a day) and by your check-in, exactly as on the web. Recommended. Expect your phone numbers to move once you have 7 or more weigh-ins.
3. **Shared v1 docs for goal, snapshots, physique and rebound**, so the web and the phone agree, with the newest write winning. Recommended.
4. **Physique photos are not stored,** only the analysis, as on the web. Recommended. The alternative is to keep them on the phone only, for a before-and-after view.
5. **Coach:** richer context from your live data, and chat history kept on the phone (last 100 messages, not synced). Recommended.
6. **AI models stay as the proxy allows:** Haiku for chat and tagging, Sonnet for physique, report and goal rationale. Changing them means editing `api/chat.js` and deploying it from `main`; that can be done later on its own.
7. **Rebound protocol** moves through its phases by week and can be ended. Recommended over the web's "always phase 1".
8. **Apple Health:** read weight and body fat; write workouts and weigh-ins. Recommended. It needs your Apple Developer account.
9. **Weekly report:** one cached report per week, regenerate on demand with a confirmation. Recommended.

## Model routing

| Work | Model |
| --- | --- |
| This design | Opus |
| 7a, 7b, 7d, 7e, 7f builds | Sonnet |
| 7c coach prompt and context wording | Opus (short pass), then Sonnet builds |
| 7g dev-build setup notes | Sonnet |
