import { useState } from 'react';
import { Alert, Pressable, View } from 'react-native';

import { identityOrder, isIdentity, WEEK_DAYS } from '@/features/program/order';
import { useSessionStore } from '@/state/session';
import { usePlan, useProgramStore } from '@/state/program';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, space } from '@/theme/tokens';
import { BackButton, Button, Card, Icon, Screen, Text, haptics } from '@/ui';

/** Reorder days: move the week's days up and down. The order applies to every week; ticks and dates move with the workouts. */
export default function ReorderDays() {
  const { c } = useTheme();
  const { weeks } = usePlan();
  const saved = useProgramStore((s) => s.dayOrder);
  const setDayOrder = useProgramStore((s) => s.setDayOrder);
  const active = useSessionStore((s) => s.active);
  // Positions on screen map to the days as shown now, so the draft is a permutation of those positions.
  const [draft, setDraft] = useState<number[]>(identityOrder);
  const days = weeks[0]?.days ?? [];
  const changed = !isIdentity(draft);

  const move = (pos: number, d: number) => {
    const to = pos + d;
    if (to < 0 || to >= WEEK_DAYS) return;
    haptics.select();
    const next = [...draft];
    [next[pos], next[to]] = [next[to], next[pos]];
    setDraft(next);
  };

  const save = () => {
    if (active) {
      Alert.alert('Workout in progress', 'Finish or discard your current workout before reordering days.');
      return;
    }
    // The draft is relative to the order shown now; setDayOrder wants original indexes.
    const current = saved ?? identityOrder();
    setDayOrder(draft.map((p) => current[p]));
    setDraft(identityOrder());
    haptics.success();
  };

  const reset = () => {
    if (active) {
      Alert.alert('Workout in progress', 'Finish or discard your current workout before reordering days.');
      return;
    }
    setDayOrder(identityOrder());
    setDraft(identityOrder());
    haptics.success();
  };

  return (
    <Screen title="Reorder days" subtitle="Applies to every week" right={<BackButton to="/workout" label="Back to Workout" />}>
      <View style={{ gap: space.sm }}>
        {draft.map((from, pos) => {
          const day = days[from];
          if (!day) return null;
          return (
            <Card key={from} style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
              <View style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: c.surface2, alignItems: 'center', justifyContent: 'center' }}>
                <Text variant="label" tone="secondary">
                  {pos + 1}
                </Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text variant="bodyStrong" numberOfLines={1}>
                  {day.rest ? 'Rest day' : day.title}
                </Text>
              </View>
              <View style={{ flexDirection: 'row', gap: 6 }}>
                <Pressable accessibilityRole="button" accessibilityLabel={`Move ${day.title} up`} disabled={pos === 0} onPress={() => move(pos, -1)} style={{ width: 34, height: 34, borderRadius: radius.chip, backgroundColor: c.surface2, alignItems: 'center', justifyContent: 'center', opacity: pos === 0 ? 0.3 : 1 }}>
                  <Icon name="up" size={14} />
                </Pressable>
                <Pressable accessibilityRole="button" accessibilityLabel={`Move ${day.title} down`} disabled={pos === WEEK_DAYS - 1} onPress={() => move(pos, 1)} style={{ width: 34, height: 34, borderRadius: radius.chip, backgroundColor: c.surface2, alignItems: 'center', justifyContent: 'center', opacity: pos === WEEK_DAYS - 1 ? 0.3 : 1 }}>
                  <Icon name="down" size={14} />
                </Pressable>
              </View>
            </Card>
          );
        })}
      </View>
      <View style={{ gap: space.sm }}>
        <Button label="Save order" disabled={!changed} onPress={save} />
        <Button label="Reset order" variant="secondary" disabled={!saved && !changed} onPress={reset} />
      </View>
    </Screen>
  );
}
