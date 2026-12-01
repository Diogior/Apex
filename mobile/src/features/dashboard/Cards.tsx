import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Svg, { Defs, LinearGradient, Path, Polyline, Stop } from 'react-native-svg';

import { movingAverage, rangeEntries, toDisplay, weekChange, type NextAction, type PaceStatus, type WeightEntry, type WeightUnit } from '@/domain';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, space } from '@/theme/tokens';
import { Button, Card, CardTitle, haptics, Icon, Text } from '@/ui';
import { changeText, unitLabel, volumeShort } from './format';
import { stateShort } from './GoalStatus';
import { Bar } from './Stats';
import { useNow } from './useNow';
import type { DashboardData } from './useDashboard';
import type { GoalData } from './useGoal';

/** Which ring the next action fills, so "Up next" carries that ring's colour. */
const NEXT_RING: Record<NextAction['kind'], 'accentPurple' | 'accentGreen' | 'accentYellow' | null> = {
  resume: 'accentPurple',
  train: 'accentPurple',
  fuel: 'accentGreen',
  weigh: 'accentYellow',
  checkin: 'accentYellow',
  track: 'accentYellow',
  setup: null,
  done: 'accentGreen',
};

/** The one thing most worth doing now, under the rings in the Today card: what it is, then one full-width button. */
export function NextRow({ next, onAction }: { next: NextAction; onAction: (kind: NextAction['kind']) => void }) {
  const { c } = useTheme();
  const ring = NEXT_RING[next.kind];
  return (
    <View style={{ gap: space.md, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: c.border, paddingTop: space.lg }}>
      <View style={{ gap: 3 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          {ring ? <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: c[ring] }} /> : null}
          <Text variant="label" tone="secondary">
            {next.kind === 'done' ? 'Today' : 'Up next'}
          </Text>
        </View>
        <Text variant="heading" numberOfLines={2}>
          {next.title}
        </Text>
        <Text variant="caption" tone="secondary">
          {next.detail}
        </Text>
      </View>
      {next.cta ? <Button label={next.cta} onPress={() => onAction(next.kind)} /> : null}
    </View>
  );
}

/** A day's title cut to one short word for under its tile: "Push A" → "Push", "20-Minute Upper Pump" → "Upper". */
export function dayShort(title: string): string {
  const word = title.split(/[\s,·&]+/).find((w) => w && !/^\d/.test(w)) ?? title;
  return word.length > 5 ? word.slice(0, 4) : word;
}

/** Your program's current week: seven day tiles, how many sessions are done, and the all-time totals in one line. */
export function ProgramWeekCard({ program, totals, unit }: { program: DashboardData['program']; totals: DashboardData['totals']; unit: WeightUnit }) {
  const { c } = useTheme();
  const done = program.days.filter((d) => d.done && !d.rest).length;
  const training = program.days.filter((d) => !d.rest).length;
  return (
    <Card onPress={() => router.navigate('/workout')} accessibilityLabel={`${program.name}, week ${program.weekNumber} of ${program.weekCount}, ${done} of ${training} sessions done. Open workouts.`} style={{ gap: space.lg }}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: space.md }}>
        <View style={{ flex: 1, gap: 2 }}>
          <Text variant="label" tone="secondary" numberOfLines={1}>
            {program.phase ? `${program.phase} · ` : ''}Week {program.weekNumber} of {program.weekCount}
          </Text>
          <Text variant="heading" numberOfLines={1}>
            {program.name}
          </Text>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 2 }}>
          <Text variant="stat">{done}</Text>
          <Text variant="bodyStrong" tone="secondary">
            /{training}
          </Text>
        </View>
      </View>
      <View style={{ flexDirection: 'row', gap: 6 }}>
        {program.days.map((d, i) => (
          <View key={i} style={{ flex: 1, alignItems: 'center', gap: 6 }} accessible accessibilityLabel={`Day ${i + 1}, ${d.title}${d.rest ? ', rest' : ''}${d.done ? ', done' : ''}${d.today ? ', today' : ''}`}>
            <View
              style={{
                alignSelf: 'stretch',
                height: 36,
                borderRadius: radius.cell + 2,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: d.done ? c.accentPurple : d.rest ? 'transparent' : c.surface2,
                borderWidth: d.today && !d.done ? 1.5 : d.rest && !d.done ? 1 : 0,
                borderColor: d.today ? c.textPrimary : c.border,
              }}>
              {d.done ? <Icon name="check" size={14} color="#FCFCFC" /> : d.rest ? <Icon name="rest" size={11} color={c.textMuted} /> : d.today ? <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: c.textPrimary }} /> : null}
            </View>
            <Text variant="label" color={d.today ? c.textPrimary : c.textSecondary} numberOfLines={1} style={{ fontSize: 9, letterSpacing: 0.4 }}>
              {d.rest ? 'Rest' : dayShort(d.title)}
            </Text>
          </View>
        ))}
      </View>
      <Text variant="caption" tone="secondary">
        {volumeShort(totals.volumeKg, unit)} {unitLabel(unit)} lifted · {totals.sets.toLocaleString('en-US')} sets, all time
      </Text>
    </Card>
  );
}

/** The 7-day average as a line with a soft fill under it, stretched to its box. */
function Trendline({ entries, unit, height }: { entries: WeightEntry[]; unit: WeightUnit; height: number }) {
  const { c } = useTheme();
  const [width, setWidth] = useState(0);
  const ok = entries.length >= 2 && width > 0;
  let line = '';
  let area = '';
  if (ok) {
    const ys = entries.map((e) => toDisplay(e.lb, unit));
    const lo = Math.min(...ys);
    const hi = Math.max(...ys);
    const t0 = entries[0].ts;
    const span = Math.max(1, entries[entries.length - 1].ts - t0);
    const pts = entries.map((e, i) => [((e.ts - t0) / span) * (width - 4) + 2, height - 3 - ((ys[i] - lo) / Math.max(0.1, hi - lo)) * (height - 8)] as const);
    line = pts.map((p) => p.join(',')).join(' ');
    area = `M ${pts[0][0]} ${height} ${pts.map((p) => `L ${p[0]} ${p[1]}`).join(' ')} L ${pts[pts.length - 1][0]} ${height} Z`;
  }
  return (
    <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)} style={{ height }}>
      {ok ? (
        <Svg width={width} height={height}>
          <Defs>
            <LinearGradient id="wfill" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={c.accentGreen} stopOpacity={0.3} />
              <Stop offset="1" stopColor={c.accentGreen} stopOpacity={0} />
            </LinearGradient>
          </Defs>
          <Path d={area} fill="url(#wfill)" />
          <Polyline points={line} fill="none" stroke={c.accentGreen} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
        </Svg>
      ) : (
        <View style={{ flex: 1, justifyContent: 'flex-end' }}>
          <View style={{ height: 2, borderRadius: 1, backgroundColor: c.surface2 }} />
        </View>
      )}
    </View>
  );
}

/** Half-width: last weigh-in, this week's change, the trend line, and a + to weigh in. Tap for the full chart. */
export function WeightTile({ entries, unit, weighedToday, onWeigh }: { entries: WeightEntry[]; unit: WeightUnit; weighedToday: boolean; onWeigh: () => void }) {
  const { c } = useTheme();
  const now = useNow();
  const last = entries.length ? entries[entries.length - 1] : null;
  const change = weekChange(entries);
  // The line is the 7-day average, so one heavy day doesn't swing it.
  const recent = movingAverage(rangeEntries(entries, '1M', now)).map((p) => ({ ...p, lb: p.avg }));
  return (
    <Card onPress={() => router.push('/dashboard/bodyweight')} accessibilityLabel="Bodyweight. Open the chart." style={{ flex: 1, gap: space.sm, justifyContent: 'space-between' }}>
      <CardTitle
        title="Weight"
        right={
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Log weight"
            hitSlop={8}
            onPress={() => {
              haptics.tap();
              onWeigh();
            }}
            style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: weighedToday ? c.surface2 : c.primaryBtnBg, alignItems: 'center', justifyContent: 'center', marginVertical: -6 }}>
            <Icon name="plus" size={13} color={weighedToday ? c.textPrimary : c.primaryBtnText} />
          </Pressable>
        }
      />
      <View style={{ gap: 2 }}>
        <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 4 }}>
          <Text variant="stat" numberOfLines={1} adjustsFontSizeToFit style={{ flexShrink: 1 }}>
            {last ? toDisplay(last.lb, unit) : '—'}
          </Text>
          <Text variant="caption" tone="secondary">
            {unitLabel(unit)}
          </Text>
        </View>
        {weighedToday ? (
          <Text variant="caption" tone="secondary" numberOfLines={1}>
            {change !== null ? `${changeText(change, unit)} this week` : 'Weighed today'}
          </Text>
        ) : (
          <Text variant="caption" color={c.accentYellow} numberOfLines={1}>
            Not weighed today
          </Text>
        )}
      </View>
      {/* Bleeds to the card's edges, so the line reads as the tile's ground. */}
      <View style={{ marginHorizontal: -space.lg, marginBottom: -space.lg }}>
        <Trendline entries={recent} unit={unit} height={44} />
      </View>
    </Card>
  );
}

/** Two or three words for the pace, to fit a half-width tile. The goal screen has the full sentence. */
function paceShort(status: PaceStatus): { text: string; tint: 'green' | 'yellow' | 'danger' | 'muted' } {
  switch (status) {
    case 'on_track':
      return { text: 'On pace', tint: 'green' };
    case 'too_slow':
      return { text: 'Behind pace', tint: 'yellow' };
    case 'too_fast':
      return { text: 'Ahead of pace', tint: 'yellow' };
    case 'wrong_way':
      return { text: 'Wrong direction', tint: 'danger' };
    case 'drifting_up':
      return { text: 'Drifting up', tint: 'yellow' };
    case 'drifting_down':
      return { text: 'Drifting down', tint: 'yellow' };
    default:
      return { text: 'Pace after more weigh-ins', tint: 'muted' };
  }
}

/** Half-width: how far along the goal is, the target, and the pace in a word. Tap for the whole goal. */
export function GoalTile({ goal, unit }: { goal: GoalData; unit: WeightUnit }) {
  const { c } = useTheme();
  const v = goal.view;
  const w = `${toDisplay(v.target, unit)} ${unitLabel(unit)}`;
  // The goal's state first (confirmed, checking, a jump being watched), then the pace.
  const pace = stateShort(v) ?? paceShort(v.status);
  const color = { green: c.accentGreen, yellow: c.accentYellow, danger: c.danger, muted: c.textMuted }[pace.tint];
  return (
    <Card
      onPress={() => router.push('/dashboard/goal')}
      accessibilityLabel={`Goal: ${v.hold ? `hold ${w}` : `${v.progress ?? 0} percent of the way to ${w}`}. ${pace.text}. Open the goal.`}
      style={{ flex: 1, gap: space.sm, justifyContent: 'space-between', borderWidth: v.showReached ? 1.5 : 0, borderColor: c.accentGreen }}>
      <CardTitle title="Goal" chevron />
      <View style={{ gap: 2 }}>
        <Text variant="stat" numberOfLines={1}>
          {v.hold ? 'Hold' : v.check.kind === 'recomp' ? 'Recomp' : v.progress !== null ? `${v.progress}%` : '—'}
        </Text>
        <Text variant="caption" tone="secondary" numberOfLines={1}>
          {v.hold ? `at ${w}` : v.check.kind === 'recomp' ? 'scans and lifts' : `of the way to ${w}`}
        </Text>
      </View>
      <View style={{ gap: space.sm }}>
        {!v.hold && v.check.kind !== 'recomp' ? <Bar fraction={(v.progress ?? 0) / 100} color={v.reached ? c.accentGreen : c.accentPurple} height={6} /> : null}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: color }} />
          <Text variant="caption" color={pace.tint === 'muted' ? c.textSecondary : color} numberOfLines={1} style={{ flexShrink: 1 }}>
            {pace.text}
          </Text>
        </View>
      </View>
    </Card>
  );
}
