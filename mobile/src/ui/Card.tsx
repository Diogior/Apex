import { Pressable, View, type StyleProp, type ViewProps, type ViewStyle } from 'react-native';

import { useTheme } from '@/theme/ThemeProvider';
import { radius, space } from '@/theme/tokens';
import { tap } from './haptics';
import { Text } from './Text';

type CardProps = ViewProps & { onPress?: () => void; padded?: boolean; style?: StyleProp<ViewStyle> };

export function Card({ onPress, padded = true, style, children, ...rest }: CardProps) {
  const { c } = useTheme();
  const base: ViewStyle = { backgroundColor: c.surface, borderRadius: radius.card, padding: padded ? space.lg : 0, overflow: 'hidden' };
  if (!onPress) {
    return (
      <View {...rest} style={[base, style]}>
        {children}
      </View>
    );
  }
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={rest.accessibilityLabel}
      onPress={() => {
        tap();
        onPress();
      }}
      style={({ pressed }) => [base, { opacity: pressed ? 0.9 : 1, transform: [{ scale: pressed ? 0.985 : 1 }] }, style]}>
      {children}
    </Pressable>
  );
}

/** Small uppercase label above a group ("A SERIES", "ACCOUNT AND SETTINGS"). */
export function SectionLabel({ children, right }: { children: string; right?: React.ReactNode }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: space.sm }}>
      <Text variant="label" tone="secondary" accessibilityRole="header">
        {children}
      </Text>
      {right}
    </View>
  );
}
