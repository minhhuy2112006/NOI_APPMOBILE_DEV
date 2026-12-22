import { useState } from 'react';
import { router } from 'expo-router';
import { Button } from '../../components/ui';
import { request } from '../../lib/api';
import { errorMessage } from '../../lib/api/client';
import { AuthLayout, Field, FormMessage, TextLink } from './AuthShared';
import { isEmail, validateNewPassword } from './validation';

export default function ForgotPasswordScreen() {
  const [step, setStep] = useState<'email' | 'code' | 'done'>('email');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const run = async (work: () => Promise<void>) => {
    if (busy) return;
    setBusy(true);
    setError(null);
    try { await work(); } catch (e) { setError(errorMessage(e)); } finally { setBusy(false); }
  };
  const sendCode = () => {
    if (!isEmail(email)) { setError('Nhập email hợp lệ.'); return; }
    void run(async () => {
      await request('/auth/forgot-password', { method: 'POST', auth: false, body: { email: email.trim() } });
      setStep('code');
      setNotice('Nếu email này có tài khoản, NOI đã gửi mã xác nhận gồm 6 số. Hãy kiểm tra cả mục thư rác.');
    });
  };
  const reset = () => {
    const problem = /^\d{6}$/.test(code.trim()) ? validateNewPassword(password, confirm) : 'Nhập mã xác nhận gồm 6 số.';
    if (problem) { setError(problem); return; }
    void run(async () => {
      await request('/auth/reset-password', { method: 'POST', auth: false, body: { email: email.trim(), code: code.trim(), newPassword: password } });
      setStep('done');
    });
  };

  if (step === 'done') return <AuthLayout title="Đã đổi mật khẩu" subtitle="Các thiết bị đăng nhập trước đó đã được đăng xuất để bảo vệ tài khoản.">
    <Button title="Đăng nhập" onPress={() => router.replace('/auth/login')} />
  </AuthLayout>;

  return <AuthLayout title="Quên mật khẩu" subtitle="Nhập email đã đăng ký để nhận mã đặt lại mật khẩu.">
    <Field label="Email" value={email} onChangeText={setEmail} editable={step === 'email'} keyboardType="email-address" autoComplete="email" placeholder="ban@email.com" maxLength={255} />
    {step === 'code' && <>
      <FormMessage notice={notice} />
      <Field label="Mã xác nhận" value={code} onChangeText={setCode} keyboardType="number-pad" autoComplete="one-time-code" textContentType="oneTimeCode" maxLength={6} />
      <Field label="Mật khẩu mới" secure value={password} onChangeText={setPassword} autoComplete="new-password" textContentType="newPassword" maxLength={128} />
      <Field label="Nhập lại mật khẩu mới" secure value={confirm} onChangeText={setConfirm} autoComplete="new-password" textContentType="newPassword" maxLength={128} />
    </>}
    <FormMessage error={error} />
    <Button title={step === 'email' ? 'Gửi mã xác nhận' : 'Đặt lại mật khẩu'} loading={busy} onPress={step === 'email' ? sendCode : reset} />
    {step === 'code' && <TextLink title="Gửi lại mã" onPress={sendCode} />}
  </AuthLayout>;
}
