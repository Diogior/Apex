import { Redirect } from 'expo-router';
import { View } from 'react-native';

import { useAuthStore } from '@/state/auth';
import { useProfileStore } from '@/state/profile';
import { useTheme } from '@/theme/ThemeProvider';

/** Entry gate: tabs for signed-in users with a profile, onboarding for everyone else. */
export default function Index() {
  const { c } = useTheme();
  const status = useAuthStore((s) => s.status);
  const syncing = useAuthStore((s) => s.syncing);
  const onboarded = useProfileStore((s) => s.onboarded);

  if (status === 'loading' || syncing) return <View style={{ flex: 1, backgroundColor: c.bg }} />;
  if (status === 'in' && onboarded) return <Redirect href="/workout" />;
  return <Redirect href="/welcome" />;
}
