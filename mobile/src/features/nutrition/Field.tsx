import { TextInput, View, type KeyboardTypeOptions } from 'react-native';

import { useTheme } from '@/theme/ThemeProvider';
import { radius, space } from '@/theme/tokens';
import { Text } from '@/ui';

/** A labelled text input for the food forms. */
export function Field({ label, value, onChangeText, placeholder, keyboardType, maxLength, flex }: { label: string; value: string; onChangeText: (v: string) => void; placeholder?: string; keyboardType?: KeyboardTypeOptions; maxLength?: number; flex?: number }) {
  const { c } = useTheme();
  return (
    <View style={{ gap: space.xs, flex }}>
      <Text variant="label" tone="secondary">
        {label}
      </Text>
      <TextInput
        accessibilityLabel={label}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={c.textMuted}
        keyboardType={keyboardType}
        maxLength={maxLength}
        autoCorrect={false}
        style={{ height: 48, color: c.textPrimary, backgroundColor: c.surface, borderRadius: radius.card, paddingHorizontal: space.md, fontFamily: 'Satoshi-Regular', fontSize: 15 }}
      />
    </View>
  );
}

/** Keep digits and one decimal point. */
export const decimal = (v: string) => v.replace(/[^0-9.]/g, '').replace(/(\..*)\./g, '$1');
