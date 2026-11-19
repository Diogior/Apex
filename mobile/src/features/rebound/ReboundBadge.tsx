import { router } from 'expo-router';
import { Pressable, View } from 'react-native';

import { useTheme } from '@/theme/ThemeProvider';
import { radius, space } from '@/theme/tokens';
import { Icon, Text } from '@/ui';
import { useRebound } from './useRebound';

/** "Rebound: week 3" while a rebound protocol is running, opening the protocol. Nothing when none is. */
export function ReboundBadge() {
  const { c } = useTheme();
  const status = useRebound();
  if (!status) return null;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Rebound protocol, week ${status.week}, ${status.phase.name}. Opens the protocol.`}
      onPress={() => router.push('/more/rebound')}
      style={{ alignSelf: 'flex-start' }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm, backgroundColor: c.accentPurple + '26', borderRadius: radius.chip, paddingHorizontal: space.md, height: 32 }}>
        <Text variant="bodyStrong" color={c.accentPurple} style={{ fontSize: 13 }}>
          Rebound: week {status.week}
        </Text>
        <Text variant="caption" tone="secondary">
          {status.phase.name}
        </Text>
        <Icon name="chevronRight" size={12} color={c.textMuted} />
      </View>
    </Pressable>
  );
}
