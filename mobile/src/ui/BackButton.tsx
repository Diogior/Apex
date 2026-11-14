import { router, type Href } from 'expo-router';
import { Pressable } from 'react-native';

import { useTheme } from '@/theme/ThemeProvider';
import { Icon } from './Icon';

/** The round back button at the top right of a screen that sits under a tab. Goes back to `to` without stacking a second copy of it. */
export function BackButton({ to, label }: { to: Href; label: string }) {
  const { c } = useTheme();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={() => router.dismissTo(to)} hitSlop={10} style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: c.surface2, alignItems: 'center', justifyContent: 'center' }}>
      <Icon name="back" size={16} color={c.textPrimary} />
    </Pressable>
  );
}
