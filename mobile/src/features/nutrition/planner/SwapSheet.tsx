import { useMemo } from 'react';
import { Pressable, ScrollView, View } from 'react-native';

import { planAlternatives, type LibraryFood, type PlanAlt, type PlanItem, type PlanMeal, type PlanSettings, type PlanSlot } from '@/domain';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, space } from '@/theme/tokens';
import { Sheet, Text } from '@/ui';

const SLOT_NAME: Record<PlanSlot, string> = { protein: 'protein', protein2: 'second protein', carb: 'carb', carb2: 'second carb', fruit: 'fruit', veg: 'vegetable', fat: 'fat' };

export type SwapTarget = { meal: PlanMeal; item: PlanItem };

type Props = {
  target: SwapTarget | null;
  settings: PlanSettings;
  library: LibraryFood[];
  onPick: (meal: PlanMeal, slot: PlanSlot, alt: PlanAlt) => void;
  onClose: () => void;
};

/** Foods that can replace one in a meal, closest first. Your own foods come first. */
export function SwapSheet({ target, settings, library, onPick, onClose }: Props) {
  return (
    <Sheet visible={!!target} onClose={onClose} title={target ? `Swap ${SLOT_NAME[target.item.slot]}` : ''}>
      {target ? <List key={`${target.meal.key}.${target.item.slot}`} target={target} settings={settings} library={library} onPick={onPick} onClose={onClose} /> : null}
    </Sheet>
  );
}

function List({ target, settings, library, onPick, onClose }: Props & { target: SwapTarget }) {
  const { c } = useTheme();
  const { meal, item } = target;
  const alts = useMemo(() => planAlternatives({ settings, library, role: meal.role, slot: item.slot, current: item, template: meal.template }), [settings, library, meal.role, meal.template, item]);
  return (
    <View style={{ gap: space.sm }}>
      <Text variant="caption" tone="secondary">
        Instead of {item.name}. Amounts are set to match.
      </Text>
      {alts.length ? (
        <ScrollView style={{ maxHeight: 380 }} contentContainerStyle={{ gap: space.sm }}>
          {alts.map((a) => (
            <Pressable
              key={a.id}
              accessibilityRole="button"
              accessibilityLabel={`${a.name}, ${a.label}, ${a.kcal} calories`}
              onPress={() => {
                onPick(meal, item.slot, a);
                onClose();
              }}
              style={({ pressed }) => ({ backgroundColor: c.surface2, borderRadius: radius.card, padding: space.md, gap: 2, opacity: pressed ? 0.8 : 1 })}>
              <Text variant="bodyStrong" numberOfLines={1}>
                {a.name}
              </Text>
              <Text variant="caption" tone="secondary" numberOfLines={1}>
                {a.label} · {a.kcal} kcal · P {a.p} · C {a.c} · F {a.f}
                {a.lib ? ' · Your food' : ''}
              </Text>
            </Pressable>
          ))}
        </ScrollView>
      ) : (
        <Text variant="body" tone="muted">
          Nothing else fits your diet for this. Check Leave out in the settings.
        </Text>
      )}
    </View>
  );
}
