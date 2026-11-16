import { View } from 'react-native';

import { space } from '@/theme/tokens';
import { Chip, Stepper, Text } from '@/ui';

export const BODY_FAT_RANGE = { min: 3, max: 50, step: 0.5, start: 15 };

/**
 * Body fat, if you know it. It sets your protein and the body fat shown at your target; without it the plan estimates
 * one from your height, weight and age, and says so.
 */
export function BodyFatField({ value, onChange, start = BODY_FAT_RANGE.start }: { value: number | null; onChange: (v: number | null) => void; start?: number }) {
  const known = value !== null;
  return (
    <View style={{ gap: space.md }}>
      <View style={{ flexDirection: 'row', gap: space.sm }}>
        <Chip label="I know it" selected={known} onPress={() => onChange(known ? value : start)} />
        <Chip label="Not sure" selected={!known} onPress={() => onChange(null)} />
      </View>
      {known ? (
        <Stepper label="Body fat" value={value} text={`${value}%`} min={BODY_FAT_RANGE.min} max={BODY_FAT_RANGE.max} step={BODY_FAT_RANGE.step} onChange={onChange} />
      ) : (
        <Text variant="caption" tone="secondary">
          We’ll estimate it from your height, weight and age. You can add it any time in Profile.
        </Text>
      )}
    </View>
  );
}
