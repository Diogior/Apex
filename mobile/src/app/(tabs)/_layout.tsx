import { Tabs } from 'expo-router/js-tabs';

import { useTheme } from '@/theme/ThemeProvider';
import { TabBar } from '@/ui';

export default function TabsLayout() {
  const { c } = useTheme();
  return (
    <Tabs
      tabBar={(props) => <TabBar {...props} />}
      screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: c.bg } }}>
      <Tabs.Screen name="workout" />
      <Tabs.Screen name="nutrition" />
      <Tabs.Screen name="dashboard" />
      <Tabs.Screen name="more" />
    </Tabs>
  );
}
