import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { ObScreen, OptionRow } from '@/features/onboarding/ObParts';
import { ACTIVITIES } from '@/features/onboarding/options';
import { useProfileStore, type Activity } from '@/state/profile';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';
import { Icon } from '@/ui';

export default function ActivityStep() {
  const { c } = useTheme();
  const web = useProfileStore((s) => s.web);
  const update = useProfileStore((s) => s.update);
  const [activity, setActivity] = useState<Activity>(web?.activity ?? 'moderately_active');

  return (
    <ObScreen
      step={4}
      title="A typical week, outside the gym?"
      subtitle="Day-to-day movement changes how much you burn as much as training does."
      onNext={() => {
        update({ activity });
        router.push('/level');
      }}>
      <View style={{ gap: space.sm }}>
        {ACTIVITIES.map((a) => (
          <OptionRow
            key={a.id}
            title={a.name}
            desc={a.desc}
            selected={activity === a.id}
            onPress={() => setActivity(a.id)}
            left={
              <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: c.surface2, alignItems: 'center', justifyContent: 'center' }}>
                <Icon name={a.icon} size={18} color={activity === a.id ? c.accentGreen : c.textSecondary} />
              </View>
            }
          />
        ))}
      </View>
    </ObScreen>
  );
}
