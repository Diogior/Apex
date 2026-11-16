import { router } from 'expo-router';
import { useState } from 'react';
import { TextInput, View } from 'react-native';

import { knownBodyFat } from '@/features/more/profileDraft';
import { ObScreen, Ruler } from '@/features/onboarding/ObParts';
import { BodyFatField } from '@/features/plan/BodyFatField';
import { useProfileStore, type Sex } from '@/state/profile';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, space } from '@/theme/tokens';
import { Chip, SectionLabel, Text } from '@/ui';

const inchesToLabel = (inches: number) => `${Math.floor(inches / 12)}'${inches % 12}"`;

export default function BodyStep() {
  const { c } = useTheme();
  const web = useProfileStore((s) => s.web);
  const update = useProfileStore((s) => s.update);
  const [sex, setSex] = useState<Sex>(web?.sex === 'female' ? 'female' : 'male');
  const [heightIn, setHeightIn] = useState(() => Math.round(Number(web?.height) || 70));
  const [age, setAge] = useState(() => Math.round(Number(web?.age) || 25));
  const [name, setName] = useState(() => String(web?.name ?? ''));
  const [heightUnit, setHeightUnit] = useState<'ftin' | 'cm'>('ftin');
  const [bodyFat, setBodyFat] = useState<number | null>(() => knownBodyFat(web?.bfPct));

  const shownHeight = heightUnit === 'cm' ? Math.round(heightIn * 2.54) : heightIn;
  const setShownHeight = (v: number) => setHeightIn(heightUnit === 'cm' ? Math.round(v / 2.54) : v);

  return (
    <ObScreen
      step={2}
      title="About you"
      subtitle="Height, age and sex set your maintenance calories. Body fat, if you know it, sets your protein and your target."
      disabled={!name.trim()}
      onNext={() => {
        update({ name: name.trim(), sex, height: String(heightIn), age: String(age), bfPct: bodyFat });
        router.push('/goal');
      }}>
      <View style={{ gap: space.xl }}>
        <View>
          <SectionLabel>Name</SectionLabel>
          <TextInput
            value={name}
            onChangeText={setName}
            placeholder="What should the coach call you?"
            placeholderTextColor={c.textMuted}
            autoCapitalize="words"
            autoCorrect={false}
            style={{ backgroundColor: c.surface, color: c.textPrimary, borderRadius: radius.chip, paddingHorizontal: space.md, height: 48, fontSize: 16 }}
          />
        </View>
        <View>
          <SectionLabel>Sex (for the calorie formula)</SectionLabel>
          <View style={{ flexDirection: 'row', gap: space.sm }}>
            <Chip label="Male" selected={sex === 'male'} onPress={() => setSex('male')} />
            <Chip label="Female" selected={sex === 'female'} onPress={() => setSex('female')} />
          </View>
        </View>
        <View>
          <SectionLabel>Height</SectionLabel>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: space.sm }}>
            <Text variant="title" style={{ fontVariant: ['tabular-nums'] }}>
              {heightUnit === 'cm' ? `${shownHeight} cm` : inchesToLabel(heightIn)}
            </Text>
            <View style={{ flexDirection: 'row', gap: space.sm }}>
              <Chip label={`ft/in`} selected={heightUnit === 'ftin'} onPress={() => setHeightUnit('ftin')} />
              <Chip label="cm" selected={heightUnit === 'cm'} onPress={() => setHeightUnit('cm')} />
            </View>
          </View>
          <View key={heightUnit}>
            <Ruler min={heightUnit === 'cm' ? 130 : 48} max={heightUnit === 'cm' ? 220 : 90} value={shownHeight} onChange={setShownHeight} majorEvery={heightUnit === 'cm' ? 10 : 6} />
          </View>
        </View>
        <View>
          <SectionLabel>Age</SectionLabel>
          <Text variant="title" style={{ marginBottom: space.sm, fontVariant: ['tabular-nums'] }}>
            {age}
          </Text>
          <Ruler min={14} max={90} value={age} onChange={setAge} />
        </View>
        <View>
          <SectionLabel>Body fat (optional)</SectionLabel>
          <BodyFatField value={bodyFat} onChange={setBodyFat} />
        </View>
      </View>
    </ObScreen>
  );
}
