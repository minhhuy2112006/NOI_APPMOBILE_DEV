import { ShortList } from '../../components/ShortList';
import { useState } from 'react';
import { router } from 'expo-router';
import { EmptyState, QueryView, SignedIn } from '../../components/AsyncStates';
import { request } from '../../lib/api';
import { formatDateTime } from '../../lib/format';
import { keys, useAction, useMyOrganizations, useProfile } from '../../lib/queries';
import { Action, ActionRow, Copy, Heading, Layout, Panel } from '../account/AccountScreenShared';
import { openAccount } from '../account/navigation';
import { roleLabels, verificationLabels } from './model';
import { manageKey, useManaged, type Invitation, type Transfer } from './queries';
import { Expand, Failure, Field, Row } from './ui';

export default function OrganizerHome() {
  const organizations = useMyOrganizations();
  return <Layout title="Dành cho ban tổ chức" refresh={() => organizations.refetch()}><SignedIn copy="Đăng nhập để quản lý tổ chức và chiến dịch của bạn."><Home /></SignedIn></Layout>;
}

function Home() {
  const profile = useProfile();
  const organizations = useMyOrganizations();
  return <>
    {profile.data?.role === 'ADMIN' && <Row title="Quản trị NOI" lines={['Duyệt chiến dịch, xác minh, đổi quà và hỗ trợ người dùng']} onPress={() => router.push('/organizer/admin')} />}
    <Invitations />
    <Transfers />
    <QueryView query={organizations}>{(items) => items.length ? <ShortList items={items}>{(item) => <Row key={item.id} title={item.name} status={verificationLabels[item.verificationStatus]} lines={[`Vai trò: ${roleLabels[item.membershipRole] ?? item.membershipRole}`]} onPress={() => router.push({ pathname: '/organizer/organization/[id]', params: { id: item.id } })} />}</ShortList>
      : <EmptyState icon="business-outline" title="Bạn chưa thuộc tổ chức nào" copy="Tạo tổ chức để mở chiến dịch, hoặc nhờ người đại diện mời bạn bằng email tài khoản." />}</QueryView>
    <QueryView query={profile}>{(me) => me.identityVerificationStatus === 'VERIFIED' ? <CreateOrganization /> : <Panel>
      <Heading>Tạo tổ chức</Heading>
      <Copy>{me.identityVerificationStatus === 'PENDING' ? 'NOI đang xem xét giấy tờ của bạn. Sau khi được duyệt, bạn có thể tạo tổ chức tại đây.' : 'Người đại diện cần xác minh danh tính trước khi tạo tổ chức.'}</Copy>
      <Action title={me.identityVerificationStatus === 'PENDING' ? 'Xem trạng thái xác minh' : 'Xác minh danh tính'} icon="shield-checkmark-outline" onPress={() => openAccount('verification')} />
    </Panel>}</QueryView>
  </>;
}

function Invitations() {
  const query = useManaged<Invitation[]>(manageKey('invitations'), '/organization-invitations/mine');
  const answer = useAction(({ id, accept }: { id: string; accept: boolean }) => request<unknown>(`/organization-invitations/${id}/${accept ? 'accept' : 'decline'}`, { method: 'POST' }), [manageKey('invitations'), keys.organizations]);
  const [now] = useState(Date.now);
  const pending = query.data?.filter((item) => (item.status === 'PENDING' || item.status === 'PENDING_VERIFICATION') && Date.parse(item.expiresAt) > now) ?? [];
  return <>{pending.map((item) => <Row key={item.id} title={`Lời mời từ ${item.organizationName}`} lines={[`Vai trò: ${roleLabels[item.role] ?? item.role}`, `Hết hạn: ${formatDateTime(item.expiresAt)}`, item.status === 'PENDING_VERIFICATION' && 'Bạn cần xác minh danh tính, sau đó bấm Tham gia lần nữa.']}>
    {item.status === 'PENDING_VERIFICATION' && <Action title="Xác minh danh tính" icon="shield-checkmark-outline" onPress={() => openAccount('verification')} />}
    <ActionRow><Action title="Tham gia" icon="checkmark" disabled={answer.isPending} onPress={() => answer.mutate({ id: item.id, accept: true })} />
    <Action muted title="Từ chối" icon="close" disabled={answer.isPending} onPress={() => answer.mutate({ id: item.id, accept: false })} /></ActionRow>
  </Row>)}<Failure error={answer.error} /></>;
}

/** Đề nghị nhận quyền đại diện gửi cho tôi. */
function Transfers() {
  const profile = useProfile();
  const query = useManaged<Transfer[]>(manageKey('transfers'), '/organization-representative-transfers/mine');
  const answer = useAction(({ id, accept }: { id: string; accept: boolean }) => request<unknown>(`/organization-representative-transfers/${id}/${accept ? 'accept' : 'decline'}`, { method: 'POST' }), [manageKey('transfers'), keys.organizations, manageKey('organization')]);
  const [now] = useState(Date.now);
  const pending = query.data?.filter((item) => item.toUserId === profile.data?.id && item.status === 'PENDING' && Date.parse(item.expiresAt) > now) ?? [];
  return <>{pending.map((item) => <Row key={item.id} title={`Nhận quyền đại diện ${item.organizationName}`} lines={[`${item.fromName} đề nghị bạn làm người đại diện chính.`, `Hết hạn: ${formatDateTime(item.expiresAt)}`]}>
    <ActionRow><Action title="Đồng ý" icon="checkmark" disabled={answer.isPending} onPress={() => answer.mutate({ id: item.id, accept: true })} />
    <Action muted title="Từ chối" icon="close" disabled={answer.isPending} onPress={() => answer.mutate({ id: item.id, accept: false })} /></ActionRow>
  </Row>)}<Failure error={answer.error} /></>;
}

function CreateOrganization() {
  const [form, setForm] = useState({ name: '', description: '', contactEmail: '', contactPhone: '' });
  const create = useAction(() => {
    const body = Object.fromEntries(Object.entries(form).map(([key, value]) => [key, value.trim()]).filter(([, value]) => value));
    return request<{ id: string }>('/organizations', { method: 'POST', body });
  }, [keys.organizations]);
  return <Expand title="Tạo tổ chức mới" icon="business-outline">
    <Field label="Tên tổ chức" maxLength={180} value={form.name} onChangeText={(name) => setForm({ ...form, name })} />
    <Field label="Giới thiệu" multiline maxLength={5000} value={form.description} onChangeText={(description) => setForm({ ...form, description })} />
    <Field label="Email liên hệ" keyboardType="email-address" autoCapitalize="none" maxLength={320} value={form.contactEmail} onChangeText={(contactEmail) => setForm({ ...form, contactEmail })} />
    <Field label="Số điện thoại liên hệ" keyboardType="phone-pad" maxLength={32} value={form.contactPhone} onChangeText={(contactPhone) => setForm({ ...form, contactPhone })} />
    <Failure error={create.error} />
    <Action title={create.isPending ? 'Đang tạo…' : 'Tạo tổ chức'} icon="add" disabled={form.name.trim().length < 2 || create.isPending} onPress={() => create.mutate(undefined, { onSuccess: ({ id }) => router.push({ pathname: '/organizer/organization/[id]', params: { id } }) })} />
  </Expand>;
}
