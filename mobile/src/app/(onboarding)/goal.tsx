import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { ObScreen, StopSlider } from '@/features/onboarding/ObParts';
import { GOALS } from '@/features/onboarding/options';
import { useProfileStore } from '@/state/profile';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';
import { Text } from '@/ui';

export default function GoalStep() {
  const { c } = useTheme();
  const web = useProfileStore((s) => s.web);
  const update = useProfileStore((s) => s.update);
  const [index, setIndex] = useState(() => Math.max(0, GOALS.findIndex((g) => g.id === web?.goal)));
  const goal = GOALS[index];

  return (
    <ObScreen
      step={3}
      title="What's the goal?"
      subtitle="Slide between cutting and building. This sets which side of maintenance your calories sit on."
      onNext={() => {
        update({ goal: goal.id });
        router.push('/activity');
      }}>
      <View style={{ gap: space.xl, paddingTop: space.lg }}>
        <View style={{ alignItems: 'center', gap: space.sm, minHeight: 150 }}>
          <Text variant="hero" style={{ fontSize: 40, lineHeight: 46 }}>
            {goal.name}
          </Text>
          <Text variant="heading" color={c.accentGreen}>
            {goal.delta}
          </Text>
          <Text variant="body" tone="secondary" style={{ textAlign: 'center', paddingHorizontal: space.md }}>
            {goal.desc}
          </Text>
        </View>
        <View>
          <StopSlider stops={GOALS} index={index} onChange={setIndex} />
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: space.sm }}>
            <Text variant="caption" tone="muted">
              Cut
            </Text>
            <Text variant="caption" tone="muted">
              Lean Bulk
            </Text>
          </View>
        </View>
      </View>
    </ObScreen>
  );
}
