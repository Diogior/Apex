import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { toDisplay, PLAN_CONFIG, type GoalView, type PaceStatus, type WeightUnit } from '@/domain';
import { GOALS } from '@/features/onboarding/options';
import { ReboundBadge } from '@/features/rebound/ReboundBadge';
import { useRebound } from '@/features/rebound/useRebound';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, space } from '@/theme/tokens';
import { Button, Card, CardTitle, Icon, StatCell, Text } from '@/ui';
import { changeText, unitLabel } from './format';
import { etaText, GoalStatus } from './GoalStatus';
import { Bar } from './Stats';
import type { GoalData } from './useGoal';

const goalName = (id: string) => GOALS.find((g) => g.id === id)?.name ?? (id === 'contest' ? 'Contest prep' : id);
const MIN_WEIGH_INS = Number(PLAN_CONFIG.paceMinWeighIns);
const ADJUST_WEIGH_INS = Number(PLAN_CONFIG.adjustMinWeighIns);
const ADJUST_DAYS = Number(PLAN_CONFIG.adjustMinSpanDays);

/** What the pace status means, in the goal's own words. */
function statusText(status: PaceStatus, pace: number): string {
  const gaining = pace > 0;
  switch (status) {
    case 'on_track':
      return pace === 0 ? 'Holding steady' : 'On pace';
    case 'too_slow':
      return gaining ? 'Gaining slower than your pace' : 'Losing slower than your pace';
    case 'too_fast':
      return gaining ? 'Gaining faster than your pace' : 'Losing faster than your pace';
    case 'wrong_way':
      return gaining ? 'Losing weight on a gain' : 'Gaining weight on a loss';
    case 'drifting_up':
      return 'Drifting up';
    case 'drifting_down':
      return 'Drifting down';
    default:
      return 'Not enough weigh-ins yet';
  }
}

/** Why calories moved this week, or why they didn't. */
function nudgeText(v: GoalView): string {
  if (v.nudgeHeld) return 'A weigh-in jump is being watched, so calories stay as planned until it settles.';
  if (v.nudge > 0) return v.pace > 0 ? 'You are gaining slower than your pace, so there is a little more food.' : 'You are losing faster than your pace, so there is a little more food.';
  if (v.nudge < 0) return v.pace > 0 ? 'You are gaining faster than your pace, so there is a little less food.' : v.pace < 0 ? 'You are losing slower than your pace, so there is a little less food.' : 'Your weight is drifting up, so there is a little less food.';
  if (v.status === 'on_track') return 'Your pace is on track.';
  if (!v.trend.adjustReady) return `Calories only adjust after ${ADJUST_WEIGH_INS} weigh-ins over ${ADJUST_DAYS} days on this goal (you have ${v.trend.count}).`;
  return 'Close enough to your pace to leave calories alone.';
}

/**
 * Your goal, built from what you picked in onboarding: where you started, the target, your pace against the goal's
 * pace, body fat now and at the target, and whether calories moved this week.
 */
export function GoalCard({ goal, unit, onChangeTarget }: { goal: GoalData; unit: WeightUnit; onChangeTarget: () => void }) {
  const { c } = useTheme();
  const rebound = useRebound();
  const v = goal.view;
  const lbl = unitLabel(unit);
  const w = (lb: number) => `${toDisplay(lb, unit)} ${lbl}`;
  const tone = v.status === 'on_track' ? c.accentGreen : v.status === 'not_enough_data' ? c.textSecondary : v.status === 'wrong_way' ? c.danger : c.accentYellow;
  const total = v.target - v.start.weight;

  const yourPace = v.trend.paceReady && v.trend.rate !== null ? `${changeText(v.trend.rate, unit)}/wk` : '—';

  return (
    <Card style={{ gap: space.lg, borderWidth: v.showReached ? 1.5 : 0, borderColor: c.accentGreen }}>
      <ReboundBadge />
      <CardTitle title={goalName(v.goal)} right={v.weeksIn === 0 ? 'Started this week' : `Week ${v.weeksIn + 1}`} />

      <View style={{ gap: space.sm }}>
        <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: space.sm }}>
          <Text variant="stat" numberOfLines={1} adjustsFontSizeToFit style={{ flexShrink: 1 }} accessibilityLabel={v.hold ? `Hold ${w(v.target)}` : `From ${w(v.start.weight)} to ${w(v.target)}`}>
            {v.hold ? `Hold ${w(v.target)}` : `${toDisplay(v.start.weight, unit)} → ${w(v.target)}`}
          </Text>
          {!v.hold && goal.saved ? (
            <Pressable accessibilityRole="button" accessibilityLabel="Change your target" onPress={onChangeTarget} hitSlop={8}>
              <View>
                <Text variant="caption" tone="secondary" style={{ textDecorationLine: 'underline' }}>
                  Change
                </Text>
              </View>
            </Pressable>
          ) : null}
        </View>
        <Text variant="caption" tone="secondary">
          {v.hold ? `Within about ${toDisplay(1, unit)} ${lbl} either way` : v.custom ? 'Your target' : `${Number(PLAN_CONFIG.phaseWeeks[v.goal])} weeks at ${changeText(v.pace, unit)} a week`}
        </Text>
        {/* Recorded weight and trend weight are kept apart: one heavy morning doesn't move the goal. */}
        <Text variant="caption" tone="secondary" accessibilityLabel={`Trend weight ${w(v.current)}${v.recorded != null && v.recorded !== v.current ? `, last weigh-in ${w(v.recorded)}` : ''}`}>
          {`Trend ${w(v.current)}${v.recorded != null && v.recorded !== v.current ? ` · last weigh-in ${w(v.recorded)}` : ''}`}
        </Text>
        {!v.hold && v.progress !== null ? (
          <View style={{ gap: 6 }} accessible accessibilityLabel={`${v.progress} percent of the way. ${etaText(v)}`}>
            <Bar fraction={v.progress / 100} color={v.reached ? c.accentGreen : c.accentPurple} height={10} />
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <Text variant="caption" tone="secondary">
                {changeText(v.change, unit)} of {changeText(total, unit)} · {v.progress}%
              </Text>
              <Text variant="caption" tone="secondary">
                {v.reached ? 'Target confirmed' : etaText(v)}
              </Text>
            </View>
          </View>
        ) : null}
      </View>

      <GoalStatus v={v} unit={unit} onAccept={goal.acceptOutcome} />

      {/* Pace and body fat as a 2×2 grid with hairline rules: no boxes inside the card. */}
      <View style={{ borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: c.border }}>
        <View style={{ flexDirection: 'row', paddingVertical: space.lg }}>
          <StatCell label="Goal pace" value={v.hold ? 'Hold' : `${changeText(v.pace, unit)}/wk`} sub={v.hold ? `Within ${toDisplay(1, unit)} ${lbl}` : undefined} />
          <View style={{ width: StyleSheet.hairlineWidth, backgroundColor: c.border, marginHorizontal: space.lg }} />
          <StatCell
            label="Your pace"
            value={yourPace}
            color={v.status === 'not_enough_data' ? c.textSecondary : tone}
            sub={v.status === 'not_enough_data' ? `After ${MIN_WEIGH_INS} weigh-ins (${v.trend.count} so far)` : statusText(v.status, v.pace)}
            subColor={v.status === 'not_enough_data' ? undefined : tone}
          />
        </View>
        <Pressable
          accessibilityRole={v.bodyFat.estimated ? 'button' : undefined}
          accessibilityLabel={v.bodyFat.estimated ? 'Body fat is estimated. Add yours in Profile.' : undefined}
          disabled={!v.bodyFat.estimated}
          onPress={() => router.push('/more/profile')}
          style={{ flexDirection: 'row', paddingTop: space.lg, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: c.border }}>
          <StatCell label="Body fat now" value={`${v.bodyFat.estimated ? '~' : ''}${v.bodyFat.pct}%`} sub={v.bodyFat.estimated ? 'Estimated · add yours' : 'From your profile'} subColor={v.bodyFat.estimated ? c.accentPurple : undefined} />
          <View style={{ width: StyleSheet.hairlineWidth, backgroundColor: c.border, marginHorizontal: space.lg }} />
          {!v.hold ? <StatCell label="At target" value={`~${v.targetBodyFat}%`} sub={`at ${w(v.target)}`} /> : <View style={{ flex: 1 }} />}
        </Pressable>
      </View>

      <View style={{ flexDirection: 'row', gap: space.md, backgroundColor: c.surface2, borderRadius: radius.chip, padding: space.md }}>
        <Icon name="bolt" size={16} color={rebound ? c.accentPurple : v.nudge === 0 ? c.textSecondary : c.accentYellow} />
        <View style={{ flex: 1, gap: 2 }}>
          <Text variant="label" tone="secondary">
            This week
          </Text>
          {rebound ? (
            <>
              <Text variant="bodyStrong" accessibilityLabel={`Calories follow your rebound protocol: ${rebound.targets.kcal} a day`}>
                {rebound.targets.kcal.toLocaleString('en-US')} kcal a day, from your rebound
              </Text>
              <Text variant="caption" tone="secondary">
                Your calories follow the rebound protocol while it runs, so your pace doesn’t move them.
              </Text>
            </>
          ) : (
            <>
              <Text variant="bodyStrong" accessibilityLabel={v.nudge === 0 ? 'Calories as planned' : `Calories ${v.nudge > 0 ? 'up' : 'down'} ${Math.abs(v.nudge)} a day`}>
                {v.nudge === 0 ? 'Calories as planned' : `${v.nudge > 0 ? '+' : '−'}${Math.abs(v.nudge)} kcal a day`}
              </Text>
              <Text variant="caption" tone="secondary">
                {nudgeText(v)}
              </Text>
            </>
          )}
        </View>
      </View>

      {v.showReached ? (
        <View style={{ backgroundColor: c.surface2, borderRadius: radius.chip, padding: space.md, gap: space.sm }}>
          <Text variant="label" color={c.accentGreen}>
            {v.state === 'completed' ? 'Goal completed' : 'What next'}
          </Text>
          <Text variant="body">Your trend has held at {w(v.target)}. Hold it, keep going with a new target, or pick a new goal.</Text>
          <View style={{ flexDirection: 'row', gap: space.sm, flexWrap: 'wrap' }}>
            <Button label="Maintain" size="md" onPress={goal.goMaintain} />
            <Button
              label="New target"
              variant="secondary"
              size="md"
              onPress={() => {
                goal.keepGoing();
                onChangeTarget();
              }}
            />
            <Button label="Change goal" variant="ghost" size="md" onPress={goal.changeGoal} />
          </View>
        </View>
      ) : null}
    </Card>
  );
}
