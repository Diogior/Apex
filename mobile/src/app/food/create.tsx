import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { createdFood } from '@/domain';
import { Field, decimal } from '@/features/nutrition/Field';
import { useFoodsStore } from '@/state/foods';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, space } from '@/theme/tokens';
import { Button, Icon, Text } from '@/ui';

/** Make (or edit) a food with your own macros per serving. */
export default function CreateFood() {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  // A scan can open this form with the values it found: name, brand, label (serving), grams, kcal, p, c, f, barcode.
  const params = useLocalSearchParams<{ id?: string; name?: string; brand?: string; label?: string; grams?: string; kcal?: string; p?: string; c?: string; f?: string; barcode?: string; scanned?: string }>();
  const existing = useFoodsStore((s) => s.created.find((f) => f.id === params.id));
  const upsert = useFoodsStore((s) => s.upsertCreated);

  const [name, setName] = useState(existing?.name ?? params.name ?? '');
  const [brand, setBrand] = useState(existing?.brand ?? params.brand ?? '');
  const [label, setLabel] = useState(existing?.servingLabel ?? params.label ?? '');
  const [grams, setGrams] = useState(existing?.servingG ? String(existing.servingG) : (params.grams ?? ''));
  const [kcal, setKcal] = useState(existing ? String(existing.per.kcal) : (params.kcal ?? ''));
  const [p, setP] = useState(existing ? String(existing.per.p) : (params.p ?? ''));
  const [cb, setC] = useState(existing ? String(existing.per.c) : (params.c ?? ''));
  const [f, setF] = useState(existing ? String(existing.per.f) : (params.f ?? ''));
  const [barcode, setBarcode] = useState(existing?.barcode ?? params.barcode ?? '');
  const [error, setError] = useState('');

  const save = () => {
    if (!name.trim()) return setError('Give the food a name.');
    if (!(Number(kcal) > 0)) return setError('Add the calories in one serving.');
    if (barcode && !/^\d{8,14}$/.test(barcode)) return setError('A barcode has 8 to 14 digits. Clear it or fix it.');
    upsert(createdFood({ name, brand, servingLabel: label, servingG: grams, kcal, p, c: cb, f, barcode }, { id: existing?.id }));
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
        {params.scanned ? (
          <View style={{ flexDirection: 'row', gap: space.sm, backgroundColor: c.surface, borderRadius: radius.card, padding: space.md }} accessibilityLiveRegion="polite">
            <Icon name="info" size={18} color={params.scanned === 'check' ? c.accentYellow : c.textSecondary} />
            <Text variant="caption" tone="secondary" style={{ flex: 1 }}>
              {params.scanned === 'check' ? 'Read from your photo, but the calories and macros don’t add up. Compare each number with the label before you save.' : 'Read from your photo. Check each number against the label before you save.'}
            </Text>
          </View>
        ) : null}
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
        <Field label="Barcode (optional)" value={barcode} onChangeText={(v) => setBarcode(v.replace(/\D/g, ''))} keyboardType="number-pad" maxLength={14} placeholder="Scan it next time to find this food" />
        <Button label={existing ? 'Save changes' : 'Create food'} onPress={save} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
