import { WelcomeScreen } from '../components/WelcomeScreen';
import { useEffect, useState } from 'react';
import { Animated, Platform, StyleSheet } from 'react-native';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import { QueryClientProvider } from '@tanstack/react-query';
import { queryClient } from '../lib/queryClient';
import { SessionProvider } from '../lib/auth/session';
import { theme } from '../theme/tokens';

export { RouteErrorBoundary as ErrorBoundary, RouteLoading as SuspenseFallback } from '../components/RecoveryScreen';

void SplashScreen.preventAutoHideAsync().catch(() => {});

export default function RootLayout() {
  const [welcomeVisible, setWelcomeVisible] = useState(true);
  const [imageReady, setImageReady] = useState(false);
  const [opacity] = useState(() => new Animated.Value(1));

  useEffect(() => {
    // A failed asset must never leave the native launch screen stuck.
    const fallback = setTimeout(() => setImageReady(true), 3000);
    return () => clearTimeout(fallback);
  }, []);

  useEffect(() => {
    if (!imageReady) return;
    void SplashScreen.hideAsync().catch(() => {});
    let done: ReturnType<typeof setTimeout>;
    const timer = setTimeout(() => {
      Animated.timing(opacity, {
        toValue: 0,
        duration: 450,
        useNativeDriver: Platform.OS !== 'web',
      }).start();
      // Không chờ callback của hiệu ứng: nó có thể không chạy khi app ở nền.
      done = setTimeout(() => setWelcomeVisible(false), 500);
    }, 1500);
    return () => {
      clearTimeout(timer);
      clearTimeout(done);
      opacity.stopAnimation();
    };
  }, [imageReady, opacity]);

  return (
    <QueryClientProvider client={queryClient}>
    <SessionProvider>
      <Stack screenOptions={{ headerBackButtonDisplayMode: 'minimal', headerStyle: { backgroundColor: theme.colors.background }, headerTintColor: theme.colors.primary, contentStyle: { backgroundColor: theme.colors.background } }}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="campaigns/[id]" options={{ headerShown: false }} />
        <Stack.Screen name="contributions/[id]" options={{ headerShown: false}} />
      </Stack>
      <StatusBar style="dark" hidden={false} />
      {welcomeVisible && (
        <Animated.View
          accessibilityViewIsModal
          style={[styles.welcome, { opacity }]}
        >
          <WelcomeScreen onReady={() => setImageReady(true)} />
        </Animated.View>
      )}
    </SessionProvider>
    </QueryClientProvider>
  );
}

const styles = StyleSheet.create({
  welcomeImage: {
    width: '100%',
    height: '100%',
  },
  welcome: {
    ...StyleSheet.absoluteFill,
    zIndex: 9999,
    elevation: 100,
    backgroundColor: '#FFFFFF',
  },
});
