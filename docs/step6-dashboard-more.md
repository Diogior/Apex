# Step 6: Dashboard and More — design

Status: **approved by Dio 2026-11-13**: decisions 1-6 as recommended, the profile-weight rule added, and the support email left out for now (the Message support row stays hidden until there's an address). Designed on Opus; built on Sonnet.

Sources: SPEC §4.5, §4.6, §5.4, §5.5, §5.6; rebuild-plan §3 and §7; the web app's `domain/rings.js`, `trends.js`, `awards.js`, `reminders.js` and its weight, check-in and training storage.

## In short

- The **Dashboard** tab becomes your progress home:
  - Train / Fuel / Track rings with the one thing to do next.
  - Your program's week.
  - Bodyweight with a full chart, weigh-in heatmap, habit dot grids and trends.
  - Lifetime stats, and medals with XP.
- The **More** tab gets:
  - A profile header with XP.
  - Profile editing, units, reminders, appearance.
  - Plans and Shop placeholders, support, privacy and terms, sign out, and the version.
- **Three gaps in the phone app's data come first,** because the Dashboard is built on them:
  - **Weigh-ins:** the phone can't log a weigh-in yet.
  - **Workout backup:** workouts are saved only on the phone, with no cloud backup.
  - **Web history:** workouts and weigh-ins from the web app aren't read.
- **Built in three parts**, each tested on the phone: 6a data, rings and bodyweight; 6b the rest of the Dashboard; 6c More.
- **Left for step 7**, as the build order already says ("port the rest of the kept APEX features"):
  - the Goal card and pacing
  - physique check-in
  - AI weekly report
  - coach chat
  - rebound calculator
  - client roster
  - Apple Health

## What I found

| Gap | Why it matters now |
| --- | --- |
| No weight log on the phone | The Bodyweight card, weigh-in heatmap, Track ring, weigh-in medals and trends all need it. The calorie engine is also called without a weight log today, so phone targets don't adapt to your weight trend. |
| Workout history is only on the phone (`apex.session.v1`) | A lost or reset phone loses every workout. Lifetime stats and medals would also reset. |
| Web history isn't read | Your weigh-ins (`apex_weight_log_v1`), check-ins (`apex_checkins_v1`) and workouts (`apex_training_v2.history`) from the web app don't count on the phone. |
| Check-ins don't exist on the phone | The Track ring's third part and the "Weekly check-in" next action need them. |

## Built in 6a (what differs from the design below)

- **Starting weight:** with no weigh-ins at all, the profile weight becomes a weigh-in with the fixed id `w_start`, dated the day before. That way it never counts as today's weigh-in, and every device agrees on it. It is added after sign-in sync, so a web weight log is never shadowed by it.
- **One weigh-in per day:** logging again on the same day replaces the earlier one. If you delete the newest, the profile weight falls back to the one before it. If the log empties, the profile weight stays at its last value.
- **Units:** the Dashboard shows weight in the logger's existing unit setting (`apex.session.v1`, kg by default). The single kg/lb switch in More → Units still comes in 6c.
- **Workout sync:** pulls the last 12 months plus any month this phone has workouts in, and pushes any month the cloud doesn't have everything of.
- **Bodyweight card:** the top part opens the chart and the "Weigh in +" button is separate (nested buttons break on web). The chart's line is the 7-day average over the whole log; the band starts at the first weigh-in in the chosen range.
- **Track tap:** opens the weekly check-in; there is also a small "Weekly check-in" link at the bottom of the Dashboard.
- **Week strip:** past days count Train as closed only if a workout was logged that day (the program doesn't record which calendar day a rest day fell on).
- **Programs finished:** the program store records a program as finished once every day of its last week is done (checked when the Dashboard opens), and keeps that after you switch programs.
- **Back on Bodyweight** always returns to the Dashboard, including when the screen is opened directly.

## Built in 6b (what differs from the design below)

- **Perfect days** count past days where all three rings closed. The program doesn't record which day a rest day fell on, so a past day's Train ring closes only if a workout was logged. Past days are judged against the train-day goal, as the week strip is.
- **Check-in for past days:** a day counts as checked in if any check-in fell in the 7 days up to it (6a looked only at the newest one, which was wrong for days before it; the week strip is fixed too).
- **The starting weight is not a weigh-in** for the heatmap, streaks or XP.
- **Trends** are ported to phone data (`src/domain/progress/trends.js`), not reused from the web's `computeTrends`: weigh-ins in pounds, loads in kilograms, converted for display. The protein window is exactly 7 days (the web's is 8).
- **Medals:** the monthly challenge also earns a silver medal for every earlier month it was met. Tiers per step are in `medalConfig.js` (bronze 50 / silver 100 / gold 250 XP).
- **Level** costs 500 XP, then 50 more each level, capped at 1,000 per level (`medalConfig.js`).
- **Lifetime grid** shows plain numbers with units in the captions ("Hours trained", "Lifted (lb)"), because long values were cut off on narrow phones.
- **Back from Bodyweight and Medals** uses `router.dismissTo('/dashboard')`. `navigate` was stacking a second Dashboard on every round trip (found in 6b, present since 6a).

## Built in 6c (what differs from the design below)

- **Units** is one chip pair in More. It is the logger's existing setting (`apex.session.v1`), so there is a single source; new installs default to lb. It stays on this phone and does not sync between devices.
- **Appearance** is now saved on the phone (`apex.appearance.v1`); it used to reset on every launch.
- **Profile** edits name, sex, age, height, activity, goal and training experience. Age and height use steppers. Weight is read-only with a **Log weight** button, and shows live targets for a training day. Unknown fields from the web profile are kept.
- **Reminders** (`src/domain/reminders.js`, ported and committed here) gained a time for the weekly check-in, so each of the three has a switch and a time (15-minute steps). They are rebuilt when a setting changes, when you log a weigh-in, food or check-in, and when the app returns to the front (`useReminderSync`, mounted in the tabs). Settings stay on the phone. Turning one on asks for permission; **Send a test reminder** appears once it's granted. The web build has no notifications and says so.
- **Plans, Shop** are placeholder pages (Free is marked current, the rest "Coming soon"). **Privacy, Terms** are short draft pages describing how the app works today, with a notice that final wording replaces them.
- **Support:** only Privacy and Terms; **Message support** stays hidden until there is an address.
- **Developer → Design kit** shows only in development builds. The footer shows the real app version.
- `expo-notifications` was added to the app (it was in the stack list but not installed) with its config plugin.

## 6a: Data, rings, program week, bodyweight

### Data (new versioned keys; old keys are read, never written)

| Key (one Firestore doc unless noted) | Holds | Old data |
| --- | --- | --- |
| `apex_weight_v2` | `{ entries: [{ id, ts, date, lb }], deleted: [] }`. Stored in pounds, the unit the calorie engine and the web app use. | `apex_weight_log_v1` (`{ ts, weight }` in lb) is merged in on every sign-in while the web app is live, matched by timestamp, so a weigh-in logged on the web still shows. |
| `apex_workouts_v2_YYYY-MM` (one doc per month, like nutrition) | `{ records: WorkoutRecord[], deleted: [] }`, the phone's existing record shape | — |
| `apex_checkins_v2` | `{ entries: [{ id, ts, sleep, stress, energy }], deleted: [] }`, with the web app's scales: sleep in hours, stress and energy 1–10 | `apex_checkins_v1` merged the same way |
| Web workout history (read only) | `apex_training_v2.history` converted to light "legacy" records: date, duration, sets, volume, top lifts | Counted in lifetime stats, habits, heatmaps and medals. Not used for the logger's next-load suggestions, which keep using phone records only. |

- **Sync:** the same patterns as nutrition and foods. Local-first; pull on sign-in; push changed docs after a short pause; local wins on the same id; deletions are tombstones.
- **Targets get your weight trend:** `dayTargets` is now called with the weight log, so the engine's weekly adjustment works on the phone the way it does on the web.
- **One source of weight:** the profile weight seeds the log when it is empty. After that, a weigh-in is the only way weight changes, and it also sets the profile weight to the latest entry (see 6c, Profile). In 6a, the "seed from profile" step and "a weigh-in updates the profile" are built with the weight log.

### Units

- **One app-wide setting, kg or lb,** used for lifting and body weight. Today the logger has its own setting, which defaults to kg.
- It defaults to the unit your profile was entered in (lb for every current account) and lives in More → Units.
- Body weight is always stored in lb and converted for display.

### Rings and Next (top of the Dashboard)

New phone-shaped functions in `src/domain/progress/`. The web's `rings.js` stays untouched while the web app is live. The rules are the same:

| Ring | Closes when |
| --- | --- |
| **Train** | Today's program day is completed, or it's a rest day in the program. The fraction is sets logged over sets planned. |
| **Fuel** | Protein is at target and calories are within 10%, using the day's goal from the macro bar (train or rest). |
| **Track** | Weigh-in today + food logged today + a check-in in the last 7 days, a third each. |

- **Week strip:** a 7-day strip of small ring dots sits under the rings.
- **Next card:** shows the one thing to do now, with one button. In order: resume the workout, set up, weigh in, start today's workout, weekly check-in, close Fuel, all closed.
- **Weekly check-in sheet:** three sliders (sleep hours, stress, energy). It opens from the Next card or a Track tap.

### Program week

- A card with the program name, the current phase and week ("Week 3 of 8"), and seven day pills (done, today, rest).
- Tapping it goes to the Workout tab.
- Below it: **total weight lifted** and **total sets logged**, all time.

### Bodyweight

- **Card:** last weigh-in and how long ago, change over 7 days, a mini line, and a **Weigh in +** button. The button opens a number-pad sheet that defaults to your last weight.
- **Full screen** (`dashboard/bodyweight`):
  - **Range chips:** 1W / 1M / 3M / 6M / 1Y / All.
  - **Line chart** (`react-native-svg`): daily points, a 7-day average line, and your goal's weekly-rate corridor as a faint band, from the web's `weightCorridor`.
  - **Entries list,** newest first; tap one to edit or delete.
  - **Log weight** button.
- **Missing days are fine.** The average uses the weigh-ins that exist, and the chart doesn't invent points.

## 6b: The rest of the Dashboard

- **Weigh-ins heatmap:** a yearly grid of days (GitHub-style), with the current and best streak.
- **Habits:** Food logged and Workouts completed as 30-day dot grids, each with "x/7 this week".
- **Trends vs your 90-day average:** weight rate against your goal band, protein adherence, working sets and sessions per week, and your top lift. This ports `computeTrends` to phone data.
- **Lifetime stats grid:**
  - workouts completed
  - days with food logged
  - average workouts per week
  - time trained
  - programs completed: a program counts when its last week is finished. The program store starts recording finished programs in 6a.
  - total volume
- **Medals with XP:**
  - The existing award rules become the first medals: first workout; 10/25/50/100/250 workouts; first and 10/25/50 PRs; 7/30/100-day weigh-in streaks; perfect days; the monthly challenge sized to your program.
  - New in 6b: food-logging streaks (7/30/100 days) and programs completed.
  - **XP** is worked out from your data, never stored:
    - 10 per workout
    - 3 per day with food logged
    - 2 per weigh-in
    - 25 per PR
    - 5 per weekly check-in
    - a medal bonus of 50 / 100 / 250 by tier
  - **Level:** your level rises every 500 XP, then a little slower. The numbers live in one config file, marked COACH DECISION, like the training and planner configs.
  - A full-screen **Medals** page shows earned medals, the next ones with progress bars, and this month's challenge.

### Dashboard order, top to bottom

1. Rings and the Next card
2. Program week, with total weight and sets
3. Bodyweight
4. Weigh-ins heatmap
5. Habits
6. Trends
7. Lifetime stats
8. Medals

## 6c: More

- **Profile header:** initials avatar, name, plan ("Free"), level and XP.
- **Account and settings:**
  - **Profile:** edit name, sex, age, height, activity, goal and level. Saving recalculates your targets and syncs, the same as onboarding.
  - **Weight is not edited here (Dio, 2026-11-13).** The profile weight is only the starting value:
    - If your weight log is empty, it becomes your first weigh-in, dated when the profile was saved.
    - After that, every weight change goes through **Log weight**. Each weigh-in also updates the profile weight to the latest entry.
    - That way the Dashboard and the calorie engine work from the same weigh-in history.
    - The Profile screen shows your current weight read-only, with a **Log weight** button.
  - **Units:** kg / lb.
  - **Reminders:** see below.
  - **Appearance:** already built (Dark / Light / System).
  - **Plans:** Free / Pro / 1:1 coaching as placeholder cards with "Coming soon". No payments.
- **Shop:** a placeholder list of what you sell (coaching, programs, merch), with "Coming soon".
- **Support:** Message support (opens email), Privacy, Terms. Privacy and Terms are simple in-app pages with placeholder text until you supply real ones.
- **Sign out** and the **version number**.
- **Reminders:**
  - `src/domain/reminders.js` from the old Capacitor branch is ported. It's in the repo but was never committed; 6c commits it.
  - It schedules a morning weigh-in, an evening "protein left" reminder and the weekly check-in, through `expo-notifications`, which works in Expo Go.
  - Reminders are rebuilt whenever data changes, so they never nag about something already done.
  - Each one has an on/off switch and a time.

## Tests

- **Domain (Vitest, root):**
  - weight import and merge (v1 + v2, duplicates, deletes)
  - range slicing and the 7-day average with gaps
  - ring rules on phone data
  - heatmap and dot grids around month and year ends
  - lifetime stats
  - medals and XP
  - legacy web workout conversion
  - reminders
- **Phone:** store actions and sync merges for weight, workouts and check-ins.
- **Headless browser:** log a weigh-in and see it on the card and chart, check in, the rings and Next card update, Medals and More screens open, and a profile edit changes the targets.
- **On the phone:** reminders, since notifications can't be checked in the browser.

## Decisions for Dio

1. **The 6a / 6b / 6c split,** with Goal, physique, AI report, coach, rebound and clients left for step 7. Recommended.
2. **Workout backup:** sync phone workouts to your account (`apex_workouts_v2_YYYY-MM`). Recommended, since today a lost phone loses every workout.
3. **Web history counts:** web workouts, weigh-ins and check-ins count in stats, streaks and medals. Web workouts are not used for next-load suggestions. Recommended.
4. **One kg/lb setting** for lifting and body weight. It defaults to lb for existing accounts. Recommended.
5. **Weekly check-in comes in 6a** (it's small), so the Track ring works fully. The rest of the check-in feature list stays in step 7. Recommended.
6. **XP numbers** as above. They are my defaults, marked COACH DECISION; change any.
7. **Support email:** decided later. The Message support row is hidden until Dio supplies an address.

## Model routing

| Work | Model |
| --- | --- |
| This design | Opus |
| Building 6a, 6b, 6c | Sonnet |
| Placeholder copy, running checks, commits | Haiku |
