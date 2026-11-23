import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, TextInput, View } from 'react-native';

import { EQUIPMENT_LABELS, EXERCISE_LIST, MUSCLES, MUSCLE_LABELS } from '@/domain';
import { useCustomStore } from '@/state/custom';
import { availableKit, emptyLibraryFilter, filterExercises, type LibraryFilter } from '@/features/library/library';
import { useProgramStore } from '@/state/program';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, space } from '@/theme/tokens';
import { BackButton, Card, Chip, Icon, Screen, Text } from '@/ui';
import { EmptyState } from '@/ui/EmptyState';

const EQUIPMENT_ORDER = ['barbell', 'dumbbell', 'cable', 'machine', 'smith', 'bodyweight', 'plateLoaded'];

/** Exercise library (step 7e): search and filter the shared catalog. */
export default function Library() {
  const { c } = useTheme();
  const [filter, setFilter] = useState<LibraryFilter>(emptyLibraryFilter);
  const equipmentSetting = useProgramStore((s) => s.equipment);
  const kit = useMemo(() => availableKit(equipmentSetting), [equipmentSetting]);
  const mine = useCustomStore((s) => s.exercises);
  const all = useMemo(() => [...EXERCISE_LIST, ...mine], [mine]);
  const results = useMemo(() => filterExercises(all, filter, kit), [all, filter, kit]);

  return (
    <Screen title="Exercise library" subtitle={`${results.length} of ${all.length} exercises`} right={<BackButton to="/workout" label="Back to Workout" />}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm, backgroundColor: c.surface, borderRadius: radius.chip, paddingHorizontal: space.md, height: 44 }}>
        <Icon name="search" size={16} color={c.textSecondary} />
        <TextInput
          value={filter.query}
          onChangeText={(query) => setFilter((f) => ({ ...f, query }))}
          placeholder="Search exercises"
          placeholderTextColor={c.textMuted}
          style={{ flex: 1, color: c.textPrimary, fontSize: 15 }}
        />
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.sm }} style={{ marginHorizontal: -space.lg, paddingHorizontal: space.lg }}>
        <Chip label="All muscles" selected={!filter.muscle} onPress={() => setFilter((f) => ({ ...f, muscle: null }))} />
        {MUSCLES.map((m) => (
          <Chip key={m} label={MUSCLE_LABELS[m]} selected={filter.muscle === m} onPress={() => setFilter((f) => ({ ...f, muscle: f.muscle === m ? null : m }))} />
        ))}
      </ScrollView>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.sm }} style={{ marginHorizontal: -space.lg, paddingHorizontal: space.lg }}>
        <Chip label="All equipment" selected={!filter.equipment} onPress={() => setFilter((f) => ({ ...f, equipment: null }))} />
        {EQUIPMENT_ORDER.map((e) => (
          <Chip key={e} label={EQUIPMENT_LABELS[e] ?? e} selected={filter.equipment === e} onPress={() => setFilter((f) => ({ ...f, equipment: f.equipment === e ? null : e }))} />
        ))}
        <Chip label="Available with my gym" selected={filter.availableOnly} onPress={() => setFilter((f) => ({ ...f, availableOnly: !f.availableOnly }))} />
        <Chip label="Custom" selected={filter.customOnly} onPress={() => setFilter((f) => ({ ...f, customOnly: !f.customOnly }))} />
      </ScrollView>

      {results.length === 0 ? (
        <EmptyState icon="search" title="No matches" body="Try a different search or filter." />
      ) : (
        <View style={{ gap: space.sm }}>
          {results.map((e) => (
            <Pressable key={e.id} accessibilityRole="button" onPress={() => router.push({ pathname: '/workout/library/[id]', params: { id: e.id } })}>
              <Card style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
                <View style={{ flex: 1, gap: 2 }}>
                  <Text variant="bodyStrong">{e.name}</Text>
                  <Text variant="caption" tone="secondary">
                    {`${MUSCLE_LABELS[e.primary[0]] ?? e.primary[0]} · ${EQUIPMENT_LABELS[e.equipment] ?? e.equipment}`}
                  </Text>
                </View>
                <Icon name="chevronRight" size={14} color={c.textMuted} />
              </Card>
            </Pressable>
          ))}
        </View>
      )}
    </Screen>
  );
}
