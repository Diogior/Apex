import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { lineFromFood, linesTotal, makeRecipe, type FoodLine } from '@/domain';
import { Field } from '@/features/nutrition/Field';
import { SearchTab } from '@/features/nutrition/SearchTab';
import { useFoodsStore } from '@/state/foods';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, space } from '@/theme/tokens';
import { Button, Icon, Text } from '@/ui';

const amountText = (l: FoodLine) => `${l.servings} × ${l.serving ?? 'serving'}`;

/** Build (or edit) a recipe: ingredients and how many servings it makes. */
export default function RecipeBuilder() {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ id?: string }>();
  const existing = useFoodsStore((s) => s.recipes.find((r) => r.id === params.id));
  const upsert = useFoodsStore((s) => s.upsertRecipe);

  const [name, setName] = useState(existing?.name ?? '');
  const [yields, setYields] = useState(existing ? String(existing.yields) : '1');
  const [ingredients, setIngredients] = useState<FoodLine[]>(existing?.ingredients ?? []);
  const [picking, setPicking] = useState(false);
  const [error, setError] = useState('');

  const n = Math.max(1, Math.round(Number(yields)) || 1);
  const total = linesTotal(ingredients);

  const save = () => {
    if (!name.trim()) return setError('Give the recipe a name.');
    if (!ingredients.length) return setError('Add at least one ingredient.');
    upsert(makeRecipe({ name, yields: n, ingredients }, { id: existing?.id }));
    router.back();
  };

  const header = (title: string, onClose: () => void) => (
    <View style={{ paddingTop: insets.top + space.md, paddingHorizontal: space.lg, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
      <Text variant="title" accessibilityRole="header">
        {title}
      </Text>
      <Pressable accessibilityRole="button" accessibilityLabel={picking ? 'Back to recipe' : 'Close'} onPress={onClose} hitSlop={10} style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: c.surface2, alignItems: 'center', justifyContent: 'center' }}>
        <Icon name={picking ? 'back' : 'close'} size={16} color={c.textPrimary} />
      </Pressable>
    </View>
  );

  if (picking) {
    return (
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, backgroundColor: c.bg }}>
        {header('Add ingredient', () => setPicking(false))}
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: space.lg, paddingBottom: insets.bottom + space.xxl }}>
          <SearchTab
            showLibrary
            actionLabel="Add to recipe"
            onPick={(food, servings) => {
              setIngredients((list) => [...list, lineFromFood(food, servings)]);
              setPicking(false);
            }}
          />
        </ScrollView>
      </KeyboardAvoidingView>
    );
  }

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, backgroundColor: c.bg }}>
      {header(existing ? 'Edit recipe' : 'Create recipe', () => router.back())}
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: space.lg, gap: space.lg, paddingBottom: insets.bottom + space.xxl }}>
        <Field label="Name" value={name} onChangeText={setName} placeholder="e.g. Chicken and rice bowl" />
        <Field label="This makes (servings)" value={yields} onChangeText={(v) => setYields(v.replace(/\D/g, ''))} keyboardType="number-pad" maxLength={3} />
        <View style={{ gap: space.sm }}>
          <Text variant="label" tone="secondary">
            Ingredients
          </Text>
          {ingredients.map((l, i) => (
            <View key={i} style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: c.surface, borderRadius: radius.card, paddingRight: space.sm }}>
              <View style={{ flex: 1, padding: space.md, gap: 2 }}>
                <Text variant="bodyStrong" numberOfLines={1}>
                  {l.name}
                </Text>
                <Text variant="caption" tone="secondary" numberOfLines={1}>
                  {amountText(l)} · {Math.round(l.per.kcal * l.servings)} kcal
                </Text>
              </View>
              <Pressable accessibilityRole="button" accessibilityLabel={`Remove ${l.name}`} onPress={() => setIngredients((list) => list.filter((_, j) => j !== i))} hitSlop={6} style={{ width: 40, height: 40, alignItems: 'center', justifyContent: 'center' }}>
                <Icon name="trash" size={18} color={c.textSecondary} />
              </Pressable>
            </View>
          ))}
          <Button label="Add ingredient" icon="plus" variant="secondary" size="md" onPress={() => setPicking(true)} />
        </View>
        {ingredients.length ? (
          <View style={{ backgroundColor: c.surface, borderRadius: radius.card, padding: space.md, gap: 4 }}>
            <Text variant="label" tone="secondary">
              One serving (1 of {n})
            </Text>
            <Text variant="heading">{Math.round(total.kcal / n)} kcal</Text>
            <Text variant="body" tone="secondary">
              P {Math.round((total.p / n) * 10) / 10}g · C {Math.round((total.c / n) * 10) / 10}g · F {Math.round((total.f / n) * 10) / 10}g
            </Text>
          </View>
        ) : null}
        {error ? (
          <Text variant="caption" tone="danger" accessibilityLiveRegion="polite">
            {error}
          </Text>
        ) : null}
        <Button label={existing ? 'Save changes' : 'Create recipe'} onPress={save} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
