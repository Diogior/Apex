import { Pressable, View } from 'react-native';

import type { PlanItem, PlanMeal } from '@/domain';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, space } from '@/theme/tokens';
import { Badge, Button, Icon, Text } from '@/ui';
import { hourLabel } from '../Timeline';

type Props = {
  meal: PlanMeal;
  onSwap: (item: PlanItem) => void;
  onReroll: () => void;
  onToggleLock: () => void;
};

const SWAPPABLE = new Set(['protein', 'protein2', 'carb', 'carb2', 'fruit', 'veg', 'fat']);

/** One planned meal: its foods with amounts, its totals, and the ways to change it. */
export function MealCard({ meal, onSwap, onReroll, onToggleLock }: Props) {
  const { c } = useTheme();
  const locked = meal.state === 'locked';
  return (
    <View style={{ backgroundColor: c.surface, borderRadius: radius.card, padding: space.md, gap: space.md }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <View style={{ gap: 2 }}>
          <Text variant="caption" tone="secondary">
            {hourLabel(meal.hour)}
          </Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
            <Text variant="heading">{meal.title}</Text>
            {locked ? <Badge label="Locked" /> : null}
          </View>
        </View>
        <Text variant="bodyStrong">{meal.totals.kcal} kcal</Text>
      </View>

      <View style={{ gap: space.sm }}>
        {meal.items.map((it) => (
          <View key={it.slot} style={{ flexDirection: 'row', alignItems: 'center' }}>
            <View style={{ flex: 1, gap: 1 }}>
              <Text variant="bodyStrong" numberOfLines={1}>
                {it.name}
              </Text>
              <Text variant="caption" tone="secondary" numberOfLines={1}>
                {it.label} · {it.kcal} kcal
              </Text>
            </View>
            {SWAPPABLE.has(it.slot) ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Swap ${it.name}`}
                accessibilityState={{ disabled: locked }}
                disabled={locked}
                hitSlop={6}
                onPress={() => onSwap(it)}
                style={{ width: 40, height: 40, alignItems: 'center', justifyContent: 'center', opacity: locked ? 0.3 : 1 }}>
                <Icon name="swap" size={18} color={c.textSecondary} />
              </Pressable>
            ) : null}
          </View>
        ))}
      </View>

      <Text variant="caption" tone="secondary">
        P {meal.totals.p} g · C {meal.totals.c} g · F {meal.totals.f} g
      </Text>

      <View style={{ flexDirection: 'row', gap: space.sm }}>
        <Button label="Re-roll" variant="secondary" size="sm" disabled={locked} onPress={onReroll} />
        <Button label={locked ? 'Unlock' : 'Lock'} variant="secondary" size="sm" onPress={onToggleLock} />
      </View>
    </View>
  );
}
