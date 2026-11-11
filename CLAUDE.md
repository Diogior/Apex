# APEX

A fitness coaching app with adaptive training, AI nutrition logging, physique tracking and an AI coach. It is being rebuilt as a React Native app.

- Full spec: [docs/SPEC.md](docs/SPEC.md)
- Plan: [docs/rebuild-plan.md](docs/rebuild-plan.md)

## Two apps in this repo

| Folder | What | Status |
| --- | --- | --- |
| `mobile/` | New Expo app (the rebuild) | Being built |
| `src/`, `api/` | Current web app (React 18 + Vite, Firebase), deployed to Vercel from `main` | Live. Fixes only, no new features. |
| `src/domain/` | Shared engine: calories, goals, training generator and adaptation, workout maths, rings, trends, awards, reminders | Used by both apps. Keep it plain JS with no DOM or React Native imports. |
| `src/domain/programs/` | Program generator v2: exercise catalogue, the 8 mountain-themed programs, plan generation, On Demand sessions | Phone app only (the web app still uses `training.js`). Imported in `mobile/` through `mobile/src/domain.ts` (alias `@apex/domain`). |

## Stack (mobile)

- **App:** Expo (latest SDK), TypeScript, expo-router
- **State and storage:**
  - Zustand for state.
  - `expo-sqlite` key-value store as the local cache. Not MMKV: it doesn't run in Expo Go.
- **Backend:** Firebase Auth + Firestore behind the storage interface in `mobile/src/data/`.
- **AI:** Claude calls go through the Vercel proxy `api/chat.js`, which requires a Firebase ID token.
- **UI:**
  - Hand-built components on `mobile/src/theme/tokens.ts`, no UI kit.
  - `react-native-reanimated` for motion. Sheets use our own `mobile/src/ui/Sheet.tsx`, built on Reanimated 4 and Gesture Handler 3, because the docs don't confirm a third-party sheet library runs in Expo Go.
  - `react-native-svg` for charts.
  - `expo-video`, `expo-camera`, `expo-haptics`, `expo-notifications` for media and device features.
- **Testing on device:** Expo Go on Dio's iPhone. Anything that needs a development build (Apple Health) waits until step 7.
- **Shipping:** EAS Build, which compiles in the cloud, so no Mac is needed.

## Design tokens

Dark by default; a matching light set exists for More → Appearance.

| Token | Value | Token | Value |
| --- | --- | --- | --- |
| `bg` | `#0B0B0B` | `accentPurple` | `#9838E0` |
| `surface` | `#141414` | `accentGreen` | `#00D088` |
| `surface2` | `#1E1E1E` | `accentBlue` | `#204098` |
| `border` | `#252525` | `accentYellow` | `#F8D848` |
| `textPrimary` | `#FCFCFC` | `danger` | `#E5484D` |
| `textSecondary` | `#8A8A8A` | `primaryBtnBg` / `primaryBtnText` | `#FCFCFC` / `#0B0B0B` |
| `textMuted` | `#515152` | | |

- **Type:** a geometric sans (Satoshi or General Sans from Fontshare, bundled).
  - Hero titles 32–40 pt.
  - Body 13–15 pt.
  - Section labels 11–12 pt uppercase.
- **Radius:** cards 16, buttons 12–14, chips 10.
- **Tab bar:** a floating, blurred pill inset from the edges.
- **Main CTA:** a full-width white pill with black text.
- **Stat trio:** one shared component, used everywhere.

## Branding rule: patterns, not property

The layout and flows follow a reference app (screenshots outside the repo; paths in SPEC section 8). Copy its patterns only. Never use:
- its name or logo
- any athlete's name or photos
- its program names
- its exercise videos
- its copy text

Use APEX branding and write all copy fresh. Use placeholder images, clips and programs until Dio supplies real ones. Never commit the reference screenshots.

## Build order (SPEC section 7)

1. Tokens, fonts, primitives (Button, Card, StatTrio, Chip, Badge, SectionLabel, TabBar, BottomSheet, NumberPad)
2. Workout home + workout detail with seed data
3. Live logger (set table, number pad, rest timer, swap/rearrange, finish). Phone test.
4. Onboarding + sign-in + plan-ready calorie maths (from `src/domain/engine.js`)
5. Nutrition (timeline, macro views, AI log, search, then scan)
6. Dashboard + More
7. Port the rest of the kept APEX features, then Apple Health

**One step at a time.** After each step:
1. Run the tests.
2. Dio checks it on the iPhone with Expo Go.
3. Start the next step only after a pass.

## Programs

Base Camp, The Ascent, Ridgeline, Summit (Physique) · Bedrock, Altitude (Performance) · Crux (specialization) · Final Ascent, Summit Day (Show Prep). Phases are named in the same climbing theme. Plans are deterministic, so they are regenerated from settings rather than stored.

**Training logic follows [docs/APEX_TRAINING_SPEC.md](docs/APEX_TRAINING_SPEC.md)**, the coach's spec.
- Every tunable number lives in `src/domain/programs/trainingConfig.js`; change values there, not in the logic.
- Defaults the spec leaves open are marked `// COACH DECISION:`.
- The audit of the old generator against the spec is in [docs/training-audit.md](docs/training-audit.md).

## Commands

| Command | Where | What it does |
| --- | --- | --- |
| `npm test` | repo root | Vitest: domain, API, and web tests |
| `npm run check` | repo root | Type and undefined-name check for the web app |
| `npx expo start` | `mobile/` | Dev server; scan the QR code with Expo Go |
| `npm test` / `npm run typecheck` / `npx expo lint` | `mobile/` | Mobile unit tests, types, lint (React Compiler rules). Run all three before each hand-off. |

## Conventions

- **Expo SDK 58:** check the versioned docs before using an Expo API; don't rely on memory. Routes live in `mobile/src/app/`. Animation values use `.get()`/`.set()`, not `.value`, because the React Compiler is on. Custom tab bars use `emitter` and `navigateToTab` from `expo-router/js-tabs`.

- **Existing users' data must survive.**
  - New data shapes use versioned keys.
  - Read old keys once and convert them.
- **No secrets in the app.**
  - AI calls go through `api/chat.js`.
  - Food database keys go through a Vercel function.
- **Never drop an existing APEX feature.** Where the reference app has nothing similar, give it an APEX version (SPEC section 5).
