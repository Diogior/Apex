import * as ImagePicker from 'expo-image-picker';
import { useState } from 'react';
import { ActivityIndicator, Image, Pressable, TextInput, View } from 'react-native';

import { apiConfigured, chatFailure } from '@/data/apiChat';
import { QUICK_PORTIONS, entryFromParsed, nameFromItems, rescaleItem, sumItems, type MealName, type NutritionEntry, type ParsedItem, type ParsedMeal } from '@/domain';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, space } from '@/theme/tokens';
import { Badge, Button, Chip, haptics, Icon, Text } from '@/ui';
import { MacroLegend, MacroSplitBar } from './EntryCard';
import { parsePhoto, parseText } from './aiLog';

export const MEALS: MealName[] = ['Breakfast', 'Lunch', 'Dinner', 'Snack'];
type Step = 'input' | 'working' | 'review';
/** A food the AI found, as it came back, and the grams typed for it. Scaling from the original keeps a cleared field from losing the food's macros. */
type Row = { base: ParsedItem; grams: string };

/** The default meal for an hour of the day, so most logs need no tap. */
export function mealForHour(h: number): MealName {
  if (h < 11) return 'Breakfast';
  if (h < 16) return 'Lunch';
  if (h < 21) return 'Dinner';
  return 'Snack';
}

export function AiLogTab({ date, hour, onSave }: { date: string; hour: number; onSave: (e: NutritionEntry) => void }) {
  const { c } = useTheme();
  // The meal follows the time until it's picked by hand.
  const [mealPick, setMealPick] = useState<MealName | null>(null);
  const meal = mealPick ?? mealForHour(hour);
  const [text, setText] = useState('');
  const [photo, setPhoto] = useState<string | null>(null);
  const [step, setStep] = useState<Step>('input');
  const [parsed, setParsed] = useState<ParsedMeal | null>(null);
  const [rows, setRows] = useState<Row[]>([]);
  // null: named from its foods until the name is typed.
  const [name, setName] = useState<string | null>(null);
  const [fromAI, setFromAI] = useState(true);
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');

  const addPortion = (p: (typeof QUICK_PORTIONS)[number]) => setText((t) => (t ? `${t}, ` : '') + `${p.qty}${p.unit} ${p.food}`);

  const pick = async (camera: boolean) => {
    setError('');
    const perm = camera ? await ImagePicker.requestCameraPermissionsAsync() : await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      setError(camera ? 'Camera access is off. Turn it on in Settings, or choose a photo instead.' : 'Photo access is off. Turn it on in Settings, or describe your meal instead.');
      return;
    }
    const res = camera ? await ImagePicker.launchCameraAsync({ quality: 0.8 }) : await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.8 });
    if (!res.canceled && res.assets[0]) setPhoto(res.assets[0].uri);
  };

  const analyze = async () => {
    setError('');
    if (!photo && !text.trim()) {
      setError('Describe what you ate, or add a photo.');
      return;
    }
    setStep('working');
    if (photo) {
      const r = await parsePhoto(photo, meal);
      if (!r) {
        setStep('input');
        setError(apiConfigured() ? `Couldn’t read that photo. ${chatFailure() || 'Try again, or describe the meal in words.'}` : 'Photo analysis needs the AI connection, which isn’t set up on this build yet. Describe the meal in words instead.');
        return;
      }
      setParsed(r);
      setRows(r.items.map((it) => ({ base: it, grams: String(it.qty_g) })));
      setName(null);
      setFromAI(true);
    } else {
      const r = await parseText(text.trim(), meal);
      setParsed(r.parsed);
      setRows(r.parsed.items.map((it) => ({ base: it, grams: String(it.qty_g) })));
      setName(null);
      setFromAI(r.fromAI);
      setReason(r.reason ?? '');
    }
    setStep('review');
  };

  const setGrams = (i: number, grams: string) => setRows((list) => list.map((r, j) => (j === i ? { ...r, grams: grams.replace(/\D/g, '') } : r)));
  const removeRow = (i: number) => setRows((list) => list.filter((_, j) => j !== i));

  if (step === 'working') {
    return (
      <View style={{ alignItems: 'center', gap: space.md, paddingVertical: space.xxl }} accessibilityLiveRegion="polite">
        <ActivityIndicator color={c.textPrimary} />
        <Text variant="bodyStrong">Analysing your meal…</Text>
        <Text variant="caption" tone="secondary">
          This usually takes a few seconds.
        </Text>
      </View>
    );
  }

  if (step === 'review' && parsed) {
    const items = rows.map((r) => rescaleItem(r.base, Number(r.grams) || 0));
    const t = sumItems(items);
    const shownName = name ?? nameFromItems(items, meal);
    const m = { p: t.protein_g, c: t.carbs_g, f: t.fat_g };
    const save = () => {
      const keep = items.filter((it) => it.qty_g > 0 || it.calories > 0);
      const meal_: ParsedMeal = { ...parsed, items: keep, totals: sumItems(keep) };
      onSave(entryFromParsed(meal_, { date, hour, meal, name: shownName.trim() || meal, source: photo ? 'photo' : 'ai', rawInput: text.trim() || undefined }));
    };
    return (
      <View style={{ gap: space.lg }}>
        <View style={{ backgroundColor: c.surface, borderRadius: radius.card, padding: space.md, gap: space.md }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 6 }}>
              <Text variant="stat">{t.calories}</Text>
              <Text variant="caption" tone="secondary">
                kcal
              </Text>
            </View>
            <Badge label={`${parsed.confidence} confidence`} />
          </View>
          <MacroSplitBar m={m} />
          <MacroLegend m={m} />
          {!fromAI ? (
            <Text variant="caption" color={c.accentYellow}>
              The AI couldn’t be reached, so this uses the built-in food table. Values are approximate; check the grams.{reason ? ` (${reason})` : ''}
            </Text>
          ) : null}
          {fromAI && parsed.notes ? (
            <Text variant="caption" tone="muted">
              {parsed.notes}
            </Text>
          ) : null}
        </View>

        <View style={{ gap: space.sm }}>
          <Text variant="label" tone="secondary">
            Name
          </Text>
          <TextInput
            accessibilityLabel="Entry name"
            value={shownName}
            onChangeText={setName}
            maxLength={60}
            placeholder={meal}
            placeholderTextColor={c.textMuted}
            style={{ height: 44, paddingHorizontal: space.md, color: c.textPrimary, backgroundColor: c.surface, borderRadius: radius.chip, fontFamily: 'Satoshi-Medium', fontSize: 15 }}
          />
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
            {MEALS.map((x) => (
              <Chip key={x} label={x} selected={meal === x} onPress={() => setMealPick(x)} />
            ))}
          </View>
        </View>

        <View style={{ gap: space.sm }}>
          <Text variant="label" tone="secondary">
            Foods · tap the grams to adjust
          </Text>
          {items.map((it, i) => (
            <View key={`${i}-${it.food}`} style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm, backgroundColor: c.surface, borderRadius: radius.card, paddingLeft: space.md, paddingVertical: space.sm, paddingRight: 6 }}>
              <View style={{ flex: 1, gap: 1 }}>
                <Text variant="bodyStrong" numberOfLines={1}>
                  {it.food}
                </Text>
                <Text variant="caption" tone="secondary">
                  {it.calories} kcal · P {it.protein_g} · C {it.carbs_g} · F {it.fat_g}
                </Text>
              </View>
              <TextInput
                accessibilityLabel={`Grams of ${it.food}`}
                value={rows[i].grams}
                keyboardType="number-pad"
                maxLength={4}
                selectTextOnFocus
                onChangeText={(v) => setGrams(i, v)}
                style={{ width: 60, height: 38, textAlign: 'center', color: c.textPrimary, backgroundColor: c.surface2, borderRadius: radius.chip, fontFamily: 'Satoshi-Medium', fontSize: 15 }}
              />
              <Text variant="caption" tone="secondary">
                g
              </Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Remove ${it.food}`}
                hitSlop={6}
                onPress={() => {
                  haptics.tap();
                  removeRow(i);
                }}
                style={{ width: 36, height: 36, alignItems: 'center', justifyContent: 'center' }}>
                <Icon name="close" size={14} color={c.textSecondary} />
              </Pressable>
            </View>
          ))}
          {items.length === 0 ? (
            <Text variant="body" tone="muted">
              No foods left. Go back and describe the meal again.
            </Text>
          ) : null}
        </View>
        <View style={{ flexDirection: 'row', gap: space.sm }}>
          <Button label="Back" variant="secondary" size="md" full style={{ flex: 1 }} onPress={() => setStep('input')} />
          <Button label="Save" size="md" full style={{ flex: 1 }} disabled={t.calories <= 0} onPress={save} />
        </View>
      </View>
    );
  }

  return (
    <View style={{ gap: space.lg }}>
      <View style={{ gap: space.sm }}>
        <Text variant="label" tone="secondary">
          Meal
        </Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
          {MEALS.map((m) => (
            <Chip key={m} label={m} selected={meal === m} onPress={() => setMealPick(m)} />
          ))}
        </View>
      </View>
      <View style={{ gap: space.sm }}>
        <Text variant="label" tone="secondary">
          What did you eat?
        </Text>
        <TextInput
          accessibilityLabel="Describe your meal"
          value={text}
          onChangeText={setText}
          multiline
          placeholder="e.g. 200g chicken breast, a cup of rice, 2 eggs"
          placeholderTextColor={c.textMuted}
          style={{ minHeight: 96, textAlignVertical: 'top', color: c.textPrimary, backgroundColor: c.surface, borderRadius: radius.card, padding: space.md, fontFamily: 'Satoshi-Regular', fontSize: 15 }}
        />
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
          {QUICK_PORTIONS.slice(0, 6).map((p) => (
            <Chip key={p.label} label={p.label} onPress={() => addPortion(p)} />
          ))}
        </View>
      </View>
      <View style={{ gap: space.sm }}>
        <Text variant="label" tone="secondary">
          Or a photo
        </Text>
        {photo ? (
          <View style={{ gap: space.sm }}>
            <Image source={{ uri: photo }} accessibilityLabel="Your meal photo" style={{ width: '100%', height: 180, borderRadius: radius.card }} resizeMode="cover" />
            <Button label="Remove photo" variant="ghost" size="sm" onPress={() => setPhoto(null)} />
          </View>
        ) : (
          <View style={{ flexDirection: 'row', gap: space.sm }}>
            <Button label="Take photo" variant="secondary" size="md" icon="camera" full style={{ flex: 1 }} onPress={() => pick(true)} />
            <Button label="Choose photo" variant="secondary" size="md" icon="photo" full style={{ flex: 1 }} onPress={() => pick(false)} />
          </View>
        )}
      </View>
      {error ? (
        <Text variant="caption" tone="danger" accessibilityLiveRegion="polite">
          {error}
        </Text>
      ) : null}
      <Button label="Analyse meal" icon="sparkles" onPress={analyze} />
    </View>
  );
}
