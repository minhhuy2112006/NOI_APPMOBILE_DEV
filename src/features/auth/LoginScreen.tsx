import { useState } from 'react';
import { router, useLocalSearchParams, type Href } from 'expo-router';
import { Button } from '../../components/ui';
import { errorMessage } from '../../lib/api/client';
import { useSession } from '../../lib/auth/session';
import { AuthLayout, Field, FormMessage, TextLink } from './AuthShared';
import { safeNext, validateLogin } from './validation';

export default function LoginScreen() {
  const { signIn, expired } = useSession();
  const { next } = useLocalSearchParams<{ next?: string }>();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    const problem = validateLogin(email, password);
    if (problem || busy) { setError(problem); return; }
    setBusy(true);
    setError(null);
    try {
      await signIn(email, password);
      router.dismissTo(safeNext(next) as Href);
    } catch (e) {
      setError(errorMessage(e));
      setBusy(false);
    }
  };

  return <AuthLayout title="Chào mừng bạn trở lại" subtitle="Đăng nhập để tham gia chiến dịch, đóng góp và theo dõi hành trình của bạn.">
    <FormMessage notice={expired ? 'Phiên trước đã hết hạn. Vui lòng đăng nhập lại.' : null} />
    <Field label="Email" value={email} onChangeText={setEmail} keyboardType="email-address" autoComplete="email" textContentType="username" placeholder="ban@email.com" maxLength={255} />
    <Field label="Mật khẩu" secure value={password} onChangeText={setPassword} autoComplete="current-password" textContentType="password" maxLength={128} onSubmitEditing={() => void submit()} />
    <FormMessage error={error} />
    <Button title="Đăng nhập" loading={busy} loadingTitle="Đang đăng nhập…" onPress={() => void submit()} />
    <TextLink title="Quên mật khẩu?" onPress={() => router.push('/auth/forgot-password')} />
    <TextLink title="Chưa có tài khoản? Đăng ký" onPress={() => router.replace({ pathname: '/auth/register', params: { next: safeNext(next) } })} />
  </AuthLayout>;
}
