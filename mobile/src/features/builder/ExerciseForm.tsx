import { useState } from 'react';
import { Alert, Dimensions, ScrollView, TextInput, View } from 'react-native';

import { CUSTOM_EQUIPMENT, EQUIPMENT_LABELS, MUSCLES, MUSCLE_LABELS, type CatalogExercise } from '@/domain';
import { useCustomStore } from '@/state/custom';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, space } from '@/theme/tokens';
import { Button, Chip, Sheet, Text, haptics } from '@/ui';
import { suggestTag } from './tagExercise';

const equipmentLabel = (e: string) => (e === 'plateLoaded' ? 'Plate-loaded' : EQUIPMENT_LABELS[e] ?? e);
const toggle = (list: string[], m: string) => (list.includes(m) ? list.filter((x) => x !== m) : [...list, m]);

function FormBody({ initial, onSaved, onClose }: { initial: CatalogExercise | null; onSaved?: (e: CatalogExercise) => void; onClose: () => void }) {
  const { c } = useTheme();
  const save = useCustomStore((s) => s.saveExercise);
  const remove = useCustomStore((s) => s.removeExercise);
  const [name, setName] = useState(initial?.name ?? '');
  const [primary, setPrimary] = useState<string[]>(initial?.primary ?? []);
  const [secondary, setSecondary] = useState<string[]>(initial?.secondary ?? []);
  const [equipment, setEquipment] = useState(initial?.equipment ?? 'dumbbell');
  const [compound, setCompound] = useState(initial?.isCompound ?? false);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');

  const ask = async () => {
    if (!name.trim()) return;
    setBusy(true);
    setNote('');
    const r = await suggestTag(name.trim());
    setBusy(false);
    if (!r.ok) return setNote(r.reason);
    setPrimary(r.tag.primary);
    setSecondary(r.tag.secondary);
    setEquipment(r.tag.equipment);
    setCompound(r.tag.isCompound);
    setNote('Suggested by AI. Change anything that looks wrong.');
  };

  const canSave = name.trim().length > 0 && primary.length > 0;
  const submit = () => {
    const ex = save({ id: initial?.id, name, primary, secondary: secondary.filter((m) => !primary.includes(m)), equipment, isCompound: compound });
    if (!ex) return;
    haptics.success();
    onSaved?.(ex);
    onClose();
  };

  return (
    <View style={{ gap: space.md, paddingTop: space.sm }}>
      <ScrollView style={{ maxHeight: Dimensions.get('window').height * 0.55 }} contentContainerStyle={{ gap: space.md }} keyboardShouldPersistTaps="handled">
        <View style={{ backgroundColor: c.surface2, borderRadius: radius.chip, paddingHorizontal: space.md, height: 46, justifyContent: 'center' }}>
          <TextInput accessibilityLabel="Exercise name" value={name} onChangeText={setName} placeholder="Exercise name" placeholderTextColor={c.textMuted} style={{ color: c.textPrimary, fontSize: 15 }} maxLength={60} autoCorrect={false} />
        </View>
        <Button label={busy ? 'Thinking…' : 'Suggest muscles with AI'} variant="secondary" size="md" icon="sparkles" disabled={!name.trim() || busy} loading={busy} onPress={ask} />
        {note ? (
          <Text variant="caption" tone="secondary">
            {note}
          </Text>
        ) : null}

        <Text variant="label" tone="secondary">
          Main muscle
        </Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
          {MUSCLES.map((m) => (
            <Chip
              key={m}
              label={MUSCLE_LABELS[m]}
              selected={primary.includes(m)}
              onPress={() => {
                setPrimary((p) => (p.includes(m) ? p.filter((x) => x !== m) : [...p, m].slice(-2)));
                setSecondary((s) => s.filter((x) => x !== m));
              }}
            />
          ))}
        </View>

        <Text variant="label" tone="secondary">
          Also works
        </Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
          {MUSCLES.filter((m) => !primary.includes(m)).map((m) => (
            <Chip key={m} label={MUSCLE_LABELS[m]} selected={secondary.includes(m)} onPress={() => setSecondary((s) => toggle(s, m))} />
          ))}
        </View>

        <Text variant="label" tone="secondary">
          Equipment
        </Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
          {CUSTOM_EQUIPMENT.map((e) => (
            <Chip key={e} label={equipmentLabel(e)} selected={equipment === e} onPress={() => setEquipment(e)} />
          ))}
        </View>

        <Text variant="label" tone="secondary">
          Type
        </Text>
        <View style={{ flexDirection: 'row', gap: space.sm }}>
          <Chip label="Compound" selected={compound} onPress={() => setCompound(true)} />
          <Chip label="Isolation" selected={!compound} onPress={() => setCompound(false)} />
        </View>
      </ScrollView>
      <View style={{ gap: space.sm }}>
        <Button label={initial ? 'Save changes' : 'Save exercise'} disabled={!canSave} onPress={submit} />
        {initial ? (
          <Button
            label="Delete exercise"
            variant="ghost"
            onPress={() =>
              Alert.alert('Delete this exercise?', 'Workouts that use it skip it. Your logged history stays.', [
                { text: 'Cancel', style: 'cancel' },
                {
                  text: 'Delete',
                  style: 'destructive',
                  onPress: () => {
                    remove(initial.id);
                    onClose();
                  },
                },
              ])
            }
          />
        ) : null}
      </View>
    </View>
  );
}

/** Create or edit a custom exercise. `target` is the exercise to edit, `'new'` to create one, or null when closed. */
export function ExerciseFormSheet({ target, onClose, onSaved }: { target: CatalogExercise | 'new' | null; onClose: () => void; onSaved?: (e: CatalogExercise) => void }) {
  return (
    <Sheet visible={target !== null} onClose={onClose} title={target && target !== 'new' ? 'Edit exercise' : 'New exercise'}>
      {target ? <FormBody key={target === 'new' ? 'new' : target.id} initial={target === 'new' ? null : target} onSaved={onSaved} onClose={onClose} /> : null}
    </Sheet>
  );
}
