import { Pressable, View } from 'react-native';

import { byHour, entryMacros, type NutritionEntry, type PlanMeal } from '@/domain';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, space } from '@/theme/tokens';
import { haptics, Icon, Text } from '@/ui';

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

function EntryRow({ e, onPress }: { e: NutritionEntry; onPress: () => void }) {
  const { c } = useTheme();
  const m = entryMacros(e);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${e.name}, ${m.kcal} calories. Tap to edit.`}
      onPress={() => {
        haptics.tap();
        onPress();
      }}
      style={({ pressed }) => ({ backgroundColor: c.surface, borderRadius: radius.card, padding: space.md, gap: 4, opacity: pressed ? 0.85 : 1 })}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: space.md }}>
        <Text variant="bodyStrong" numberOfLines={1} style={{ flex: 1 }}>
          {e.name}
          {e.servings !== 1 ? ` × ${e.servings}` : ''}
        </Text>
        <Text variant="bodyStrong">{m.kcal} kcal</Text>
      </View>
      <View style={{ flexDirection: 'row', gap: space.md }}>
        <Text variant="caption" color={c.accentPurple}>
          P {m.p}g
        </Text>
        <Text variant="caption" color={c.accentGreen}>
          C {m.c}g
        </Text>
        <Text variant="caption" color={c.accentYellow}>
          F {m.f}g
        </Text>
      </View>
    </Pressable>
  );
}

/** A planned meal that hasn't been eaten: faded with a dashed edge. Tap to log it. */
function PlannedRow({ meal, onPress }: { meal: PlanMeal; onPress: () => void }) {
  const { c } = useTheme();
  const t = meal.totals;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Planned ${meal.title}, ${t.kcal} calories. Tap to log.`}
      onPress={() => {
        haptics.tap();
        onPress();
      }}
      style={({ pressed }) => ({ borderWidth: 1, borderStyle: 'dashed', borderColor: c.textMuted, borderRadius: radius.card, padding: space.md, gap: 4, opacity: pressed ? 0.8 : 0.62 })}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: space.md }}>
        <View style={{ flex: 1, gap: 1 }}>
          <Text variant="label" tone="muted">
            Planned
          </Text>
          <Text variant="bodyStrong" numberOfLines={1}>
            {meal.title}
          </Text>
        </View>
        <Text variant="bodyStrong">{t.kcal} kcal</Text>
      </View>
      <Text variant="caption" tone="secondary" numberOfLines={2}>
        {meal.items.map((i) => `${i.name} ${i.label}`).join(' · ')}
      </Text>
      <Text variant="caption" tone="muted">
        P {Math.round(t.p)}g · C {Math.round(t.c)}g · F {Math.round(t.f)}g
      </Text>
    </Pressable>
  );
}

/** Hourly timeline: a row per visible hour with a + button, that hour's entries, and any planned meals still to eat. */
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
    <View style={{ gap: space.sm }}>
      {hours.map((h) => (
        <View key={h} style={{ flexDirection: 'row', gap: space.md, alignItems: 'flex-start' }}>
          <Text variant="caption" tone="secondary" style={{ width: 44, paddingTop: 10 }}>
            {hourLabel(h)}
          </Text>
          <View style={{ flex: 1, gap: space.sm }}>
            {(grouped[h] ?? []).map((e) => (
              <EntryRow key={e.id} e={e} onPress={() => onEntry(e)} />
            ))}
            {planned
              .filter((m) => m.hour === h)
              .map((m) => (
                <PlannedRow key={m.key} meal={m} onPress={() => onPlanned?.(m)} />
              ))}
            {!grouped[h] && !planned.some((m) => m.hour === h) ? <View style={{ height: 1, backgroundColor: c.border, marginTop: 20 }} /> : null}
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Add food at ${hourLabel(h)}`}
            onPress={() => {
              haptics.tap();
              onAdd(h);
            }}
            hitSlop={6}
            style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: c.surface2, alignItems: 'center', justifyContent: 'center' }}>
            <Icon name="plus" size={16} color={c.textPrimary} />
          </Pressable>
        </View>
      ))}
    </View>
  );
}
