import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { authMessage, resetPassword, signIn, signUp, waitForProfileSync } from '@/state/auth';
import { useProfileStore } from '@/state/profile';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, space } from '@/theme/tokens';
import { Button, Icon, Text } from '@/ui';

/**
 * Create account / sign in. In the onboarding flow it comes after the program
 * choice (`program` param); from Welcome or More it runs standalone (`mode=signin`).
 */
export default function AccountScreen() {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ program?: string; mode?: string }>();
  const onboarding = !!params.program;
  const [mode, setMode] = useState<'signup' | 'signin'>(params.mode === 'signin' ? 'signin' : 'signup');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const submit = async () => {
    setBusy(true);
    setError('');
    try {
      if (mode === 'signup') await signUp(email, password);
      else await signIn(email, password);
      // Let the listener pull any profile this account already has before choosing where to go.
      await waitForProfileSync();
      const hasPlan = useProfileStore.getState().onboarded;
      if (onboarding) {
        // Account step at the end of the assessment: on to the plan.
        router.push({ pathname: '/plan-ready', params: { program: params.program } });
      } else if (hasPlan) {
        // Existing account with a profile: straight into the app.
        router.replace('/');
      } else {
        // New or empty account: confirm it, then start the assessment. No second sign-in later.
        router.replace({ pathname: '/weight', params: { account: mode === 'signup' ? 'created' : 'signedin' } });
      }
    } catch (e) {
      setError(authMessage(e));
    } finally {
      setBusy(false);
    }
  };

  const forgot = async () => {
    if (!email.trim()) return setError('Type your email first, then tap “Forgot password”.');
    try {
      await resetPassword(email);
      setNotice(`Reset link sent to ${email.trim()}.`);
      setError('');
    } catch (e) {
      setError(authMessage(e));
    }
  };

  const name = useProfileStore((s) => s.web?.name);

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, backgroundColor: c.bg }}>
      <ScrollView contentContainerStyle={{ flexGrow: 1, paddingTop: insets.top + space.sm }} keyboardShouldPersistTaps="handled">
        <View style={{ paddingHorizontal: space.lg }}>
          <Pressable accessibilityRole="button" accessibilityLabel="Back" hitSlop={10} onPress={() => router.back()} style={{ width: 32, paddingVertical: space.sm }}>
            <Icon name="back" size={20} />
          </Pressable>
        </View>
        <View style={{ flex: 1, paddingHorizontal: space.lg, paddingTop: space.lg, gap: space.lg }}>
          <View style={{ gap: space.sm }}>
            <Text variant="hero" style={{ fontSize: 32, lineHeight: 38 }}>
              {mode === 'signup' ? (onboarding ? `Almost there${name ? `, ${String(name).split(' ')[0]}` : ''}` : 'Create your account') : 'Welcome back'}
            </Text>
            <Text variant="body" tone="secondary">
              {mode === 'signup'
                ? 'Your account keeps your plan, workouts and nutrition synced — the same login works on the web app.'
                : 'Sign in and your plan, workouts and nutrition come straight back.'}
            </Text>
          </View>

          <View style={{ gap: space.md }}>
            <TextInput
              value={email}
              onChangeText={setEmail}
              placeholder="Email"
              placeholderTextColor={c.textMuted}
              autoCapitalize="none"
              autoComplete="email"
              keyboardType="email-address"
              autoCorrect={false}
              style={{ backgroundColor: c.surface, color: c.textPrimary, borderRadius: radius.chip, paddingHorizontal: space.md, height: 52, fontSize: 16 }}
            />
            <TextInput
              value={password}
              onChangeText={setPassword}
              placeholder={mode === 'signup' ? 'Password (6+ characters)' : 'Password'}
              placeholderTextColor={c.textMuted}
              secureTextEntry
              autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
              style={{ backgroundColor: c.surface, color: c.textPrimary, borderRadius: radius.chip, paddingHorizontal: space.md, height: 52, fontSize: 16 }}
            />
            {error ? (
              <Text variant="caption" color={c.danger}>
                {error}
              </Text>
            ) : null}
            {notice ? (
              <Text variant="caption" color={c.accentGreen}>
                {notice}
              </Text>
            ) : null}
          </View>

          {mode === 'signin' && (
            <Pressable accessibilityRole="button" onPress={forgot}>
              <Text variant="body" tone="secondary">
                Forgot password?
              </Text>
            </Pressable>
          )}
        </View>

        <View style={{ paddingHorizontal: space.lg, paddingBottom: Math.max(insets.bottom, space.lg), gap: space.md }}>
          <Button
            label={busy ? 'One moment…' : mode === 'signup' ? 'Create account' : 'Sign in'}
            disabled={busy || !email.trim() || password.length < 6}
            onPress={submit}
          />
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              setMode(mode === 'signup' ? 'signin' : 'signup');
              setError('');
            }}
            style={{ alignItems: 'center', paddingVertical: space.sm }}>
            <Text variant="body" tone="secondary">
              {mode === 'signup' ? 'Already have an account? ' : 'New to APEX? '}
              <Text variant="bodyStrong">{mode === 'signup' ? 'Sign in' : 'Create one'}</Text>
            </Text>
          </Pressable>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
