import { ShortList } from '../../components/ShortList';
import PasswordForm from './PasswordForm';
import { useState, type PropsWithChildren } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text, TextInput } from '../../components/Text';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { Action, Heading, Icon, Layout, type IconName } from './AccountScreenShared';
import { QueryView } from '../../components/AsyncStates';
import { request } from '../../lib/api';
import { errorMessage } from '../../lib/api/client';
import type { DeviceSession } from '../../lib/api/types';
import { useSession } from '../../lib/auth/session';
import { formatDateTime } from '../../lib/format';
import { keys, useAction, useDeviceSessions } from '../../lib/queries';
import { legal as documents } from './legal';
import { openAccount } from './navigation';
import { sections, type Section } from './model';
import { confirmAction } from '../../lib/confirm';

function Copy({ children }: PropsWithChildren) { return <Text style={s.copy}>{children}</Text>; }
function Panel({ children }: PropsWithChildren) { return <View style={s.panel}>{children}</View>; }
export type Utility = 'password' | 'security' | 'devices' | 'delete' | 'terms' | 'privacy';
const content: Record<Utility, { icon: IconName; eyebrow: string; title: string; description: string }> = {
  security: { icon: 'shield-checkmark-outline', eyebrow: 'AN TÂM ĐỒNG HÀNH', title: 'Bảo vệ tài khoản của bạn', description: 'Thông tin đăng nhập và quyền riêng tư, được sắp xếp ở một nơi.' },
  password: { icon: 'key-outline', eyebrow: 'BẢO MẬT TÀI KHOẢN', title: 'Một lớp bảo vệ cho hành trình của bạn', description: 'Quản lý mật khẩu để yên tâm tham gia cùng NOI.' },
  devices: { icon: 'phone-portrait-outline', eyebrow: 'KẾT NỐI CỦA BẠN', title: 'Thiết bị đăng nhập', description: 'Theo dõi nơi tài khoản của bạn đang được sử dụng.' },
  delete: { icon: 'trash-outline', eyebrow: 'QUYỀN CỦA BẠN', title: 'Xóa tài khoản NOI', description: 'Thao tác này không thể hoàn tác.' },
  terms: { icon: 'document-text-outline', eyebrow: 'CÙNG NHAU RÕ RÀNG', title: 'Điều khoản sử dụng NOI', description: 'Những điều bạn và NOI cùng thống nhất khi sử dụng ứng dụng.' },
  privacy: { icon: 'finger-print-outline', eyebrow: 'QUYỀN RIÊNG TƯ', title: 'Thông tin của bạn xứng đáng được bảo vệ', description: 'Tìm hiểu về quyền truy cập và quản lý thông tin cá nhân.' },
};
function Destination({ icon, title, description, target }: { icon: IconName; title: string; description: string; target: Section }) {
  return <Pressable accessibilityRole="button" onPress={() => openAccount(target)} style={({ pressed }) => [s.destination, { opacity: pressed ? 0.65 : 1 }]}>
    <View style={s.smallIcon}><Icon name={icon} color="#8263B7" /></View><View style={s.grow}><Text style={s.label}>{title}</Text><Copy>{description}</Copy></View><Icon name="chevron-forward" size={18}/>
  </Pressable>;
}
function Devices() {
  const query = useDeviceSessions();
  const session = useSession();
  const revoke = useAction((id: string) => request<unknown>(`/auth/sessions/${id}`, { method: 'DELETE' }), [keys.sessions]);
  const revokeAll = useAction(() => request<unknown>('/auth/logout-all', { method: 'POST' }), []);
  const confirm = (device: DeviceSession) => confirmAction({ title: 'Đăng xuất thiết bị này?', message: device.deviceName ?? 'Thiết bị không rõ tên', action: 'Đăng xuất', onConfirm: () => revoke.mutate(device.id) });
  const confirmAll = () => confirmAction({ title: 'Đăng xuất mọi thiết bị?', message: 'Bạn sẽ phải đăng nhập lại trên tất cả thiết bị, kể cả máy này.', action: 'Đăng xuất tất cả', onConfirm: () => revokeAll.mutate(undefined, { onSuccess: () => { void session.forget(); } }) });
  const error = revoke.error ?? revokeAll.error;
  return <Panel><Heading>Đang đăng nhập</Heading><QueryView query={query}>{devices => <>
    <ShortList items={devices} initial={3}>{device => <View key={device.id} style={s.destination}><View style={s.smallIcon}><Icon name="phone-portrait-outline" color="#8263B7"/></View><View style={s.grow}><Text style={s.label}>{device.deviceName ?? 'Thiết bị không rõ tên'}{device.current ? ' · Máy này' : ''}</Text><Copy>Hoạt động gần nhất: {formatDateTime(device.lastUsedAt)}</Copy></View>{!device.current && <Pressable accessibilityRole="button" accessibilityLabel={`Đăng xuất ${device.deviceName ?? 'thiết bị'}`} disabled={revoke.isPending} onPress={() => confirm(device)} hitSlop={10}><Icon name="log-out-outline" color="#C73F55"/></Pressable>}</View>}</ShortList>
    {error ? <Text accessibilityRole="alert" style={s.error}>{errorMessage(error)}</Text> : null}
    <Action muted title={revokeAll.isPending ? 'Đang đăng xuất…' : 'Đăng xuất mọi thiết bị'} icon="log-out-outline" disabled={revokeAll.isPending} onPress={confirmAll}/>
  </>}</QueryView></Panel>;
}

function DeleteAccount() {
  const session = useSession();
  const [password, setPassword] = useState('');
  const remove = useAction(() => request<unknown>('/me/delete-account', { method: 'POST', body: { password } }), []);
  const confirm = () => confirmAction({ title: 'Xóa vĩnh viễn tài khoản?', message: 'Hồ sơ và thông tin cá nhân sẽ bị gỡ bỏ. Bạn không thể khôi phục.', action: 'Xóa tài khoản', onConfirm: () => remove.mutate(undefined, { onSuccess: () => { void session.forget().then(() => router.replace('/account')); } }) });
  return <Panel><Heading>Trước khi xóa</Heading>
    {['Thông tin cá nhân, ảnh đại diện và liên hệ khẩn cấp sẽ bị gỡ bỏ.', 'Điểm Phước và quà chưa đổi sẽ mất.', 'Hồ sơ đóng góp được giữ lại ở dạng không còn gắn với danh tính của bạn để đối soát.'].map((text, i) => <View key={text} style={s.tip}><Text style={s.number}>0{i + 1}</Text><Copy>{text}</Copy></View>)}
    <Text style={s.label}>Nhập mật khẩu để xác nhận</Text>
    <TextInput accessibilityLabel="Mật khẩu hiện tại" value={password} onChangeText={setPassword} secureTextEntry autoCapitalize="none" autoCorrect={false} autoComplete="current-password" maxLength={128} style={s.password}/>
    {remove.error ? <Text accessibilityRole="alert" style={s.error}>{errorMessage(remove.error)}</Text> : null}
    <Action title={remove.isPending ? 'Đang xóa…' : 'Xóa tài khoản'} icon="trash-outline" disabled={!password || remove.isPending} onPress={confirm}/>
  </Panel>;
}

export default function AccountUtilityScreen({ section }: { section: Utility }) {
  const item = content[section];
  const [expanded, setExpanded] = useState<string | null>(section === 'terms' || section === 'privacy' ? documents[section][0].title : null);
  const topics = section === 'terms' || section === 'privacy' ? documents[section] : null;
  return <Layout title={sections[section]}>
    <LinearGradient colors={['#FFF0F8', '#F3EEFF', '#E5F0FF']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={s.hero}>
      <View pointerEvents="none" style={s.orbit}/><View style={s.heroIcon}><Icon name={item.icon} size={28} color="#BC458B"/></View>
      <Text style={s.eyebrow}>{item.eyebrow}</Text><Text accessibilityRole="header" style={s.heroTitle}>{item.title}</Text><Copy>{item.description}</Copy>
    </LinearGradient>
    {section === 'security' ? <Panel><Heading>Quản lý bảo mật</Heading><Destination icon="key-outline" title="Mật khẩu" description="Thông tin và cách bảo vệ mật khẩu" target="password"/><Destination icon="phone-portrait-outline" title="Thiết bị đăng nhập" description="Kiểm tra các phiên truy cập" target="devices"/><Destination icon="finger-print-outline" title="Quyền riêng tư" description="Thông tin về dữ liệu cá nhân" target="privacy"/><Destination icon="id-card-outline" title="Xác minh danh tính" description="Cần thiết khi bạn muốn tạo tổ chức" target="verification"/><Destination icon="trash-outline" title="Xóa tài khoản" description="Gỡ bỏ tài khoản và thông tin cá nhân" target="delete"/></Panel> : null}
    {section === 'password' ? <>
      <Panel><Heading>Thay đổi mật khẩu</Heading>
        <PasswordForm/>
      </Panel><Panel><Heading>Giữ tài khoản an toàn</Heading>{['Dùng mật khẩu riêng cho tài khoản NOI.', 'Không chia sẻ mật khẩu hoặc mã xác nhận.', 'Kiểm tra thiết bị khi phát hiện truy cập lạ.'].map((text, i) => <View key={text} style={s.tip}><Text style={s.number}>0{i + 1}</Text><Copy>{text}</Copy></View>)}</Panel>
    </> : null}
    {section === 'devices' ? <Devices/> : null}
    {section === 'delete' ? <DeleteAccount/> : null}
    {topics ? <><Panel>{topics.map((topic, i) => <View key={topic.title} style={s.topic}><Pressable accessibilityRole="button" accessibilityState={{ expanded: expanded === topic.title }} onPress={() => setExpanded(expanded === topic.title ? null : topic.title)} style={s.topicButton}><Text style={s.number}>0{i + 1}</Text><Text style={[s.label, s.grow]}>{topic.title}</Text><Icon name={expanded === topic.title ? 'chevron-up' : 'chevron-down'} size={18}/></Pressable>{expanded === topic.title ? <Text style={s.topicCopy}>{topic.body}</Text> : null}</View>)}</Panel>
      <Panel><Destination icon={section === 'terms' ? 'finger-print-outline' : 'document-text-outline'} title={section === 'terms' ? 'Chính sách bảo mật' : 'Điều khoản sử dụng'} description="Xem thông tin liên quan" target={section === 'terms' ? 'privacy' : 'terms'}/>{section === 'privacy' ? <Destination icon="person-outline" title="Thông tin cá nhân của bạn" description="Xem và chỉnh sửa hồ sơ" target="profile"/> : null}</Panel></> : null}
    <Panel><Heading>Cần NOI hỗ trợ?</Heading><Copy>Truy cập trung tâm trợ giúp để tìm câu trả lời và gửi phản hồi.</Copy><Action title="Trung tâm hỗ trợ" icon="chatbubble-ellipses-outline" onPress={() => openAccount('support')}/></Panel>
  </Layout>;
}
const s = StyleSheet.create({
  error: { color: '#B12E46', fontSize: 14, lineHeight: 21 }, password: { minHeight: 48, borderWidth: 1, borderColor: '#DDE3EF', borderRadius: 13, paddingHorizontal: 13, color: '#172B50', backgroundColor: '#FFFFFF' },
  copy: { color: '#627696', fontSize: 14, lineHeight: 21, flexShrink: 1 },
  panel: { backgroundColor: '#FFFFFFE8', borderRadius: 19, padding: 14, gap: 10 },
  hero: { padding: 18, borderRadius: 24, gap: 10, overflow: 'hidden', borderWidth: 1, borderColor: '#FFFFFF' }, orbit: { position: 'absolute', width: 180, height: 180, right: -70, top: -65, borderRadius: 90, borderWidth: 24, borderColor: '#FFFFFF66' }, heroIcon: { width: 52, height: 52, borderRadius: 18, backgroundColor: '#FFFFFFBB', alignItems: 'center', justifyContent: 'center' }, eyebrow: { fontSize: 11, letterSpacing: 1.5, fontWeight: '700', color: '#9B5F9F' }, heroTitle: { fontSize: 24, lineHeight: 31, fontWeight: '700', color: '#14264F' }, destination: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 14, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: '#E9EAF4' }, grow: { flex: 1, minWidth: 0 }, smallIcon: { width: 42, height: 42, borderRadius: 15, backgroundColor: '#F2EAFE', alignItems: 'center', justifyContent: 'center' }, label: { fontSize: 15, lineHeight: 22, fontWeight: '600', color: '#172B50' }, notice: { flexDirection: 'row', gap: 10, padding: 12, borderRadius: 14, backgroundColor: '#EDF4FF' }, field: { gap: 6, marginTop: 2 }, fieldLabel: { fontSize: 13, color: '#627596' }, disabledField: { flexDirection: 'row', gap: 10, padding: 13, borderRadius: 13, borderWidth: 1, borderColor: '#E5E9F1', backgroundColor: '#F7F8FC' }, placeholder: { flex: 1, color: '#8997AB', fontSize: 13 }, disabledButton: { padding: 15, marginTop: 10, alignItems: 'center', borderRadius: 13, backgroundColor: '#E6E8F0' }, disabledText: { color: '#78849A', fontWeight: '600' }, tip: { flexDirection: 'row', gap: 12, paddingVertical: 7 }, number: { color: '#C768A1', fontSize: 12, fontWeight: '700', paddingTop: 3 }, empty: { alignItems: 'center', paddingVertical: 14, gap: 12 }, emptyIcon: { width: 72, height: 72, borderRadius: 24, backgroundColor: '#EDF2FE', justifyContent: 'center', alignItems: 'center' }, centerCopy: { textAlign: 'center', color: '#7184A4', fontSize: 14, lineHeight: 22 }, documentHead: { gap: 10, alignItems: 'flex-start' }, badge: { paddingHorizontal: 10, paddingVertical: 5, backgroundColor: '#FFF1DE', borderRadius: 20 }, badgeText: { color: '#A77937', fontSize: 11, fontWeight: '600' }, topic: { borderBottomWidth: StyleSheet.hairlineWidth, borderColor: '#E9EAF4' }, topicButton: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 54 }, topicCopy: { color: '#7184A4', fontSize: 13, lineHeight: 21, paddingBottom: 14, paddingLeft: 28 },
});
