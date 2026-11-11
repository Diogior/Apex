import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { ObBanner, ObScreen, Ruler } from '@/features/onboarding/ObParts';
import { useAuthStore } from '@/state/auth';
import { useProfileStore } from '@/state/profile';
import { Chip, Text } from '@/ui';

const LB_PER_KG = 2.20462;

export default function WeightStep() {
  const web = useProfileStore((s) => s.web);
  const update = useProfileStore((s) => s.update);
  const { account } = useLocalSearchParams<{ account?: string }>();
  const email = useAuthStore((s) => s.email);
  const [unit, setUnit] = useState<'lbs' | 'kg'>('lbs');
  const [lbs, setLbs] = useState(() => Math.round(Number(web?.weight) || 180));

  const shown = unit === 'lbs' ? lbs : Math.round(lbs / LB_PER_KG);
  const setShown = (v: number) => setLbs(unit === 'lbs' ? v : Math.round(v * LB_PER_KG));

  return (
    <ObScreen
      step={1}
      banner={
        account ? (
          <ObBanner
            title={account === 'created' ? 'Account created' : 'Signed in'}
            body={`You're signed in${email ? ` as ${email}` : ''}. Answer a few questions and your plan gets built.`}
          />
        ) : null
      }
      title="What do you weigh?"
      subtitle="Rough is fine. It anchors your calorie targets and you can weigh in properly later."
      onNext={() => {
        update({ weight: String(lbs) });
        router.push('/body');
      }}>
      <View style={{ alignItems: 'center', gap: 24, paddingTop: 24 }}>
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 6 }}>
          <Text variant="hero" style={{ fontSize: 64, lineHeight: 68, fontVariant: ['tabular-nums'] }}>
            {shown}
          </Text>
          <Text variant="heading" tone="secondary" style={{ marginBottom: 10 }}>
            {unit}
          </Text>
        </View>
        {/* Remount the ruler when the unit flips so it recenters on the converted value. */}
        <View key={unit} style={{ alignSelf: 'stretch' }}>
          <Ruler min={unit === 'lbs' ? 80 : 36} max={unit === 'lbs' ? 400 : 181} value={shown} onChange={setShown} />
        </View>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Chip label="lbs" selected={unit === 'lbs'} onPress={() => setUnit('lbs')} />
          <Chip label="kg" selected={unit === 'kg'} onPress={() => setUnit('kg')} />
        </View>
      </View>
    </ObScreen>
  );
}
