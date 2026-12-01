import { Pressable, StyleSheet, View } from 'react-native';

import { byHour, sumMacros, type NutritionEntry, type PlanMeal } from '@/domain';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, space } from '@/theme/tokens';
import { haptics, Icon, Text } from '@/ui';
import { HourCard, PlannedCard } from './EntryCard';

const DAY_LETTERS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

export function hourLabel(h: number) {
  const suffix = h < 12 ? 'AM' : 'PM';
  return `${h % 12 === 0 ? 12 : h % 12} ${suffix}`;
}

/** Monday to Sunday pills; the selected day inverts, a dot marks days with food logged. */
export function WeekStrip({ days, selected, today, logged, onSelect }: { days: string[]; selected: string; today: string; logged: Set<string>; onSelect: (d: string) => void }) {
  const { c } = useTheme();
  return (
    <View style={{ flexDirection: 'row', gap: 6 }}>
      {days.map((d, i) => {
        const on = d === selected;
        const num = Number(d.slice(8));
        return (
          <Pressable
            key={d}
            accessibilityRole="button"
            accessibilityState={{ selected: on }}
            accessibilityLabel={`${d}${d === today ? ', today' : ''}${logged.has(d) ? ', food logged' : ''}`}
            onPress={() => {
              haptics.select();
              onSelect(d);
            }}
            style={{ flex: 1, alignItems: 'center', gap: 4, paddingVertical: 8, borderRadius: radius.chip, backgroundColor: on ? c.primaryBtnBg : c.surface }}>
            <Text variant="label" color={on ? c.primaryBtnText : c.textSecondary} style={{ letterSpacing: 0.5 }}>
              {DAY_LETTERS[i]}
            </Text>
            <Text variant="bodyStrong" color={on ? c.primaryBtnText : d === today ? c.accentGreen : c.textPrimary}>
              {num}
            </Text>
            <View style={{ width: 4, height: 4, borderRadius: 2, backgroundColor: logged.has(d) ? (on ? c.primaryBtnText : c.accentGreen) : 'transparent' }} />
          </Pressable>
        );
      })}
    </View>
  );
}

/** Hourly timeline: a header per visible hour (time, a + button), then that hour's foods and any planned meals still to eat. */
export function Timeline({
  entries,
  hours,
  planned = [],
  onAdd,
  onEntry,
  onPlanned,
}: {
  entries: NutritionEntry[];
  hours: number[];
  planned?: PlanMeal[];
  onAdd: (hour: number) => void;
  onEntry: (e: NutritionEntry) => void;
  onPlanned?: (m: PlanMeal) => void;
}) {
  const { c } = useTheme();
  const grouped = byHour(entries);
  return (
    <View style={{ gap: space.md }}>
      {hours.map((h) => {
        const list = grouped[h] ?? [];
        const plans = planned.filter((m) => m.hour === h);
        return (
          <View key={h} style={{ gap: space.sm }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
              <Text variant="label" tone={list.length ? 'primary' : 'secondary'} style={{ minWidth: 44 }}>
                {hourLabel(h)}
              </Text>
              <View style={{ flex: 1, height: StyleSheet.hairlineWidth, backgroundColor: c.border }} />
              {list.length ? (
                <Text variant="caption" tone="secondary" style={{ fontVariant: ['tabular-nums'] }} accessibilityLabel={`${sumMacros(list).kcal} calories at ${hourLabel(h)}`}>
                  {sumMacros(list).kcal.toLocaleString('en-US')} kcal
                </Text>
              ) : null}
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Add food at ${hourLabel(h)}`}
                onPress={() => {
                  haptics.tap();
                  onAdd(h);
                }}
                hitSlop={8}
                style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: c.surface2, alignItems: 'center', justifyContent: 'center' }}>
                <Icon name="plus" size={13} color={c.textPrimary} />
              </Pressable>
            </View>
            {list.length ? <HourCard entries={list} onEntry={onEntry} /> : null}
            {plans.map((m) => (
              <PlannedCard key={m.key} meal={m} onPress={() => onPlanned?.(m)} />
            ))}
          </View>
        );
      })}
    </View>
  );
}
