import { ShortList } from '../../components/ShortList';
import { useState } from 'react';
import { Linking } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import { EmptyState, QueryView, SignedIn } from '../../components/AsyncStates';
import { Avatar } from '../../components/Avatar';
import { request, requestRaw } from '../../lib/api';
import { uploadImage } from '../../lib/api/upload';
import { confirmAction } from '../../lib/confirm';
import { formatDateTime, formatMoney, formatRange } from '../../lib/format';
import { keys, useAction, useMyOrganizations } from '../../lib/queries';
import { Action, ActionRow, Copy, Heading, Layout, Panel } from '../account/AccountScreenShared';
import { VerificationForm } from '../account/VerificationScreen';
import { can, campaignLabels, roleLabels, verificationLabels } from './model';
import { manageKey, useManaged, type BankConnection, type BankTransaction, type ManagedCampaign, type Member, type Organization, type Transfer } from './queries';
import { Chips, Expand, Failure, Field, Row, Success, Tabs } from './ui';

type Tab = 'campaigns' | 'members' | 'bank' | 'profile';

export default function OrganizationScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const query = useMyOrganizations();
  const organization = query.data?.find((item) => item.id === id);
  const [tab, setTab] = useState<Tab>('campaigns');
  const role = organization?.membershipRole;
  const tabs: [Tab, string][] = [['campaigns', 'Chiến dịch'], ['members', 'Thành viên'], ...(can.updateOrganization(role) ? [['bank', 'Tài khoản nhận tiền'], ['profile', 'Hồ sơ']] as [Tab, string][] : [])];
  return <Layout title={organization?.name ?? 'Tổ chức'} refresh={() => query.refetch()}>
    <SignedIn copy="Đăng nhập để quản lý tổ chức."><QueryView query={query}>{() => organization ? <>
      <Tabs options={tabs} value={tab} onChange={setTab} />
      {tab === 'campaigns' && <Campaigns organization={organization} />}
      {tab === 'members' && <Members organization={organization} />}
      {tab === 'bank' && <Bank organization={organization} />}
      {tab === 'profile' && <Profile organization={organization} />}
    </> : <EmptyState icon="business-outline" title="Không tìm thấy tổ chức" copy="Bạn có thể không còn là thành viên của tổ chức này." />}</QueryView></SignedIn>
  </Layout>;
}

function Campaigns({ organization }: { organization: Organization }) {
  const manager = can.manageCampaigns(organization.membershipRole);
  const query = useManaged<ManagedCampaign[]>(manageKey('organization', organization.id, 'campaigns'), `/organizations/${organization.id}/campaigns`);
  return <>
    {manager && <Action title="Tạo chiến dịch mới" icon="add" onPress={() => router.push({ pathname: '/organizer/campaign/form', params: { organizationId: organization.id } })} />}
    <QueryView query={query}>{(items) => items.length ? <ShortList items={items} initial={5}>{(item) => <Row key={item.id} title={item.title} status={campaignLabels[item.status]} lines={[formatRange(item.startAt, item.endAt), item.locationName, item.status === 'DRAFT' && item.reviewNote ? `NOI yêu cầu sửa: ${item.reviewNote}` : null]} onPress={manager ? () => router.push({ pathname: '/organizer/campaign/[id]', params: { id: item.id } }) : undefined} />}</ShortList>
      : <EmptyState icon="megaphone-outline" title="Chưa có chiến dịch" copy="Tạo bản nháp, thêm vị trí tình nguyện rồi gửi NOI duyệt." />}</QueryView>
  </>;
}

function Members({ organization }: { organization: Organization }) {
  const key = manageKey('organization', organization.id, 'members');
  const query = useManaged<Member[]>(key, `/organizations/${organization.id}/members`);
  const owner = can.manageMembers(organization.membershipRole);
  const [email, setEmail] = useState('');
  const transferKey = manageKey('transfers');
  const transfers = useManaged<Transfer[]>(transferKey, '/organization-representative-transfers/mine', { enabled: owner });
  const [now] = useState(Date.now);
  const outgoing = transfers.data?.find((item) => item.organizationId === organization.id && item.status === 'PENDING' && Date.parse(item.expiresAt) > now);
  const transfer = useAction((toUserId: string) => request<unknown>(`/organizations/${organization.id}/representative-transfers`, { method: 'POST', body: { toUserId } }), [transferKey]);
  const cancelTransfer = useAction((id: string) => request<unknown>(`/organization-representative-transfers/${id}/cancel`, { method: 'POST' }), [transferKey]);
  const invite = useAction((value: string) => request<unknown>(`/organizations/${organization.id}/invitations`, { method: 'POST', body: { email: value } }), [key]);
  const change = useAction(({ userId, role }: { userId: string; role: string }) => request<unknown>(`/organizations/${organization.id}/members/${userId}/role`, { method: 'PATCH', body: { role } }), [key]);
  const remove = useAction((userId: string) => request<unknown>(`/organizations/${organization.id}/members/${userId}`, { method: 'DELETE' }), [key]);
  return <>
    {owner && <Expand title="Mời thành viên" icon="person-add-outline">
      <Copy>Người được mời cần có tài khoản NOI với email này. Sau khi họ tham gia, bạn chọn vai trò cho họ.</Copy>
      <Field label="Email thành viên" keyboardType="email-address" autoCapitalize="none" value={email} onChangeText={(value) => { setEmail(value); invite.reset(); }} />
      <Failure error={invite.error} />{invite.isSuccess && <Success>Đã gửi lời mời.</Success>}
      <Action title={invite.isPending ? 'Đang gửi…' : 'Gửi lời mời'} icon="send-outline" disabled={!/^\S+@\S+\.\S+$/.test(email.trim()) || invite.isPending} onPress={() => invite.mutate(email.trim(), { onSuccess: () => setEmail('') })} />
    </Expand>}
    {owner && outgoing && <Row title="Đang chờ chuyển quyền đại diện" lines={[`Người nhận: ${outgoing.toName}`, `Hết hạn: ${formatDateTime(outgoing.expiresAt)}`]}>
      <Action muted title="Hủy đề nghị" icon="close" disabled={cancelTransfer.isPending} onPress={() => cancelTransfer.mutate(outgoing.id)} />
    </Row>}
    <Failure error={change.error ?? remove.error ?? transfer.error ?? cancelTransfer.error} />
    <QueryView query={query}>{(items) => <><ShortList items={items} initial={6}>{(item) => <Row key={item.userId} title={item.name} lines={[item.email, roleLabels[item.role] ?? item.role]}>
      {owner && item.role !== 'PRIMARY_REPRESENTATIVE' && <>
        <Chips label="Vai trò" options={[['STAFF', 'Thành viên'], ['CAMPAIGN_MANAGER', 'Phụ trách chiến dịch'], ['MANAGER', 'Quản lý']] as const} value={item.role as 'STAFF'} onChange={(role) => { if (role !== item.role) change.mutate({ userId: item.userId, role }); }} />
        <ActionRow>{!outgoing && item.identityVerificationStatus === 'VERIFIED' && <Action muted title="Chuyển quyền đại diện" icon="swap-horizontal-outline" disabled={transfer.isPending} onPress={() => confirmAction({ title: `Chuyển quyền đại diện cho ${item.name}?`, message: 'Khi người này đồng ý, bạn trở thành thành viên thường và không tự lấy lại quyền được.', action: 'Gửi đề nghị', onConfirm: () => transfer.mutate(item.userId) })} />}
        <Action muted title="Xóa" icon="person-remove-outline" disabled={remove.isPending} onPress={() => confirmAction({ title: `Xóa ${item.name} khỏi tổ chức?`, message: 'Người này sẽ không còn quản lý được chiến dịch của tổ chức.', action: 'Xóa', onConfirm: () => remove.mutate(item.userId) })} /></ActionRow>
      </>}
    </Row>}</ShortList></>}</QueryView>
  </>;
}

function Bank({ organization }: { organization: Organization }) {
  const key = manageKey('organization', organization.id, 'bank');
  const base = `/organizations/${organization.id}`;
  const accounts = useManaged<BankConnection[]>(key, `${base}/bank-connections`);
  const unmatched = useManaged<BankTransaction[]>([...key, 'unmatched'], `${base}/bank-transactions/unmatched`);
  const link = useAction(async () => {
    const { hostedLinkUrl } = await requestRaw<{ hostedLinkUrl: string }>(`${base}/bank-connections/link`, { method: 'POST' });
    await Linking.openURL(hostedLinkUrl);
  }, [key]);
  const sync = useAction(() => requestRaw<unknown>(`${base}/bank-connections/sync`, { method: 'POST' }), [key]);
  return <>
    <Panel><Heading>Tài khoản nhận quyên góp</Heading><Copy>Tiền quyên góp chuyển thẳng vào tài khoản của tổ chức. Việc liên kết thực hiện trên trang của SePay; NOI không giữ thông tin đăng nhập ngân hàng.</Copy>
      <Failure error={link.error ?? sync.error} />
      <Action title={link.isPending ? 'Đang mở…' : 'Liên kết tài khoản'} icon="link-outline" disabled={link.isPending} onPress={() => link.mutate(undefined)} />
      <Action muted title={sync.isPending ? 'Đang cập nhật…' : 'Cập nhật sau khi liên kết'} icon="refresh-outline" disabled={sync.isPending} onPress={() => sync.mutate(undefined)} /></Panel>
    <QueryView query={accounts}>{(items) => items.length ? <><ShortList items={items}>{(item) => <Row key={item.id} title={`${item.brandName} · ${item.accountNumber}`} status={item.qrReady ? { label: 'Sẵn sàng nhận tiền', tone: 'success' } : { label: 'Chưa sẵn sàng tạo QR', tone: 'warning' }} lines={[item.accountHolderName]} />}</ShortList></> : <EmptyState icon="card-outline" title="Chưa có tài khoản" copy="Liên kết tài khoản trước khi mở quyên góp cho chiến dịch." />}</QueryView>
    {unmatched.data?.length ? <><Heading>Giao dịch chưa khớp</Heading><Copy>Tiền đã vào tài khoản nhưng nội dung chuyển khoản thiếu mã quyên góp. Nhập mã NOI… người gửi cung cấp để ghi nhận.</Copy><ShortList items={unmatched.data}>{(item) => <Unmatched key={item.id} item={item} base={base} refresh={key} />}</ShortList></> : null}
  </>;
}

function Unmatched({ item, base, refresh }: { item: BankTransaction; base: string; refresh: readonly unknown[] }) {
  const [reference, setReference] = useState('');
  const match = useAction(() => request<unknown>(`${base}/bank-transactions/${item.id}/match`, { method: 'POST', body: { reference: reference.trim() } }), [refresh]);
  return <Row title={formatMoney(item.amountVnd)} lines={[item.content, formatDateTime(item.transactionAt)]}>
    <Field label="Mã quyên góp" hint="NOI…" autoCapitalize="characters" maxLength={15} value={reference} onChangeText={setReference} />
    <Failure error={match.error} />
    <Action title="Ghi nhận" icon="checkmark" disabled={!/^NOI[0-9A-Fa-f]{12}$/.test(reference.trim()) || match.isPending} onPress={() => match.mutate(undefined)} />
  </Row>;
}

function Profile({ organization }: { organization: Organization }) {
  const [form, setForm] = useState({ name: organization.name, description: organization.description ?? '', contactEmail: organization.contactEmail ?? '', contactPhone: organization.contactPhone ?? '' });
  const save = useAction(() => request<unknown>(`/organizations/${organization.id}`, { method: 'PATCH', body: Object.fromEntries(Object.entries(form).map(([key, value]) => [key, value.trim()])) }), [keys.organizations]);
  const logo = useAction(async () => {
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 0.6, exif: false });
    if (!result.canceled && result.assets[0]) await request<unknown>(`/organizations/${organization.id}`, { method: 'PATCH', body: { logoUrl: await uploadImage(result.assets[0].uri) } });
  }, [keys.organizations]);
  const status = organization.verificationStatus;
  return <>
    <Row title="Xác minh tổ chức" status={verificationLabels[status]} lines={[status === 'VERIFIED' ? 'Dấu xác minh hiển thị cạnh tên tổ chức trên mọi chiến dịch.' : status === 'PENDING' ? 'NOI đang xem xét hồ sơ. Bạn sẽ nhận thông báo khi có kết quả.' : 'Tổ chức đã xác minh giúp tình nguyện viên và nhà hảo tâm yên tâm hơn.']}>
      {status !== 'VERIFIED' && status !== 'PENDING' && <VerificationForm kind="organization" path={`/organizations/${organization.id}/verification`} refresh={[keys.organizations]} />}
    </Row>
    <Panel><Heading>Ảnh đại diện</Heading>
      <Avatar name={organization.name} url={organization.logoUrl} size={88} />
      <Failure error={logo.error} />
      <Action muted title={logo.isPending ? 'Đang tải ảnh…' : 'Đổi ảnh đại diện'} icon="image-outline" disabled={logo.isPending} onPress={() => logo.mutate(undefined)} />
    </Panel>
    <Panel><Heading>Thông tin tổ chức</Heading>
      <Field label="Tên tổ chức" maxLength={180} value={form.name} onChangeText={(name) => setForm({ ...form, name })} />
      <Field label="Giới thiệu" multiline maxLength={5000} value={form.description} onChangeText={(description) => setForm({ ...form, description })} />
      <Field label="Email liên hệ" keyboardType="email-address" autoCapitalize="none" value={form.contactEmail} onChangeText={(contactEmail) => setForm({ ...form, contactEmail })} />
      <Field label="Số điện thoại liên hệ" keyboardType="phone-pad" maxLength={32} value={form.contactPhone} onChangeText={(contactPhone) => setForm({ ...form, contactPhone })} />
      <Failure error={save.error} />{save.isSuccess && <Success>Đã lưu.</Success>}
      <Action title={save.isPending ? 'Đang lưu…' : 'Lưu thay đổi'} icon="save-outline" disabled={form.name.trim().length < 2 || save.isPending} onPress={() => save.mutate(undefined)} />
    </Panel>
  </>;
}
