import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { createdFood } from '@/domain';
import { Field, decimal } from '@/features/nutrition/Field';
import { useFoodsStore } from '@/state/foods';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';
import { Button, Icon, Text } from '@/ui';

/** Make (or edit) a food with your own macros per serving. */
export default function CreateFood() {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ id?: string; name?: string }>();
  const existing = useFoodsStore((s) => s.created.find((f) => f.id === params.id));
  const upsert = useFoodsStore((s) => s.upsertCreated);

  const [name, setName] = useState(existing?.name ?? params.name ?? '');
  const [brand, setBrand] = useState(existing?.brand ?? '');
  const [label, setLabel] = useState(existing?.servingLabel ?? '');
  const [grams, setGrams] = useState(existing?.servingG ? String(existing.servingG) : '');
  const [kcal, setKcal] = useState(existing ? String(existing.per.kcal) : '');
  const [p, setP] = useState(existing ? String(existing.per.p) : '');
  const [cb, setC] = useState(existing ? String(existing.per.c) : '');
  const [f, setF] = useState(existing ? String(existing.per.f) : '');
  const [error, setError] = useState('');

  const save = () => {
    if (!name.trim()) return setError('Give the food a name.');
    if (!(Number(kcal) > 0)) return setError('Add the calories in one serving.');
    upsert(createdFood({ name, brand, servingLabel: label, servingG: grams, kcal, p, c: cb, f }, { id: existing?.id }));
    router.back();
  };

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, backgroundColor: c.bg }}>
      <View style={{ paddingTop: insets.top + space.md, paddingHorizontal: space.lg, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Text variant="title" accessibilityRole="header">
          {existing ? 'Edit food' : 'Create food'}
        </Text>
        <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={() => router.back()} hitSlop={10} style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: c.surface2, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name="close" size={16} color={c.textPrimary} />
        </Pressable>
      </View>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: space.lg, gap: space.lg, paddingBottom: insets.bottom + space.xxl }}>
        <Field label="Name" value={name} onChangeText={setName} placeholder="e.g. Protein bar" />
        <Field label="Brand (optional)" value={brand} onChangeText={setBrand} />
        <View style={{ flexDirection: 'row', gap: space.md }}>
          <Field flex={2} label="One serving is" value={label} onChangeText={setLabel} placeholder="1 bar" />
          <Field flex={1} label="Weight (g)" value={grams} onChangeText={(v) => setGrams(decimal(v))} keyboardType="decimal-pad" maxLength={5} placeholder="optional" />
        </View>
        <Text variant="label" tone="secondary">
          Per serving
        </Text>
        <Field label="Calories" value={kcal} onChangeText={(v) => setKcal(decimal(v))} keyboardType="decimal-pad" maxLength={5} />
        <View style={{ flexDirection: 'row', gap: space.md }}>
          <Field flex={1} label="Protein (g)" value={p} onChangeText={(v) => setP(decimal(v))} keyboardType="decimal-pad" maxLength={5} />
          <Field flex={1} label="Carbs (g)" value={cb} onChangeText={(v) => setC(decimal(v))} keyboardType="decimal-pad" maxLength={5} />
          <Field flex={1} label="Fat (g)" value={f} onChangeText={(v) => setF(decimal(v))} keyboardType="decimal-pad" maxLength={5} />
        </View>
        {error ? (
          <Text variant="caption" tone="danger" accessibilityLiveRegion="polite">
            {error}
          </Text>
        ) : null}
        <Button label={existing ? 'Save changes' : 'Create food'} onPress={save} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
