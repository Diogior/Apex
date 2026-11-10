import { Text as RNText, type TextProps } from 'react-native';

import { useTheme } from '@/theme/ThemeProvider';
import { type Palette, type TypeVariant, type as typeScale } from '@/theme/tokens';

type Tone = 'primary' | 'secondary' | 'muted' | 'purple' | 'green' | 'danger' | 'inverse';

const toneKey: Record<Tone, keyof Palette> = {
  primary: 'textPrimary',
  secondary: 'textSecondary',
  muted: 'textMuted',
  purple: 'accentPurple',
  green: 'accentGreen',
  danger: 'danger',
  inverse: 'primaryBtnText',
};

export type AppTextProps = TextProps & { variant?: TypeVariant; tone?: Tone; color?: string };

export function Text({ variant = 'body', tone = 'primary', color, style, ...rest }: AppTextProps) {
  const { c } = useTheme();
  return <RNText {...rest} style={[typeScale[variant], { color: color ?? c[toneKey[tone]] }, style]} />;
}
