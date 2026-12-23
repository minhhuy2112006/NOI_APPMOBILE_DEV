import { Ionicons } from '@expo/vector-icons';
import { router, type Href } from 'expo-router';
import { Children, type PropsWithChildren } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { theme } from '../theme/tokens';
import { Text } from './Text';

/** Đầu trang con dùng chung: nút quay lại, tiêu đề ở giữa và tối đa hai nút bên phải. */
export function ScreenHeader({ title, fallback = '/', onBack, backLabel = 'Quay lại', children }: PropsWithChildren<{ title: string; fallback?: Href; onBack?: () => void; backLabel?: string }>) {
  const back = onBack ?? (() => (router.canGoBack() ? router.back() : router.replace(fallback)));
  const side = { width: Math.max(1, Children.count(children)) * 44 };
  return <View style={s.header}>
    <View style={side}>
      <Pressable accessibilityRole="button" accessibilityLabel={backLabel} onPress={back} style={({ pressed }) => [s.action, pressed && s.pressed]}>
        <Ionicons name="chevron-back" size={26} color={theme.colors.text} />
      </Pressable>
    </View>
    {title ? <Text accessibilityRole="header" maxFontSizeMultiplier={1.1} numberOfLines={2} style={s.title}>{title}</Text> : <View style={{ flex: 1 }} />}
    <View style={[s.actions, side]}>{children}</View>
  </View>;
}

const s = StyleSheet.create({
  header: { width: '100%', maxWidth: 700, alignSelf: 'center', minHeight: 52, paddingHorizontal: 6, flexDirection: 'row', alignItems: 'center' },
  action: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: 0.55 },
  title: { flex: 1, textAlign: 'center', fontSize: 18, lineHeight: 24, fontWeight: '700', color: theme.colors.text },
  actions: { flexDirection: 'row', justifyContent: 'flex-end' },
});
