import { BlurView } from 'expo-blur';
import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useTheme } from '@/theme/ThemeProvider';
import { radius } from '@/theme/tokens';
import { select } from './haptics';
import { Icon, type IconName } from './Icon';
import { Text } from './Text';

const TABS: Record<string, { label: string; icon: IconName }> = {
  workout: { label: 'Workout', icon: 'workout' },
  nutrition: { label: 'Nutrition', icon: 'nutrition' },
  dashboard: { label: 'Dashboard', icon: 'dashboard' },
  more: { label: 'More', icon: 'more' },
};

export const TAB_BAR_HEIGHT = 64;
/** Bottom padding a scrolling tab screen needs so its last item clears the floating bar. */
export const useTabBarSpace = () => TAB_BAR_HEIGHT + Math.max(useSafeAreaInsets().bottom, 12) + 20;

/** Floating pill tab bar, inset from the screen edges, over a blurred backdrop. */
export function TabBar({ state, emitter, navigateToTab }: BottomTabBarProps) {
  const { c, isDark } = useTheme();
  const insets = useSafeAreaInsets();

  return (
    <View pointerEvents="box-none" style={[styles.host, { bottom: Math.max(insets.bottom, 12) }]}>
      <View style={[styles.bar, { borderColor: isDark ? 'rgba(255,255,255,0.09)' : 'rgba(0,0,0,0.08)' }]}>
        <BlurView intensity={40} tint={isDark ? 'dark' : 'light'} style={StyleSheet.absoluteFill} />
        <View style={[StyleSheet.absoluteFill, { backgroundColor: c.tabBarTint }]} />
        {state.routes.map((route, index) => {
          const meta = TABS[route.name];
          if (!meta) return null;
          const focused = state.index === index;
          return (
            <Pressable
              key={route.key}
              accessibilityRole="tab"
              accessibilityState={{ selected: focused }}
              accessibilityLabel={meta.label}
              onPress={() => {
                // Same contract as the built-in bar: tabPress fires first (a focused tab
                // pops its stack to the top), then switch tabs unless a screen prevented it.
                const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
                if (!focused && !event.defaultPrevented) {
                  select();
                  navigateToTab(route.key);
                }
              }}
              style={[styles.tab, focused && { backgroundColor: c.tabActive }]}>
              <Icon name={meta.icon} size={19} color={focused ? c.textPrimary : c.textSecondary} />
              <Text variant="caption" color={focused ? c.textPrimary : c.textSecondary} style={styles.label}>
                {meta.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  host: { position: 'absolute', left: 16, right: 16, alignItems: 'stretch' },
  bar: {
    height: TAB_BAR_HEIGHT,
    borderRadius: radius.pill,
    overflow: 'hidden',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 6,
    borderWidth: StyleSheet.hairlineWidth,
  },
  tab: { flex: 1, height: TAB_BAR_HEIGHT - 12, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center', gap: 3 },
  label: { fontSize: 11, lineHeight: 13, fontFamily: 'Satoshi-Medium' },
});
