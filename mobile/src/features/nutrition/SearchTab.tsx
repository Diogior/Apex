import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, TextInput, View } from 'react-native';

import { searchFoods, type FoodResult } from '@/data/foodApi';
import { matchesFood, type LibraryFood } from '@/domain';
import { useFoodsStore } from '@/state/foods';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, space } from '@/theme/tokens';
import { Button, Icon, Text } from '@/ui';
import { FoodRow } from './FoodRow';
import { FoodSheet } from './FoodSheet';

type Props = {
  /** Called with the chosen food and amount. */
  onPick: (food: LibraryFood, servings: number) => void;
  actionLabel: string;
  /** Also list Saved and Created foods under the search box (used when building a recipe). */
  showLibrary?: boolean;
};

type Answer = { key: string; result: FoodResult<LibraryFood[]> };

function Section({ label, foods, onPress }: { label: string; foods: LibraryFood[]; onPress: (f: LibraryFood) => void }) {
  if (!foods.length) return null;
  return (
    <View style={{ gap: space.sm }}>
      <Text variant="label" tone="secondary">
        {label}
      </Text>
      {foods.map((f) => (
        <FoodRow key={f.id} food={f} onPress={() => onPress(f)} />
      ))}
    </View>
  );
}

export function SearchTab({ onPick, actionLabel, showLibrary }: Props) {
  const { c } = useTheme();
  const { recent, saved, created, addRecent, save, unsave } = useFoodsStore();
  const [text, setText] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [answer, setAnswer] = useState<Answer | null>(null);
  const [picked, setPicked] = useState<LibraryFood | null>(null);

  const q = text.trim();
  const active = q.length >= 2;
  const key = `${q}#${attempt}`;

  // Search a moment after typing stops. The answer carries the key it was for, so a stale one is never shown.
  useEffect(() => {
    if (!active) return;
    const ctrl = new AbortController();
    const timer = setTimeout(async () => {
      const result = await searchFoods(q, ctrl.signal);
      if (!ctrl.signal.aborted) setAnswer({ key, result });
    }, 400);
    return () => {
      clearTimeout(timer);
      ctrl.abort();
    };
  }, [active, q, key]);

  const loading = active && answer?.key !== key;
  const result = active && answer?.key === key ? answer.result : null;
  const filter = (list: LibraryFood[]) => list.filter((f) => matchesFood(f, q));

  const add = (food: LibraryFood, servings: number) => {
    addRecent(food);
    onPick(food, servings);
  };
  const isSaved = !!picked && saved.some((f) => f.id === picked.id);

  return (
    <View style={{ gap: space.lg }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm, backgroundColor: c.surface, borderRadius: radius.card, paddingHorizontal: space.md }}>
        <Icon name="search" size={18} color={c.textSecondary} />
        <TextInput
          accessibilityLabel="Search foods"
          value={text}
          onChangeText={setText}
          placeholder="Search foods, e.g. chicken breast"
          placeholderTextColor={c.textMuted}
          autoCorrect={false}
          returnKeyType="search"
          style={{ flex: 1, height: 48, color: c.textPrimary, fontFamily: 'Satoshi-Regular', fontSize: 15 }}
        />
      </View>

      {!active ? (
        <>
          {recent.length === 0 && !showLibrary ? (
            <Text variant="body" tone="muted">
              Type at least two letters. Results come from the USDA database and Open Food Facts.
            </Text>
          ) : null}
          <Section label="Recent" foods={recent} onPress={setPicked} />
          {showLibrary ? <Section label="Saved" foods={saved} onPress={setPicked} /> : null}
          {showLibrary ? <Section label="Created" foods={created} onPress={setPicked} /> : null}
        </>
      ) : (
        <>
          {showLibrary ? <Section label="Your foods" foods={filter([...saved, ...created])} onPress={setPicked} /> : null}
          {loading ? (
            <View style={{ alignItems: 'center', paddingVertical: space.xl }} accessibilityLiveRegion="polite">
              <ActivityIndicator color={c.textPrimary} />
            </View>
          ) : null}
          {result && !result.ok && result.reason !== 'cancelled' ? (
            <View style={{ gap: space.sm }} accessibilityLiveRegion="polite">
              <Text variant="body" tone="danger">
                Couldn’t search right now. {result.reason}
              </Text>
              <Button label="Try again" variant="secondary" size="md" onPress={() => setAttempt((n) => n + 1)} />
            </View>
          ) : null}
          {result?.ok ? (
            result.data.length ? (
              <Section label="Results" foods={result.data} onPress={setPicked} />
            ) : (
              <View style={{ gap: space.sm }}>
                <Text variant="body" tone="muted">
                  No foods found for “{q}”. Check the spelling, or make it yourself.
                </Text>
                <Button label="Create food" variant="secondary" size="md" icon="builder" onPress={() => router.push({ pathname: '/food/create', params: { name: q } })} />
              </View>
            )
          ) : null}
        </>
      )}

      <FoodSheet
        food={picked}
        onClose={() => setPicked(null)}
        actionLabel={actionLabel}
        onAdd={add}
        saved={isSaved}
        onToggleSave={() => picked && (isSaved ? unsave(picked.id) : save(picked))}
      />
    </View>
  );
}
