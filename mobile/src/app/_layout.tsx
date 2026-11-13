import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { startAuthListener } from '@/state/auth';
import { ThemeProvider, useTheme } from '@/theme/ThemeProvider';
import { font } from '@/theme/tokens';

SplashScreen.preventAutoHideAsync().catch(() => {});
startAuthListener();

function Shell() {
  const { c, isDark } = useTheme();
  return (
    <>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: c.bg } }}>
        {/* The live logger covers the tabs; it closes through End workout or the minimise button only. */}
        <Stack.Screen name="session" options={{ presentation: 'fullScreenModal', gestureEnabled: false }} />
        <Stack.Screen name="food/log" options={{ presentation: 'modal' }} />
        <Stack.Screen name="food/create" options={{ presentation: 'modal' }} />
        <Stack.Screen name="food/recipe" options={{ presentation: 'modal' }} />
        <Stack.Screen name="food/plan" options={{ presentation: 'modal' }} />
      </Stack>
    </>
  );
}

export default function RootLayout() {
  const [loaded, error] = useFonts({
    [font.regular]: require('../../assets/fonts/Satoshi-Regular.otf'),
    [font.medium]: require('../../assets/fonts/Satoshi-Medium.otf'),
    [font.bold]: require('../../assets/fonts/Satoshi-Bold.otf'),
    [font.black]: require('../../assets/fonts/Satoshi-Black.otf'),
  });

  useEffect(() => {
    if (loaded || error) SplashScreen.hideAsync().catch(() => {});
  }, [loaded, error]);

  // If a font fails to load, carry on with the system font rather than a blank app.
  if (!loaded && !error) return null;

  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: '#0B0B0B' }}>
      <ThemeProvider>
        <Shell />
      </ThemeProvider>
    </GestureHandlerRootView>
  );
}
