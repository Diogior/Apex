# APEX Rebuild Spec

**Goal:** Rebuild APEX as a React Native (Expo) app. Layout, flow, style and feature set follow the reference app (STNDRD) shown in `reference/`. Keep the existing APEX features that are still useful, restyled to match.

**Rule:** Copy the *patterns*, not the *property*. Do not use any of the following: the STNDRD name or logo, Chris Bumstead / "CBUM" name or photos, the reference app's program names ("Road To Olympia", "Legacy Olympia Prep", "STNDRD6", etc.), or its exercise videos and copy text. Use APEX branding with placeholder images, videos and programs.

---

## 1. Stack

- Expo (latest SDK) + TypeScript + expo-router (file-based tabs and stacks)
- State: Zustand. Local persistence: expo-sqlite or MMKV. Keep the data layer swappable so a backend (e.g. Supabase) can be added later.
- UI: hand-built components on a token file (no heavy UI kit). react-native-reanimated for sheets and transitions, @gorhom/bottom-sheet for sheets.
- Media: expo-video for exercise clips, expo-camera for barcode and label scanning.
- Charts: react-native-svg (bodyweight line, macro arcs, rings, heatmaps).

## 2. Design tokens (sampled from the reference screenshots)

| Token | Value | Use |
| --- | --- | --- |
| `bg` | `#0B0B0B` | App background (near-black, not pure #000) |
| `surface` | `#141414` | Cards, list rows |
| `surface2` | `#1E1E1E` | Inputs, chips, set-row cells |
| `border` | `#252525` | Hairlines, dividers |
| `textPrimary` | `#FCFCFC` | Headings, values |
| `textSecondary` | `#8A8A8A` | Labels, captions |
| `textMuted` | `#515152` | Placeholder values (`--lbs`, `8`) |
| `primaryBtnBg` / `primaryBtnText` | `#FCFCFC` / `#0B0B0B` | Main CTAs: full-width white pill, black text |
| `accentPurple` | `#9838E0` | Difficulty marks (`///`), series labels (B1, Triset), "Advanced" text |
| `accentGreen` | `#00D088` | Goal slider, calorie adjustment, "Intermediate" text, plan-ready gradient |
| `accentBlue` | `#204098` | Active set row highlight, WRK/WRM badge when active |
| `accentYellow` | `#F8D848` | Muscle-group highlight on body diagrams |
| `danger` | `#E5484D` | Warnings ("above your current level") |

- **Type:** A geometric sans in the style of Satoshi or General Sans. Large bold titles (32–40 pt) on hero cards; 13–15 pt body; 11–12 pt uppercase section labels ("A SERIES", "ACCOUNT AND SETTINGS").
- **Radius:** cards 16, pills/buttons 12–14, chips 10.
- **Tab bar:** a floating pill bar inset from the screen edges, dark translucent background (blur). Tabs are Workout, Nutrition, Dashboard, More. The active tab gets a lighter rounded pill behind its icon and label.
- **Stat trio:** three equal columns with a big number and a small caption (e.g. `8 Exercises · 30 Sets · 90 Minutes`). Used everywhere; build it once as a component.

## 3. App structure

```
(onboarding)/  weight → goal → activity → difficulty → style → path → recommended → plan-ready
(tabs)/
  workout/     home, program-library, program/[id], workout/[id], session (live logger), exercise-library, builder
  nutrition/   day timeline, food search/scan/saved/created/recipes
  dashboard/   overview, bodyweight, weigh-ins, medals
  more/        profile, notifications, subscription, support, legal
```

## 4. Screens (reference image in brackets)

### 4.1 Onboarding: one question per screen, segmented progress bar at top, white "Continue" pill at bottom
1. **Bodyweight** [IMG_1815]: big number, horizontal scroll ruler with a center pointer, lbs/kg toggle.
2. **Primary goal** [IMG_1816–1819]: 5-stop slider with a green knob: −500 Cut / −250 Recomp / 0 Maintain / +100 Perform / +200 Lean Bulk. Big goal name, green calorie delta, one-line description.
3. **Typical week** [IMG_1820]: 5 activity levels (Sedentary → Extremely active), each with an icon, description and radio button.
4. **Difficulty** [IMG_1821]: Beginner / Intermediate / Advanced. Colored labels with `/`, `//`, `///` marks.
5. **Training style** [IMG_1822]: Physique / Performance / Show Prep rows.
6. **Path** [IMG_1823]: "Train with coach" (live weekly drops) vs "Follow a program" (program thumbnails).
7. **Recommended programs** [IMG_1824]: carousel card with stat trio, "Learn more", and a level warning when the program is above the user's level.
8. **Building your account** splash [IMG_1839], then **Plan ready** [IMG_1850]: maintenance kcal, adjustment, expected lbs/week, a green gradient card with the daily target, a "See how it's calculated" accordion, and "Start tracking".

### 4.2 Workout tab
- **Home** [IMG_1840, 1848, 1849, video]: program name + phase header with a menu icon. "Accelerate your transformation" card (4 workouts = 4x more likely). Week strip with Day 1–7, rest days shown as a moon icon, swipe between weeks. Full-bleed **hero card** for today's workout: photo, big title, muscle tags, stat trio, "View workout" + "Start Day N". Rest day state: "Complete rest day" button. Below that: Exercise library / Workout builder tiles, then **On Demand** with category chips (Rehab, Favorites, Limited time, Limited equipment) and quick-workout rows (name, level colored, minutes, series count).
- **Home menu** [IMG_1861]: overlay list of Train with coach, All programs, Workout logs, Calendar, Workout schedule, Reorder days, Restart phase, Restart program.
- **Program library** [IMG_1825–1838]: "Structured Programs" with Physique / Performance / Show Prep tabs. Cards show a photo, name, level, weeks, days/week, minutes, a description, "Learn more", and "Start program".
- **Program detail** [IMG_1832–1834, video]: video/photo header, level badge, title, description, Phase selector, stat trio. Overview tab: who it's for, workout split (D1…D7, recovery days), equipment icons. Program list tab: ordered day rows with drag handles and "Reset order". Sticky "Try this program" / "Start Day 1".
- **Workout detail** [IMG_1841–1843]: hero with title and muscle tags. Actions: Save, Schedule, History, Mark off. Workout overview stat trio, then exercises grouped into **series** (A; B1/B2/B3 = Triset, shown in purple; C1–C3; D). Each row: thumbnail with play icon, name, reps per set (∞ = AMRAP), tempo (e.g. 3/1/1/1), and an overflow menu. Equipment list. Sticky "Start Workout".

### 4.3 Live workout logger (the core screen; build it most carefully) [IMG_1844–1846, video 0:20–1:15]
- Top bar: elapsed timer, "Set X/Total", "End workout" pill.
- Scrolling list of exercise blocks. Each block: thumbnail, name, reps, tempo, then a chip row (Tip, History, Swap, Rearrange series, Notes).
- **Set table:** columns Set # · type badge (WRM warm-up / WRK working / RPS rest-pause) · Reps · Weight (`--lbs` placeholder) · Rest (e.g. 90s, 15s, 10s, 180s) · Log-it check circle. The active row gets a blue highlight. Reps can be "AMRAP".
- **Custom number pad** (not the system keyboard): kg/lbs toggle, up/down arrows to move between cells, and a check to confirm.
- **Rest timer:** after logging a set, an inline bar appears ("Rest 90 sec") with −15s / +15s buttons and a live countdown.
- **Bottom control bar:** settings, previous, pause/play, next, info.
- **Video view** toggle: full-width exercise video with a list-view toggle, muscle groups (front/back body diagram, primary/secondary), and numbered instructions.
- **Swap exercise** sheet [video 0:20]: current exercise, search bar with filter, Library/Custom tabs, recommendations, tagged list, "Swap here" / "Swap all".
- **Rearrange series**: drag list, then "Save changes".
- **Trainer tip** bottom sheet with a "Got it" button.
- **Finish**: "Finish and log workout?" sheet showing total time and sets, with "Exit & discard" / "Log workout".

### 4.4 Nutrition tab [IMG_1851–1854, video 1:40–2:50]
- Header: date pill + close. Week strip (Mon–Sun).
- **Macro bar**, with 3 views chosen in the "Choose macro view" sheet:
  - Compact: one-line kcal / P / C / F, each as `eaten / goal`
  - Detailed: semicircle arc with Eaten · Left · Goal, plus three macro bars
  - Protein-focused: large Calories-left and Protein-left numbers with % rings
- **Hourly timeline** (12 AM → 11 PM) with a + button per hour. A "Meal times" sheet sets the visible range (dual slider) and has a "Hide empty timeslots" toggle.
- Bottom chip row: Search, Easy Track (beta), Scan, Quick Cals, Copy Foods, Meal Times, Macro View.
- **Food logging screen** with tabs Search · Scan · Saved · Created · Recipes. Search results show name, brand, kcal and macros, with a + button. Scan has barcode and label modes. Saved has Foods / Meals / Recipes sub-tabs. Empty states have an icon, title, explanation and a CTA ("Create food", "Create recipe").

### 4.5 Dashboard tab [IMG_1855–1860]
- Active program header with a week progress strip (W1, days 1–7).
- Total weight lifted · total sets logged.
- **Bodyweight** card: last weigh-in, a "Weigh in +" button, mini chart. Full screen has a 1W/1M/3M/6M/1Y/All line chart, an entries list, and a "Log weight" button.
- **Weigh-ins**: GitHub-style yearly heatmap.
- **Habits**: Food logged and Workouts completed as 30-day dot grids with a "x/7 this week" count.
- **Lifetime stats** grid: workouts completed, days with food logged, avg/week, time trained, programs completed, total volume.
- **Medals** with XP.

### 4.6 More tab [IMG_1857]
Profile header (initials avatar, plan/trial status, XP), then Shop, Account and settings (Profile, Notifications, Subscriptions), Support (Message support, Privacy, Terms), Sign out, and the version number.

## 5. Existing APEX features: audit

Audited from the web app (`src/App.jsx`, `src/domain/`, `src/components/`, `api/chat.js`), November 2026. Verdicts: **keep + restyle** (same feature, new look) or **merge** (folded into a reference screen). Nothing is dropped: where the reference app has no equivalent, APEX keeps its feature and gives it an APEX spin.

### 5.1 Account and onboarding
| APEX feature (where it is now) | Verdict | Goes to | Why |
| --- | --- | --- | --- |
| Sign-in with Firebase email/password (`AuthScreen`) | keep + restyle | Before onboarding; account in More | Existing accounts and their data have to carry over. |
| Intro carousel (`OnboardingCarousel`) | keep + restyle | Welcome screens before sign-in | Three full-bleed cards that show what makes APEX different (adaptive training, AI food log, coach) before the questions start. |
| Intake form: weight, height, age, sex, level, goal, activity (`OnboardScreen`) | merge | 4.1 onboarding | Height, age and sex stay as extra steps after bodyweight: the calorie engine needs them. Goals map onto the slider: Cut→`cut`, Recomp→`recomp`, Maintain→`maintain`, Lean Bulk→`bulk`, Perform→new small-surplus goal. APEX's Contest Prep becomes the Show Prep training style. The slider gets a sixth stop, Lifestyle, between Maintain and Perform. Difficulty keeps a fourth level, Competitor, marked `////`. |

### 5.2 Training
| APEX feature | Verdict | Goes to | Why |
| --- | --- | --- | --- |
| Program generator: splits, PPL 6-day and PPL/UL 5-day presets, volume landmarks MEV/MAV/MRV (`domain/training.js`) | keep | Engine behind 4.2 | The generated program is the "Train with coach" path; the presets become entries in the program library. |
| Adaptation from session effort and volume (`runAdaptation`) | keep | Engine behind 4.2/4.3 | Adjusts sets per day. Needs the effort rating, so the finish sheet keeps it. |
| Live session: set logging, rest timer, effort rating, summary, PRs, next-load suggestions (`WorkoutSession`, `domain/workout.js`) | merge | 4.3 live logger | Logic ports as-is (`restSecondsFor`, `suggestNextLoad`, `findPRs`, `summarizeSession`); the screen is rebuilt to the spec. |
| Custom workout logger and custom exercises with AI muscle tagging (`CustomWorkoutLogger`, `lib/exerciseTagAI.js`) | merge | Workout builder; "Custom" tab in exercise library and Swap sheet | Same job, spec layout. |
| Exercise database and muscle mapping (`EX_DB`, `resolveExerciseTag`, `MuscleDiagram`) | keep | Exercise library; logger video view (muscle groups) | Seeds the exercise data the spec needs. Videos are placeholders. |
| Weekly volume per muscle with alerts (`HimboStatChart`, `computeMuscleVolume`) | keep + restyle | Dashboard card "Weekly volume" | No spec equivalent, but it is what makes the programming adaptive and visible. |
| Exercise history and e1RM trend (`e1rmSeries`) | merge | Logger "History" chip | Direct match. |
| Workout feedback archive by date / muscle / workout (`FeedbackArchiveScreen`) | merge | Workout home menu → Workout logs | Direct match. |

### 5.3 Nutrition
| APEX feature | Verdict | Goes to | Why |
| --- | --- | --- | --- |
| AI meal logging: describe a meal, photo, quick portions (`MealLogModal`) | keep | 4.4 food logging, new "AI log" tab next to Search/Scan | APEX's strongest nutrition feature. Quick portions (palm protein, scoop whey…) become Quick Cals. |
| Calorie and macro engine: Mifflin-St Jeor BMR, activity, goal config, train/rest day targets, weekly adjustment (`domain/engine.js`) | keep | Plan-ready screen and macro bar targets | More accurate than the spec's weight × multiplier. "See how it's calculated" shows the real formula. |
| Track mode vs Meal Plan mode (`NutritionScreen`) | keep + restyle | "Plan" macro view on the nutrition timeline | The day's planned meals appear as faded entries in their hour slots; tap one to log it as eaten, or swap it. Tracking and planning share one screen. |
| Macro display (`MacroRing`, `MacroProgressBar`) | merge | The 3 macro views | Replaced by the spec's compact / detailed / protein-focused views. |

### 5.4 Progress and coaching
| APEX feature | Verdict | Goes to | Why |
| --- | --- | --- | --- |
| Train / Fuel / Track rings and the Next card (`domain/rings.js`, `ActivityRings`) | keep + restyle | Top of Dashboard | Chosen recently; the spec's dashboard has no daily summary, so the rings fill that gap. |
| Trends vs 90-day average (`domain/trends.js`) | merge | Dashboard lifetime stats | Same purpose, spec layout. |
| Awards (`domain/awards.js`) | merge | Medals with XP | Existing award rules become the first medals. |
| Weight log, chart with goal corridor, weigh-in streak, reminder banner | merge | Bodyweight card + full screen; Weigh-ins heatmap | The goal corridor stays as an overlay on the spec's line chart. |
| Goal plan, pacing, "goal reached" transition (`computeGoalConfig`, `computeGoalPacing`) | keep + restyle | Dashboard "Goal" card | Not in the spec, but it drives the calorie targets. |
| Physique check-in: front/side/back photos, AI body-fat and strengths/lagging, manual body fat | keep + restyle | Dashboard "Physique" card | Updates profile and targets (fixed in `3a20193`). |
| Weekly check-in: sleep, stress, energy | keep + restyle | Dashboard, under Habits | Feeds the coach and the weekly digest. |
| AI weekly intelligence report | keep + restyle | Dashboard card | Opens the coach with context. |
| Coach chat with quick prompts (`CoachScreen`, `api/chat.js`) | keep + restyle | More → Coach, and "Train with coach" on Workout home menu | In APEX the coach is AI, so "Train with coach" means the adaptive program plus chat. |
| Post-prep rebound calculator, reverse diet vs straight to maintenance (`PostPrepScreen`, `calcProtocol`) | keep + restyle | More → Tools (shown first for Show Prep users) | Niche but unique to APEX. |

### 5.5 Platform
| APEX feature | Verdict | Goes to | Why |
| --- | --- | --- | --- |
| Profile edit, avatar menu, settings | merge | More | Direct match. |
| Light theme | keep | More → Appearance (Dark default, Light, System) | Tokens are defined for both from step 1, so it costs little. |
| Admin client roster (`AdminScreen`) | keep + restyle | More → Clients (admins only) | Coaches check clients' weight, food and training from the phone. |
| Reminders, haptics (Capacitor branch `phase-5/native`) | keep | expo-notifications, expo-haptics | `domain/reminders.js` ports as-is. |
| Apple Health (Capacitor branch) | keep, later | Step 7 | Needs a development build, so it can't be tested in Expo Go. |
| AI proxy on Vercel with Firebase token checks (`api/chat.js`) | keep | Backend for coach, AI log, physique, exercise tagging | Already secured and rate-limited. |

### 5.6 In the spec but new to APEX
Program library and program detail (placeholder programs), On Demand workouts, workout schedule / calendar / reorder days, food database search, barcode and label scan, Saved / Created / Recipes, habit dot grids, medals with XP.
- **Food data:** Open Food Facts (free, barcodes) plus USDA FoodData Central (free key, called through the Vercel proxy).
- **Shop and Subscriptions rows in More:** kept with an APEX spin. Subscriptions becomes APEX plans (Free / Pro / 1:1 coaching), and Shop lists what Dio sells (coaching, programs, merch). They show placeholder content until there are real products; no payments are wired up yet.

## 6. Data model (starting point)
`User` (weight, units, goal delta, activity, level, style) · `Program` (phases → weeks → days) · `Workout` (series[] → exercises[]) · `Exercise` (name, muscles primary/secondary, equipment, video, instructions, tips) · `PrescribedSet` (type WRM/WRK/RPS, reps or AMRAP, rest, tempo) · `Session` (workoutId, start/end, loggedSets[]) · `LoggedSet` (reps, weight, unit, completedAt) · `FoodItem` / `FoodLog` (hour slot, servings, macros) · `MacroTargets` · `WeighIn` · `Medal`.

## 7. Build order
1. Tokens, fonts, primitives (Button, Card, StatTrio, Chip, Badge, SectionLabel, floating TabBar, BottomSheet, NumberPad).
2. Workout home + workout detail with seed data.
3. **Live logger** (set table, number pad, rest timer, swap/rearrange, finish). Test it on a phone.
4. Onboarding + plan-ready calorie math (maintenance from weight × activity multiplier, plus the goal delta; show the formula in "See how it's calculated").
5. Nutrition (timeline, macro views, search, then scan).
6. Dashboard + More.
7. Port the kept APEX features.

## 8. Reference files
The reference material stays outside the repo (it is another company's app, so it is not committed):
- Screenshots: `C:\Users\micha\Downloads\Photos-1-001 (36)\IMG_1815.PNG` … `IMG_1861.PNG`. Index: `apex-rebuild\reference\SCREEN-INDEX.md` in that folder.
- Video frame sheets: `apex-rebuild\reference\video-frames\vgrid_00.png` … `vgrid_09.png`, one frame every 2 s, 10 per sheet in reading order. The best source for flows and transitions.

## 9. Project plan
See [rebuild-plan.md](rebuild-plan.md).
