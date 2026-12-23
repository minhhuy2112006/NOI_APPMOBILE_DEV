import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text, TextInput } from '../../components/Text';
import { request } from '../../lib/api';
import { errorMessage } from '../../lib/api/client';
import { keys, useAction } from '../../lib/queries';
import { validateNewPassword } from '../auth/validation';
import { Action, Icon } from './AccountScreenShared';
import { theme } from '../../theme/tokens';

const fields = [
  { key: 'current', label: 'Mật khẩu hiện tại' },
  { key: 'next', label: 'Mật khẩu mới' },
  { key: 'confirm', label: 'Nhập lại mật khẩu mới' },
] as const;

export default function PasswordForm() {
  const [values, setValues] = useState({ current: '', next: '', confirm: '' });
  const [visible, setVisible] = useState({ current: false, next: false, confirm: false });
  const [message, setMessage] = useState('');
  const [done, setDone] = useState(false);
  const change = useAction(() => request<unknown>('/auth/change-password', { method: 'POST', body: { currentPassword: values.current, newPassword: values.next } }), [keys.sessions]);
  const rules = [
    { label: 'Ít nhất 8 ký tự', valid: values.next.length >= 8 },
    { label: 'Khác mật khẩu hiện tại', valid: !!values.next && values.next !== values.current },
  ];
  function submit() {
    if (!values.current) return setMessage('Nhập mật khẩu hiện tại.');
    const problem = validateNewPassword(values.next, values.confirm) ?? (values.next === values.current ? 'Mật khẩu mới phải khác mật khẩu hiện tại.' : null);
    if (problem) return setMessage(problem);
    setMessage('');
    change.mutate(undefined, {
      onSuccess: () => { setDone(true); setValues({ current: '', next: '', confirm: '' }); },
      onError: error => setMessage(errorMessage(error)),
    });
  }
  return <View style={s.form}>
    {fields.map(({ key, label }) => <View key={key} style={s.field}>
      <Text style={s.label}>{label}</Text>
      <View style={s.inputRow}>
        <Icon name="lock-closed-outline" color={theme.colors.muted} size={18}/>
        <TextInput accessibilityLabel={label} value={values[key]} onChangeText={value => { setValues(current => ({ ...current, [key]: value })); setMessage(''); setDone(false); }} secureTextEntry={!visible[key]} autoCapitalize="none" autoCorrect={false} maxLength={128} placeholder="Nhập mật khẩu" placeholderTextColor={theme.colors.muted} style={s.input}/>
        <Pressable accessibilityRole="button" accessibilityLabel={`${visible[key] ? 'Ẩn' : 'Hiện'} ${label.toLowerCase()}`} onPress={() => setVisible(current => ({ ...current, [key]: !current[key] }))} style={s.eye}><Icon name={visible[key] ? 'eye-off-outline' : 'eye-outline'} size={20} color={theme.colors.muted}/></Pressable>
      </View>
    </View>)}
    <View style={s.rules}>{rules.map(rule => <View key={rule.label} style={s.rule}><Icon name={rule.valid ? 'checkmark-circle' : 'ellipse-outline'} size={16} color={rule.valid ? theme.colors.success : theme.colors.subtle}/><Text style={s.ruleText}>{rule.label}</Text></View>)}</View>
    {message ? <Text accessibilityRole="alert" style={s.message}>{message}</Text> : null}
    {done ? <Text accessibilityRole="alert" style={[s.message, { color: theme.colors.success }]}>Đã đổi mật khẩu. Các thiết bị khác đã được đăng xuất.</Text> : null}
    <View style={s.actions}><Action title={change.isPending ? 'Đang cập nhật…' : 'Cập nhật mật khẩu'} disabled={change.isPending} onPress={submit}/></View>
  </View>;
}
const s = StyleSheet.create({
  form: { gap: 14 }, field: { gap: 6 }, label: { color: theme.colors.text, fontSize: 13, fontWeight: '600' },
  inputRow: { flexDirection: 'row', alignItems: 'center', paddingLeft: 12, gap: 8, borderWidth: 1, borderColor: theme.colors.border, borderRadius: 12, backgroundColor: '#FFFFFF' },
  input: { flex: 1, minWidth: 0, minHeight: 46, fontSize: 14, color: theme.colors.text, paddingVertical: 10 }, eye: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  rules: { gap: 7 }, rule: { flexDirection: 'row', alignItems: 'center', gap: 7 }, ruleText: { flex: 1, color: theme.colors.muted, fontSize: 12, lineHeight: 18 },
  message: { color: theme.colors.primary, fontSize: 13, lineHeight: 20, backgroundColor: theme.soft.pink, padding: 12, borderRadius: 12 }, actions: { flexDirection: 'row' },
});
