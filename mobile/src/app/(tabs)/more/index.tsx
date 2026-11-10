import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { useTheme, type Appearance } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';
import { Card, Chip, Icon, Screen, SectionLabel, Text } from '@/ui';

const OPTIONS: { id: Appearance; label: string }[] = [
  { id: 'dark', label: 'Dark' },
  { id: 'light', label: 'Light' },
  { id: 'system', label: 'System' },
];

function Row({ label, last, onPress }: { label: string; last?: boolean; onPress?: () => void }) {
  const { c } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      disabled={!onPress}
      onPress={onPress}
      style={({ pressed }) => [styles.row, !last && { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: c.border }, { opacity: pressed ? 0.6 : 1 }]}>
      <Text variant="bodyStrong">{label}</Text>
      <Icon name="chevronRight" size={14} color={c.textMuted} />
    </Pressable>
  );
}

export default function More() {
  const { appearance, setAppearance } = useTheme();
  return (
    <Screen title="More">
      <View>
        <SectionLabel>Appearance</SectionLabel>
        <Card style={{ gap: space.md }}>
          <View style={{ flexDirection: 'row', gap: space.sm }}>
            {OPTIONS.map((o) => (
              <Chip key={o.id} label={o.label} selected={appearance === o.id} onPress={() => setAppearance(o.id)} />
            ))}
          </View>
          <Text variant="caption" tone="secondary">
            Dark is the default. The choice isn&apos;t saved between launches yet; that comes with sign-in in step 4.
          </Text>
        </Card>
      </View>
      <View>
        <SectionLabel>Account and settings</SectionLabel>
        <Card padded={false}>
          <Row label="Profile" />
          <Row label="Notifications" />
          <Row label="APEX plans" last />
        </Card>
      </View>
      <View>
        <SectionLabel>Developer</SectionLabel>
        <Card padded={false}>
          <Row label="Design kit" last onPress={() => router.push('/kit')} />
        </Card>
      </View>
      <Text variant="caption" tone="muted" style={{ textAlign: 'center' }}>
        APEX · build step 2 preview
      </Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: space.lg, height: 52 },
});
