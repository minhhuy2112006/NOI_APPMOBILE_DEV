import { WelcomeScreen } from '../components/WelcomeScreen';
import { useCallback, useState } from 'react';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import { QueryClientProvider } from '@tanstack/react-query';
import { queryClient, refreshOutdated } from '../lib/queryClient';
import { SessionProvider } from '../lib/auth/session';
import { useFonts } from 'expo-font';
import { appFonts } from '../theme/fonts';
import { theme } from '../theme/tokens';

export { RouteErrorBoundary as ErrorBoundary, RouteLoading as SuspenseFallback } from '../components/RecoveryScreen';

void SplashScreen.preventAutoHideAsync().catch(() => {});

export default function RootLayout() {
  const [welcomeVisible, setWelcomeVisible] = useState(true);
  // Font lỗi thì vẫn mở app bằng chữ của máy.
  const [fontsLoaded, fontsError] = useFonts(appFonts);
  const fontsReady = fontsLoaded || !!fontsError;
  const finishWelcome = useCallback(() => setWelcomeVisible(false), []);

  return (
    <QueryClientProvider client={queryClient}>
    <SessionProvider>
      {fontsReady && <Stack screenListeners={{ focus: refreshOutdated }} screenOptions={{ headerBackButtonDisplayMode: 'minimal', headerTitleStyle: { fontFamily: 'BeVietnamPro_700Bold' }, headerStyle: { backgroundColor: theme.colors.background }, headerTintColor: theme.colors.primary, contentStyle: { backgroundColor: theme.colors.background } }}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="campaigns/[id]" options={{ headerShown: false }} />
        <Stack.Screen name="contributions/[id]" options={{ headerShown: false}} />
      </Stack>}
      <StatusBar style={welcomeVisible ? 'light' : 'dark'} hidden={false} />
      {welcomeVisible && <WelcomeScreen fontsReady={fontsReady} onDone={finishWelcome} />}
    </SessionProvider>
    </QueryClientProvider>
  );
}
