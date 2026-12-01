# Apex — Intelligent Weight Tracking & Goal Validation

A few days ago, due to the holidays, I consumed significantly more food than usual, causing my body weight to temporarily increase by approximately 5 lbs.

My current growth-phase target in Apex is 178 lbs. When I logged my weight at 179 lbs yesterday, the dashboard indicated that I had achieved my goal. However, this does not accurately reflect my intended physique progression, as the sudden increase is likely largely attributable to water retention, glycogen replenishment, and digestive contents rather than muscle growth.

I want you to audit the existing weight-tracking algorithm and develop a more intelligent goal validation system using the following proposed thresholds.

## 1. Weight Trend Analysis

- Use a 7-day rolling average as the primary weight progress metric.
- Use a 14-day rolling average as a secondary confirmation metric.
- Require at least 5 unique daily weigh-ins within 7 days and 10 within 14 days for reliable goal validation.
- Do not declare goal completion based on an individual weigh-in.
- Encourage consistent morning weigh-ins under similar conditions.

## 2. Anomaly Detection

Flag potentially temporary weight fluctuations using the following thresholds:

| Weight fluctuation | Classification |
|---|---|
| Below 1% in 24 hours | Normal fluctuation |
| 1–2% in 24 hours | Elevated fluctuation |
| Above 2% in 24 hours | Significant anomaly |
| Above 2% within 72 hours | Potential temporary weight shift |

When a significant anomaly is detected:

- Preserve the original weight entry.
- Temporarily suspend automatic goal completion.
- Require at least 72 hours of subsequent observation and sufficient new weigh-ins.
- Evaluate whether the weight change persists or returns toward the previous trend.
- Do not automatically classify the fluctuation as water weight or muscle gain.

## 3. Goal-Specific Progression Thresholds

Establish individualized weekly progression ranges based on the user's training experience, body composition, and current goal.

| Goal | Default weekly weight change |
|---|---|
| Conservative lean bulk | +0.10–0.25% |
| Standard bulk | +0.25–0.50% |
| Conservative cut | −0.25–0.50% |
| Standard cut | −0.50–1.00% |
| Maintenance | Within ±0.25% |

Weight changes exceeding the prescribed progression rate should trigger further analysis rather than automatically being interpreted as successful progress.

## 4. Goal Completion Validation

### Bulk
- Both 7-day and 14-day rolling averages reach or exceed the target weight.
- Weekly progression is reasonably consistent with the prescribed growth rate.
- No unresolved significant weight anomalies.
- Review supporting body composition and training performance data where available.

### Cut
- Both 7-day and 14-day rolling averages reach or fall below the target weight.
- Weekly weight loss remains within the prescribed range.
- No unresolved anomalies potentially attributable to temporary dehydration.
- Review physique progression and indicators of muscle retention where available.

### Maintenance
- Maintain a 7-day average within ±1% of the target weight for 28 consecutive days.
- Weekly weight trends remain within ±0.25%.
- Require sufficient logging frequency throughout the observation period.

## 5. Body Composition Validation

Weight alone should not determine whether a physique transformation is complete.

Where available, incorporate:

- Front, side, and back physique check-ins every 14–28 days.
- Estimated body fat percentage ranges.
- Estimated lean body mass trends.
- Waist circumference measurements.
- Strength and training performance trends.
- Nutritional adherence.

Do not treat photo-based body fat estimates, lean body mass estimates, or strength improvements as definitive measurements of muscle growth.

If insufficient supporting evidence exists, classify the weight target as achieved but the physique outcome as unverified.

## 6. Dashboard Goal States

Replace the binary goal completion system with the following states:

- **In Progress:** Trending toward the target.
- **Approaching Goal:** Within 1% of target weight based on the 7-day average.
- **Target Reached — Pending Validation:** Individual weigh-in or short-term average reaches the target.
- **Weight Target Confirmed:** All sustained weight validation criteria are satisfied.
- **Physique Review Required:** Weight target confirmed, but body composition outcome remains uncertain.
- **Goal Completed:** Weight target confirmed and the intended physique outcome has been reviewed and accepted by the user.

## 7. Adaptive ETA

Calculate the projected goal completion date using the underlying 14–28-day weight trend rather than the latest weigh-in.

Recalculate projections when:

- Sustained changes in progression rate occur.
- The user changes their target weight.
- A significant weight anomaly resolves.
- New body composition data becomes available.

Display an estimated date range rather than an artificially precise completion date. If the trend is insufficient or moving away from the goal, indicate that a reliable ETA cannot currently be calculated.

## 8. Backend Implementation

Before implementation:

- Audit the existing weight-tracking and goal completion logic.
- Identify existing data structures that can support this system.
- Evaluate and refine the proposed thresholds.
- Make thresholds configurable rather than hardcoded.
- Account for missing entries, retroactive edits, timezone differences, and phase transitions.
- Develop unit tests covering holiday weight spikes, refeeds, dehydration, plateaus, and genuine sustained progression.

All dashboard metrics, notifications, progress percentages, and ETAs should reference the same centralized goal validation engine.

**Core objective:** Apex must distinguish between reaching a number on the scale and achieving the intended physique outcome. The system should prioritize sustained physiological progression over temporary numerical changes.

**Validation note:** The anomaly thresholds, observation periods, and minimum logging requirements are proposed engineering defaults, not clinically validated thresholds. Evaluate and calibrate them before implementation. Verify the proposed progression rates against relevant research and individual user needs.

---

## Implementation (2026-12-01, approved by Dio)

**Audit.** The old `goalView` set "reached" from the single latest weigh-in within 1 lb of the target (`reachedWithin`). Progress, "Now" and body fat also used that weigh-in. The ETA was the remaining weight divided by the *planned* pace. A spike at the end of the 14-day trend line read as "too fast" and could cut calories by up to 250 a day.

**Engine.** `src/domain/plan/goalCheck.js`, with every threshold in `planConfig.js` under `check`. It is the only source for:
- the goal card, goal tile and progress %
- the ETA
- the calorie nudge and body fat
- the AI coach and weekly report

Everything is recomputed from the logs, so late and edited weigh-ins and target changes need no special handling. Raw entries are never changed.

Decisions and refinements:
- **Calories and paces unchanged.** The % ranges only judge the trend. Each goal is judged by one range:
  - bulk and perform: lean bulk
  - cut and contest: standard cut
  - maintain and lifestyle: maintenance
  - recomp: maintenance (its weight only has to stay about level)
- **Trend weight** is the 7-day average of settled weigh-ins, kept apart from the recorded weight. One weigh-in a day counts: the earliest.
- **How a jump is measured.** A jump is measured against the average of the 7 days before it, not against yesterday. The elevated days of the climb within 72 hours (same direction, ≥ 1%) belong to the jump.
- **How a jump settles.** It is watched for at least 72 hours and 3 more weigh-ins. It **returned** when the last 2 average within 1% of the earlier average; those weigh-ins stay out of the trend. Still away after 7 days, it is a **sustained weight change**, never labelled muscle, fat or water.
- **While a jump is watched:**
  - it is excluded from the trend, progress, ETA and the coach's numbers
  - the calorie nudge is held at 0
  - confidence is low
  - confirmation is blocked
- **Confirming the weight target.** Both averages must reach it. You need ≥ 5 of the last 7 days and ≥ 10 of 14 with a weigh-in, and no jump being watched. The 14-day rate must not exceed 1.5× the range's outer edge.
- **After confirmation:**
  - a new physique scan taken after the confirmation date → **Physique review**
  - your Accept → **Completed**
  - the review is stored as `accepted` on `apex_goal_v2` (an optional field, so older docs still work)
- **Maintenance.** 28 days in a row with the 7-day average within ±1%, at least 4 weigh-ins in each week, and the 14-day rate within ±0.25%.
- **Recomp.** Judged by physique scans and strength, not the scale:
  - **Scans:** the scan nearest the goal's start against the latest, at least 14 days apart. A change under 1 point of body fat or 1.5 lb of lean mass counts as noise.
  - **Strength:** the median change in best e1RM per lift, from the goal's first 28 days to the last 28, once the goal is 6 weeks old.
  - **Verdict:** improving, likely improving, unclear, not improving, or not enough data.
- **Confidence** is the weakest of three factors: weigh-in days in the last 14, the longest gap between weigh-ins, and how far readings scatter around the trend line. Weigh-in times that vary a lot add a tip to weigh in at the same time each morning.
- **ETA.** A date range from the 14- and 28-day trends of settled weigh-ins. With only one usable trend, the range is ±25% around it. There is no ETA when the trend is too short, flat, moving away, or more than 2 years out.
- **Tests.** `goalCheck.test.js` covers:
  - a holiday spike, a refeed, dehydration on a cut, and a plateau
  - genuine progress that holds, and a sustained change
  - sparse logging, gaps and edits
  - a target change and a phase change
  - maintenance, recomp, confidence and the ETA
