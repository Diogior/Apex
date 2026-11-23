import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, TextInput, View } from 'react-native';

import { cleanWorkout, defaultEntry, getExercise, type CustomEntry, type CustomWorkout } from '@/domain';
import { ExercisePickerSheet } from '@/features/builder/ExercisePicker';
import { useCustomStore } from '@/state/custom';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, space } from '@/theme/tokens';
import { BackButton, Button, Card, Icon, Screen, Stepper, Text, haptics } from '@/ui';

type Draft = { id?: string; title: string; series: { exercises: CustomEntry[] }[] };

const repsText = (e: CustomEntry) => ('seconds' in e.reps ? `${e.reps.seconds}` : e.reps.min === e.reps.max ? `${e.reps.min}` : `${e.reps.min}–${e.reps.max}`);
const seriesKind = (n: number) => (n === 1 ? 'Straight sets' : n === 2 ? 'Superset' : 'Triset');

/** Workout builder: name it, add exercises, set sets and reps, group them into supersets, save. Saved workouts show under On Demand → Mine. */
export default function Builder() {
  const { c } = useTheme();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const saved = useCustomStore((s) => s.workouts.find((w) => w.id === id));
  const save = useCustomStore((s) => s.saveWorkout);
  const remove = useCustomStore((s) => s.removeWorkout);
  // Added exercises go to a new series, or to the series the "Add to" button was pressed on.
  const [draft, setDraft] = useState<Draft>(() => (saved ? { id: saved.id, title: saved.title, series: saved.series.map((s) => ({ exercises: s.exercises.map((e) => ({ ...e })) })) } : { title: '', series: [] }));
  const [picking, setPicking] = useState<number | 'new' | null>(null);

  const ready = !!cleanWorkout({ ...draft, id: draft.id ?? 'draft' });
  const change = (fn: (d: Draft) => Draft) => setDraft((d) => fn(d));
  const setEntry = (si: number, ei: number, patch: Partial<CustomEntry>) =>
    change((d) => ({ ...d, series: d.series.map((s, i) => (i === si ? { exercises: s.exercises.map((e, j) => (j === ei ? ({ ...e, ...patch } as CustomEntry) : e)) } : s)) }));
  const removeEntry = (si: number, ei: number) =>
    change((d) => ({ ...d, series: d.series.map((s, i) => (i === si ? { exercises: s.exercises.filter((_, j) => j !== ei) } : s)).filter((s) => s.exercises.length) }));
  const moveSeries = (i: number, delta: number) => {
    const to = i + delta;
    if (to < 0 || to >= draft.series.length) return;
    haptics.select();
    change((d) => {
      const next = [...d.series];
      [next[i], next[to]] = [next[to], next[i]];
      return { ...d, series: next };
    });
  };
  const add = (exerciseId: string) => {
    const entry = defaultEntry(exerciseId);
    change((d) => (typeof picking === 'number' && d.series[picking] ? { ...d, series: d.series.map((s, i) => (i === picking ? { exercises: [...s.exercises, entry] } : s)) } : { ...d, series: [...d.series, { exercises: [entry] }] }));
  };

  const onSave = () => {
    const w = save({ ...draft, createdAt: 0, updatedAt: 0 } as Omit<CustomWorkout, 'id'> & { id?: string });
    if (!w) return;
    haptics.success();
    router.back();
  };
  const onDelete = () =>
    Alert.alert('Delete this workout?', 'Your logged history stays.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => {
          if (draft.id) remove(draft.id);
          router.back();
        },
      },
    ]);

  return (
    <>
      <Screen title={draft.id ? 'Edit workout' : 'Workout builder'} subtitle="Saved under On Demand → Mine" right={<BackButton to="/workout" label="Back to Workout" />}>
        <View style={{ backgroundColor: c.surface, borderRadius: radius.card, paddingHorizontal: space.md, height: 52, justifyContent: 'center' }}>
          <TextInput accessibilityLabel="Workout name" value={draft.title} onChangeText={(title) => change((d) => ({ ...d, title }))} placeholder="Workout name" placeholderTextColor={c.textMuted} maxLength={60} style={{ color: c.textPrimary, fontSize: 17 }} />
        </View>

        {draft.series.length === 0 ? (
          <Card>
            <Text variant="body" tone="secondary">
              Add exercises from the library, or create your own. Put two or three in one series to make a superset.
            </Text>
          </Card>
        ) : (
          <View style={{ gap: space.md }}>
            {draft.series.map((s, si) => (
              <Card key={si} style={{ gap: space.md }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                  <Text variant="label" tone="secondary">
                    {`${String.fromCharCode(65 + si)} · ${seriesKind(s.exercises.length)}`}
                  </Text>
                  <View style={{ flexDirection: 'row', gap: 6 }}>
                    <Pressable accessibilityRole="button" accessibilityLabel={`Move series ${String.fromCharCode(65 + si)} up`} disabled={si === 0} onPress={() => moveSeries(si, -1)} style={{ width: 34, height: 34, borderRadius: radius.chip, backgroundColor: c.surface2, alignItems: 'center', justifyContent: 'center', opacity: si === 0 ? 0.3 : 1 }}>
                      <Icon name="up" size={14} />
                    </Pressable>
                    <Pressable accessibilityRole="button" accessibilityLabel={`Move series ${String.fromCharCode(65 + si)} down`} disabled={si === draft.series.length - 1} onPress={() => moveSeries(si, 1)} style={{ width: 34, height: 34, borderRadius: radius.chip, backgroundColor: c.surface2, alignItems: 'center', justifyContent: 'center', opacity: si === draft.series.length - 1 ? 0.3 : 1 }}>
                      <Icon name="down" size={14} />
                    </Pressable>
                  </View>
                </View>
                {s.exercises.map((e, ei) => {
                  const cat = getExercise(e.exerciseId);
                  return (
                    <View key={ei} style={{ gap: space.sm, paddingTop: ei ? space.md : 0, borderTopWidth: ei ? 1 : 0, borderTopColor: c.border }}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
                        <Text variant="bodyStrong" style={{ flex: 1 }}>
                          {cat?.name ?? 'Removed exercise'}
                        </Text>
                        <Pressable accessibilityRole="button" accessibilityLabel={`Remove ${cat?.name ?? 'exercise'}`} hitSlop={10} onPress={() => removeEntry(si, ei)}>
                          <Icon name="trash" size={16} color={c.textSecondary} />
                        </Pressable>
                      </View>
                      <Stepper label="Sets" value={e.sets} text={`${e.sets}`} min={1} max={10} step={1} onChange={(sets) => setEntry(si, ei, { sets })} />
                      {'min' in e.reps ? (
                        <>
                          <Stepper label="Reps from" value={e.reps.min} text={`${e.reps.min}`} min={1} max={50} step={1} onChange={(min) => setEntry(si, ei, { reps: { min, max: Math.max(min, (e.reps as { max: number }).max) } })} />
                          <Stepper label="Reps to" value={e.reps.max} text={`${e.reps.max}`} min={1} max={50} step={1} onChange={(max) => setEntry(si, ei, { reps: { min: Math.min(max, (e.reps as { min: number }).min), max } })} />
                        </>
                      ) : (
                        <Text variant="caption" tone="secondary">{`${repsText(e)} seconds`}</Text>
                      )}
                    </View>
                  );
                })}
                {s.exercises.length < 3 ? <Button label="Add to this series" variant="ghost" size="md" icon="plus" onPress={() => setPicking(si)} /> : null}
              </Card>
            ))}
          </View>
        )}

        <View style={{ gap: space.sm }}>
          <Button label="Add exercise" variant="secondary" icon="plus" onPress={() => setPicking('new')} />
          <Button label="Save workout" disabled={!ready} onPress={onSave} />
          {draft.id ? <Button label="Delete workout" variant="ghost" onPress={onDelete} /> : null}
        </View>
      </Screen>
      <ExercisePickerSheet visible={picking !== null} onPick={add} onClose={() => setPicking(null)} />
    </>
  );
}
