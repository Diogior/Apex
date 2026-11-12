import * as ImagePicker from 'expo-image-picker';
import { useState } from 'react';
import { ActivityIndicator, Image, TextInput, View } from 'react-native';

import { apiConfigured, chatFailure } from '@/data/apiChat';
import { QUICK_PORTIONS, entryFromParsed, rescaleItem, sumItems, type MealName, type NutritionEntry, type ParsedItem, type ParsedMeal } from '@/domain';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, space } from '@/theme/tokens';
import { Badge, Button, Card, Chip, Text } from '@/ui';
import { parsePhoto, parseText } from './aiLog';

const MEALS: MealName[] = ['Breakfast', 'Lunch', 'Dinner', 'Snack'];
type Step = 'input' | 'working' | 'review';

/** The default meal for an hour of the day, so most logs need no tap. */
export function mealForHour(h: number): MealName {
  if (h < 11) return 'Breakfast';
  if (h < 16) return 'Lunch';
  if (h < 21) return 'Dinner';
  return 'Snack';
}

export function AiLogTab({ date, hour, onSave }: { date: string; hour: number; onSave: (e: NutritionEntry) => void }) {
  const { c } = useTheme();
  const [meal, setMeal] = useState<MealName>(mealForHour(hour));
  const [text, setText] = useState('');
  const [photo, setPhoto] = useState<string | null>(null);
  const [step, setStep] = useState<Step>('input');
  const [parsed, setParsed] = useState<ParsedMeal | null>(null);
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
      setFromAI(true);
    } else {
      const r = await parseText(text.trim(), meal);
      setParsed(r.parsed);
      setFromAI(r.fromAI);
      setReason(r.reason ?? '');
    }
    setStep('review');
  };

  const setGrams = (i: number, grams: number) =>
    setParsed((p) => {
      if (!p) return p;
      const items = p.items.map((it, j) => (j === i ? rescaleItem(it, grams) : it));
      return { ...p, items, totals: sumItems(items) };
    });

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
    const t = parsed.totals;
    return (
      <View style={{ gap: space.lg }}>
        <Card style={{ gap: space.md }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <Text variant="heading">{t.calories} kcal</Text>
            <Badge label={`${parsed.confidence} confidence`} />
          </View>
          <Text variant="body" tone="secondary">
            P {t.protein_g}g · C {t.carbs_g}g · F {t.fat_g}g
          </Text>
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
        </Card>
        <View style={{ gap: space.sm }}>
          <Text variant="label" tone="secondary">
            Items · tap the grams to adjust
          </Text>
          {parsed.items.map((it: ParsedItem, i: number) => (
            <View key={i} style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, backgroundColor: c.surface, borderRadius: radius.card, padding: space.md }}>
              <View style={{ flex: 1 }}>
                <Text variant="bodyStrong" numberOfLines={1}>
                  {it.food}
                </Text>
                <Text variant="caption" tone="secondary">
                  {it.calories} kcal · P {it.protein_g} · C {it.carbs_g} · F {it.fat_g}
                </Text>
              </View>
              <TextInput
                accessibilityLabel={`Grams of ${it.food}`}
                value={String(it.qty_g)}
                keyboardType="number-pad"
                maxLength={4}
                onChangeText={(v) => setGrams(i, Math.max(0, Number(v.replace(/\D/g, '')) || 0))}
                style={{ width: 64, height: 40, textAlign: 'center', color: c.textPrimary, backgroundColor: c.surface2, borderRadius: radius.chip, fontFamily: 'Satoshi-Medium', fontSize: 15 }}
              />
              <Text variant="caption" tone="secondary">
                g
              </Text>
            </View>
          ))}
          {parsed.items.length === 0 ? (
            <Text variant="body" tone="muted">
              No items were found. Go back and describe the meal again.
            </Text>
          ) : null}
        </View>
        <View style={{ flexDirection: 'row', gap: space.sm }}>
          <Button label="Back" variant="secondary" size="md" full style={{ flex: 1 }} onPress={() => setStep('input')} />
          <Button
            label="Save"
            size="md"
            full
            style={{ flex: 1 }}
            disabled={t.calories <= 0}
            onPress={() => onSave(entryFromParsed(parsed, { date, hour, meal, source: photo ? 'photo' : 'ai', rawInput: text.trim() || undefined }))}
          />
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
            <Chip key={m} label={m} selected={meal === m} onPress={() => setMeal(m)} />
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
