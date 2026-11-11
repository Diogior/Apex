import { router } from 'expo-router';
import { Alert, Pressable, StyleSheet, View } from 'react-native';

import { signOutUser, useAuthStore } from '@/state/auth';
import { useProfileStore } from '@/state/profile';
import { useProgramStore } from '@/state/program';
import { useTheme, type Appearance } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';
import { Card, Chip, Icon, Screen, SectionLabel, Text } from '@/ui';

const OPTIONS: { id: Appearance; label: string }[] = [
  { id: 'dark', label: 'Dark' },
  { id: 'light', label: 'Light' },
  { id: 'system', label: 'System' },
];

function Row({ label, value, last, danger, onPress }: { label: string; value?: string; last?: boolean; danger?: boolean; onPress?: () => void }) {
  const { c } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      disabled={!onPress}
      onPress={onPress}
      style={({ pressed }) => [styles.row, !last && { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: c.border }, { opacity: pressed ? 0.6 : 1 }]}>
      <Text variant="bodyStrong" color={danger ? c.danger : undefined}>{label}</Text>
      {value ? (
        <Text variant="caption" tone="secondary" numberOfLines={1} style={{ maxWidth: 190 }}>{value}</Text>
      ) : (
        <Icon name="chevronRight" size={14} color={c.textMuted} />
      )}
    </Pressable>
  );
}

export default function More() {
  const { appearance, setAppearance } = useTheme();
  const email = useAuthStore((s) => s.email);
  const status = useAuthStore((s) => s.status);
  const name = useProfileStore((s) => s.web?.name);
  const effortModel = useProgramStore((s) => s.effortModel);
  const setSettings = useProgramStore((s) => s.setSettings);

  const confirmSignOut = () =>
    Alert.alert('Sign out?', 'Your data stays on this phone and in your account.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Sign out',
        style: 'destructive',
        onPress: async () => {
          await signOutUser().catch(() => {});
          router.replace('/');
        },
      },
    ]);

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
        <SectionLabel>Account</SectionLabel>
        <Card padded={false}>
          {name ? <Row label="Name" value={String(name)} /> : null}
          {status === 'in' ? (
            <>
              <Row label="Signed in as" value={email ?? ''} />
              <Row label="Sign out" danger last onPress={confirmSignOut} />
            </>
          ) : (
            <Row label="Sign in" last onPress={() => router.push({ pathname: '/account', params: { mode: 'signin' } })} />
          )}
        </Card>
      </View>
      <View>
        <SectionLabel>Training</SectionLabel>
        <Card style={{ gap: space.md }}>
          <Text variant="bodyStrong">How hard to push</Text>
          <View style={{ flexDirection: 'row', gap: space.sm, flexWrap: 'wrap' }}>
            <Chip label="Last set to failure" selected={effortModel === 'perSet'} onPress={() => setSettings({ effortModel: 'perSet' })} />
            <Chip label="Build across the block" selected={effortModel === 'mesoRamp'} onPress={() => setSettings({ effortModel: 'mesoRamp' })} />
          </View>
          <Text variant="caption" tone="secondary">
            {effortModel === 'perSet'
              ? 'Early sets stop 1–2 reps short; the last set of machine and isolation work goes to failure. Heavy barbell lifts never do.'
              : 'Every set starts the block 3–4 reps short of failure and gets about one rep closer each week, reaching failure in the final week before the deload.'}
          </Text>
        </Card>
      </View>
      <View>
        <SectionLabel>Settings</SectionLabel>
        <Card padded={false}>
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
        APEX · build step 4 preview
      </Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: space.lg, height: 52 },
});
