import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';

import {
  addDays,
  entryFromParsed,
  entryMacros,
  foodFromEntry,
  itemFromFood,
  mealFromEntries,
  monthKey,
  quickEntry,
  sumItems,
  sumMacros,
  visibleHours,
  weekOf,
  type NutritionEntry,
  type QuickPortion,
} from '@/domain';
import { ensureMonth } from '@/data/nutritionSync';
import { MacroBar } from '@/features/nutrition/MacroViews';
import { CopyFoodsSheet, EntrySheet, MacroViewSheet, MealTimesSheet, QuickCalsSheet, recentDays, type CopyCandidate } from '@/features/nutrition/Sheets';
import { Timeline, WeekStrip, hourLabel } from '@/features/nutrition/Timeline';
import { useToast } from '@/features/nutrition/toast';
import { useDay } from '@/features/nutrition/useDay';
import { useAuthStore } from '@/state/auth';
import { useFoodsStore } from '@/state/foods';
import { entriesOn, today, useNutritionStore } from '@/state/nutrition';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, space } from '@/theme/tokens';
import { Chip, haptics, Icon, Screen, Text, useTabBarSpace } from '@/ui';

type Sheet = null | 'view' | 'times' | 'quick' | 'copy';

const prettyDate = (d: string) => {
  if (d === today()) return 'Today';
  if (d === addDays(today(), -1)) return 'Yesterday';
  if (d === addDays(today(), 1)) return 'Tomorrow';
  return new Date(Number(d.slice(0, 4)), Number(d.slice(5, 7)) - 1, Number(d.slice(8))).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
};

function Toast() {
  const { c } = useTheme();
  const toast = useToast((s) => s.toast);
  const clear = useToast((s) => s.clear);
  const bottom = useTabBarSpace();
  const day = useDay(today());
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(clear, toast.undo ? 5000 : 7000);
    return () => clearTimeout(t);
  }, [toast, clear]);
  if (!toast) return null;
  const nudge = toast.nudge ? day.nudges[0]?.text : undefined;
  return (
    <View pointerEvents="box-none" style={{ position: 'absolute', left: space.lg, right: space.lg, bottom: bottom - space.md }}>
      <View accessibilityLiveRegion="polite" style={{ backgroundColor: c.surface2, borderRadius: radius.card, padding: space.md, flexDirection: 'row', alignItems: 'center', gap: space.md, borderWidth: 1, borderColor: c.border }}>
        <View style={{ flex: 1, gap: 2 }}>
          <Text variant="bodyStrong">{toast.text}</Text>
          {nudge ? (
            <Text variant="caption" tone="secondary">
              {nudge}
            </Text>
          ) : null}
        </View>
        {toast.undo ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Undo"
            hitSlop={8}
            onPress={() => {
              toast.undo?.();
              clear();
            }}>
            <Text variant="bodyStrong" tone="green">
              Undo
            </Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

export default function Nutrition() {
  const { c } = useTheme();
  const [date, setDate] = useState(today());
  const [sheet, setSheet] = useState<Sheet>(null);
  const [editing, setEditing] = useState<NutritionEntry | null>(null);
  const day = useDay(date);
  const prefs = useNutritionStore((s) => s.prefs);
  const setPrefs = useNutritionStore((s) => s.setPrefs);
  const setDayType = useNutritionStore((s) => s.setDayType);
  const allEntries = useNutritionStore((s) => s.entries);
  const uid = useAuthStore((s) => s.uid);

  // Bring the viewed month in from the cloud when browsing past weeks.
  useEffect(() => {
    if (uid) ensureMonth(uid, monthKey(date)).catch(() => {});
  }, [uid, date]);

  const week = useMemo(() => weekOf(date), [date]);
  const logged = useMemo(() => new Set(Object.values(allEntries).map((e) => e.date)), [allEntries]);
  const hours = useMemo(() => visibleHours(day.entries, prefs), [day.entries, prefs]);
  const defaultHour = date === today() ? Math.min(23, Math.max(prefs.from, new Date().getHours())) : 12;

  const openLog = (hour: number, tab: string = 'ai') => router.push({ pathname: '/food/log', params: { date, hour: String(hour), tab } });

  const addQuick = (m: { kcal: number; p: number; c: number; f: number }) => {
    useNutritionStore.getState().add(quickEntry(m, { date, hour: defaultHour }));
    setSheet(null);
    useToast.getState().show({ text: `Added ${m.kcal} kcal`, nudge: true });
  };
  const addPortion = (p: QuickPortion) => {
    const it = itemFromFood(p.food, p.qty);
    const e = entryFromParsed({ items: [it], totals: sumItems([it]), confidence: 'medium', notes: '' }, { date, hour: defaultHour, name: p.label, source: 'quick' });
    useNutritionStore.getState().add(e);
    setSheet(null);
    useToast.getState().show({ text: `Added ${p.label} · ${entryMacros(e).kcal} kcal`, nudge: true });
  };

  const copyCandidates = useMemo<CopyCandidate[]>(
    () =>
      recentDays(date)
        .map((d) => {
          const list = Object.values(allEntries).filter((e) => e.date === d);
          return { date: d, label: prettyDate(d), kcal: sumMacros(list).kcal, count: list.length };
        })
        .filter((d) => d.count > 0),
    [allEntries, date],
  );
  const copyFrom = (from: string) => {
    const src = Object.values(allEntries).filter((e) => e.date === from);
    const now = Date.now();
    useNutritionStore.getState().addMany(src.map((e, i) => ({ ...e, id: `n_${now}_${i}_${Math.random().toString(36).slice(2, 6)}`, date, source: 'copy' as const, ts: now + i })));
    setSheet(null);
    useToast.getState().show({ text: `Copied ${src.length} ${src.length === 1 ? 'entry' : 'entries'} from ${prettyDate(from)}`, nudge: true });
  };

  const deleteEntry = (e: NutritionEntry) => {
    const removed = useNutritionStore.getState().remove(e.id);
    setEditing(null);
    if (removed) useToast.getState().show({ text: `Deleted ${removed.name}`, undo: () => useNutritionStore.getState().restore(removed) });
  };

  const chips: { label: string; icon: Parameters<typeof Chip>[0]['icon']; onPress: () => void }[] = [
    { label: 'AI log', icon: 'sparkles', onPress: () => openLog(defaultHour, 'ai') },
    { label: 'Search', icon: 'search', onPress: () => openLog(defaultHour, 'search') },
    { label: 'Scan', icon: 'barcode', onPress: () => openLog(defaultHour, 'scan') },
    { label: 'Quick Cals', icon: 'bolt', onPress: () => setSheet('quick') },
    { label: 'Copy Foods', icon: 'copy', onPress: () => setSheet('copy') },
    { label: 'Meal Times', icon: 'clock', onPress: () => setSheet('times') },
    { label: 'Macro View', icon: 'nutrition', onPress: () => setSheet('view') },
    { label: 'Meal Plan', icon: 'calendar', onPress: () => router.push('/food/plan') },
  ];

  return (
    <View style={{ flex: 1 }}>
      <Screen
        title="Nutrition"
        subtitle={prettyDate(date)}
        right={
          date !== today() ? (
            <Chip label="Today" onPress={() => setDate(today())} />
          ) : null
        }>
        <View style={{ gap: space.sm }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <Pressable accessibilityRole="button" accessibilityLabel="Previous week" hitSlop={10} onPress={() => setDate(addDays(date, -7))}>
              <Icon name="back" size={18} color={c.textSecondary} />
            </Pressable>
            <Text variant="caption" tone="secondary">
              {prettyDate(week[0]).replace(/^.*, /, '')} – {prettyDate(week[6]).replace(/^.*, /, '')}
            </Text>
            <Pressable accessibilityRole="button" accessibilityLabel="Next week" hitSlop={10} onPress={() => setDate(addDays(date, 7))}>
              <Icon name="chevronRight" size={18} color={c.textSecondary} />
            </Pressable>
          </View>
          <WeekStrip days={week} selected={date} today={today()} logged={logged} onSelect={setDate} />
        </View>

        <View style={{ gap: space.sm }}>
          <MacroBar view={prefs.view} progress={day.progress} />
          {day.cycling ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`${day.isTrainDay ? 'Training' : 'Rest'} day goals. Tap to switch.`}
              onPress={() => {
                haptics.select();
                setDayType(date, day.isTrainDay ? 'rest' : 'train');
              }}
              style={{ alignSelf: 'flex-start' }}>
              <Text variant="caption" tone="secondary">
                {day.isTrainDay ? 'Training day goals' : 'Rest day goals'} · tap to switch
              </Text>
            </Pressable>
          ) : null}
        </View>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.sm }} style={{ marginHorizontal: -space.lg }} contentInset={{ left: space.lg, right: space.lg }}>
          <View style={{ width: space.lg - space.sm }} />
          {chips.map((ch) => (
            <Chip key={ch.label} label={ch.label} icon={ch.icon} onPress={ch.onPress} />
          ))}
          <View style={{ width: space.lg - space.sm }} />
        </ScrollView>

        <Timeline entries={day.entries} hours={hours} onAdd={(h) => openLog(h)} onEntry={setEditing} />
      </Screen>

      <Toast />

      <MacroViewSheet
        visible={sheet === 'view'}
        onClose={() => setSheet(null)}
        view={prefs.view}
        onView={(view) => setPrefs({ view })}
        cycling={day.cycling}
        dayType={day.dayType}
        onDayType={(t) => setDayType(date, t)}
      />
      <MealTimesSheet visible={sheet === 'times'} onClose={() => setSheet(null)} prefs={prefs} onChange={setPrefs} />
      <QuickCalsSheet visible={sheet === 'quick'} onClose={() => setSheet(null)} hourText={hourLabel(defaultHour)} onAdd={addQuick} onPortion={addPortion} />
      <CopyFoodsSheet visible={sheet === 'copy'} onClose={() => setSheet(null)} candidates={copyCandidates} targetDate={prettyDate(date)} onCopy={copyFrom} />
      <EntrySheet
        entry={editing}
        onClose={() => setEditing(null)}
        onServings={(n) => {
          if (!editing) return;
          useNutritionStore.getState().update(editing.id, { servings: n });
          setEditing({ ...editing, servings: n });
        }}
        onDelete={() => editing && deleteEntry(editing)}
        onSaveFood={() => {
          if (!editing) return;
          useFoodsStore.getState().save(foodFromEntry(editing));
          useToast.getState().show({ text: `Saved ${editing.name} to Saved foods` });
        }}
        onSaveMeal={() => {
          if (!editing) return;
          const slot = entriesOn(useNutritionStore.getState().entries, editing.date).filter((e) => e.hour === editing.hour);
          const name = slot.map((e) => e.name).join(' + ').slice(0, 40) || editing.name;
          useFoodsStore.getState().upsertMeal(mealFromEntries(name, slot));
          useToast.getState().show({ text: `Saved “${name}” as a meal` });
        }}
      />
    </View>
  );
}
