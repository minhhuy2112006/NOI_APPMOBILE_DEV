import { ShortList } from '../../components/ShortList';
import { useState } from 'react';
import { EmptyState, QueryView, SignedIn } from '../../components/AsyncStates';
import { request } from '../../lib/api';
import type { Redemption, RedemptionStatus, Ticket } from '../../lib/api/types';
import { confirmAction } from '../../lib/confirm';
import { formatDateTime, formatNumber, formatRange } from '../../lib/format';
import { keys, useAction, useCampaigns, useProfile } from '../../lib/queries';
import { Action, ActionRow, Layout } from '../account/AccountScreenShared';
import { redemptionLabels } from '../store/model';
import { manageKey, useManaged, type ManagedCampaign } from './queries';
import { Check, Expand, Failure, Field, Row, Tabs } from './ui';

type Tab = 'campaigns' | 'verifications' | 'redemptions' | 'support' | 'gifts' | 'featured';
const tabs = [['campaigns', 'Duyệt chiến dịch'], ['verifications', 'Xác minh'], ['redemptions', 'Đổi quà'], ['support', 'Hỗ trợ'], ['gifts', 'Kho quà'], ['featured', 'Nổi bật']] as const;
const adminKey = (name: Tab) => ['admin', name] as const;

export default function AdminScreen() {
  const profile = useProfile();
  const [tab, setTab] = useState<Tab>('campaigns');
  return <Layout title="Quản trị NOI"><SignedIn copy="Đăng nhập bằng tài khoản quản trị."><QueryView query={profile}>{(me) => me.role === 'ADMIN' ? <>
    <Tabs options={tabs} value={tab} onChange={setTab} />
    {tab === 'campaigns' && <Campaigns />}
    {tab === 'verifications' && <Verifications />}
    {tab === 'redemptions' && <Redemptions />}
    {tab === 'support' && <Support />}
    {tab === 'gifts' && <Gifts />}
    {tab === 'featured' && <Featured />}
  </> : <EmptyState icon="lock-closed-outline" title="Bạn không có quyền quản trị" copy="Khu vực này dành cho đội ngũ NOI." />}</QueryView></SignedIn></Layout>;
}

type PendingCampaign = Pick<ManagedCampaign, 'id' | 'title' | 'summary' | 'description' | 'locationName' | 'startAt' | 'endAt' | 'capacity' | 'submittedAt'> & { organizationName: string };
function Campaigns() {
  const query = useManaged<PendingCampaign[]>(adminKey('campaigns'), '/admin/campaigns/pending-review');
  return <QueryView query={query}>{(items) => items.length ? <><ShortList items={items}>{(item) => <PendingRow key={item.id} item={item} />}</ShortList></> : <EmptyState icon="checkmark-done-outline" title="Không có chiến dịch chờ duyệt" />}</QueryView>;
}
function PendingRow({ item }: { item: PendingCampaign }) {
  const [note, setNote] = useState('');
  const refresh = [adminKey('campaigns'), keys.campaigns, manageKey('campaign', item.id)];
  const publish = useAction(() => request<unknown>(`/admin/campaigns/${item.id}/publish`, { method: 'POST' }), refresh);
  const reject = useAction(() => request<unknown>(`/admin/campaigns/${item.id}/reject`, { method: 'POST', body: { note: note.trim() } }), refresh);
  const busy = publish.isPending || reject.isPending;
  return <Row title={item.title} lines={[item.organizationName, formatRange(item.startAt, item.endAt), item.locationName, item.capacity ? `Cần ${item.capacity} tình nguyện viên` : null, item.summary, item.description, `Gửi lúc ${formatDateTime(item.submittedAt)}`]}>
    <Field label="Nội dung cần sửa (khi trả lại)" multiline maxLength={2000} value={note} onChangeText={setNote} />
    <Failure error={publish.error ?? reject.error} />
    <ActionRow><Action title="Duyệt và đăng" icon="checkmark" disabled={busy} onPress={() => confirmAction({ title: 'Đăng chiến dịch?', message: `“${item.title}” sẽ hiển thị với mọi người.`, action: 'Đăng', onConfirm: () => publish.mutate(undefined) })} />
    <Action muted title="Trả lại để sửa" icon="arrow-undo-outline" disabled={busy || note.trim().length < 5} onPress={() => reject.mutate(undefined)} /></ActionRow>
  </Row>;
}

type Verification = { id: string; type: string; legalName: string; documentType: string; documentLast4: string; note: string | null; createdAt: string; requesterName: string; requesterEmail: string; requesterPhone: string | null; organizationName: string | null };
const documents: Record<string, string> = { CCCD: 'Căn cước công dân', PASSPORT: 'Hộ chiếu', BUSINESS_LICENSE: 'Giấy phép hoạt động', ESTABLISHMENT_DECISION: 'Quyết định thành lập' };
function Verifications() {
  const query = useManaged<Verification[]>(adminKey('verifications'), '/admin/verifications');
  return <QueryView query={query}>{(items) => items.length ? <><ShortList items={items}>{(item) => <VerificationRow key={item.id} item={item} />}</ShortList></> : <EmptyState icon="shield-checkmark-outline" title="Không có yêu cầu xác minh" />}</QueryView>;
}
function VerificationRow({ item }: { item: Verification }) {
  const [note, setNote] = useState('');
  const review = useAction((action: 'APPROVE' | 'REJECT') => request<unknown>(`/admin/verifications/${item.id}/review`, { method: 'POST', body: { action, ...(note.trim() ? { note: note.trim() } : {}) } }), [adminKey('verifications')]);
  return <Row title={item.organizationName ?? item.legalName} status={{ label: item.organizationName ? 'Tổ chức' : 'Cá nhân', tone: 'info' }} lines={[`Tên trên giấy tờ: ${item.legalName}`, `${documents[item.documentType] ?? item.documentType} · …${item.documentLast4}`, `Người gửi: ${item.requesterName}`, [item.requesterPhone, item.requesterEmail].filter(Boolean).join(' · '), item.note, `Gửi lúc ${formatDateTime(item.createdAt)}`]}>
    <Field label="Lý do (khi từ chối)" multiline maxLength={1000} value={note} onChangeText={setNote} />
    <Failure error={review.error} />
    <ActionRow><Action title="Xác minh" icon="shield-checkmark-outline" disabled={review.isPending} onPress={() => confirmAction({ title: 'Xác minh hồ sơ này?', message: 'Chỉ xác minh sau khi đã đối chiếu giấy tờ với người gửi.', action: 'Xác minh', onConfirm: () => review.mutate('APPROVE') })} />
    <Action muted title="Từ chối" icon="close" disabled={review.isPending || !note.trim()} onPress={() => review.mutate('REJECT')} /></ActionRow>
  </Row>;
}

const next: Record<RedemptionStatus, readonly RedemptionStatus[]> = { REQUESTED: ['PREPARING', 'CANCELLED'], PREPARING: ['SHIPPED', 'CANCELLED'], SHIPPED: ['DELIVERED'], DELIVERED: [], CANCELLED: [] };
const moves: Record<string, string> = { PREPARING: 'Bắt đầu chuẩn bị', SHIPPED: 'Đã gửi đi', DELIVERED: 'Đã giao', CANCELLED: 'Hủy và hoàn điểm' };
function Redemptions() {
  const query = useManaged<(Redemption & { userEmail: string })[]>(adminKey('redemptions'), '/admin/redemptions?limit=100');
  const move = useAction(({ id, status }: { id: string; status: RedemptionStatus }) => request<unknown>(`/admin/redemptions/${id}`, { method: 'PATCH', body: { status } }), [adminKey('redemptions')]);
  return <><Failure error={move.error} /><QueryView query={query}>{(items) => items.length ? <><ShortList items={items}>{(item) => <Row key={item.id} title={item.giftTitle} status={{ label: redemptionLabels[item.status], tone: item.status === 'DELIVERED' ? 'success' : item.status === 'CANCELLED' ? 'error' : 'info' }} lines={[`Mã ${item.code} · ${formatNumber(item.points)} điểm`, `${item.recipientName} · ${item.recipientPhone}`, item.recipientAddress, item.userEmail, formatDateTime(item.createdAt)]}>
    {next[item.status].length > 0 && <ActionRow>{next[item.status].map((status) => <Action key={status} muted={status === 'CANCELLED'} title={moves[status]} icon={status === 'CANCELLED' ? 'close' : 'arrow-forward'} disabled={move.isPending} onPress={() => status === 'CANCELLED' ? confirmAction({ title: 'Hủy yêu cầu đổi quà?', message: `${formatNumber(item.points)} điểm sẽ được hoàn lại.`, action: 'Hủy yêu cầu', onConfirm: () => move.mutate({ id: item.id, status }) }) : move.mutate({ id: item.id, status })} />)}</ActionRow>}
  </Row>}</ShortList></> : <EmptyState icon="gift-outline" title="Chưa có yêu cầu đổi quà" />}</QueryView></>;
}

type AdminTicket = Ticket & { userName: string; userEmail: string };
function Support() {
  const query = useManaged<AdminTicket[]>(adminKey('support'), '/admin/support/tickets?limit=100');
  return <QueryView query={query}>{(items) => items.length ? <><ShortList items={items}>{(item) => <TicketRow key={item.id} item={item} />}</ShortList></> : <EmptyState icon="chatbubbles-outline" title="Chưa có yêu cầu hỗ trợ" />}</QueryView>;
}
const ticketLabels = { OPEN: { label: 'Mới', tone: 'warning' }, IN_PROGRESS: { label: 'Đang xử lý', tone: 'info' }, RESOLVED: { label: 'Đã xong', tone: 'success' } } as const;
function TicketRow({ item }: { item: AdminTicket }) {
  const [reply, setReply] = useState('');
  const [resolved, setResolved] = useState(true);
  const send = useAction(() => request<unknown>(`/admin/support/tickets/${item.id}/reply`, { method: 'POST', body: { reply: reply.trim(), resolved } }), [adminKey('support')]);
  return <Row title={item.subject} status={ticketLabels[item.status]} lines={[`${item.userName} · ${item.userEmail}`, item.message, item.reply ? `NOI đã trả lời: ${item.reply}` : null, formatDateTime(item.createdAt)]}>
    {item.status !== 'RESOLVED' && <>
      <Field label="Trả lời" multiline maxLength={5000} value={reply} onChangeText={setReply} />
      <Check label="Đánh dấu đã giải quyết" value={resolved} onChange={setResolved} />
      <Failure error={send.error} />
      <Action title={send.isPending ? 'Đang gửi…' : 'Gửi trả lời'} icon="send-outline" disabled={!reply.trim() || send.isPending} onPress={() => send.mutate(undefined, { onSuccess: () => setReply('') })} />
    </>}
  </Row>;
}

type AdminGift = { id: string; title: string; description: string; points: number; stock: number | null; isPartner: boolean; active: boolean; imageUrl: string | null; imageKey: string | null };
function Gifts() {
  const query = useManaged<AdminGift[]>(adminKey('gifts'), '/admin/gifts');
  return <><Expand title="Thêm quà"><GiftForm /></Expand><QueryView query={query}>{(items) => <><ShortList items={items}>{(item) => <Row key={item.id} title={item.title} status={item.active ? { label: 'Đang đổi được', tone: 'success' } : { label: 'Đang ẩn', tone: 'error' }} lines={[`${formatNumber(item.points)} điểm`, item.stock === null ? 'Không giới hạn số lượng' : `Còn ${formatNumber(item.stock)}`]}><Expand nested title="Sửa" icon="create-outline"><GiftForm gift={item} /></Expand></Row>}</ShortList></>}</QueryView></>;
}
function GiftForm({ gift }: { gift?: AdminGift }) {
  const [form, setForm] = useState({ title: gift?.title ?? '', description: gift?.description ?? '', points: gift ? String(gift.points) : '', stock: gift?.stock === null || !gift ? '' : String(gift.stock), isPartner: gift?.isPartner ?? false, active: gift?.active ?? true });
  const save = useAction(() => request<unknown>(gift ? `/admin/gifts/${gift.id}` : '/admin/gifts', { method: gift ? 'PUT' : 'POST', body: {
    title: form.title.trim(), description: form.description.trim(), points: Number(form.points), stock: form.stock.trim() ? Number(form.stock) : null, isPartner: form.isPartner, active: form.active,
    ...(gift?.imageUrl ? { imageUrl: gift.imageUrl } : {}), ...(gift?.imageKey ? { imageKey: gift.imageKey } : {}),
  } }), [adminKey('gifts'), keys.gifts]);
  const ready = form.title.trim().length >= 2 && /^[1-9]\d*$/.test(form.points) && (!form.stock.trim() || /^\d+$/.test(form.stock));
  return <>
    <Field label="Tên quà" maxLength={180} value={form.title} onChangeText={(title) => setForm({ ...form, title })} />
    <Field label="Mô tả" multiline maxLength={2000} value={form.description} onChangeText={(description) => setForm({ ...form, description })} />
    <Field label="Số điểm" keyboardType="number-pad" maxLength={7} value={form.points} onChangeText={(points) => setForm({ ...form, points })} />
    <Field label="Số lượng còn (bỏ trống nếu không giới hạn)" keyboardType="number-pad" maxLength={7} value={form.stock} onChangeText={(stock) => setForm({ ...form, stock })} />
    <Check label="Quà từ đối tác" value={form.isPartner} onChange={(isPartner) => setForm({ ...form, isPartner })} />
    <Check label="Cho phép đổi" value={form.active} onChange={(active) => setForm({ ...form, active })} />
    <Failure error={save.error} />
    <Action title={save.isPending ? 'Đang lưu…' : 'Lưu quà'} icon="save-outline" disabled={!ready || save.isPending} onPress={() => save.mutate(undefined)} />
  </>;
}

function Featured() {
  const query = useCampaigns({ sort: 'newest' });
  const save = useAction(({ id, featured }: { id: string; featured: boolean }) => request<unknown>(`/admin/campaigns/${id}/featured`, { method: 'PUT', body: { featured } }), [keys.campaigns]);
  return <><Failure error={save.error} /><QueryView query={query}>{({ items }) => <><ShortList items={items} pages={query}>{(item) => <Row key={item.id} title={item.title} lines={[item.organizationName]}><Check label="Hiển thị nổi bật" value={item.featured} onChange={(featured) => save.mutate({ id: item.id, featured })} /></Row>}</ShortList></>}</QueryView></>;
}
