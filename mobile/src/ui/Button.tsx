import { ActivityIndicator, Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { useTheme } from '@/theme/ThemeProvider';
import { radius } from '@/theme/tokens';
import { tap } from './haptics';
import { Icon, type IconName } from './Icon';
import { Text } from './Text';

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger';

type Props = {
  label: string;
  onPress?: () => void;
  variant?: Variant;
  size?: 'lg' | 'md' | 'sm';
  icon?: IconName;
  disabled?: boolean;
  loading?: boolean;
  /** Stretch to the container width (default for lg). */
  full?: boolean;
  style?: StyleProp<ViewStyle>;
};

const heights = { lg: 56, md: 46, sm: 36 } as const;

export function Button({ label, onPress, variant = 'primary', size = 'lg', icon, disabled, loading, full, style }: Props) {
  const { c } = useTheme();
  const bg = { primary: c.primaryBtnBg, secondary: c.surface2, ghost: 'transparent', danger: c.danger }[variant];
  const fg = { primary: c.primaryBtnText, secondary: c.textPrimary, ghost: c.textPrimary, danger: '#FFFFFF' }[variant];
  const stretch = full ?? size === 'lg';

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled, busy: !!loading }}
      disabled={disabled || loading}
      onPress={() => {
        tap();
        onPress?.();
      }}
      style={({ pressed }) => [
        styles.base,
        {
          height: heights[size],
          paddingHorizontal: size === 'sm' ? 14 : 22,
          borderRadius: size === 'lg' ? radius.pill : radius.button,
          backgroundColor: bg,
          alignSelf: stretch ? 'stretch' : 'flex-start',
          opacity: disabled ? 0.4 : pressed ? 0.82 : 1,
          transform: [{ scale: pressed ? 0.98 : 1 }],
          borderWidth: variant === 'ghost' ? StyleSheet.hairlineWidth : 0,
          borderColor: c.border,
        },
        style,
      ]}>
      {loading ? (
        <ActivityIndicator color={fg} />
      ) : (
        <View style={styles.row}>
          {icon && <Icon name={icon} size={size === 'sm' ? 14 : 17} color={fg} />}
          <Text variant="bodyStrong" color={fg} style={size === 'lg' && { fontSize: 16 }}>
            {label}
          </Text>
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: { alignItems: 'center', justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
});
