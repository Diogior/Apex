import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  buildPlanDay,
  dayTargets,
  defaultPlanSettings,
  describePlanIssues,
  planVersionFor,
  targetFor,
  type EngineUser,
  type PlanAlt,
  type PlanDayType,
  type PlanMeal,
  type PlanSettings,
  type PlanSlot,
  type PlanVersion,
} from '@/domain';
import { useDay } from '@/features/nutrition/useDay';
import { MealCard } from '@/features/nutrition/planner/MealCard';
import { SettingsForm } from '@/features/nutrition/planner/SettingsForm';
import { SwapSheet, type SwapTarget } from '@/features/nutrition/planner/SwapSheet';
import { useFoodsStore } from '@/state/foods';
import { useMealPlanStore } from '@/state/mealplan';
import { engineUser, useProfileStore } from '@/state/profile';
import { today } from '@/state/nutrition';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, space } from '@/theme/tokens';
import { Button, Chip, Icon, Text } from '@/ui';

/** Your meal plan: a training-day plan and a rest-day plan, built to your targets. */
export default function MealPlanScreen() {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const store = useMealPlanStore();
  const { settings, plan } = store;
  const saved = useFoodsStore((s) => s.saved);
  const created = useFoodsStore((s) => s.created);
  const web = useProfileStore((s) => s.web);
  const todayType = useDay(today()).dayType;

  const [dayType, setDayType] = useState<PlanDayType>(todayType);
  const [version, setVersion] = useState<PlanVersion>(() => planVersionFor(today(), !!settings?.rotate));
  const [editing, setEditing] = useState(false);
  const [swap, setSwap] = useState<SwapTarget | null>(null);

  const library = useMemo(() => [...saved, ...created], [saved, created]);
  const targets = useMemo(() => dayTargets(engineUser(web) as EngineUser), [web]);
  const target = targetFor(targets, dayType === 'train');
  const day = useMemo(() => (settings ? buildPlanDay({ settings, plan, dayType, version: settings.rotate ? version : 'A', target, library }) : null), [settings, plan, dayType, version, target, library]);
  const v: PlanVersion = settings?.rotate ? version : 'A';

  const save = (s: PlanSettings) => {
    // The first setup also turns the plan on, so the planned meals appear on the timeline.
    if (!settings) store.setShowPlan(true);
    store.saveSettings(s);
    setEditing(false);
  };
  const pick = (meal: PlanMeal, slot: PlanSlot, alt: PlanAlt) => store.chooseFood(meal.key, meal, slot, alt.id);

  const header = (
    <View style={{ paddingTop: insets.top + space.md, paddingHorizontal: space.lg, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
      <Text variant="title" accessibilityRole="header">
        Meal plan
      </Text>
      <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={() => router.back()} hitSlop={10} style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: c.surface2, alignItems: 'center', justifyContent: 'center' }}>
        <Icon name="close" size={16} color={c.textPrimary} />
      </Pressable>
    </View>
  );
  const body = { padding: space.lg, gap: space.lg, paddingBottom: insets.bottom + space.xxl } as const;

  if (!settings || editing) {
    return (
      <View style={{ flex: 1, backgroundColor: c.bg }}>
        {header}
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={body}>
          <Text variant="body" tone="secondary">
            {settings ? 'Change how your plan is built. Changing the number of meals or their times rebuilds your plan.' : 'Tell APEX when you eat and train. It builds a training-day plan and a rest-day plan to your calorie and macro targets.'}
          </Text>
          <SettingsForm initial={settings ?? defaultPlanSettings()} submitLabel={settings ? 'Save settings' : 'Build my plan'} onSubmit={save} onCancel={settings ? () => setEditing(false) : undefined} />
        </ScrollView>
      </View>
    );
  }

  const notes = day && !day.ok ? describePlanIssues(day.issues) : [];

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      {header}
      <ScrollView contentContainerStyle={body}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
          <Chip label="Training day" selected={dayType === 'train'} onPress={() => setDayType('train')} />
          <Chip label="Rest day" selected={dayType === 'rest'} onPress={() => setDayType('rest')} />
          {settings.rotate ? <Chip label="Plan A" selected={v === 'A'} onPress={() => setVersion('A')} /> : null}
          {settings.rotate ? <Chip label="Plan B" selected={v === 'B'} onPress={() => setVersion('B')} /> : null}
        </View>

        {day ? (
          <View style={{ backgroundColor: c.surface, borderRadius: radius.card, padding: space.md, gap: 4 }}>
            <Text variant="label" tone="secondary">
              Planned {dayType === 'train' ? 'training' : 'rest'} day
            </Text>
            <Text variant="heading" accessibilityLabel={`Planned ${day.totals.kcal} of ${day.target.kcal} calories`}>
              {day.totals.kcal} / {day.target.kcal} kcal
            </Text>
            <Text variant="body" tone="secondary">
              P {day.totals.p}/{day.target.p} g · C {day.totals.c}/{day.target.c} g · F {day.totals.f}/{day.target.f} g
            </Text>
            {day.ok ? (
              <Text variant="caption" tone="green" accessibilityLiveRegion="polite">
                On target
              </Text>
            ) : (
              notes.map((n) => (
                <Text key={n} variant="caption" color={c.accentYellow} accessibilityLiveRegion="polite">
                  {n}
                </Text>
              ))
            )}
          </View>
        ) : null}

        {day?.meals.map((m) => (
          <MealCard
            key={m.key}
            meal={m}
            onSwap={(item) => setSwap({ meal: m, item })}
            onReroll={() => store.reroll(m.key)}
            onToggleLock={() => (m.state === 'locked' ? store.unlock(m.key) : store.lock(m.key, m))}
          />
        ))}

        <View style={{ gap: space.sm }}>
          <Button label="New plan" variant="secondary" size="md" onPress={() => store.newDay(dayType, v)} />
          <Button label="Settings" variant="ghost" size="md" onPress={() => setEditing(true)} />
        </View>
      </ScrollView>

      <SwapSheet target={swap} settings={settings} library={library} onPick={pick} onClose={() => setSwap(null)} />
    </View>
  );
}
