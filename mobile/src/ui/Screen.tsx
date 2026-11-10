import { BlurView } from 'expo-blur';
import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';
import { useTabBarSpace } from './TabBar';
import { Text } from './Text';

/**
 * Scrolling tab screen: 16 pt gutters, room for the floating tab bar, and a
 * frosted backing behind the status bar so content never scrolls under the clock.
 */
export function Screen({ title, subtitle, right, children }: { title?: string; subtitle?: string; right?: ReactNode; children: ReactNode }) {
  const { c, isDark } = useTheme();
  const insets = useSafeAreaInsets();
  const bottom = useTabBarSpace();
  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingTop: insets.top + space.md, paddingHorizontal: space.lg, paddingBottom: bottom, gap: space.xl }}
        contentInsetAdjustmentBehavior="never">
        {title ? (
          <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between' }}>
            <View style={{ flex: 1, gap: 2 }}>
              <Text variant="title" accessibilityRole="header">
                {title}
              </Text>
              {subtitle ? (
                <Text variant="caption" tone="secondary">
                  {subtitle}
                </Text>
              ) : null}
            </View>
            {right}
          </View>
        ) : null}
        {children}
      </ScrollView>
      <View pointerEvents="none" style={[styles.statusBacking, { height: insets.top }]}>
        <BlurView intensity={30} tint={isDark ? 'dark' : 'light'} style={StyleSheet.absoluteFill} />
        <View style={[StyleSheet.absoluteFill, { backgroundColor: c.bg, opacity: 0.85 }]} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  statusBacking: { position: 'absolute', top: 0, left: 0, right: 0 },
});
