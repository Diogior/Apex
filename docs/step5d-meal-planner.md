# Step 5d: Meal planner — design

Status: **approved by Dio 2026-11-12**, all six decisions as recommended. Designed on Opus; built on Sonnet. **5d-1 (the engine and the planner screen) is built and committed; 5d-2 (the Plan view on the timeline) is built.** Changes made while building are marked *Built:* below.

Sources: [step5-nutrition-plan.md](step5-nutrition-plan.md) (5d and Plan view), SPEC §5.3 ("Track vs Meal Plan"), the web app's static `PLAN_MEALS` in `src/App.jsx`, `src/domain/nutrition/` (targets, foods, library), `mobile/src/features/nutrition/useDay.ts`.

## In short

- You set the planner up once: how many meals, when, your usual training time, and what you don't eat.
- APEX builds a **train-day plan** and a **rest-day plan** from ordinary staple foods and your own saved foods. Portions are worked out so each day lands on your calorie and macro targets. On train days more of the carbs sit around your session.
- Planned meals show as faded cards in their hour on the Nutrition timeline. Tap one to log it as eaten, as is or with changes. You can also swap a food, re-roll the meal, or lock it.
- When your targets change (weekly adjustment, new weight), the plan keeps the same foods and resizes the portions. You learn one plan rather than getting a new one every week.
- All the maths is plain code, so the same settings give the same plan every time. No AI is used in 5d.

## Why two day plans, not a calendar

- **The app can't tell which future days are training days.** The program moves forward when you finish a session, not by date, so only today's train or rest status is known. `useDay` already treats other days as train days unless you change the chip.
- **A calendar would need regenerating whenever the schedule slips.** Two day plans avoid that.
- **Variety without the noise.** You can ask for **two rotating versions** (A and B) of each day plan. The version comes from the date: days since 1970, A on even and B on odd.
- **Each day uses the plan for its type.** That's today's train or rest type, or the chip you set on another day.

## Settings (`apex_mealplan_v1.settings`)

A setup sheet the first time, then editable from the planner screen.

| Setting | Options | Default |
| --- | --- | --- |
| Meals per day | 3 to 6 | 4 |
| Meal times | one hour per meal (0–23), strictly increasing | 3: 8, 13, 19 · 4: 8, 12, 16, 20 · 5: 7, 10, 13, 16, 20 · 6: 7, 10, 13, 16, 19, 21 |
| Usual training time | an hour, or "It varies" | It varies |
| Diet | Everything · Pescatarian · Vegetarian · Vegan | Everything |
| Leave out | dairy, eggs, gluten, nuts, fish, shellfish, soy (any combination) | none |
| Variety | Same every day · Two rotating days | Same every day |
| Use my foods | include Saved and Created foods in plans | on |

If the training time is "It varies", train days still get their higher targets but no pre- or post-workout shaping.

## How a day is built

All of this lives in `src/domain/nutrition/planner/` (plain JS, tested). The coach's numbers go in `planConfig.js`, with `// COACH DECISION:` on every default the spec leaves open, the same as `trainingConfig.js`.

### 1. Meal roles

Each meal gets one role from its hour:
- **Breakfast:** the first meal.
- **Pre-workout:** on a train day with a set time, the last meal 1–3 hours before training.
- **Post-workout:** the first meal 0–2 hours after training.
- **Snack:** with 5–6 meals, the smallest gaps become snacks, at most two.
- **Main:** everything else.

### 2. Split the day's targets across meals

- The day's targets come from `targetFor(dayTargets(...), isTrainDay)`, the same numbers the macro bar shows.
- Each macro is shared by weight. These defaults are COACH DECISIONS:

| Role | Protein | Carbs (train, time set) | Carbs (rest, or time varies) | Fat |
| --- | --- | --- | --- | --- |
| Breakfast | 1.0 | 1.0 | 1.0 | 1.0 |
| Main | 1.0 | 1.0 | 1.0 | 1.0 |
| Pre-workout | 1.0 | 1.3 | — | 0.4 |
| Post-workout | 1.0 | 1.6 | — | 0.4 |
| Snack | 0.6 | 0.6 | 0.6 | 0.8 |

- Protein never goes below 25 g per main meal or 15 g per snack when the day allows it (COACH DECISION).

### 3. Pick foods (deterministic)

- **Meal shapes:**
  - Breakfast: protein + carb + fruit, with a fat if needed.
  - Main: protein + carb + vegetable + fat.
  - Pre- and post-workout: protein + carb, with no added fat.
  - Snack: protein + carb or fat.
- **Where foods come from:** the staple library (below), plus your Saved and Created foods when "Use my foods" is on.
  - Your foods are sorted into a role by where most of their calories come from: protein if at least 40% of calories come from protein, otherwise carbs or fat, whichever is larger.
  - Recipes stay out of the automatic builder but can be swapped in by hand.
- **Filters:** your diet and Leave-out tags, plus where a food fits. Oats suit breakfast, not dinner.
- **Choosing:** a stable hash of (plan seed, day type, version, meal number, food role) picks from the allowed list. The same protein never appears twice in a day when there's another choice.

- **Built: meal shapes (templates), after the first phone test.** The first version picked each food independently from its category, so a breakfast could be a protein bar, bread, a banana and cheese. Now each meal gets a recognisable shape from `planner/templates.js` (oats bowl, eggs and toast, yogurt bowl, porridge, egg hash and tofu toast for breakfast; plate, wrap, pasta, grain bowl, lentil plate and omelette for mains; yogurt and fruit, shake and fruit, rice cakes and protein oats for snacks; chicken and rice, shake and carbs, yogurt and carbs around training). Each shape lists the foods that belong in each slot, so foods in a meal always go together.
  - A shape is picked by hash from those that can reach the meal's carb and protein share (a wrap tops out near 50 g of carbs, so it isn't used for a big meal), and a different shape is preferred for each meal in the day.
  - A "main" meal before 11 AM uses breakfast shapes.
  - Big meals can have a **second protein food** (45 g or more of protein) or a **second carb food** (100 g or more of carbs), taken from the same shape.
  - A meal never repeats a food.
  - **Portion limits** are what one person eats at a sitting: 4 slices of bread, 2 wraps, 6 eggs, 2 scoops of whey, 100 g dry cream of rice. Per-meal ceilings on protein and carbs (`proteinCap`, `carbCap`) send any excess to the other meals.
  - **Your own foods:** only your protein foods are used in automatic plans. Your carb and fat foods (a protein bar, a spread) are offered first in swaps, never dropped into a meal on their own. Swap lists rank foods that fit the meal's shape first.

### 4. Size the portions

- **Order:** the protein food is sized for the meal's protein, then the carb food for carbs, then the fat food for fat.
- **Overlap:** a few passes, because foods overlap (rice has some protein, salmon has fat).
- **Built: a second carb food.** A meal with 100 g or more of carbs gets two carb foods (60% / 40%), so 3-meal days with high carb targets still land. Pre- and post-workout meals get a fat food only when their fat share is 12 g or more; otherwise their share goes to the other meals.
- **Built: picks that can reach the budget.** A food is passed over when it can't deliver at least 80% of the meal's share of its macro (checked on a share rounded to 25 g, so a small target change keeps the same foods), and a protein food that would bring more fat than the meal has room for (tofu in a low-fat meal) is passed over too.
- **Rounding:** portions round to each food's step (10 g chicken, 5 g oats, 1 egg, half a scoop of whey) within its minimum and maximum.
- **Vegetables:** a fixed portion (100 g by default).
- **Day check** against these tolerances (COACH DECISION):
  - kcal: within ±5% or 75 kcal, whichever is larger.
  - Protein: within ±5% and never more than 5 g short.
  - Carbs and fat: within ±10%, with a 5 g allowance for small targets.
- **Correction (built):** the unlocked meals are nudged toward the day's targets, then a fine-tune takes the single one-step change that helps most until none does (calories count in this, since fibre-rich foods carry fewer calories than their macros suggest). If a macro is still over, the foods the builder added that are already at their smallest portion are dropped, worst first, and the day is tuned again. Foods you chose are never dropped.
- **If it still misses**, for example a vegan plan at a very high protein target, the planner shows: "This plan is 18 g short on protein. Add a protein food you like to Saved foods, or lock fewer meals."

### Staple library (`planner/staples.js`)

- Each staple has: id, name, nutrition per 100 g (USDA), role, where it fits (breakfast, main, snack), diet tags, minimum/maximum/step in grams, and an optional piece weight and label (for example "egg", 50 g).
- It starts from the 5a `FOOD_DB_LOCAL` values and adds vegetables, which the AI-log table doesn't have.
- Roughly 40 foods:

| Role | Foods |
| --- | --- |
| Protein | chicken breast, turkey breast, 90/10 ground beef, sirloin, pork loin, salmon, tuna, white fish, shrimp, eggs, egg whites, Greek yogurt (non-fat), cottage cheese, whey, pea protein, tofu, tempeh, seitan |
| Carb | white rice, brown rice, potato, sweet potato, pasta, whole-wheat bread, oats, cream of rice, wraps, quinoa, rice cakes, lentils (lentils are carb-heavy, so they count as a carb) |
| Fruit | banana, berries, apple, orange |
| Vegetable | broccoli, green beans, spinach, asparagus, mixed vegetables, salad |
| Fat | olive oil, avocado, almonds, peanut butter, cheese |

Names are generic. Nothing is copied from the reference app.

## What you can change

Edits are stored and the rest is regenerated, so the saved plan stays tiny. Each meal is in one of four states:

| State | What's kept | What's recalculated |
| --- | --- | --- |
| Automatic | nothing | foods and portions |
| Foods chosen (after a swap or "Edit meal") | the food list | portions |
| Locked | foods and portions | nothing; the other meals make up the difference |
| Re-rolled | a per-meal seed bump | foods and portions |

The actions:
- **Swap a food:** a sheet lists foods of the same role that your diet and Leave-out tags allow. They're sorted by how close they come to the current food's macros at the solved portion, with your Saved and Created foods first. Picking one makes the meal "Foods chosen".
- **Re-roll meal:** bumps that meal's seed.
- **New plan:** bumps the day plan's seed. Locked meals stay.
- **Lock / Unlock:** keeps or releases the exact portions.
- **When targets change:** automatic and foods-chosen meals resize, locked meals don't, and the day is checked again against the tolerances.

## Built in 5d-2 (what differs from the screens below)

- **Plan chip.** One tap shows or hides the plan on the timeline (the setting stays on this phone). With no plan yet it opens setup, and finishing setup turns the plan on. There is no long-press: the planner opens from the plan line, from the planned meal sheet ("Open planner"), and from the planner's own Settings.
- **Planned cards** show for today and future days, using the same day type and goals as the macro bar. Past days show no plan.
- **Plan line** under the macro bar: "Plan 2,865 kcal · P 182 · C 378 · F 73", then "4 meals left" (or "All meals logged"), with a **Log all** button that asks first.
- **Planned meal sheet:** Eaten as planned, Log with changes (grams per food on the number pad, macros update live), a swap button on each food, Re-roll, Lock/Unlock, Open planner. Swapping closes the sheet, shows the swap list, then brings the sheet back.
- **A logged planned meal** is one entry (`source: 'plan'`, foods kept in `items`, `planRef: { date, mealIndex }`). Deleting it brings the planned meal back. Copying a day's food to another day doesn't carry the planned status along.

## Screens

### Nutrition tab: the Plan view

- **Turning it on:** a **Plan** chip in the bottom chip row turns the plan on or off. The setting is saved as `showPlan`.
  - The 5a plan put this toggle inside the macro-view sheet. A chip is one tap and you can see whether it's on, so I recommend the chip.
  - If no plan exists yet, the chip opens the planner setup.
- **Planned meal cards:** each planned meal shows as a faded card in its hour: dashed border, lower contrast, the "Planned" label, the meal role, kcal and P/C/F, and the foods with grams.
- **Once you log a planned meal**, its card disappears. The logged entry carries `planRef: { date, mealIndex }`, which is how the timeline knows.
- **Plan line:** under the macro bar, a muted line reads "Plan 2,450 kcal · P 190 · C 260 · F 70 — 3 meals left", so you can see where the day is heading.
- **Planned meal sheet** (tap a card):
  - **Eaten as planned:** logs one entry.
  - **Log with changes:** the same rows with grams you can edit on the number pad.
  - **Swap** on each food.
  - **Re-roll meal**, **Lock**.
- **Log all as eaten:** in the day's menu, it logs every planned meal still left and asks first.
- **Logged entries:**
  - Each planned meal logs as **one entry**, the same as an AI-log meal, with `source: 'plan'`.
  - The name is the foods joined, for example "Chicken breast, white rice, broccoli", capped at 40 characters.
  - It has `items[]` with grams and macros per food, and `planRef`.
  - This keeps the timeline tidy and matches how AI-log meals look.

### Planner screen (`app/food/plan.tsx`, modal)

Opened from the Plan chip's long-press, the planned meal sheet ("Open planner") and More → Nutrition later.

- **The first time:** the setup sheet, one question per card, then "Build my plan".
- **After that:**
  - **Switches:** Train day / Rest day, plus A / B when rotating.
  - **Day summary:** planned kcal and P/C/F against the targets, with a green tick when inside the tolerances and a yellow note with the reason when not.
  - **Meal list:** each meal with its role, time and foods, with the same actions as the sheet.
  - **Buttons:** "New plan" and "Settings".

## Data

**`apex_mealplan_v1`** is one Firestore doc, `users/{uid}/storage/apex_mealplan_v1` = `{ value: JSON }`:

```js
{
  v: 1,
  settings: { meals, hours: [8,12,16,20], trainHour: 17 | null, diet, avoid: [], rotate: false, useMyFoods: true },
  seeds: { train: { A: 0, B: 0 }, rest: { A: 0, B: 0 } },
  meals: {                                      // only edited meals are stored
    // Built: foods and grams are kept by slot (protein, carb, carb2, fruit, veg, fat), not by position.
    'train.A.2': { state: 'chosen', foods: { protein: 'salmon', carb: 'sweet-potato', veg: 'broccoli' }, seed: 0 },
    'rest.A.0':  { state: 'locked', foods: { protein: 'whey', carb: 'oats', fruit: 'berries' }, grams: { protein: 32, carb: 80, fruit: 100 } },
  },
  updatedAt,
}
```

- **Your own foods** are referenced as `lib:<id>`. If one has been deleted, the meal falls back to automatic.
- **Sync** works like `foodsSync.ts`: pull on sign-in, push after a short pause, and the newest `updatedAt` wins for the whole doc. It's one small doc that only you edit, so merging field by field isn't worth it.
- **The web app** keeps its static plan and is unaffected.
- **Old data:** there's nothing to convert, because the web app never stored a plan.

## Tests

Domain tests run in Vitest at the repo root:
- **Same plan every time:** the same settings, targets and seeds give the same plan.
- **Hitting targets across a grid:** each diet × 3–6 meals × train/rest × timed/varies × kcal 1,600–4,000. Every day must land within tolerance, except the known case it can't solve (vegan with very high protein), which must report the shortfall instead.
- **Diet rules:** no meat in a vegetarian plan, no animal foods in a vegan one, no Leave-out tag anywhere, and no repeated protein in a day when there's a choice.
- **Carb timing:** on a timed train day, the pre- and post-workout meals hold more of the carbs than a main meal and less of the fat.
- **Locked meals:** they keep their grams and the other meals make up the difference.
- **Swaps:** the alternatives are the same role and allowed by the diet.
- **Resizing:** when the targets change, foods stay the same and portions move.
- **Your foods:** they're sorted into the right role, and a deleted one falls back cleanly.

On the phone: store actions and sync merge. Then a headless-browser run of the setup → plan → log-as-eaten flow.

## Build in two parts, each tested on the phone

1. **5d-1: the engine and the planner screen.** The domain planner, staples, config and tests; the store, sync and the planner screen with setup, switches and meal actions.
2. **5d-2: the Plan view.** The Plan chip, faded cards, planned meal sheet, logging (as is, with changes, all), the plan line and `planRef`.

## Decisions for Dio

1. **Two day plans (train/rest, optionally A/B) instead of a 7-day calendar.** Recommended, for the reasons above.
2. **No AI in 5d.** Swaps and re-rolls are plain code, free and instant. An "Ask for a meal idea" button that uses the AI can come later if you want it.
3. **The Plan chip in the bottom row** instead of a toggle inside the macro-view sheet.
4. **A logged plan meal is one entry with its breakdown**, not one entry per food.
5. **Coach numbers:** the per-meal weights, the 25 g / 15 g protein floors and the tolerances above are my defaults, marked COACH DECISION in `planConfig.js`. Change any now or later.
6. **Out of scope:** a shopping list, meal-prep batching, and calendars for future days.

## Model routing

| Work | Model |
| --- | --- |
| This design, and any change to the solver's approach | Opus |
| Building 5d-1 and 5d-2 from this doc | Sonnet |
| Staple nutrition values from USDA, copy text, running checks, commits | Haiku |
