import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { useSessionStore } from '@/state/session';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, space } from '@/theme/tokens';
import { Icon, Text, haptics } from '@/ui';
import { totals } from './logic';

/** "Workout in progress" bar on Workout home while a session is minimised. */
export function ResumeBanner() {
  const { c } = useTheme();
  const active = useSessionStore((s) => s.active);
  if (!active) return null;
  const { total, done } = totals(active);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Resume ${active.title}, ${done} of ${total} sets logged`}
      onPress={() => {
        haptics.tap();
        router.push('/session');
      }}
      style={({ pressed }) => [styles.bar, { backgroundColor: c.accentBlue, opacity: pressed ? 0.85 : 1 }]}>
      <View style={[styles.dot, { backgroundColor: c.accentGreen }]} />
      <View style={{ flex: 1 }}>
        <Text variant="bodyStrong" color="#FFFFFF">
          {active.pausedAt ? 'Workout paused' : 'Workout in progress'}
        </Text>
        <Text variant="caption" color="rgba(255,255,255,0.75)">
          {`${active.title} · ${done}/${total} sets`}
        </Text>
      </View>
      <Text variant="bodyStrong" color="#FFFFFF">
        Resume
      </Text>
      <Icon name="chevronRight" size={13} color="#FFFFFF" />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.md, paddingHorizontal: space.lg, borderRadius: radius.card },
  dot: { width: 8, height: 8, borderRadius: 4 },
});
