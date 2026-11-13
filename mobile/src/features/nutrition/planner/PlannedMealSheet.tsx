import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { scalePlanMeal, type PlanItem, type PlanMeal, type PlanSlot } from '@/domain';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, space } from '@/theme/tokens';
import { Button, Icon, NumberPad, Sheet, Text } from '@/ui';
import { hourLabel } from '../Timeline';

type Props = {
  meal: PlanMeal | null;
  onClose: () => void;
  /** Log the meal, as planned or with changed grams (slot → grams). */
  onEat: (meal: PlanMeal, grams?: Partial<Record<PlanSlot, number>>) => void;
  onSwap: (meal: PlanMeal, item: PlanItem) => void;
  onReroll: (meal: PlanMeal) => void;
  onToggleLock: (meal: PlanMeal) => void;
  onOpenPlanner: () => void;
};

/** A planned meal: eat it as planned, change the amounts first, swap a food, or change the meal. */
export function PlannedMealSheet({ meal, onClose, ...rest }: Props) {
  return (
    <Sheet visible={!!meal} onClose={onClose} title={meal?.title ?? ''}>
      {meal ? <Body key={meal.key} meal={meal} onClose={onClose} {...rest} /> : null}
    </Sheet>
  );
}

function Body({ meal, onClose, onEat, onSwap, onReroll, onToggleLock, onOpenPlanner }: Omit<Props, 'meal'> & { meal: PlanMeal }) {
  const { c } = useTheme();
  const locked = meal.state === 'locked';
  const [editing, setEditing] = useState(false);
  const [amounts, setAmounts] = useState<Record<string, string>>(() => Object.fromEntries(meal.items.map((i) => [i.slot, String(Math.round(i.grams))])));
  const [selected, setSelected] = useState<PlanSlot>(meal.items[0]?.slot ?? 'protein');

  const grams = Object.fromEntries(Object.entries(amounts).map(([slot, v]) => [slot, Number(v) || 0])) as Partial<Record<PlanSlot, number>>;
  const shown = editing ? scalePlanMeal(meal, grams) : meal;
  const anything = Object.values(grams).some((g) => (g ?? 0) > 0);

  const change = (fn: (m: PlanMeal) => void) => {
    fn(meal);
    onClose();
  };
  const eat = (withChanges: boolean) => {
    onEat(meal, withChanges ? grams : undefined);
    onClose();
  };

  return (
    <View style={{ gap: space.md }}>
      <Text variant="caption" tone="secondary">
        {hourLabel(meal.hour)} · planned
      </Text>

      <View style={{ gap: space.sm }}>
        {shown.items.map((it) => {
          const on = editing && selected === it.slot;
          return (
            <View key={it.slot} style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: on ? c.surface2 : 'transparent', borderRadius: radius.chip, paddingHorizontal: on ? space.sm : 0 }}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={editing ? `${it.name}, ${amounts[it.slot] || 0} grams. Tap to change.` : `${it.name}, ${it.label}`}
                disabled={!editing}
                onPress={() => setSelected(it.slot)}
                style={{ flex: 1, paddingVertical: 6, gap: 1 }}>
                <Text variant="bodyStrong" numberOfLines={1}>
                  {it.name}
                </Text>
                <Text variant="caption" tone="secondary" numberOfLines={1}>
                  {editing ? `${amounts[it.slot] || 0} g` : it.label} · {it.kcal} kcal
                </Text>
              </Pressable>
              {!editing ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Swap ${it.name}`}
                  accessibilityState={{ disabled: locked }}
                  disabled={locked}
                  hitSlop={6}
                  onPress={() => onSwap(meal, it)}
                  style={{ width: 40, height: 40, alignItems: 'center', justifyContent: 'center', opacity: locked ? 0.3 : 1 }}>
                  <Icon name="swap" size={18} color={c.textSecondary} />
                </Pressable>
              ) : null}
            </View>
          );
        })}
      </View>

      <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: space.md }}>
        <Text variant="heading">{shown.totals.kcal} kcal</Text>
        <Text variant="body" tone="secondary">
          P {shown.totals.p}g · C {shown.totals.c}g · F {shown.totals.f}g
        </Text>
      </View>

      {editing ? (
        <>
          <NumberPad value={amounts[selected] ?? ''} onChange={(v) => setAmounts((a) => ({ ...a, [selected]: v }))} maxLength={5} onDone={() => anything && eat(true)} />
          <View style={{ flexDirection: 'row', gap: space.sm }}>
            <Button label="Back" variant="secondary" size="md" onPress={() => setEditing(false)} style={{ flex: 1 }} />
            <Button label="Log meal" size="md" disabled={!anything} onPress={() => eat(true)} style={{ flex: 2 }} />
          </View>
        </>
      ) : (
        <>
          <Button label="Eaten as planned" onPress={() => eat(false)} />
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
            <Button label="Log with changes" variant="secondary" size="md" onPress={() => setEditing(true)} />
            <Button label="Re-roll" variant="secondary" size="md" disabled={locked} onPress={() => change(onReroll)} />
            <Button label={locked ? 'Unlock' : 'Lock'} variant="secondary" size="md" onPress={() => change(onToggleLock)} />
          </View>
          <Button
            label="Open planner"
            variant="ghost"
            size="md"
            onPress={() => {
              onClose();
              onOpenPlanner();
            }}
          />
        </>
      )}
    </View>
  );
}
