import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { ObScreen, OptionRow } from '@/features/onboarding/ObParts';
import { LEVELS } from '@/features/onboarding/options';
import { LEVEL_MARKS, levelColor } from '@/features/workout/HomeParts';
import { useProfileStore, type LevelId } from '@/state/profile';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';
import { Text } from '@/ui';

export default function LevelStep() {
  const { c } = useTheme();
  const web = useProfileStore((s) => s.web);
  const update = useProfileStore((s) => s.update);
  const [level, setLevel] = useState<LevelId>(web?.level ?? 'intermediate');

  return (
    <ObScreen
      step={5}
      title="How long have you trained?"
      subtitle="Sets your starting volume and how fast the program ramps."
      onNext={() => {
        update({ level });
        router.push('/style');
      }}>
      <View style={{ gap: space.sm }}>
        {LEVELS.map((l) => (
          <OptionRow
            key={l.id}
            selected={level === l.id}
            onPress={() => setLevel(l.id)}
            desc={l.desc}
            title={
              <>
                <Text variant="bodyStrong" color={levelColor(l.id, c)}>
                  {LEVEL_MARKS[l.id]}
                </Text>
                {`  ${l.name}`}
              </>
            }
          />
        ))}
      </View>
    </ObScreen>
  );
}
