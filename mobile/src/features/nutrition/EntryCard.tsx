import { Pressable, StyleSheet, View } from 'react-native';

import { entryMacros, macroSplit, type EntrySource, type Macros, type NutritionEntry, type PlanMeal } from '@/domain';
import { useTheme } from '@/theme/ThemeProvider';
import { font, radius, space } from '@/theme/tokens';
import { haptics, Icon, Text, type IconName } from '@/ui';

// Foods on the nutrition timeline. An hour's foods share one card, a row each: name and how it was logged on the
// left, calories and macros on the right. Totals live in the hour header, so nothing repeats per card.

const SOURCE_ICON: Record<EntrySource, IconName> = {
  ai: 'sparkles',
  photo: 'camera',
  search: 'search',
  barcode: 'barcode',
  label: 'barcode',
  quick: 'bolt',
  created: 'notes',
  recipe: 'library',
  copy: 'copy',
  plan: 'calendar',
  v1: 'history',
};

const fmt = (n: number) => String(Math.round(n));

/** Calories split into protein, carbs and fat, as one bar of three segments. */
export function MacroSplitBar({ m, height = 6 }: { m: Pick<Macros, 'p' | 'c' | 'f'>; height?: number }) {
  const { c } = useTheme();
  const s = macroSplit(m);
  const parts = [
    { key: 'p', frac: s.p, color: c.accentPurple },
    { key: 'c', frac: s.c, color: c.accentGreen },
    { key: 'f', frac: s.f, color: c.accentYellow },
  ].filter((x) => x.frac > 0);
  return (
    <View style={{ flexDirection: 'row', gap: 3, height, borderRadius: height / 2, overflow: 'hidden', backgroundColor: parts.length ? 'transparent' : c.surface2 }}>
      {parts.map((x) => (
        <View key={x.key} style={{ flex: x.frac, backgroundColor: x.color, borderRadius: height / 2 }} />
      ))}
    </View>
  );
}

/** "32g P  40g C  12g F" with a colour dot each, matching the split bar. */
export function MacroLegend({ m }: { m: Pick<Macros, 'p' | 'c' | 'f'> }) {
  const { c } = useTheme();
  const items = [
    { key: 'P', v: m.p, color: c.accentPurple },
    { key: 'C', v: m.c, color: c.accentGreen },
    { key: 'F', v: m.f, color: c.accentYellow },
  ];
  return (
    <View style={{ flexDirection: 'row', gap: space.md }}>
      {items.map((x) => (
        <View key={x.key} style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
          <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: x.color }} />
          <Text variant="caption">{fmt(x.v)}g</Text>
          <Text variant="caption" tone="secondary">
            {x.key}
          </Text>
        </View>
      ))}
    </View>
  );
}

const SOURCE_NAME: Record<EntrySource, string> = {
  ai: 'AI log',
  photo: 'Photo',
  search: 'Search',
  barcode: 'Scanned',
  label: 'Label',
  quick: 'Quick add',
  created: 'My food',
  recipe: 'Recipe',
  copy: 'Copied',
  plan: 'Meal plan',
  v1: 'Logged',
};

/** Short line under the name: the meal, the amount, how many foods. Falls back to how it was logged. */
function subtitle(e: NutritionEntry): string {
  const parts: string[] = [];
  if (e.meal && e.meal !== e.name) parts.push(e.meal);
  if (e.servings !== 1) parts.push(`${e.servings} servings`);
  else if (e.serving) parts.push(e.serving);
  if (e.items && e.items.length > 1) parts.push(`${e.items.length} foods`);
  else if (e.items?.length === 1 && e.items[0].qty_g > 0) parts.push(`${e.items[0].qty_g} g`);
  return parts.join(' · ') || SOURCE_NAME[e.source] || '';
}

/** "32p 52c 9f": grams in the text colour, each letter in its macro's colour. */
export function MacroInline({ m }: { m: Pick<Macros, 'p' | 'c' | 'f'> }) {
  const { c } = useTheme();
  const part = (v: number, k: string, color: string) => (
    <>
      {fmt(v)}
      <Text variant="caption" color={color} style={{ fontFamily: font.bold }}>
        {k}
      </Text>
    </>
  );
  return (
    <Text variant="caption" tone="secondary" numberOfLines={1} style={{ fontVariant: ['tabular-nums'] }}>
      {part(m.p, 'p', c.accentPurple)}
      {'  '}
      {part(m.c, 'c', c.accentGreen)}
      {'  '}
      {part(m.f, 'f', c.accentYellow)}
    </Text>
  );
}

function EntryLine({ e, first, onPress }: { e: NutritionEntry; first: boolean; onPress: () => void }) {
  const { c } = useTheme();
  const m = entryMacros(e);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${e.name}, ${m.kcal} calories, protein ${m.p} grams, carbs ${m.c} grams, fat ${m.f} grams. Tap to edit.`}
      onPress={() => {
        haptics.tap();
        onPress();
      }}
      style={({ pressed }) => ({ backgroundColor: pressed ? c.surface2 : 'transparent', paddingHorizontal: space.lg })}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: 14, borderTopWidth: first ? 0 : StyleSheet.hairlineWidth, borderTopColor: c.border }}>
        <View style={{ flex: 1, gap: 3 }}>
          <Text variant="bodyStrong" numberOfLines={1}>
            {e.name}
          </Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
            <Icon name={SOURCE_ICON[e.source] ?? 'nutrition'} size={11} color={c.textSecondary} />
            <Text variant="caption" tone="secondary" numberOfLines={1} style={{ flexShrink: 1 }}>
              {subtitle(e)}
            </Text>
          </View>
        </View>
        <View style={{ alignItems: 'flex-end', gap: 3 }}>
          <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 3 }}>
            <Text variant="bodyStrong" style={{ fontSize: 17, fontVariant: ['tabular-nums'] }}>
              {m.kcal}
            </Text>
            <Text variant="caption" tone="secondary">
              kcal
            </Text>
          </View>
          <MacroInline m={m} />
        </View>
      </View>
    </Pressable>
  );
}

/** One hour's foods in one card, a row each (tap to edit). The hour's total sits in the timeline's hour header. */
export function HourCard({ entries, onEntry }: { entries: NutritionEntry[]; onEntry: (e: NutritionEntry) => void }) {
  const { c } = useTheme();
  return (
    <View style={{ backgroundColor: c.surface, borderRadius: radius.card, overflow: 'hidden' }}>
      {entries.map((e, i) => (
        <EntryLine key={e.id} e={e} first={i === 0} onPress={() => onEntry(e)} />
      ))}
    </View>
  );
}

/** A planned meal not eaten yet: a dashed outline with its foods, faded until it's logged. Tap to log it. */
export function PlannedCard({ meal, onPress }: { meal: PlanMeal; onPress: () => void }) {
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
      style={({ pressed }) => ({ borderWidth: 1, borderStyle: 'dashed', borderColor: c.textMuted, borderRadius: radius.card, paddingHorizontal: space.lg, paddingVertical: 14, gap: 3, opacity: pressed ? 0.9 : 0.75 })}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
        <View style={{ flex: 1, gap: 3 }}>
          <Text variant="label" tone="secondary">
            Planned · tap to log
          </Text>
          <Text variant="bodyStrong" numberOfLines={1}>
            {meal.title}
          </Text>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 3 }}>
          <Text variant="bodyStrong" style={{ fontSize: 17, fontVariant: ['tabular-nums'] }}>
            {t.kcal}
          </Text>
          <Text variant="caption" tone="secondary">
            kcal
          </Text>
        </View>
      </View>
      <Text variant="caption" tone="secondary" numberOfLines={1}>
        {meal.items.map((i) => i.name).join(', ')}
      </Text>
    </Pressable>
  );
}
