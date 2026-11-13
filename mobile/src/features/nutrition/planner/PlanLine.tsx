import { useState } from 'react';
import { Pressable, View } from 'react-native';

import type { PlanDay, PlanMeal } from '@/domain';
import { space } from '@/theme/tokens';
import { Button, Sheet, Text } from '@/ui';

type Props = {
  built: PlanDay;
  pending: PlanMeal[];
  dateLabel: string;
  onOpenPlanner: () => void;
  onLogAll: () => void;
};

/** One line under the macro bar: what the plan adds up to, how many meals are left, and a way to log them all. */
export function PlanLine({ built, pending, dateLabel, onOpenPlanner, onLogAll }: Props) {
  const [confirm, setConfirm] = useState(false);
  const t = built.totals;
  const left = pending.length;
  const leftKcal = pending.reduce((a, m) => a + m.totals.kcal, 0);
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
      <Pressable accessibilityRole="button" accessibilityLabel="Open meal plan" onPress={onOpenPlanner} hitSlop={6} style={{ flex: 1, gap: 1 }}>
        <Text variant="caption" tone="secondary">
          Plan {t.kcal.toLocaleString('en-US')} kcal · P {Math.round(t.p)} · C {Math.round(t.c)} · F {Math.round(t.f)}
        </Text>
        <Text variant="caption" tone="muted">
          {left === 0 ? 'All meals logged' : `${left} ${left === 1 ? 'meal' : 'meals'} left`}
        </Text>
      </Pressable>
      {left > 0 ? <Button label="Log all" size="sm" variant="secondary" onPress={() => setConfirm(true)} /> : null}

      <Sheet visible={confirm} onClose={() => setConfirm(false)} title="Log all planned meals?">
        <View style={{ gap: space.md }}>
          <Text variant="body" tone="secondary">
            This adds {left} {left === 1 ? 'meal' : 'meals'} ({leftKcal} kcal) to {dateLabel}, as planned.
          </Text>
          <View style={{ flexDirection: 'row', gap: space.sm }}>
            <Button label="Cancel" variant="secondary" size="md" onPress={() => setConfirm(false)} style={{ flex: 1 }} />
            <Button
              label="Log all"
              size="md"
              onPress={() => {
                setConfirm(false);
                onLogAll();
              }}
              style={{ flex: 1 }}
            />
          </View>
        </View>
      </Sheet>
    </View>
  );
}
