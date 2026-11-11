import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { ObScreen, OptionRow } from '@/features/onboarding/ObParts';
import { STYLES } from '@/features/onboarding/options';
import { styleAccent } from '@/features/workout/HomeParts';
import { useProfileStore, type StyleId } from '@/state/profile';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

export default function StyleStep() {
  const { c } = useTheme();
  const style = useProfileStore((s) => s.style);
  const setStyle = useProfileStore((s) => s.setStyle);
  const [picked, setPicked] = useState<StyleId>(style);

  return (
    <ObScreen
      step={6}
      title="How do you want to train?"
      subtitle="This decides which programs you're shown. You can switch any time."
      onNext={() => {
        setStyle(picked);
        router.push('/schedule');
      }}>
      <View style={{ gap: space.sm }}>
        {STYLES.map((s) => (
          <OptionRow
            key={s.id}
            title={s.name}
            desc={s.desc}
            selected={picked === s.id}
            onPress={() => setPicked(s.id)}
            left={<View style={{ width: 4, height: 40, borderRadius: 2, backgroundColor: styleAccent(s.id, c) }} />}
          />
        ))}
      </View>
    </ObScreen>
  );
}
