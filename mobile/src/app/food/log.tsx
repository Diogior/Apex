import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { entryFromFood, entryMacros, mealEntries, type LibraryFood, type NutritionEntry, type SavedMeal } from '@/domain';
import { AiLogTab, mealForHour } from '@/features/nutrition/AiLogTab';
import { CreatedTab, RecipesTab, SavedTab } from '@/features/nutrition/LibraryTabs';
import { SearchTab } from '@/features/nutrition/SearchTab';
import { hourLabel } from '@/features/nutrition/Timeline';
import { useToast } from '@/features/nutrition/toast';
import { today, useNutritionStore } from '@/state/nutrition';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';
import { Chip, Icon, Text } from '@/ui';
import { EmptyState } from '@/ui/EmptyState';

const TABS = [
  { id: 'ai', label: 'AI log' },
  { id: 'search', label: 'Search' },
  { id: 'scan', label: 'Scan' },
  { id: 'saved', label: 'Saved' },
  { id: 'created', label: 'Created' },
  { id: 'recipes', label: 'Recipes' },
] as const;
type TabId = (typeof TABS)[number]['id'];

const SCAN_SOON = { icon: 'barcode' as const, title: 'Scanning is coming', body: 'Scan a barcode or a nutrition label with the camera. It arrives in the next part of this step.' };

export default function LogFood() {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ date?: string; hour?: string; tab?: string }>();
  const date = params.date ?? today();
  const hour = Math.min(23, Math.max(0, Number(params.hour ?? new Date().getHours()) || 0));
  const [tab, setTab] = useState<TabId>(TABS.some((t) => t.id === params.tab) ? (params.tab as TabId) : 'ai');

  const save = (e: NutritionEntry) => {
    useNutritionStore.getState().add(e);
    // The tab adds a nudge from the day's new totals, since it knows the day type.
    useToast.getState().show({ text: `Logged ${e.name} · ${entryMacros(e).kcal} kcal`, nudge: true });
    router.back();
  };

  const logFood = (food: LibraryFood, servings: number) => save(entryFromFood(food, servings, { date, hour, meal: mealForHour(hour) }));
  const logMeal = (m: SavedMeal) => {
    const list = mealEntries(m, { date, hour, meal: mealForHour(hour) });
    if (!list.length) return;
    useNutritionStore.getState().addMany(list);
    useToast.getState().show({ text: `Logged ${m.name} · ${list.reduce((n, e) => n + entryMacros(e).kcal, 0)} kcal`, nudge: true });
    router.back();
  };

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, backgroundColor: c.bg }}>
      <View style={{ paddingTop: insets.top + space.md, paddingHorizontal: space.lg, gap: space.md }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <View>
            <Text variant="title" accessibilityRole="header">
              Log food
            </Text>
            <Text variant="caption" tone="secondary">
              {date === today() ? 'Today' : date} · {hourLabel(hour)}
            </Text>
          </View>
          <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={() => router.back()} hitSlop={10} style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: c.surface2, alignItems: 'center', justifyContent: 'center' }}>
            <Icon name="close" size={16} color={c.textPrimary} />
          </Pressable>
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.sm }}>
          {TABS.map((t) => (
            <Chip key={t.id} label={t.label} selected={tab === t.id} onPress={() => setTab(t.id)} />
          ))}
        </ScrollView>
      </View>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: space.lg, paddingBottom: insets.bottom + space.xxl }}>
        {tab === 'ai' ? <AiLogTab date={date} hour={hour} onSave={save} /> : null}
        {tab === 'search' ? <SearchTab actionLabel="Add to log" onPick={logFood} /> : null}
        {tab === 'scan' ? <EmptyState icon={SCAN_SOON.icon} title={SCAN_SOON.title} body={SCAN_SOON.body} /> : null}
        {tab === 'saved' ? <SavedTab onPick={logFood} onLogMeal={logMeal} /> : null}
        {tab === 'created' ? <CreatedTab onPick={logFood} /> : null}
        {tab === 'recipes' ? <RecipesTab onPick={logFood} /> : null}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
