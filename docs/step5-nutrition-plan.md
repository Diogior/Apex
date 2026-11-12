# Step 5: Nutrition — build plan

Status: approved 2026-11-11 with Dio's answers folded in. Planned on Opus; built on Sonnet.

Sources: SPEC §4.4 and §5.3, rebuild-plan §4 and §6, the web app's `NutritionScreen` and `MealLogModal` in `src/App.jsx`.

## Goal

Replace the Nutrition tab placeholder with:
- the day timeline
- the three macro views
- a food-logging screen with six tabs: AI log, Search, Scan, Saved, Created, Recipes

The AI log keeps the web app's prompts and the `/api/chat` proxy, so the meal estimates match the web app's.

## Built in three parts, each tested on the phone

Each part ends with the usual hand-off:
1. Run the tests, typecheck and lint.
2. Dio tests it in Expo Go.
3. Commit after a pass.

### 5a: Timeline, macro views, AI log, quick add (the core)

**Shared domain: `src/domain/nutrition/`** (plain JS, with tests):
- `targets.js`: wraps `computeUserState` and `computeNutritionTargets`.
  - Works out train-day and rest-day targets.
  - It's a train day if the plan has a workout that date, or a session was logged that date.
  - Applies `calAdjustment` from `apex_protocol_v1`.
  - The contest rebound protocol (`apex_rebound_v3`) overrides everything else, the same as `getTargets` on the web.
- `totals.js`: sums a day's entries, works out remaining and percent, and groups entries by hour.
- `parse.js`: ports `FOOD_DB_LOCAL`, `toGrams`, `lookupFood` and `parseLocalFallback`, so the AI log still works offline.
- `prompts.js`: the `AI_PROMPT` and `PHOTO_PROMPT` text, plus `parseAIJson`, a safe JSON extractor that guards `items` and `totals`.
- `feedback.js`: ports `generateNutritionFeedback`, the post-log nudges.
- `migrate.js`: converts v1 logs to v2 (see Data).
- The web app keeps its own copies for now; it gets fixes only.

**Phone app:**
- `mobile/src/data/apiChat.ts`:
  - Posts to `${EXPO_PUBLIC_API_BASE}/api/chat` with the Firebase ID token.
  - `EXPO_PUBLIC_API_BASE` is the production Vercel URL, set in `mobile/.env`.
- `mobile/src/state/nutrition.ts`: a Zustand store on the kv cache, holding entries by date, the macro view, meal times and the hidden-slot toggle.
- **Nutrition tab** (`(tabs)/nutrition/index.tsx`):
  - Header with a date pill and a week strip (Mon–Sun).
  - **Macro bar**, with the view picked in a "Choose macro view" sheet:
    - Compact: one line of kcal / P / C / F, each as eaten / goal.
    - Detailed: a react-native-svg semicircle showing Eaten · Left · Goal, plus three macro bars.
    - Protein-focused: large calories-left and protein-left numbers with percent rings.
  - A train/rest day chip whenever the targets differ between the two.
  - **Hourly timeline**, 12 AM to 11 PM:
    - Each hour has a + button and shows its entries (name, kcal, P/C/F).
    - Tap an entry to edit servings or delete it. Delete has an undo toast.
  - **"Meal times" sheet**: a dual slider for the visible range and a "Hide empty timeslots" toggle.
  - **Bottom chip row:** Search, AI log, Scan, Quick Cals, Copy Foods, Meal Times, Macro View.
    - AI log takes the place of the reference app's "Easy Track" chip.
    - Scan shows "coming soon" until 5c.
- **Log screen** (`app/food/log.tsx`, a modal route):
  - Receives the hour slot.
  - Shows the tab bar AI log · Search · Scan · Saved · Created · Recipes. Only AI log is live in 5a.
- **AI log tab:**
  - Meal-name chips (Breakfast, Lunch, Dinner, Snack).
  - Text box, or a photo from `expo-image-picker` (camera or library, base64).
  - The photo is resized to 1280 px before sending, with `expo-image-manipulator`. Check its v58 docs first.
  - Review screen: the item list with editable grams, the totals, a confidence badge and the notes. Save puts it in the slot.
  - Text uses Haiku, photo uses Sonnet, the same models as the web app. Both are already on the proxy's allowlist.
  - If the AI call fails, text falls back to the local parser. A photo shows "try again or describe it".
- **Quick Cals sheet:**
  - Enter kcal and, optionally, P/C/F on the NumberPad.
  - Plus the web app's quick-portion list (palm protein, scoop whey…) as one-tap adds.
- **Copy Foods sheet:** copy one slot, or a whole day, from a picked date into today.
- **Post-log nudge:** after a save, a toast shows the top feedback message ("Protein 60 g below target…").

### 5b: Food search and the food library

- **New Vercel function `api/food.js`:**
  - Requires a Firebase token and is rate-limited, the same as `chat.js`.
  - `GET ?q=` searches USDA FoodData Central (needs the `FDC_API_KEY` env var) and Open Food Facts together, then merges and normalises the results to `{id, name, brand, servingG, servingLabel, per100: {kcal,p,c,f}, source}`.
  - `GET ?barcode=` looks the product up on Open Food Facts (used in 5c).
  - Includes tests, like `chat.test.js`.
- **Search tab:**
  - Debounced search showing name, brand, kcal and macros, with a + button.
  - A food detail sheet: servings and size on the NumberPad, and the macros update live.
  - Recent foods show while the search box is empty.
- **Saved, Created and Recipes tabs**, from a new store `apex_foods_v1`:
  - Saved has Foods / Meals sub-tabs. You can save any logged entry or slot as a meal.
  - Created foods are your own foods with macros per serving.
  - A recipe is ingredients plus a number of servings; logging one logs a share.
  - Empty states have an icon, title, text and a CTA ("Create food", "Create recipe").

### 5c: Scan, and planned meals

- **Scan tab:**
  - Barcode mode: `expo-camera` `CameraView` with `barcodeScannerSettings` set to ean13, ean8, upc_a and upc_e, which works in Expo Go. A scan looks the code up through `api/food.js` and opens the food detail sheet.
  - Label mode: a still photo (`takePictureAsync` with `base64`) goes to Sonnet with a new nutrition-label prompt. The result opens prefilled as a created food that you confirm.
  - Not found: offers "Create food" with the barcode filled in.
- **Plan view** (SPEC §5.3, "Track vs Meal Plan"): a toggle in the macro-view sheet. The day's planned meals show as faded entries in their hour slots; tap one to log it as eaten, or swap it. It reads the plan made in 5d.

### 5d: Real meal planner (added 2026-11-11)

Dio chose a real planner over the web app's five fixed meals. **Design it on Opus before building** (head-chef work): it needs decisions the spec doesn't make. Open design questions:
- Inputs: meals per day, meal times, diet preferences and foods to avoid, budget of effort (simple repeat meals vs variety).
- Method: deterministic builder from the user's saved and recent foods and a small seed library of staple foods, hitting the day's targets within a tolerance. AI only for suggestions and swaps, never for the maths.
- Train and rest day plans, with more carbs around the session.
- Swap, regenerate, lock a meal, and "log all as eaten".
- A shopping list is out of scope.

The design goes in `docs/step5d-meal-planner.md` and Dio approves it before Sonnet builds it.

## Data

**`apex_nutrition_v2`**, kept per month in Firestore:
- Each month is one doc: `users/{uid}/storage/apex_nutrition_v2_YYYY-MM` = `{ value: JSON }`.
- Per-month docs keep each one far below Firestore's 1 MB document limit. A single v1-style doc would reach it within about a year.
- The web app's sign-in pulls every storage doc. These are harmless for it.

An entry looks like this:

```js
{ id, date: 'YYYY-MM-DD', hour: 0-23, name, meal?: 'Breakfast'|…,
  source: 'ai'|'photo'|'search'|'barcode'|'label'|'quick'|'created'|'recipe'|'copy'|'v1',
  servings, per: { kcal, p, c, f },        // per serving
  items?: [{ food, qty_g, kcal, p, c, f }], // AI breakdown
  confidence?, notes?, rawInput?, foodRef?: { source, id }, ts }
```

**Library:** `apex_foods_v1` (one doc) holds `{ saved: [], meals: [], created: [], recipes: [], recent: [] }`.

**Reading v1, once:**
- On first load, `apex_nutrition_v1.logs` is converted.
- The v1 `date` field is "Nov 11" with no year, so the real date and the hour slot come from `ts` instead.
- `customTargets` from v1 is kept as a manual override.

**Web app and coach roster:** Dio decided (2026-11-11) not to mirror phone logs into `apex_nutrition_v1`. Food logged on the phone is not visible to the web app or the coach roster until cut-over. The phone only reads v1 once, to convert it.

**Sync:** the same pattern as `profileSync.ts`:
- Pull the current and previous month on sign-in.
- Push the changed month after a debounce.
- Local-first: logging works offline and pushes later.

## Tests

- **Domain (Vitest, root):** targets (train/rest, adjustment, rebound override), totals and grouping, the local parser, the AI JSON extractor, v1→v2 conversion including the missing year and dates around New Year, feedback messages.
- **API:** `api/food.js` normalisation of FDC and Open Food Facts results, auth and rate limit, a barcode not found.
- **Phone:** store actions (add, edit, delete, copy, undo), month bucketing, the v1 mirror shape.
- **Headless browser check** of the tab, the sheets and the log flow, with the AI call mocked.

## New packages (Expo Go compatible; install with `npx expo install`)

- `expo-image-picker`
- `expo-image-manipulator` (5a)
- `expo-camera` (5c)

## Decisions for Dio

1. **Mirror phone logs into v1:** decided no.
2. **USDA key:** Dio has a key. It goes into Vercel as `FDC_API_KEY` (never into the repo or chat) before 5b.
3. **API base URL:** Dio finds it in the Vercel dashboard (project → Domains) and sets `EXPO_PUBLIC_API_BASE` in `mobile/.env`. Needed from 5a. The new `api/food.js` must also be deployed before 5b works.
4. **Train/rest-day targets:** automatic from the program schedule, with a manual override chip. Decided yes.
5. **Plan view:** a real meal planner (5d), designed on Opus first.

## Model routing

| Work | Model |
| --- | --- |
| This plan, label-scan prompt design, any sync or migration bugs | Opus (head chef) |
| Designing 5d, the meal planner | Opus (head chef) |
| Building 5a, 5b, 5c, 5d from approved plans | Sonnet (sous chef) |
| Porting the food table and quick portions, copy text, running checks, commits | Haiku (line cook) or Haiku subagents |
