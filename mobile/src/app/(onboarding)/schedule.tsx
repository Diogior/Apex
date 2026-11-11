import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { ObScreen } from '@/features/onboarding/ObParts';
import { useProfileStore } from '@/state/profile';
import { space } from '@/theme/tokens';
import { Chip, SectionLabel, Text } from '@/ui';

const DAYS = [3, 4, 5, 6];
const MINUTES = [45, 60, 75, 90];

/** Days per week and max session length (APEX_TRAINING_SPEC §3). */
export default function ScheduleStep() {
  const training = useProfileStore((s) => s.training);
  const setTraining = useProfileStore((s) => s.setTraining);
  const [days, setDays] = useState(training.daysPerWeek);
  const [minutes, setMinutes] = useState(training.sessionMinutes);

  return (
    <ObScreen
      step={7}
      title="How much time do you have?"
      subtitle="Programs are matched to your days, and every session is built to fit your time."
      onNext={() => {
        setTraining({ daysPerWeek: days, sessionMinutes: minutes });
        router.push('/gym');
      }}>
      <View style={{ gap: space.xl }}>
        <View>
          <SectionLabel>Days per week</SectionLabel>
          <View style={{ flexDirection: 'row', gap: space.sm }}>
            {DAYS.map((d) => (
              <Chip key={d} label={String(d)} selected={days === d} onPress={() => setDays(d)} />
            ))}
          </View>
        </View>
        <View>
          <SectionLabel>Longest session</SectionLabel>
          <View style={{ flexDirection: 'row', gap: space.sm, flexWrap: 'wrap' }}>
            {MINUTES.map((m) => (
              <Chip key={m} label={`${m} min`} selected={minutes === m} onPress={() => setMinutes(m)} />
            ))}
          </View>
          <Text variant="caption" tone="secondary" style={{ marginTop: space.sm }}>
            Past about 90 minutes, extra sets add more fatigue than growth.
          </Text>
        </View>
      </View>
    </ObScreen>
  );
}
