import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { ObScreen, OptionRow } from '@/features/onboarding/ObParts';
import { useProfileStore, type TrainingAnswers } from '@/state/profile';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';
import { Icon, type IconName } from '@/ui';

const GYMS: { id: TrainingAnswers['equipment']; name: string; desc: string; icon: IconName }[] = [
  { id: 'full_gym', name: 'Full gym', desc: 'Barbells, dumbbells, cables and machines', icon: 'workout' },
  { id: 'barbell_home', name: 'Home barbell setup', desc: 'Barbell, rack, bench, dumbbells and a pull-up bar', icon: 'mountain' },
  { id: 'dumbbells', name: 'Dumbbells only', desc: 'Dumbbells and a bench, plus bodyweight', icon: 'person' },
];

/** Equipment available (APEX_TRAINING_SPEC §3): exercises are only picked from what you have. */
export default function GymStep() {
  const { c } = useTheme();
  const training = useProfileStore((s) => s.training);
  const setTraining = useProfileStore((s) => s.setTraining);
  const [gym, setGym] = useState(training.equipment);

  return (
    <ObScreen
      step={8}
      title="Where do you train?"
      subtitle="Every exercise in your plan will be one you can actually do there."
      onNext={() => {
        setTraining({ equipment: gym });
        router.push('/look');
      }}>
      <View style={{ gap: space.sm }}>
        {GYMS.map((g) => (
          <OptionRow
            key={g.id}
            title={g.name}
            desc={g.desc}
            selected={gym === g.id}
            onPress={() => setGym(g.id)}
            left={
              <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: c.surface2, alignItems: 'center', justifyContent: 'center' }}>
                <Icon name={g.icon} size={18} color={gym === g.id ? c.accentGreen : c.textSecondary} />
              </View>
            }
          />
        ))}
      </View>
    </ObScreen>
  );
}
