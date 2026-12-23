import { Image, StyleSheet, View } from 'react-native';
import { Text } from './Text';
import { mediaUrl } from '../lib/images';
import { theme } from '../theme/tokens';

/** Ảnh đại diện; người chưa đăng ảnh thấy chữ cái đầu của tên mình. */
export function Avatar({ name, url, size }: { name: string; url: string | null; size: number }) {
  const shape = { width: size, height: size, borderRadius: size / 2 };
  if (url) return <Image source={{ uri: mediaUrl(url) }} accessibilityLabel={`Ảnh đại diện ${name}`} resizeMode="cover" style={shape} />;
  // Tên người Việt gọi bằng chữ cuối.
  const initial = name.trim().split(/\s+/).pop()?.[0]?.toLocaleUpperCase('vi') ?? '?';
  return <View accessible accessibilityRole="image" accessibilityLabel={`Ảnh đại diện ${name}`} style={[s.circle, shape]}>
    <Text allowFontScaling={false} style={[s.initial, { fontSize: size * 0.42 }]}>{initial}</Text>
  </View>;
}

const s = StyleSheet.create({
  circle: { alignItems: 'center', justifyContent: 'center', backgroundColor: theme.soft.pink },
  initial: { fontWeight: '700', color: theme.colors.primary },
});
