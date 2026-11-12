import { Pressable, View } from 'react-native';

import type { LibraryFood } from '@/domain';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, space } from '@/theme/tokens';
import { Icon, Text, type IconName } from '@/ui';

type Action = { icon: IconName; label: string; onPress: () => void };

/** One food in a list: name, brand and serving, per-serving macros, and optional small actions. */
export function FoodRow({ food, onPress, actions = [] }: { food: LibraryFood; onPress: () => void; actions?: Action[] }) {
  const { c } = useTheme();
  const sub = [food.brand, food.servingLabel].filter(Boolean).join(' · ');
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: c.surface, borderRadius: radius.card, paddingRight: space.sm }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${food.name}, ${food.per.kcal} calories per serving. Choose amount`}
        onPress={onPress}
        style={({ pressed }) => ({ flex: 1, padding: space.md, gap: 2, opacity: pressed ? 0.7 : 1 })}>
        <Text variant="bodyStrong" numberOfLines={1}>
          {food.name}
        </Text>
        {sub ? (
          <Text variant="caption" tone="secondary" numberOfLines={1}>
            {sub}
          </Text>
        ) : null}
        <Text variant="caption" tone="muted">
          {food.per.kcal} kcal · P {food.per.p} · C {food.per.c} · F {food.per.f}
        </Text>
      </Pressable>
      {actions.map((a) => (
        <Pressable
          key={a.label}
          accessibilityRole="button"
          accessibilityLabel={a.label}
          onPress={a.onPress}
          hitSlop={6}
          style={{ width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name={a.icon} size={18} color={c.textSecondary} />
        </Pressable>
      ))}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Add ${food.name}`}
        onPress={onPress}
        style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: c.surface2, alignItems: 'center', justifyContent: 'center' }}>
        <Icon name="plus" size={18} color={c.textPrimary} />
      </Pressable>
    </View>
  );
}
