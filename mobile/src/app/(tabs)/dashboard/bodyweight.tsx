import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';

import { WEIGHT_RANGES, agoLabel, latestWeight, movingAverage, rangeEntries, toDisplay, weightCorridor, type WeightEntry, type WeightRange } from '@/domain';
import { changeText, unitLabel, weightText } from '@/features/dashboard/format';
import { WeighSheet } from '@/features/dashboard/Sheets';
import { useNow } from '@/features/dashboard/useNow';
import { WeightChart } from '@/features/dashboard/WeightChart';
import { useProfileStore } from '@/state/profile';
import { useSessionStore } from '@/state/session';
import { deleteWeight, editWeight, logWeight, useWeightEntries } from '@/state/weight';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, space } from '@/theme/tokens';
import { Button, Card, Chip, Icon, Screen, SectionLabel, StatTrio, Text } from '@/ui';

const entryDate = (ts: number) => new Date(ts).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });

/** Bodyweight in full: a range chart with the 7-day average and the goal corridor, every weigh-in, and Log weight. */
export default function Bodyweight() {
  const { c } = useTheme();
  const unit = useSessionStore((s) => s.unit);
  const goal = useProfileStore((s) => s.web?.goal);
  const entries = useWeightEntries();
  const [range, setRange] = useState<WeightRange>('1M');
  const [sheet, setSheet] = useState<{ entry: WeightEntry | null } | null>(null);

  const now = useNow();
  const inRange = useMemo(() => rangeEntries(entries, range, now), [entries, range, now]);
  // The average runs over the whole log so the first points of a range aren't thin; the range only trims what is drawn.
  const points = useMemo(() => {
    const from = inRange[0]?.ts ?? 0;
    return movingAverage(entries).filter((p) => p.ts >= from && inRange.some((e) => e.id === p.id));
  }, [entries, inRange]);
  const corridor = useMemo(() => weightCorridor(inRange.map((e) => ({ x: e.ts, y: e.lb })), goal), [inRange, goal]);

  const last = latestWeight(entries);
  const first = inRange[0];
  const lastInRange = inRange[inRange.length - 1];
  const change = first && lastInRange && first.id !== lastInRange.id ? lastInRange.lb - first.lb : null;
  const average = inRange.length ? inRange.reduce((a, e) => a + e.lb, 0) / inRange.length : null;
  const newestFirst = [...entries].reverse();

  return (
    <>
      <Screen
        title="Bodyweight"
        subtitle={last ? `${weightText(last.lb, unit)} · ${agoLabel(last.ts, now)}` : 'No weigh-ins yet'}
        right={
          <Pressable accessibilityRole="button" accessibilityLabel="Back to Dashboard" onPress={() => router.dismissTo('/dashboard')} hitSlop={10} style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: c.surface2, alignItems: 'center', justifyContent: 'center' }}>
            <Icon name="back" size={16} color={c.textPrimary} />
          </Pressable>
        }>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
          {WEIGHT_RANGES.map((r) => (
            <Chip key={r} label={r} selected={range === r} onPress={() => setRange(r)} />
          ))}
        </View>

        <Card style={{ gap: space.md }}>
          <WeightChart points={points} unit={unit} corridor={corridor} />
          <StatTrio
            stats={[
              { value: last ? toDisplay(last.lb, unit) : '–', label: `Latest ${unitLabel(unit)}` },
              { value: change === null ? '–' : changeText(change, unit).replace(` ${unitLabel(unit)}`, ''), label: `Change ${unitLabel(unit)}` },
              { value: average === null ? '–' : toDisplay(average, unit), label: `Average ${unitLabel(unit)}` },
            ]}
          />
          {corridor ? (
            <Text variant="caption" tone="muted">
              The green band is the healthy pace for your goal, from your first weigh-in in this range.
            </Text>
          ) : null}
        </Card>

        <Button label="Log weight" icon="plus" onPress={() => setSheet({ entry: null })} />

        <View>
          <SectionLabel>Weigh-ins</SectionLabel>
          {newestFirst.length ? (
            <View style={{ gap: space.sm }}>
              {newestFirst.map((e) => (
                <Pressable
                  key={e.id}
                  accessibilityRole="button"
                  accessibilityLabel={`${entryDate(e.ts)}, ${weightText(e.lb, unit)}. Tap to edit.`}
                  onPress={() => setSheet({ entry: e })}
                  style={({ pressed }) => ({ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: c.surface, borderRadius: radius.card, padding: space.md, opacity: pressed ? 0.85 : 1 })}>
                  <Text variant="body">{entryDate(e.ts)}</Text>
                  <Text variant="bodyStrong">{weightText(e.lb, unit)}</Text>
                </Pressable>
              ))}
            </View>
          ) : (
            <Text variant="body" tone="muted">
              Your weigh-ins will be listed here.
            </Text>
          )}
        </View>
      </Screen>

      <WeighSheet
        visible={!!sheet}
        onClose={() => setSheet(null)}
        unit={unit}
        startLb={last?.lb ?? null}
        entry={sheet?.entry}
        onSave={(lb) => (sheet?.entry ? editWeight(sheet.entry.id, lb) : logWeight(lb))}
        onDelete={() => sheet?.entry && deleteWeight(sheet.entry.id)}
      />
    </>
  );
}

