import { useState } from 'react';
import { Pressable, StyleSheet } from 'react-native';
import { Text } from '../../components/Text';
import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useLocalSearchParams, type Href } from 'expo-router';
import { Button } from '../../components/ui';
import { errorMessage } from '../../lib/api/client';
import { useSession } from '../../lib/auth/session';
import { theme } from '../../theme/tokens';
import { AuthLayout, Field, FormMessage, TextLink } from './AuthShared';
import { MIN_PASSWORD, safeNext, validateRegister } from './validation';

export default function RegisterScreen() {
  const { register } = useSession();
  const { next } = useLocalSearchParams<{ next?: string }>();
  const [form, setForm] = useState({ name: '', email: '', password: '', confirm: '', accepted: false });
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const change = (patch: Partial<typeof form>) => setForm((current) => ({ ...current, ...patch }));

  const submit = async () => {
    const problem = validateRegister(form);
    if (problem || busy) { setError(problem); return; }
    setBusy(true);
    setError(null);
    try {
      await register(form.name, form.email, form.password);
      router.dismissTo(safeNext(next) as Href);
    } catch (e) {
      setError(errorMessage(e));
      setBusy(false);
    }
  };

  return <AuthLayout title="Tạo tài khoản NOI" subtitle="Một tài khoản để đăng ký tình nguyện, quyên góp và nhận điểm Phước.">
    <Field label="Họ và tên" value={form.name} onChangeText={(name) => change({ name })} autoCapitalize="words" autoComplete="name" maxLength={120} />
    <Field label="Email" value={form.email} onChangeText={(email) => change({ email })} keyboardType="email-address" autoComplete="email" placeholder="ban@email.com" maxLength={255} />
    <Field label="Mật khẩu" secure value={form.password} onChangeText={(password) => change({ password })} autoComplete="new-password" textContentType="newPassword" maxLength={128} hint={`Ít nhất ${MIN_PASSWORD} ký tự.`} />
    <Field label="Nhập lại mật khẩu" secure value={form.confirm} onChangeText={(confirm) => change({ confirm })} autoComplete="new-password" textContentType="newPassword" maxLength={128} />
    <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: form.accepted }} onPress={() => change({ accepted: !form.accepted })} style={s.check}>
      <Ionicons name={form.accepted ? 'checkbox' : 'square-outline'} size={24} color={theme.colors.primary} />
      <Text style={s.copy}>Tôi đồng ý với Điều khoản sử dụng và Chính sách bảo mật của NOI.</Text>
    </Pressable>
    <TextLink title="Đọc điều khoản và chính sách" onPress={() => router.push({ pathname: '/account/[section]', params: { section: 'terms' } })} />
    <FormMessage error={error} />
    <Button title="Tạo tài khoản" loading={busy} loadingTitle="Đang tạo tài khoản…" onPress={() => void submit()} />
    <TextLink title="Đã có tài khoản? Đăng nhập" onPress={() => router.replace({ pathname: '/auth/login', params: { next: safeNext(next) } })} />
  </AuthLayout>;
}
const s = StyleSheet.create({ check: { flexDirection: 'row', gap: 10, alignItems: 'center', minHeight: 44 }, copy: { flex: 1, fontSize: 13, lineHeight: 19, color: theme.colors.text } });
