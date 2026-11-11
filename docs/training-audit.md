# Training logic audit against APEX_TRAINING_SPEC v1.0

Date: 2026-11-10. Scope: the phone app's program generator (`src/domain/programs/`) and the logger maths (`mobile/src/features/session/logic.ts`). The web app still runs `src/domain/training.js` and is out of scope; it gets fixes only.

Each item lists where the current code contradicts the spec.

## Warm-ups (§4)
1. **The known bug.** Warm-up count is fixed by role, not by load: the main lift always gets 4 sets, the first compound of the day gets 3 (advanced) or 2. Spec: the count scales with working load ÷ e1RM. Isolations get 0–1, moderate compounds 1–2, and only near-max top sets get 4. (`prescribe`, `WARMUPS`)
2. Only the first loaded exercise of a day gets warm-ups. Spec: every exercise gets its own ramp, which depends on whether its muscles are already warm.
3. The ramp tables differ from the spec's (for example, 4 sets of 40/60/75/85% × 10/6/4/2 instead of 40/60/75/90% × 5/3/2/1).
4. There is no session-level general warm-up (cardio and mobility checklist item).
5. There are no feeder sets.

## Data model (§2, §10)
6. Muscles are coarse: one `delts` (no front/side split), one `back` (no lats/upper back), `hams` instead of `hamstrings`, and no erectors, forearms, neck or adductors.
7. Exercises have no `pattern`, `fatigueCost`, `noFailure`, `tier`, `defaultWarmupStyle`, `repRange`, `substitutes` or `cues`. `primary` is a single muscle, not a list.
8. The library is missing several §10 seeds: pendulum squat, belt squat, Smith squat, weighted dip, machine pullover, neck work, wrist curls, Y-raise and others.
9. Sets have no `countsTowardVolume` flag. Volume counting ignores secondary muscles; the spec counts them at 0.5.

## Volume and session building (§5, §6)
10. Weekly targets interpolate MEV→MAV for every muscle. The spec uses phase-based ranges (cut 4–10, maintain 10–20, bulk 10–30 for priority muscles), maintenance volume for non-priority muscles, and +1 set per exercise per week for priority muscles.
11. Per-session cap is 10 sets for big muscles and 6 for small ones. The spec says 10–12 per muscle, plus a cap of 5–7 sets per exercise; we have no per-exercise cap.
12. Exercises per muscle per session depend on set count, not on how often the muscle is trained each week (§6.1).
13. There is no redundancy check: two rows in one session are possible (§6.2).
14. Push days aren't guaranteed both a horizontal and a vertical press, and pull days aren't guaranteed both a vertical and a horizontal pull (§6.3).
15. Shoulders aren't biased to side delts (§5.4: 70–90% of direct delt sets); front-delt isolations aren't capped.
16. The selection score is `stim + stretch`. It ignores tier, fatigue cost, user feedback and joint pain (§6.5).
17. There's no inter-set stretching (§6.7) and no option to put calves mid-session (§6.4).

## Effort and periodization (§7)
18. Only a meso-ramp RIR model exists (RIR 3→1). There is no `perSet` model, which the spec makes the default, and no effort-model setting.
19. `noFailure` isn't enforced: heavy free-weight compounds can reach RIR 1 in the last build week, which is allowed. But rows and other technique-dependent compounds aren't held at RIR 2–3.
20. Deload isolation sets use RIR 3; the spec wants RIR 4+.
21. Rest-pause (RPS) is applied to advanced lifters only. The spec models this as myo-reps (isolations and machines, especially in a cut), plus drop sets, long-length partials and integrated partials, none of which exist.
22. Nothing changes with the cut/bulk phase except a volume scale. A cut should have smaller load jumps and more myo-reps.

## Progression (§8)
23. Double progression is applied to every rep range. Spec: below 8 reps (top sets), add load at a fixed rep target; and when neither reps nor load can go up, give a technique target.
24. The cut-phase load-jump cap is missing.
25. PRs have no technique-standard check.
26. There is no per-exercise feedback (tension, pump, joint pain), so nothing feeds exercise selection or suggests a swap.

## Onboarding and splits (§3, §9)
27. Onboarding never asks for days per week, session length, target look, weak points or equipment. These are hard-coded per program.
28. Split templates are full body, upper/lower, PPL+UL and PPL×2. The 4-day aesthetic, upper/lower + arms & delts, full-body 5× with daily emphasis, and specialization templates are missing. There is no floating split, and the high-frequency constraints of §9 aren't implemented.
