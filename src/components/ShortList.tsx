import { useState, type ReactNode } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { Text } from './Text';
import Ionicons from '@expo/vector-icons/Ionicons';
import { theme } from '../theme/tokens';

export function MoreButton({ title, icon = 'chevron-down', loading = false, onPress }: { title: string; icon?: 'chevron-down' | 'chevron-up' | 'chevron-forward'; loading?: boolean; onPress: () => void }) {
  return <Pressable accessibilityRole="button" accessibilityState={{ busy: loading }} disabled={loading} onPress={onPress} style={({ pressed }) => [s.button, pressed && s.pressed]}>
    <Text style={s.text}>{title}</Text>
    {loading ? <ActivityIndicator size="small" color={theme.colors.primary} /> : <Ionicons name={icon} size={16} color={theme.colors.primary} />}
  </Pressable>;
}

type Pages = { hasNextPage: boolean; isFetchingNextPage: boolean; fetchNextPage: () => unknown };

/**
 * Danh sách rút gọn: hiện vài mục đầu, phần còn lại mở ra ngay tại chỗ khi bấm.
 * `style` bọc các mục vào một khung riêng (dùng cho lưới); `pages` tải tiếp trang sau từ máy chủ.
 */
export function ShortList<T>({ items, children, initial = 4, step = 10, total = items.length, style, pages }: {
  items: readonly T[]; children: (item: T, index: number, last: boolean) => ReactNode; initial?: number; step?: number; total?: number; style?: StyleProp<ViewStyle>; pages?: Pages;
}) {
  const [limit, setLimit] = useState(initial);
  const shown = items.slice(0, limit);
  const left = Math.max(total, items.length) - shown.length;
  const more = left > 0 || !!pages?.hasNextPage;
  const open = () => {
    setLimit(limit + step);
    if (pages?.hasNextPage && limit + step > items.length) void pages.fetchNextPage();
  };
  const rows = shown.map((item, index) => children(item, index, index === shown.length - 1));
  const button = <>
    {more && <MoreButton title={left > step || shown.length + left < items.length || (pages?.hasNextPage && total <= items.length) ? 'Xem thêm' : `Xem tất cả (${shown.length + left})`} loading={!!pages?.isFetchingNextPage} onPress={open} />}
    {!more && limit > initial && items.length > initial && <MoreButton title="Thu gọn" icon="chevron-up" onPress={() => setLimit(initial)} />}
  </>;
  if (style) return <View style={s.framed}><View style={style}>{rows}</View>{button}</View>;
  return <>{rows}{button}</>;
}

const s = StyleSheet.create({
  framed: { gap: 10, marginBottom: 10 },
  button: { minHeight: 44, alignSelf: 'stretch', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingHorizontal: 16, paddingVertical: 10, borderRadius: 12, borderWidth: 1, borderColor: theme.colors.border, backgroundColor: theme.colors.surface },
  pressed: { backgroundColor: theme.colors.primarySoft },
  text: { flexShrink: 1, fontSize: 13, lineHeight: 19, fontWeight: '700', color: theme.colors.primary, textAlign: 'center' },
});
