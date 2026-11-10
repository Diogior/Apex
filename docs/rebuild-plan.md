# APEX rebuild: project plan

Companion to [SPEC.md](SPEC.md). Proposed November 2026; waiting for Dio's sign-off before any app code is written.

## 1. New app alongside the current one, in the same repo

The Expo app lives in a new `mobile/` folder. The current web app (`src/`, deployed to Vercel from `main`) keeps running untouched until the new app has replaced it.

**Why not convert in place:**
- A React Native app can't reuse any of the web screens (no HTML, no CSS), so converting in place means deleting the working app first and having nothing usable for weeks.
- Side by side, Dio and any clients keep logging on the web while each new screen is tested on the phone.
- The engine code is shared rather than copied, so a fix lands in both apps.

## 2. Folder structure

```
apex-local/
  api/                  Vercel functions (unchanged; the phone app calls them too)
  src/                  current web app (frozen except for fixes)
    domain/             shared engine: plain JS, already unit-tested; imported by both apps
  mobile/               new Expo app
    src/app/            expo-router routes (SDK 58 keeps routes under src/)
      (onboarding)/     weight, height-age-sex, goal, activity, difficulty, style, path, recommended, plan-ready
      (tabs)/
        _layout.tsx     floating pill tab bar
        workout/        index, programs, program/[id], workout/[id], session, exercises, builder, logs
        nutrition/      index (timeline), log (Search · Scan · AI log · Saved · Created · Recipes)
        dashboard/      index, bodyweight, weigh-ins, medals, physique
        more/           index, profile, notifications, coach, tools/rebound, support
    src/
      theme/            tokens.ts, typography.ts, fonts
      ui/               Button, Card, StatTrio, Chip, Badge, SectionLabel, TabBar, Sheet, NumberPad, …
      features/         per-feature hooks and components (logger, nutrition, dashboard…)
      data/             storage interface, local cache, Firestore sync, seed programs
      state/            Zustand stores
      lib/              apiChat (Vercel proxy client), firebase, food databases
    assets/             fonts, placeholder images and clips
  docs/                 SPEC.md, this plan
```

Metro is set to watch `../src/domain`, and an `@apex/domain` alias points there. The domain files stay JavaScript with JSDoc for now and get converted to TypeScript as they're touched. One small change is needed first: `calcProtocol` reads web theme colours, so those move out of the engine and into the screen.

## 3. Data

- **Accounts and sync:** Keep Firebase Auth and Firestore. The Firebase JS SDK runs in Expo Go, so existing accounts sign in on the phone.
- **Local cache:** `expo-sqlite`'s key-value store. The spec suggests MMKV, but MMKV doesn't run in Expo Go, and testing in Expo Go is the plan.
- **Swappable backend:** `mobile/src/data/` exposes one storage interface: get, set, list, subscribe. The Firestore adapter sits behind it, and Supabase can replace it later without touching screens.
- **Data model:** The spec's model (series, WRM/WRK/RPS set types, tempo, hourly food slots) is richer than today's. New records use versioned keys (`_v2`), and the phone app reads the existing v1 records once and converts them. The web app won't see v2 data, which is fine once the phone app takes over.

## 4. Porting the four named APEX features

| Feature | How it ports |
| --- | --- |
| **Adaptive programming** | `generateProgram` and `runAdaptation` run unchanged. A thin adapter turns their output into the spec's `Program → Workout → series → PrescribedSet` shape. Day-level set changes show on workout detail ("+1 set: volume up, effort manageable"). The logger's finish sheet collects the effort rating the engine needs. |
| **AI nutrition logging** | The same Claude prompts and the same `/api/chat` proxy, called with the Firebase token. A new "AI log" tab takes a typed description or a photo (`expo-image-picker`), and the result is saved as a normal food log in the chosen hour slot. |
| **Rebound calculator** | `calcProtocol` is reused as-is, on a restyled screen under More → Tools. It's suggested first to Show Prep users. |
| **Coach** | The chat screen is rebuilt with the same prompts, context and quick prompts. It's reachable from More and from "Train with coach" on the Workout home menu. |

## 5. Native features and shipping

| Need | Package | Works in Expo Go? |
| --- | --- | --- |
| Haptics | `expo-haptics` | Yes |
| Local reminders | `expo-notifications` | Yes |
| Barcode scan | `expo-camera` | Yes |
| Sheets and gestures | Our own sheet on `react-native-reanimated` + `react-native-gesture-handler` | Yes |
| Exercise clips | `expo-video` | Yes |
| Apple Health | `@kingstinct/react-native-healthkit` | No: needs a development build (step 7) |

- **App Store builds:** EAS Build compiles the iOS app in Expo's cloud and submits it to App Store Connect, so no Mac is needed. That replaces the Codemagic / GitHub Actions question from the Capacitor plan.
- **Capacitor branch:** `phase-5/native` is superseded. Keep it unmerged for reference.

## 6. Build order and testing

Follow SPEC section 7, with two additions:
- **Step 4 (onboarding) also adds sign-in**, so test data from then on goes to a real account.
- **Step 5 (nutrition) brings the AI log tab forward.** It's APEX's main nutrition feature and slots into the same screen.

After each step:
1. Dio runs `npx expo start` in `mobile/` and scans the QR code with Expo Go on the iPhone.
2. Dio reports back.
3. The next step starts only after a pass.

Unit tests for any new logic (`vitest`, as now) run before each hand-off.

## 7. Decisions made
- **Nothing is dropped.** Every APEX feature without a reference-app equivalent keeps an APEX version (see SPEC section 5).
- **Goals and levels:** the goal slider has six stops, including Lifestyle; difficulty has four levels, including Competitor.
- **Rings:** Train / Fuel / Track sit at the top of the Dashboard.
- **Themes:** Dark is the default, with Light and System as options.

Still open: whether the web app stays live during the rebuild. The plan assumes yes.
