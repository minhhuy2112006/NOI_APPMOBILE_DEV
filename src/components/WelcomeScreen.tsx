import { useEffect, useState } from 'react';
import { Animated, Easing, Platform, StyleSheet } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import * as SplashScreen from 'expo-splash-screen';
import { useReducedMotion } from '../lib/useReducedMotion';
import { theme } from '../theme/tokens';
import { Logo } from './Logo';

const HOLD = 850;
const LEAVE = 260;
const useNativeDriver = Platform.OS !== 'web';

/**
 * Màn hình chào: khung đầu tiên trùng khít màn hình khởi động của máy (nền tím, hoa trắng ở giữa),
 * sau đó hoa xoay đúng một cánh, nền chuyển màu rồi mở ra ứng dụng.
 */
export function WelcomeScreen({ fontsReady, onDone }: { fontsReady: boolean; onDone: () => void }) {
  const still = useReducedMotion();
  const [drawn, setDrawn] = useState(false);
  const ready = drawn && fontsReady;
  const [enter] = useState(() => new Animated.Value(0));
  const [leave] = useState(() => new Animated.Value(0));

  useEffect(() => {
    // Ảnh lỗi cũng không được giữ người dùng kẹt ở màn hình khởi động.
    const fallback = setTimeout(() => setDrawn(true), 1500);
    return () => clearTimeout(fallback);
  }, []);

  useEffect(() => {
    if (!ready) return;
    void SplashScreen.hideAsync().catch(() => {});
    Animated.timing(enter, { toValue: 1, duration: HOLD - 150, easing: Easing.inOut(Easing.cubic), useNativeDriver }).start();
    const exit = setTimeout(() => Animated.timing(leave, { toValue: 1, duration: LEAVE, easing: Easing.in(Easing.quad), useNativeDriver }).start(), HOLD);
    // Không chờ callback của hiệu ứng: nó có thể không chạy khi app ở nền.
    const done = setTimeout(onDone, HOLD + LEAVE);
    return () => { clearTimeout(exit); clearTimeout(done); enter.stopAnimation(); leave.stopAnimation(); };
  }, [ready, enter, leave, onDone]);

  const bloom = still ? [] : [
    { rotate: enter.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '72deg'] }) },
    { scale: enter.interpolate({ inputRange: [0, 0.45, 1], outputRange: [1, 0.84, 1] }) },
    { scale: leave.interpolate({ inputRange: [0, 1], outputRange: [1, 1.5] }) },
  ];
  return <Animated.View accessibilityViewIsModal style={[s.screen, { opacity: leave.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }) }]}>
    <Animated.View style={[StyleSheet.absoluteFill, { opacity: enter }]}>
      <LinearGradient colors={theme.gradients.splash} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
    </Animated.View>
    <Animated.View style={{ transform: bloom }}><Logo white size={132} onLoad={() => setDrawn(true)} /></Animated.View>
    <Animated.Text allowFontScaling={false} style={[s.tagline, { opacity: enter }]}>Cùng nhau lan tỏa</Animated.Text>
  </Animated.View>;
}

const s = StyleSheet.create({
  screen: { ...StyleSheet.absoluteFill, zIndex: 9999, elevation: 100, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.gradients.splash[1] },
  tagline: { position: 'absolute', bottom: '9%', left: 24, right: 24, textAlign: 'center', fontSize: 15, lineHeight: 22, fontFamily: 'BeVietnamPro_600SemiBold', letterSpacing: 0.4, color: '#FFFFFF' },
});
