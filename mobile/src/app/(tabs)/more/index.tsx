import Constants from 'expo-constants';
import { router } from 'expo-router';
import { Alert, Pressable, View } from 'react-native';

import { Bar } from '@/features/dashboard/Stats';
import { useProgress } from '@/features/dashboard/useProgress';
import { initials } from '@/features/more/profileDraft';
import { Row } from '@/features/more/MoreParts';
import { useRebound } from '@/features/rebound/useRebound';
import { signOutUser, useAuthStore } from '@/state/auth';
import { useUnreadCoach } from '@/state/coach';
import { useProfileStore } from '@/state/profile';
import { useProgramStore } from '@/state/program';
import { useRemindersStore } from '@/state/reminders';
import { useSessionStore } from '@/state/session';
import { useTheme, type Appearance } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';
import { Card, Chip, Screen, SectionLabel, Text } from '@/ui';

const APPEARANCES: { id: Appearance; label: string }[] = [
  { id: 'dark', label: 'Dark' },
  { id: 'light', label: 'Light' },
  { id: 'system', label: 'System' },
];

const version = Constants.expoConfig?.version ?? '1.0.0';

/** Your name, level and XP. Opens the Profile. */
function ProfileHeader() {
  const { c } = useTheme();
  const name = useProfileStore((s) => s.web?.name);
  const { stats } = useProgress();
  const lv = stats.medals.level;
  return (
    <Card onPress={() => router.push('/more/profile')} accessibilityLabel={`${name || 'Your'} profile. Level ${lv.level}, ${lv.into} of ${lv.need} XP. Opens your profile.`} style={{ flexDirection: 'row', alignItems: 'center', gap: space.lg }}>
      <View style={{ width: 60, height: 60, borderRadius: 30, backgroundColor: c.accentPurple, alignItems: 'center', justifyContent: 'center' }}>
        <Text variant="heading" color="#FCFCFC">
          {initials(name)}
        </Text>
      </View>
      <View style={{ flex: 1, gap: 6 }}>
        <View style={{ gap: 2 }}>
          <Text variant="heading" numberOfLines={1}>
            {name ? String(name) : 'Your profile'}
          </Text>
          <Text variant="caption" tone="secondary">
            Free plan · Level {lv.level}
          </Text>
        </View>
        <Bar fraction={lv.fraction} color={c.accentPurple} />
        <Text variant="caption" tone="muted">
          {lv.into} / {lv.need} XP
        </Text>
      </View>
    </Card>
  );
}

export default function More() {
  const { appearance, setAppearance } = useTheme();
  const email = useAuthStore((s) => s.email);
  const status = useAuthStore((s) => s.status);
  const unit = useSessionStore((s) => s.unit);
  const setUnit = useSessionStore((s) => s.setUnit);
  const reminders = useRemindersStore((s) => s.settings);
  const effortModel = useProgramStore((s) => s.effortModel);
  const setSettings = useProgramStore((s) => s.setSettings);
  const unread = useUnreadCoach();
  const rebound = useRebound();
  // Show Prep users have the Rebound calculator right under Coach; everyone else finds it under Tools.
  const contest = useProfileStore((s) => s.web?.goal) === 'contest';
  const remindersOn =[reminders.weighIn, reminders.checkIn, reminders.fuel].filter(Boolean).length;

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
      <ProfileHeader />

      <Card padded={false}>
        <Row label="Coach" value={unread ? `${unread} new` : 'Ask anything'} last={!contest} onPress={() => router.push('/coach')} />
        {contest ? <Row label="Rebound" value={rebound ? `Week ${rebound.week}` : 'After your show'} last onPress={() => router.push('/more/rebound')} /> : null}
      </Card>

      <View>
        <SectionLabel>Account and settings</SectionLabel>
        <Card padded={false}>
          <Row label="Profile" onPress={() => router.push('/more/profile')} />
          <Row label="Reminders" value={remindersOn ? `${remindersOn} on` : 'Off'} onPress={() => router.push('/more/reminders')} />
          <Row label="Plans" value="Free" last onPress={() => router.push('/more/plans')} />
        </Card>
      </View>

      <View>
        <SectionLabel>Units</SectionLabel>
        <Card style={{ gap: space.md }}>
          <View style={{ flexDirection: 'row', gap: space.sm }}>
            <Chip label="kg" selected={unit === 'kg'} onPress={() => setUnit('kg')} />
            <Chip label="lb" selected={unit === 'lbs'} onPress={() => setUnit('lbs')} />
          </View>
          <Text variant="caption" tone="secondary">
            Used for the weight you lift and your body weight, everywhere in the app.
          </Text>
        </Card>
      </View>

      <View>
        <SectionLabel>Appearance</SectionLabel>
        <Card>
          <View style={{ flexDirection: 'row', gap: space.sm }}>
            {APPEARANCES.map((o) => (
              <Chip key={o.id} label={o.label} selected={appearance === o.id} onPress={() => setAppearance(o.id)} />
            ))}
          </View>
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

      {!contest ? (
        <View>
          <SectionLabel>Tools</SectionLabel>
          <Card padded={false}>
            <Row label="Rebound" value={rebound ? `Week ${rebound.week}` : 'After a show'} last onPress={() => router.push('/more/rebound')} />
          </Card>
        </View>
      ) : null}

      <View>
        <SectionLabel>Shop</SectionLabel>
        <Card padded={false}>
          <Row label="Coaching, programs and more" value="Coming soon" last onPress={() => router.push('/more/shop')} />
        </Card>
      </View>

      <View>
        <SectionLabel>Support</SectionLabel>
        <Card padded={false}>
          {/* "Message support" joins this list once there is an address to send to. */}
          <Row label="Privacy" onPress={() => router.push('/more/privacy')} />
          <Row label="Terms" last onPress={() => router.push('/more/terms')} />
        </Card>
      </View>

      <View>
        <SectionLabel>Account</SectionLabel>
        <Card padded={false}>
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

      {__DEV__ ? (
        <View>
          <SectionLabel>Developer</SectionLabel>
          <Card padded={false}>
            <Row label="Design kit" last onPress={() => router.push('/kit')} />
          </Card>
        </View>
      ) : null}

      <Pressable disabled accessibilityLabel={`APEX version ${version}`}>
        <Text variant="caption" tone="muted" style={{ textAlign: 'center' }}>
          APEX · version {version}
        </Text>
      </Pressable>
    </Screen>
  );
}
