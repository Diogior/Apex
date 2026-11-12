import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { linesTotal, recipeAsFood, type LibraryFood, type SavedMeal } from '@/domain';
import { useFoodsStore } from '@/state/foods';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, space } from '@/theme/tokens';
import { Button, Chip, Icon, Text } from '@/ui';
import { EmptyState } from '@/ui/EmptyState';
import { FoodRow } from './FoodRow';
import { FoodSheet } from './FoodSheet';

type PickProps = { onPick: (food: LibraryFood, servings: number) => void };

/** A list of foods where tapping one opens the amount sheet and adding logs it. */
function FoodList({ foods, onPick, actions }: PickProps & { foods: LibraryFood[]; actions?: (f: LibraryFood) => { icon: 'trash' | 'notes'; label: string; onPress: () => void }[] }) {
  const { saved, save, unsave } = useFoodsStore();
  const [picked, setPicked] = useState<LibraryFood | null>(null);
  const isSaved = !!picked && saved.some((f) => f.id === picked.id);
  return (
    <View style={{ gap: space.sm }}>
      {foods.map((f) => (
        <FoodRow key={f.id} food={f} onPress={() => setPicked(f)} actions={actions?.(f)} />
      ))}
      <FoodSheet
        food={picked}
        onClose={() => setPicked(null)}
        actionLabel="Add to log"
        onAdd={onPick}
        saved={isSaved}
        onToggleSave={picked && picked.source !== 'recipe' ? () => (isSaved ? unsave(picked.id) : save(picked)) : undefined}
      />
    </View>
  );
}

const mealKcal = (m: SavedMeal) => linesTotal(m.items).kcal;

function MealRow({ meal, onLog }: { meal: SavedMeal; onLog: () => void }) {
  const { c } = useTheme();
  const removeMeal = useFoodsStore((s) => s.removeMeal);
  const t = linesTotal(meal.items);
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: c.surface, borderRadius: radius.card, paddingRight: space.sm }}>
      <View style={{ flex: 1, padding: space.md, gap: 2 }}>
        <Text variant="bodyStrong" numberOfLines={1}>
          {meal.name}
        </Text>
        <Text variant="caption" tone="secondary" numberOfLines={1}>
          {meal.items.map((i) => i.name).join(' · ')}
        </Text>
        <Text variant="caption" tone="muted">
          {mealKcal(meal)} kcal · P {t.p} · C {t.c} · F {t.f}
        </Text>
      </View>
      <Pressable accessibilityRole="button" accessibilityLabel={`Delete ${meal.name}`} onPress={() => removeMeal(meal.id)} hitSlop={6} style={{ width: 40, height: 40, alignItems: 'center', justifyContent: 'center' }}>
        <Icon name="trash" size={18} color={c.textSecondary} />
      </Pressable>
      <Button label="Log" size="sm" onPress={onLog} style={{ alignSelf: 'center' }} />
    </View>
  );
}

export function SavedTab({ onPick, onLogMeal }: PickProps & { onLogMeal: (m: SavedMeal) => void }) {
  const { saved, meals } = useFoodsStore();
  const [sub, setSub] = useState<'foods' | 'meals'>('foods');
  return (
    <View style={{ gap: space.lg }}>
      <View style={{ flexDirection: 'row', gap: space.sm }}>
        <Chip label="Foods" selected={sub === 'foods'} onPress={() => setSub('foods')} />
        <Chip label="Meals" selected={sub === 'meals'} onPress={() => setSub('meals')} />
      </View>
      {sub === 'foods' ? (
        saved.length ? (
          <FoodList foods={saved} onPick={onPick} />
        ) : (
          <EmptyState icon="bookmark" title="No saved foods yet" body="Tap Save in a food’s amount sheet to keep it here for next time." />
        )
      ) : meals.length ? (
        <View style={{ gap: space.sm }}>
          {meals.map((m) => (
            <MealRow key={m.id} meal={m} onLog={() => onLogMeal(m)} />
          ))}
        </View>
      ) : (
        <EmptyState icon="bookmark" title="No saved meals yet" body="Open a logged food on the timeline and choose Save as meal to keep everything you ate in that hour." />
      )}
    </View>
  );
}

export function CreatedTab({ onPick }: PickProps) {
  const { created, removeCreated } = useFoodsStore();
  return (
    <View style={{ gap: space.lg }}>
      <Button label="Create food" icon="plus" variant="secondary" size="md" onPress={() => router.push('/food/create')} />
      {created.length ? (
        <FoodList
          foods={created}
          onPick={onPick}
          actions={(f) => [
            { icon: 'notes', label: `Edit ${f.name}`, onPress: () => router.push({ pathname: '/food/create', params: { id: f.id } }) },
            { icon: 'trash', label: `Delete ${f.name}`, onPress: () => removeCreated(f.id) },
          ]}
        />
      ) : (
        <EmptyState icon="builder" title="No created foods yet" body="Make a food with your own macros, like a protein bar or a family recipe you know the numbers for." />
      )}
    </View>
  );
}

export function RecipesTab({ onPick }: PickProps) {
  const { recipes, removeRecipe } = useFoodsStore();
  return (
    <View style={{ gap: space.lg }}>
      <Button label="Create recipe" icon="plus" variant="secondary" size="md" onPress={() => router.push('/food/recipe')} />
      {recipes.length ? (
        <FoodList
          foods={recipes.map(recipeAsFood)}
          onPick={onPick}
          actions={(f) => [
            { icon: 'notes', label: `Edit ${f.name}`, onPress: () => router.push({ pathname: '/food/recipe', params: { id: f.id } }) },
            { icon: 'trash', label: `Delete ${f.name}`, onPress: () => removeRecipe(f.id) },
          ]}
        />
      ) : (
        <EmptyState icon="library" title="No recipes yet" body="Add ingredients, say how many servings it makes, and log a share of it whenever you eat it." />
      )}
    </View>
  );
}
