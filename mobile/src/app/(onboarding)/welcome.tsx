import { router } from 'expo-router';
import { Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { RidgeArt } from '@/features/workout/RidgeArt';
import { signOutUser, useAuthStore } from '@/state/auth';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';
import { Button, Text } from '@/ui';

const FEATURES = [
  { name: 'Adaptive training', desc: 'Programs that ramp, deload and adjust to how hard sessions actually felt.' },
  { name: 'AI nutrition log', desc: 'Describe a meal in plain words; the macros are worked out for you.' },
  { name: 'Built for the stage', desc: 'Show-prep programming, peak weeks and post-show protocols.' },
];

export default function Welcome() {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const status = useAuthStore((s) => s.status);
  const email = useAuthStore((s) => s.email);
  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <View style={{ height: 300 + insets.top, justifyContent: 'flex-end' }}>
        <RidgeArt seed="apex-welcome" height={300 + insets.top} accent={c.accentPurple} />
        <View style={{ paddingHorizontal: space.lg, paddingBottom: space.lg }}>
          <Text variant="label" tone="secondary">
            Performance coaching system
          </Text>
          <Text variant="hero" style={{ fontSize: 56, lineHeight: 60, letterSpacing: 2 }}>
            APEX
          </Text>
        </View>
      </View>
      <View style={{ flex: 1, paddingHorizontal: space.lg, paddingTop: space.xl, gap: space.lg }}>
        {FEATURES.map((f) => (
          <View key={f.name} style={{ flexDirection: 'row', gap: space.md }}>
            <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: c.accentGreen, marginTop: 7 }} />
            <View style={{ flex: 1, gap: 2 }}>
              <Text variant="bodyStrong">{f.name}</Text>
              <Text variant="caption" tone="secondary">
                {f.desc}
              </Text>
            </View>
          </View>
        ))}
      </View>
      <View style={{ paddingHorizontal: space.lg, paddingBottom: Math.max(insets.bottom, space.lg), gap: space.md }}>
        <Button label="Begin assessment" onPress={() => router.push('/weight')} />
        {status === 'in' ? (
          <Pressable accessibilityRole="button" onPress={() => signOutUser().catch(() => {})} style={{ alignItems: 'center', paddingVertical: space.sm }}>
            <Text variant="body" tone="secondary">
              Signed in as <Text variant="bodyStrong">{email}</Text> · Sign out
            </Text>
          </Pressable>
        ) : (
          <Pressable accessibilityRole="button" onPress={() => router.push({ pathname: '/account', params: { mode: 'signin' } })} style={{ alignItems: 'center', paddingVertical: space.sm }}>
            <Text variant="body" tone="secondary">
              Already have an account? <Text variant="bodyStrong">Sign in</Text>
            </Text>
          </Pressable>
        )}
      </View>
    </View>
  );
}
