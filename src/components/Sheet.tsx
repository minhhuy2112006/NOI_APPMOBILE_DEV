import Ionicons from '@expo/vector-icons/Ionicons';
import { memo, useEffect, useState, type PropsWithChildren, type ReactNode } from 'react';
import { Animated, Easing, KeyboardAvoidingView, Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useReducedMotion } from '../lib/useReducedMotion';
import { theme } from '../theme/tokens';
import { Text } from './Text';

type Props = PropsWithChildren<{ title: string; visible: boolean; close: () => void; action?: ReactNode; footer?: ReactNode }>;

/**
 * Cửa sổ trượt từ dưới lên dùng chung cho cả ứng dụng. Chạm ra ngoài, nút X hoặc nút quay lại của máy đều đóng.
 * `action` nằm cạnh nút đóng; `footer` luôn hiện dưới phần nội dung cuộn.
 */
export function Sheet(props: Props) {
  return <Modal visible={props.visible} transparent statusBarTranslucent navigationBarTranslucent animationType="fade" onRequestClose={props.close}>
    <Panel {...props} />
  </Modal>;
}

/** Khi đang đóng thì giữ nguyên nội dung cũ, tránh chữ và chiều cao nhảy trong lúc mờ dần. */
const Panel = memo(function Panel({ title, close, action, footer, children }: Props) {
  const insets = useSafeAreaInsets();
  const reduced = useReducedMotion();
  const [offset] = useState(() => new Animated.Value(1));
  useEffect(() => {
    Animated.timing(offset, { toValue: 0, duration: reduced ? 0 : 240, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, [offset, reduced]);
  return <KeyboardAvoidingView behavior="padding" style={s.fill}>
    <Pressable accessibilityRole="button" accessibilityLabel="Đóng cửa sổ" onPress={close} style={[StyleSheet.absoluteFill, s.scrim]} />
    <Animated.View accessibilityViewIsModal style={[s.sheet, { marginTop: insets.top + 24, paddingBottom: Math.max(16, insets.bottom), transform: [{ translateY: offset.interpolate({ inputRange: [0, 1], outputRange: [0, 320] }) }] }]}>
      <View style={s.handle} />
      <View style={s.header}>
        <Text accessibilityRole="header" maxFontSizeMultiplier={1.1} numberOfLines={2} style={s.title}>{title}</Text>
        {action}
        <Pressable accessibilityRole="button" accessibilityLabel="Đóng" onPress={close} style={({ pressed }) => [s.close, pressed && s.pressed]}>
          <Ionicons name="close" size={24} color={theme.colors.text} />
        </Pressable>
      </View>
      <ScrollView style={s.scroll} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={s.content}>{children}</ScrollView>
      {footer ? <View style={s.footer}>{footer}</View> : null}
    </Animated.View>
  </KeyboardAvoidingView>;
}, (_, next) => !next.visible);

const s = StyleSheet.create({
  fill: { flex: 1, justifyContent: 'flex-end' },
  scrim: { backgroundColor: '#211A3666' },
  sheet: { flexShrink: 1, width: '100%', maxWidth: 640, alignSelf: 'center', backgroundColor: theme.soft.neutral, borderTopLeftRadius: 24, borderTopRightRadius: 24 },
  handle: { width: 38, height: 4, borderRadius: 2, marginTop: 10, alignSelf: 'center', backgroundColor: theme.colors.border },
  header: { minHeight: 52, paddingLeft: 16, paddingRight: 6, paddingTop: 2, flexDirection: 'row', alignItems: 'center', gap: 4 },
  title: { flex: 1, fontSize: 18, lineHeight: 24, fontWeight: '700', color: theme.colors.text },
  close: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: 0.55 },
  scroll: { flexGrow: 0, flexShrink: 1 },
  content: { paddingHorizontal: 16, paddingTop: 4, paddingBottom: 8, gap: 14 },
  footer: { paddingHorizontal: 16, paddingTop: 8 },
});
