import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { MUSCLES, MUSCLE_LABELS } from '@/domain';
import { ObScreen, OptionRow } from '@/features/onboarding/ObParts';
import { useProfileStore, type TargetLook } from '@/state/profile';
import { space } from '@/theme/tokens';
import { Chip, SectionLabel, Text } from '@/ui';

const LOOKS: { id: TargetLook; name: string; desc: string }[] = [
  { id: 'classic', name: 'Classic', desc: 'Wide shoulders and back, small waist, balanced legs' },
  { id: 'bodybuilder', name: 'Bodybuilder', desc: 'As much muscle as possible, everywhere' },
  { id: 'athletic', name: 'Athletic', desc: 'Lean, strong and capable; legs count as much as arms' },
  { id: 'custom', name: 'My own', desc: 'No template; your weak points steer the plan' },
];

// Muscles worth offering as weak points (the rest come along with compounds).
const PICKABLE = MUSCLES.filter((m) => !['neck', 'forearms', 'erectors', 'adductors', 'traps'].includes(m));
const MAX_WEAK = 3;

/** Target look and weak points (APEX_TRAINING_SPEC §3). The top two weak points become priority muscles. */
export default function LookStep() {
  const training = useProfileStore((s) => s.training);
  const setTraining = useProfileStore((s) => s.setTraining);
  const [look, setLook] = useState<TargetLook>(training.targetLook);
  const [weak, setWeak] = useState<string[]>(training.weakPoints);

  const toggle = (m: string) => setWeak((w) => (w.includes(m) ? w.filter((x) => x !== m) : w.length >= MAX_WEAK ? w : [...w, m]));

  return (
    <ObScreen
      step={9}
      title="What are you building towards?"
      subtitle="Your target look sets the default emphasis. Weak points get extra volume and go first in the session."
      onNext={() => {
        setTraining({ targetLook: look, weakPoints: weak });
        router.push('/path');
      }}>
      <View style={{ gap: space.xl }}>
        <View style={{ gap: space.sm }}>
          {LOOKS.map((l) => (
            <OptionRow key={l.id} title={l.name} desc={l.desc} selected={look === l.id} onPress={() => setLook(l.id)} />
          ))}
        </View>
        <View>
          <SectionLabel>{`Weak points (up to ${MAX_WEAK})`}</SectionLabel>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
            {PICKABLE.map((m) => (
              <Chip key={m} label={MUSCLE_LABELS[m]} selected={weak.includes(m)} onPress={() => toggle(m)} />
            ))}
          </View>
          <Text variant="caption" tone="secondary" style={{ marginTop: space.sm }}>
            {weak.length
              ? `Priority: ${weak
                  .slice(0, 2)
                  .map((m) => MUSCLE_LABELS[m as keyof typeof MUSCLE_LABELS])
                  .join(' and ')}. Skip this if nothing stands out.`
              : 'Optional. Pick what you think lags behind.'}
          </Text>
        </View>
      </View>
    </ObScreen>
  );
}
