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
