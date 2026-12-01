import { useState } from 'react';
import { Dimensions, Pressable, ScrollView, TextInput, View } from 'react-native';

import { EQUIPMENT_LABELS, EXERCISE_LIST, MUSCLE_LABELS, type CatalogExercise } from '@/domain';
import { useCustomStore } from '@/state/custom';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, space } from '@/theme/tokens';
import { Button, Chip, Icon, Sheet, Text } from '@/ui';
import { ExerciseFormSheet } from './ExerciseForm';

const equipmentLabel = (e: string) => (e === 'plateLoaded' ? 'Plate-loaded' : EQUIPMENT_LABELS[e] ?? e);

function Row({ e, onPress }: { e: CatalogExercise; onPress: () => void }) {
  const { c } = useTheme();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`Add ${e.name}`} onPress={onPress} style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, backgroundColor: c.surface2, borderRadius: radius.chip, padding: space.md }}>
      <View style={{ flex: 1, gap: 2 }}>
        <Text variant="bodyStrong">{e.name}</Text>
        <Text variant="caption" tone="secondary">
          {`${MUSCLE_LABELS[e.primary[0]] ?? e.primary[0]} · ${equipmentLabel(e.equipment)}`}
        </Text>
      </View>
      <Icon name="plus" size={16} color={c.textSecondary} />
    </Pressable>
  );
}

/** The picker's contents, for use inside another sheet (opening a second sheet while one is closing freezes iOS). */
export function PickerBody({ onPick, onClose }: { onPick: (id: string) => void; onClose: () => void }) {
  const { c } = useTheme();
  const mine = useCustomStore((s) => s.exercises);
  const [query, setQuery] = useState('');
  const [tab, setTab] = useState<'library' | 'custom'>('library');
  const [form, setForm] = useState<'new' | null>(null);
  const q = query.trim().toLowerCase();
  const match = (e: CatalogExercise) => !q || e.name.toLowerCase().includes(q) || e.primary.some((m) => (MUSCLE_LABELS[m] ?? '').toLowerCase().includes(q));
  const library = EXERCISE_LIST.filter((e) => e.kind !== 'mobility' && match(e));
  const custom = mine.filter(match);

  return (
    <View style={{ gap: space.md, paddingTop: space.sm }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm, backgroundColor: c.surface2, borderRadius: radius.chip, paddingHorizontal: space.md, height: 44 }}>
        <Icon name="search" size={15} color={c.textSecondary} />
        <TextInput accessibilityLabel="Search exercises" value={query} onChangeText={setQuery} placeholder="Search exercises or muscles" placeholderTextColor={c.textMuted} style={{ flex: 1, color: c.textPrimary, fontSize: 15 }} autoCorrect={false} />
      </View>
      <View style={{ flexDirection: 'row', gap: space.sm }}>
        <Chip label="Library" selected={tab === 'library'} onPress={() => setTab('library')} />
        <Chip label={`Custom${mine.length ? ` (${mine.length})` : ''}`} selected={tab === 'custom'} onPress={() => setTab('custom')} />
      </View>
      <ScrollView style={{ maxHeight: Dimensions.get('window').height * 0.5 }} contentContainerStyle={{ gap: space.sm }} keyboardShouldPersistTaps="handled">
        {tab === 'custom' && (
          <>
            <Button label="Create custom exercise" variant="secondary" size="md" icon="plus" onPress={() => setForm('new')} />
            {mine.length === 0 && (
              <Text variant="body" tone="secondary" style={{ paddingVertical: space.md }}>
                Name an exercise and the AI suggests which muscles it trains. You can change them before saving.
              </Text>
            )}
            {custom.map((e) => (
              <Row
                key={e.id}
                e={e}
                onPress={() => {
                  onPick(e.id);
                  onClose();
                }}
              />
            ))}
          </>
        )}
        {tab === 'library' &&
          (library.length ? (
            library.map((e) => (
              <Row
                key={e.id}
                e={e}
                onPress={() => {
                  onPick(e.id);
                  onClose();
                }}
              />
            ))
          ) : (
            <Text variant="body" tone="secondary" style={{ paddingVertical: space.lg }}>
              {`Nothing matches “${query}”.`}
            </Text>
          ))}
      </ScrollView>
      <ExerciseFormSheet
        target={form}
        onClose={() => setForm(null)}
        onSaved={(e) => {
          onPick(e.id);
          onClose();
        }}
      />
    </View>
  );
}

/** Pick an exercise to add to a workout: the library, or your own (with a way to create one). */
export function ExercisePickerSheet({ visible, onPick, onClose }: { visible: boolean; onPick: (exerciseId: string) => void; onClose: () => void }) {
  return (
    <Sheet visible={visible} onClose={onClose} title="Add exercise">
      {visible ? <PickerBody onPick={onPick} onClose={onClose} /> : null}
    </Sheet>
  );
}
