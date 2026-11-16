import { router } from 'expo-router';
import { Pressable, View } from 'react-native';
import Svg, { Polyline } from 'react-native-svg';

import { agoLabel, movingAverage, rangeEntries, toDisplay, weekChange, type NextAction, type WeightEntry, type WeightUnit } from '@/domain';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, space } from '@/theme/tokens';
import { Button, Card, Icon, Text } from '@/ui';
import { changeText, unitLabel, volumeText } from './format';
import { useNow } from './useNow';
import type { DashboardData } from './useDashboard';

/** The one thing most worth doing now, with one button. */
export function NextCard({ next, onAction }: { next: NextAction; onAction: (kind: NextAction['kind']) => void }) {
  return (
    <Card style={{ gap: space.md }}>
      <View style={{ gap: 4 }}>
        <Text variant="label" tone="secondary">
          Next
        </Text>
        <Text variant="heading">{next.title}</Text>
        <Text variant="body" tone="secondary">
          {next.detail}
        </Text>
      </View>
      {next.cta ? <Button label={next.cta} size="md" onPress={() => onAction(next.kind)} /> : null}
    </Card>
  );
}

/** Your program's current week: seven day pills, and what you've lifted in total. */
export function ProgramWeekCard({ program, totals, unit }: { program: DashboardData['program']; totals: DashboardData['totals']; unit: WeightUnit }) {
  const { c } = useTheme();
  return (
    <Card onPress={() => router.navigate('/workout')} style={{ gap: space.md }}>
      <View style={{ gap: 2 }}>
        <Text variant="heading" numberOfLines={1}>
          {program.name}
        </Text>
        <Text variant="caption" tone="secondary">
          {program.phase ? `${program.phase} · ` : ''}Week {program.weekNumber} of {program.weekCount}
        </Text>
      </View>
      <View style={{ flexDirection: 'row', gap: 6 }}>
        {program.days.map((d, i) => (
          <View
            key={i}
            accessible
            accessibilityLabel={`Day ${i + 1}, ${d.title}${d.rest ? ', rest' : ''}${d.done ? ', done' : ''}${d.today ? ', today' : ''}`}
            style={{ flex: 1, height: 34, borderRadius: radius.chip, alignItems: 'center', justifyContent: 'center', backgroundColor: d.done ? c.accentGreen : c.surface2, borderWidth: d.today ? 1.5 : 0, borderColor: c.textPrimary, opacity: d.rest && !d.done ? 0.55 : 1 }}>
            {d.done ? <Icon name="check" size={13} color="#0B0B0B" /> : <Text variant="label" tone="secondary">{i + 1}</Text>}
          </View>
        ))}
      </View>
      <View style={{ flexDirection: 'row' }}>
        <View style={{ flex: 1, gap: 2 }}>
          <Text variant="stat" numberOfLines={1} adjustsFontSizeToFit>
            {volumeText(totals.volumeKg, unit)}
          </Text>
          <Text variant="caption" tone="secondary">
            Total weight lifted
          </Text>
        </View>
        <View style={{ flex: 1, gap: 2 }}>
          <Text variant="stat">{totals.sets.toLocaleString('en-US')}</Text>
          <Text variant="caption" tone="secondary">
            Total sets logged
          </Text>
        </View>
      </View>
    </Card>
  );
}

function Sparkline({ entries, unit, width = 110, height = 44 }: { entries: WeightEntry[]; unit: WeightUnit; width?: number; height?: number }) {
  const { c } = useTheme();
  if (entries.length < 2) return <View style={{ width, height }} />;
  const ys = entries.map((e) => toDisplay(e.lb, unit));
  const lo = Math.min(...ys);
  const hi = Math.max(...ys);
  const t0 = entries[0].ts;
  const span = Math.max(1, entries[entries.length - 1].ts - t0);
  const pts = entries.map((e, i) => `${((e.ts - t0) / span) * (width - 4) + 2},${height - 4 - ((ys[i] - lo) / Math.max(0.1, hi - lo)) * (height - 8)}`).join(' ');
  return (
    <Svg width={width} height={height}>
      <Polyline points={pts} fill="none" stroke={c.accentGreen} strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

/** Last weigh-in, the change this week, a small line, and the button to weigh in. */
export function BodyweightCard({ entries, unit, weighedToday, onWeigh }: { entries: WeightEntry[]; unit: WeightUnit; weighedToday: boolean; onWeigh: () => void }) {
  const { c } = useTheme();
  const now = useNow();
  const last = entries.length ? entries[entries.length - 1] : null;
  const change = weekChange(entries);
  // The line is the 7-day average, so one heavy day doesn't swing it.
  const recent = movingAverage(rangeEntries(entries, '1M', now)).map((p) => ({ ...p, lb: p.avg }));
  return (
    <Card style={{ gap: space.md }}>
      <Pressable accessibilityRole="button" accessibilityLabel="Open bodyweight" onPress={() => router.push('/dashboard/bodyweight')} style={{ gap: space.md }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <Text variant="label" tone="secondary">
            Bodyweight
          </Text>
          <Icon name="chevronRight" size={14} />
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between' }}>
          <View style={{ gap: 2, flexShrink: 1 }}>
            {last ? (
              <>
                <Text variant="stat" accessibilityLabel={`Last weigh-in ${toDisplay(last.lb, unit)} ${unitLabel(unit)}`}>
                  {toDisplay(last.lb, unit)} {unitLabel(unit)}
                </Text>
                <Text variant="caption" tone="secondary">
                  {agoLabel(last.ts, now)}
                  {change !== null ? ` · ${changeText(change, unit)} this week` : ''}
                </Text>
              </>
            ) : (
              <Text variant="body" tone="secondary">
                No weigh-ins yet
              </Text>
            )}
          </View>
          <Sparkline entries={recent} unit={unit} />
        </View>
      </Pressable>
      {/* The one place on the Dashboard that asks for today's weigh-in. */}
      {weighedToday ? (
        <Button label="Weigh in +" variant="secondary" size="md" onPress={onWeigh} />
      ) : (
        <View style={{ gap: space.sm }}>
          <Text variant="caption" color={c.accentYellow}>
            No weigh-in today. Weighing in daily keeps your pace and your targets accurate.
          </Text>
          <Button label="Log today’s weight" size="md" onPress={onWeigh} />
        </View>
      )}
    </Card>
  );
}
