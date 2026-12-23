import type { ComponentProps, ReactNode } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { Text } from './Text';
import Ionicons from '@expo/vector-icons/Ionicons';
import { router, usePathname } from 'expo-router';
import { errorMessage } from '../lib/api/client';
import { useSession } from '../lib/auth/session';
import { theme } from '../theme/tokens';
import { Button } from './ui';

type IconName = ComponentProps<typeof Ionicons>['name'];

export function LoadingState({ label = 'Đang tải…' }: { label?: string }) {
  return <View style={s.box} accessibilityLiveRegion="polite"><ActivityIndicator color={theme.colors.primary} /><Text style={s.copy}>{label}</Text></View>;
}

export function EmptyState({ icon = 'leaf-outline', title, copy, action }: { icon?: IconName; title: string; copy?: string; action?: ReactNode }) {
  return <View style={s.box}><Ionicons name={icon} size={34} color={theme.colors.violet} /><Text style={s.title}>{title}</Text>{copy ? <Text style={s.copy}>{copy}</Text> : null}{action}</View>;
}

export function ErrorState({ error, retry }: { error: unknown; retry: () => void }) {
  return <EmptyState icon="cloud-offline-outline" title="Chưa tải được nội dung" copy={errorMessage(error)} action={<Button title="Thử lại" onPress={retry} />} />;
}

/** Bọc ba trạng thái của một truy vấn; vẫn giữ dữ liệu cũ khi lần tải lại bị lỗi. */
export function QueryView<T>({ query, children, loading }: { query: { data: T | undefined; error: unknown; refetch: () => unknown }; children: (data: T) => ReactNode; loading?: string }) {
  if (query.data !== undefined) return <>{children(query.data)}</>;
  if (query.error) return <ErrorState error={query.error} retry={() => void query.refetch()} />;
  return <LoadingState label={loading} />;
}

export function SignInPrompt({ copy }: { copy: string }) {
  const pathname = usePathname();
  const { expired } = useSession();
  return <EmptyState icon="person-circle-outline" title={expired ? 'Phiên đăng nhập đã hết hạn' : 'Đăng nhập để tiếp tục'} copy={copy} action={<View style={s.actions}>
    <Button title="Đăng nhập" onPress={() => router.push({ pathname: '/auth/login', params: { next: pathname } })} />
    {!expired && <Button secondary title="Tạo tài khoản" onPress={() => router.push({ pathname: '/auth/register', params: { next: pathname } })} />}
  </View>} />;
}

/** Chỉ hiển thị nội dung khi đã đăng nhập. */
export function SignedIn({ copy, children }: { copy: string; children: ReactNode }) {
  const { status } = useSession();
  if (status === 'loading') return <LoadingState />;
  return status === 'signedIn' ? <>{children}</> : <SignInPrompt copy={copy} />;
}

const s = StyleSheet.create({
  box: { alignItems: 'center', justifyContent: 'center', gap: 12, paddingVertical: 28, paddingHorizontal: 18 },
  title: { fontSize: 16, lineHeight: 23, fontWeight: '700', color: theme.colors.text, textAlign: 'center' },
  copy: { fontSize: 13, lineHeight: 20, color: theme.colors.muted, textAlign: 'center' },
  actions: { width: '100%', maxWidth: 320, gap: 10 },
});
