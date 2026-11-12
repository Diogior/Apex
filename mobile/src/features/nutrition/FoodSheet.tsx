import { useState } from 'react';
import { View } from 'react-native';

import { foodMacros, gramsFromServings, servingsFromGrams, type LibraryFood } from '@/domain';
import { space } from '@/theme/tokens';
import { Button, Chip, NumberPad, Sheet, Text } from '@/ui';

type Mode = 'servings' | 'grams';
const clean = (n: number) => String(Math.round(n * 100) / 100);

type Props = {
  food: LibraryFood | null;
  onClose: () => void;
  /** Label of the main button, e.g. "Add to log". */
  actionLabel: string;
  onAdd: (food: LibraryFood, servings: number) => void;
  /** When given, a Save / Saved button toggles the food in the Saved tab. */
  saved?: boolean;
  onToggleSave?: () => void;
};

/** Amount picker for one food: servings or grams on the number pad, with the macros updating live. */
export function FoodSheet({ food, onClose, ...rest }: Props) {
  return (
    <Sheet visible={!!food} onClose={onClose} title={food?.name ?? ''}>
      {food ? <Body key={food.id} food={food} onClose={onClose} {...rest} /> : null}
    </Sheet>
  );
}

function Body({ food, onClose, actionLabel, onAdd, saved, onToggleSave }: Omit<Props, 'food'> & { food: LibraryFood }) {
  const canGrams = food.servingG > 0;
  const [mode, setMode] = useState<Mode>('servings');
  const [text, setText] = useState('1');

  const amount = Number(text) || 0;
  const servings = mode === 'servings' ? amount : (servingsFromGrams(food, amount) ?? 0);
  const m = foodMacros(food, servings);

  const switchMode = (next: Mode) => {
    if (next === mode) return;
    setText(next === 'grams' ? String(gramsFromServings(food, servings) ?? 0) : clean(servings));
    setMode(next);
  };
  const add = () => {
    if (servings > 0) {
      onAdd(food, servings);
      onClose();
    }
  };

  return (
    <View style={{ gap: space.md }}>
      <Text variant="caption" tone="secondary" numberOfLines={2}>
        {[food.brand, `1 serving = ${food.servingLabel}`].filter(Boolean).join(' · ')}
      </Text>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: space.sm }}>
          <Text variant="stat" accessibilityLabel={`Amount ${text || 0} ${mode}`}>
            {text || '0'}
          </Text>
          <Text variant="body" tone="secondary">
            {mode === 'servings' ? (amount === 1 ? 'serving' : 'servings') : 'g'}
          </Text>
        </View>
        <View style={{ flexDirection: 'row', gap: space.sm }}>
          <Chip label="Servings" selected={mode === 'servings'} onPress={() => switchMode('servings')} />
          {canGrams ? <Chip label="Grams" selected={mode === 'grams'} onPress={() => switchMode('grams')} /> : null}
        </View>
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: space.md }}>
        <Text variant="heading">{m.kcal} kcal</Text>
        <Text variant="body" tone="secondary">
          P {m.p}g · C {m.c}g · F {m.f}g
        </Text>
      </View>
      <NumberPad value={text} onChange={setText} maxLength={6} onDone={add} />
      <View style={{ flexDirection: 'row', gap: space.sm }}>
        {onToggleSave ? <Button label={saved ? 'Saved' : 'Save'} variant="secondary" icon="bookmark" size="md" onPress={onToggleSave} style={{ flex: 1 }} /> : null}
        <Button label={actionLabel} size="md" disabled={servings <= 0} onPress={add} style={{ flex: 2 }} />
      </View>
    </View>
  );
}
