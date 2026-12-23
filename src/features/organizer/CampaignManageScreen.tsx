import { ShortList } from '../../components/ShortList';
import { useState } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { EmptyState, QueryView, SignedIn } from '../../components/AsyncStates';
import { request } from '../../lib/api';
import type { RecruitmentStatus } from '../../lib/api/types';
import { confirmAction } from '../../lib/confirm';
import { formatDateTime, formatRange } from '../../lib/format';
import { keys, useAction } from '../../lib/queries';
import { Action, ActionRow, Copy, Heading, Layout, Panel } from '../account/AccountScreenShared';
import { AttendanceTab } from './AttendanceTab';
import { DonationTab } from './DonationTab';
import { applicationLabels, campaignLabels } from './model';
import { manageKey, useManaged, type Application, type ManagedCampaign, type ManagedPosition } from './queries';
import { TasksTab } from './TasksTab';
import { UpdatesTab } from './UpdatesTab';
import { Chips, Expand, Failure, Field, Row, Tabs } from './ui';

type Tab = 'overview' | 'people' | 'tasks' | 'attendance' | 'updates' | 'donation';
const tabs = [['overview', 'Tổng quan'], ['people', 'Tình nguyện viên'], ['tasks', 'Công việc'], ['attendance', 'Điểm danh'], ['updates', 'Lịch & tin'], ['donation', 'Quyên góp']] as const;

export default function CampaignManageScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [tab, setTab] = useState<Tab>('overview');
  const query = useManaged<ManagedCampaign>(manageKey('campaign', id), `/campaigns/${id}`);
  return <Layout title="Quản lý chiến dịch" refresh={() => query.refetch()}><SignedIn copy="Đăng nhập để quản lý chiến dịch."><QueryView query={query}>{(campaign) => <>
    <Row title={campaign.title} status={campaignLabels[campaign.status]} lines={[formatRange(campaign.startAt, campaign.endAt), campaign.locationName]} />
    <Tabs options={tabs} value={tab} onChange={setTab} />
    {tab === 'overview' && <Overview campaign={campaign} />}
    {tab === 'people' && <People campaign={campaign} />}
    {tab === 'tasks' && <TasksTab campaign={campaign} />}
    {tab === 'attendance' && <AttendanceTab campaign={campaign} />}
    {tab === 'updates' && <UpdatesTab campaign={campaign} />}
    {tab === 'donation' && <DonationTab campaign={campaign} />}
  </>}</QueryView></SignedIn></Layout>;
}

const steps: Partial<Record<ManagedCampaign['status'], { action: 'submit' | 'start' | 'complete'; title: string; ask: string; message: string }>> = {
  DRAFT: { action: 'submit', title: 'Gửi NOI duyệt', ask: 'Gửi chiến dịch để duyệt?', message: 'Trong lúc chờ duyệt bạn không sửa được nội dung.' },
  PUBLISHED: { action: 'start', title: 'Bắt đầu chiến dịch', ask: 'Bắt đầu chiến dịch?', message: 'Trạng thái chuyển sang “Đang diễn ra”.' },
  ONGOING: { action: 'complete', title: 'Kết thúc chiến dịch', ask: 'Kết thúc chiến dịch?', message: 'Người đã check-out được ghi nhận hoàn thành và cộng điểm tự động. Người còn lại bạn xác nhận thủ công ở mục Tình nguyện viên.' },
};

function Overview({ campaign }: { campaign: ManagedCampaign }) {
  const refresh = [manageKey('campaign', campaign.id), manageKey('organization', campaign.organizationId, 'campaigns'), keys.campaigns, keys.campaign(campaign.id)];
  const move = useAction((action: string) => request<unknown>(`/campaigns/${campaign.id}/${action}`, { method: 'POST' }), refresh);
  const recruit = useAction((recruitmentStatus: RecruitmentStatus) => request<unknown>(`/campaigns/${campaign.id}/recruitment`, { method: 'PATCH', body: { recruitmentStatus } }), refresh);
  const step = steps[campaign.status];
  const live = campaign.status === 'PUBLISHED' || campaign.status === 'ONGOING';
  return <>
    {campaign.status === 'DRAFT' && campaign.reviewNote ? <Panel><Heading>NOI đề nghị chỉnh sửa</Heading><Copy>{campaign.reviewNote}</Copy></Panel> : null}
    {campaign.status === 'PENDING_REVIEW' ? <Panel><Copy>NOI đang xem xét chiến dịch{campaign.submittedAt ? ` gửi lúc ${formatDateTime(campaign.submittedAt)}` : ''}. Bạn sẽ nhận thông báo khi có kết quả.</Copy></Panel> : null}
    <Positions campaign={campaign} />
    {campaign.status === 'PUBLISHED' && <Panel><Chips label="Tuyển tình nguyện viên" options={[['OPEN', 'Đang tuyển'], ['WAITLIST_ONLY', 'Chỉ nhận danh sách chờ'], ['CLOSED', 'Đã đóng']] as const} value={campaign.recruitmentStatus} onChange={(value) => { if (value !== campaign.recruitmentStatus) recruit.mutate(value); }} /><Failure error={recruit.error} /></Panel>}
    <Panel>
      {campaign.status === 'DRAFT' && <Action muted title="Sửa nội dung" icon="create-outline" onPress={() => router.push({ pathname: '/organizer/campaign/form', params: { id: campaign.id } })} />}
      {(live || campaign.status === 'COMPLETED') && <Action muted title="Xem như người dùng" icon="eye-outline" onPress={() => router.push({ pathname: '/campaigns/[id]', params: { id: campaign.id } })} />}
      <Failure error={move.error} />
      {step && <Action title={step.title} icon="arrow-forward-circle-outline" disabled={move.isPending} onPress={() => confirmAction({ title: step.ask, message: step.message, action: step.title, onConfirm: () => move.mutate(step.action) })} />}
      {(campaign.status === 'DRAFT' || campaign.status === 'PENDING_REVIEW' || live) && <Action muted title="Hủy chiến dịch" icon="close-circle-outline" disabled={move.isPending} onPress={() => confirmAction({ title: 'Hủy chiến dịch?', message: 'Bạn không thể mở lại chiến dịch đã hủy.', action: 'Hủy chiến dịch', onConfirm: () => move.mutate('cancel') })} />}
    </Panel>
  </>;
}

function Positions({ campaign }: { campaign: ManagedCampaign }) {
  const key = manageKey('campaign', campaign.id, 'positions');
  const base = `/campaigns/${campaign.id}/positions`;
  const query = useManaged<ManagedPosition[]>(key, base);
  const refresh = [key, keys.campaign(campaign.id)];
  const editable = campaign.status === 'DRAFT';
  const items = query.data?.filter((item) => item.isActive !== false) ?? [];
  return <>
    <Heading>Vị trí tình nguyện</Heading>
    {query.data && !items.length && <Copy>Thêm ít nhất một vị trí trước khi gửi duyệt.</Copy>}
    <Failure error={query.error} />
    <ShortList items={items}>{(item) => <PositionRow key={item.id} item={item} path={`${base}/${item.id}`} refresh={refresh} editable={editable} />}</ShortList>
    {editable && <Expand title="Thêm vị trí"><PositionForm path={base} refresh={refresh} /></Expand>}
  </>;
}

function PositionRow({ item, path, refresh, editable }: { item: ManagedPosition; path: string; refresh: (readonly unknown[])[]; editable: boolean }) {
  const [editing, setEditing] = useState(false);
  const remove = useAction(() => request<unknown>(path, { method: 'DELETE' }), refresh);
  return <Row title={item.name} lines={[`Cần ${item.capacity} người`, item.description]}>
    {editable && <>
      {editing && <PositionForm path={path} refresh={refresh} item={item} onSaved={() => setEditing(false)} />}
      <Failure error={remove.error} />
      <ActionRow><Action muted title={editing ? 'Đóng' : 'Sửa vị trí'} icon={editing ? 'close' : 'create-outline'} onPress={() => setEditing(!editing)} />
      {!editing && <Action muted title="Xóa vị trí" icon="trash-outline" disabled={remove.isPending} onPress={() => confirmAction({ title: 'Xóa vị trí này?', message: item.name, action: 'Xóa', onConfirm: () => remove.mutate(undefined) })} />}</ActionRow>
    </>}
  </Row>;
}

function PositionForm({ path, refresh, item, onSaved }: { path: string; refresh: (readonly unknown[])[]; item?: ManagedPosition; onSaved?: () => void }) {
  const blank = { name: item?.name ?? '', description: item?.description ?? '', capacity: item ? String(item.capacity) : '' };
  const [form, setForm] = useState(blank);
  const description = form.description.trim();
  const save = useAction(() => request<unknown>(path, { method: item ? 'PATCH' : 'POST', body: { name: form.name.trim(), capacity: Number(form.capacity), ...(description || item ? { description } : {}) } }), refresh);
  return <>
    <Field label="Tên vị trí" hint="Hậu cần" maxLength={120} value={form.name} onChangeText={(name) => setForm({ ...form, name })} />
    <Field label="Số người cần" keyboardType="number-pad" maxLength={6} value={form.capacity} onChangeText={(capacity) => setForm({ ...form, capacity })} />
    <Field label="Công việc của vị trí" multiline maxLength={2000} value={form.description} onChangeText={(value) => setForm({ ...form, description: value })} />
    <Failure error={save.error} />
    <Action title={save.isPending ? 'Đang lưu…' : item ? 'Lưu thay đổi' : 'Thêm vị trí'} icon={item ? 'save-outline' : 'add'} disabled={!form.name.trim() || !/^[1-9]\d*$/.test(form.capacity) || save.isPending} onPress={() => save.mutate(undefined, { onSuccess: () => { if (item) onSaved?.(); else setForm(blank); } })} />
  </>;
}

const groups = { waiting: ['PENDING_REVIEW', 'WITHDRAW_REQUESTED'], joined: ['SELECTED_PENDING_CONFIRMATION', 'CONFIRMED', 'PARTICIPATION_COMPLETED'], queue: ['WAITLISTED', 'WAITLIST_INVITED'], closed: ['REJECTED', 'DECLINED', 'CONFIRMATION_EXPIRED', 'WITHDRAWN'] } as const;
type Group = keyof typeof groups;

function People({ campaign }: { campaign: ManagedCampaign }) {
  const [group, setGroup] = useState<Group>('waiting');
  const query = useManaged<Application[]>(manageKey('campaign', campaign.id, 'applications'), `/campaigns/${campaign.id}/applications`);
  return <QueryView query={query}>{(items) => {
    const count = (name: Group) => items.filter((item) => (groups[name] as readonly string[]).includes(item.status)).length;
    const shown = items.filter((item) => (groups[group] as readonly string[]).includes(item.status));
    return <>
      <Tabs options={[['waiting', `Cần xử lý (${count('waiting')})`], ['joined', `Tham gia (${count('joined')})`], ['queue', `Danh sách chờ (${count('queue')})`], ['closed', `Đã đóng (${count('closed')})`]] as const} value={group} onChange={setGroup} />
      {shown.length ? <ShortList items={shown} key={group}>{(item) => <Person key={item.id} item={item} campaign={campaign} />}</ShortList> : <EmptyState icon="people-outline" title="Chưa có ai trong nhóm này" />}
    </>;
  }}</QueryView>;
}

function Person({ item, campaign }: { item: Application; campaign: ManagedCampaign }) {
  const [note, setNote] = useState('');
  const base = `/campaigns/${campaign.id}/applications/${item.id}`;
  const act = useAction(({ path, body }: { path: string; body?: unknown }) => request<unknown>(`${base}/${path}`, { method: 'POST', body }), [manageKey('campaign', campaign.id)]);
  const recruiting = campaign.status === 'PUBLISHED';
  const reviewing = recruiting && item.status === 'PENDING_REVIEW';
  const review = (action: 'SELECT' | 'WAITLIST' | 'REJECT') => act.mutate({ path: 'review', body: { action, ...(note.trim() ? { reviewNote: note.trim() } : {}) } });
  return <Row title={item.applicantName} status={applicationLabels[item.status]} lines={[
    `Vị trí: ${item.positionName}`, [item.contactPhone, item.applicantEmail].filter(Boolean).join(' · '), item.applicantCity, item.skills?.length ? `Kỹ năng: ${item.skills.join(', ')}` : null,
    item.motivation ? `“${item.motivation}”` : null, item.reviewNote ? `Lời nhắn đã gửi: ${item.reviewNote}` : null,
    item.status === 'SELECTED_PENDING_CONFIRMATION' && item.confirmationExpiresAt ? `Cần xác nhận trước ${formatDateTime(item.confirmationExpiresAt)}` : null, `Đăng ký lúc ${formatDateTime(item.createdAt)}`,
  ]}>
    {reviewing && <Field label="Lời nhắn (không bắt buộc)" multiline maxLength={1000} value={note} onChangeText={setNote} />}
    <Failure error={act.error} />
    {reviewing && <><Action title="Chọn" icon="checkmark" disabled={act.isPending} onPress={() => review('SELECT')} /><ActionRow><Action muted title="Danh sách chờ" icon="time-outline" disabled={act.isPending} onPress={() => review('WAITLIST')} /><Action muted title="Không phù hợp" icon="close" disabled={act.isPending} onPress={() => review('REJECT')} /></ActionRow></>}
    {recruiting && item.status === 'WAITLISTED' && <Action title="Mời tham gia" icon="mail-outline" disabled={act.isPending} onPress={() => act.mutate({ path: 'waitlist-invite' })} />}
    {item.status === 'WITHDRAW_REQUESTED' && (recruiting || campaign.status === 'ONGOING') && <Action title="Đồng ý cho rút" icon="exit-outline" disabled={act.isPending} onPress={() => act.mutate({ path: 'withdraw/approve' })} />}
    {item.status === 'CONFIRMED' && campaign.status === 'COMPLETED' && <Action title="Xác nhận hoàn thành" icon="ribbon-outline" disabled={act.isPending} onPress={() => act.mutate({ path: 'participation-complete' })} />}
  </Row>;
}
