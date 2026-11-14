import { Pressable, View } from 'react-native';

import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';
import { Icon } from './Icon';
import { Text } from './Text';

/** A labelled value with minus and plus buttons. */
export function Stepper({ label, value, text, min, max, step, onChange }: { label: string; value: number; text: string; min: number; max: number; step: number; onChange: (v: number) => void }) {
  const { c } = useTheme();
  const round = (v: number) => Math.round(v * 10) / 10;
  const button = (name: 'minus' | 'plus', delta: number, off: boolean, a11y: string) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={a11y}
      accessibilityState={{ disabled: off }}
      disabled={off}
      hitSlop={6}
      onPress={() => onChange(round(value + delta))}
      style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: c.surface2, alignItems: 'center', justifyContent: 'center', opacity: off ? 0.35 : 1 }}>
      <Icon name={name} size={16} color={c.textPrimary} />
    </Pressable>
  );
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
      <Text variant="body">{label}</Text>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
        {button('minus', -step, value <= min, `Less ${label}`)}
        <Text variant="bodyStrong" style={{ minWidth: 64, textAlign: 'center' }} accessibilityLabel={`${label} ${text}`}>
          {text}
        </Text>
        {button('plus', step, value >= max, `More ${label}`)}
      </View>
    </View>
  );
}
