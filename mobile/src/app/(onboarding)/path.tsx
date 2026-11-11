import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { ObScreen, OptionRow } from '@/features/onboarding/ObParts';
import { useProfileStore } from '@/state/profile';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';
import { Icon } from '@/ui';

export default function PathStep() {
  const { c } = useTheme();
  const path = useProfileStore((s) => s.path);
  const setPath = useProfileStore((s) => s.setPath);
  const [picked, setPicked] = useState(path);

  return (
    <ObScreen
      step={10}
      title="Pick your path"
      subtitle="Either way the plan adapts to your logged sessions; the coach just steers harder."
      onNext={() => {
        setPath(picked);
        router.push('/programs');
      }}>
      <View style={{ gap: space.sm }}>
        <OptionRow
          title="Train with coach"
          desc="The AI coach runs your programming week to week and adjusts volume from your effort ratings."
          selected={picked === 'coach'}
          onPress={() => setPicked('coach')}
          left={
            <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: c.surface2, alignItems: 'center', justifyContent: 'center' }}>
              <Icon name="person" size={18} color={picked === 'coach' ? c.accentGreen : c.textSecondary} />
            </View>
          }
        />
        <OptionRow
          title="Follow a program"
          desc="Pick a structured program and run it phase by phase at your own pace."
          selected={picked === 'program'}
          onPress={() => setPicked('program')}
          left={
            <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: c.surface2, alignItems: 'center', justifyContent: 'center' }}>
              <Icon name="mountain" size={18} color={picked === 'program' ? c.accentGreen : c.textSecondary} />
            </View>
          }
        />
      </View>
    </ObScreen>
  );
}
