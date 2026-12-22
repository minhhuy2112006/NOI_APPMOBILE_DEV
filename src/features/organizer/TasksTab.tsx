import { useState } from 'react';
import { EmptyState, QueryView } from '../../components/AsyncStates';
import { PrivateImage } from '../../components/PrivateImage';
import { request } from '../../lib/api';
import { formatDateTime, formatRange, parseLocalDateTime } from '../../lib/format';
import { useAction } from '../../lib/queries';
import { Action, Copy } from '../account/AccountScreenShared';
import { assignmentLabels } from './model';
import { manageKey, useManaged, type Application, type Assignment, type Evidence, type ManagedCampaign, type Task } from './queries';
import { Check, Chips, Expand, Failure, Field, Row } from './ui';

const priorities = [['LOW', 'Thấp'], ['NORMAL', 'Bình thường'], ['HIGH', 'Cao'], ['URGENT', 'Gấp']] as const;
type Priority = (typeof priorities)[number][0];
const blank = { code: '', title: '', instructions: '', dueAt: '', priority: 'NORMAL' as Priority, requiresEvidence: true };

export function TasksTab({ campaign }: { campaign: ManagedCampaign }) {
  const campaignId = campaign.id;
  const closed = campaign.status === 'COMPLETED' || campaign.status === 'CANCELLED';
  const key = manageKey('campaign', campaignId, 'tasks');
  const query = useManaged<Task[]>(key, `/campaigns/${campaignId}/tasks`);
  const [form, setForm] = useState(blank);
  const dueAt = parseLocalDateTime(form.dueAt);
  const add = useAction(() => request<unknown>(`/campaigns/${campaignId}/tasks`, { method: 'POST', body: { code: form.code.trim().toUpperCase(), title: form.title.trim(), priority: form.priority, requiresEvidence: form.requiresEvidence, ...(form.instructions.trim() ? { instructions: form.instructions.trim() } : {}), ...(dueAt ? { dueAt } : {}) } }), [key]);
  const ready = /^[A-Za-z0-9_-]{2,60}$/.test(form.code.trim()) && !!form.title.trim() && (!form.dueAt.trim() || !!dueAt);
  return <>
    {!closed && <Expand title="Thêm công việc">
      <Field label="Mã công việc" hint="HC-001" autoCapitalize="characters" maxLength={60} value={form.code} onChangeText={(code) => setForm({ ...form, code })} />
      <Field label="Tên công việc" maxLength={180} value={form.title} onChangeText={(title) => setForm({ ...form, title })} />
      <Field label="Hướng dẫn" multiline maxLength={5000} value={form.instructions} onChangeText={(instructions) => setForm({ ...form, instructions })} />
      <Field label="Hạn hoàn thành (không bắt buộc)" hint="31/12/2026 17:00" value={form.dueAt} onChangeText={(value) => setForm({ ...form, dueAt: value })} />
      <Chips label="Mức ưu tiên" options={priorities} value={form.priority} onChange={(priority) => setForm({ ...form, priority })} />
      <Check label="Cần ảnh minh chứng khi nộp" value={form.requiresEvidence} onChange={(requiresEvidence) => setForm({ ...form, requiresEvidence })} />
      <Failure error={form.dueAt.trim() && !dueAt ? 'Hạn cần theo dạng 31/12/2026 17:00.' : add.error} />
      <Action title={add.isPending ? 'Đang lưu…' : 'Thêm công việc'} icon="add" disabled={!ready || add.isPending} onPress={() => add.mutate(undefined, { onSuccess: () => setForm(blank) })} />
    </Expand>}
    <QueryView query={query}>{(items) => {
      const active = items.filter((item) => item.isActive);
      return active.length ? <>{active.map((item) => <TaskCard key={item.id} task={item} campaign={campaign} />)}</> : <EmptyState icon="clipboard-outline" title="Chưa có công việc" copy="Thêm công việc rồi giao cho tình nguyện viên đã xác nhận tham gia." />;
    }}</QueryView>
  </>;
}

function TaskCard({ task, campaign }: { task: Task; campaign: ManagedCampaign }) {
  const [open, setOpen] = useState(false);
  return <Row title={`${task.code} · ${task.title}`} lines={[priorities.find(([key]) => key === task.priority)?.[1], task.dueAt ? `Hạn ${formatDateTime(task.dueAt)}` : null, task.requiresEvidence ? 'Cần ảnh minh chứng' : null, task.instructions]}>
    <Action muted title={open ? 'Thu gọn' : 'Phân công và nghiệm thu'} icon="people-outline" onPress={() => setOpen(!open)} />
    {open && <Assignments task={task} campaign={campaign} />}
  </Row>;
}

function Assignments({ task, campaign }: { task: Task; campaign: ManagedCampaign }) {
  const campaignId = campaign.id;
  const active = campaign.status === 'PUBLISHED' || campaign.status === 'ONGOING';
  const base = `/campaigns/${campaignId}/tasks/${task.id}/assignments`;
  const key = manageKey('campaign', campaignId, 'tasks', task.id);
  const query = useManaged<Assignment[]>(key, base);
  const people = useManaged<Application[]>(manageKey('campaign', campaignId, 'applications'), `/campaigns/${campaignId}/applications`);
  const [picked, setPicked] = useState<string | null>(null);
  const [form, setForm] = useState({ start: '', end: '', workLocation: '', assignmentNote: '' });
  const start = parseLocalDateTime(form.start);
  const end = parseLocalDateTime(form.end);
  const badTime = !!(form.start.trim() || form.end.trim()) && !(start && end && start < end);
  const assign = useAction(() => request<unknown>(base, { method: 'POST', body: { campaignApplicationId: picked, ...(start && end ? { scheduledStartAt: start, scheduledEndAt: end } : {}), ...(form.workLocation.trim() ? { workLocation: form.workLocation.trim() } : {}), ...(form.assignmentNote.trim() ? { assignmentNote: form.assignmentNote.trim() } : {}) } }), [key]);
  const taken = new Set(query.data?.map((item) => item.campaignApplicationId));
  const free = people.data?.filter((item) => item.status === 'CONFIRMED' && !taken.has(item.id) && (!task.positionId || item.positionId === task.positionId)) ?? [];
  return <>
    <Failure error={query.error ?? people.error} />
    {query.data?.map((item) => <AssignmentCard key={item.id} item={item} base={base} refresh={key} campaignStatus={campaign.status} />)}
    {!active ? (campaign.status === 'DRAFT' || campaign.status === 'PENDING_REVIEW') && <Copy>Bạn giao việc được sau khi chiến dịch lên NOI.</Copy> : free.length ? <Expand title="Giao cho tình nguyện viên" icon="person-add-outline">
      <Chips label="Tình nguyện viên" options={free.map((item) => [item.id, item.applicantName] as const)} value={picked} onChange={setPicked} />
      <Field label="Bắt đầu ca (không bắt buộc)" hint="31/12/2026 08:00" value={form.start} onChangeText={(value) => setForm({ ...form, start: value })} />
      <Field label="Kết thúc ca" hint="31/12/2026 11:00" value={form.end} onChangeText={(value) => setForm({ ...form, end: value })} />
      <Field label="Khu vực làm việc" hint="Cổng A" maxLength={255} value={form.workLocation} onChangeText={(workLocation) => setForm({ ...form, workLocation })} />
      <Field label="Ghi chú riêng" multiline maxLength={2000} value={form.assignmentNote} onChangeText={(assignmentNote) => setForm({ ...form, assignmentNote })} />
      <Failure error={badTime ? 'Nhập cả giờ bắt đầu và kết thúc theo dạng 31/12/2026 08:00.' : assign.error} />
      <Action title={assign.isPending ? 'Đang giao…' : 'Giao việc'} icon="send-outline" disabled={!picked || badTime || assign.isPending} onPress={() => assign.mutate(undefined, { onSuccess: () => setPicked(null) })} />
    </Expand> : people.data ? <Copy>Không còn tình nguyện viên đã xác nhận nào chưa được giao việc này.</Copy> : null}
  </>;
}

function AssignmentCard({ item, base, refresh, campaignStatus }: { item: Assignment; base: string; refresh: readonly unknown[]; campaignStatus: ManagedCampaign['status'] }) {
  const [note, setNote] = useState('');
  const review = useAction((action: 'APPROVE' | 'REWORK') => request<unknown>(`${base}/${item.id}/review`, { method: 'POST', body: { action, ...(note.trim() ? { reviewNote: note.trim() } : {}) } }), [refresh]);
  const waiting = item.status === 'PENDING_REVIEW';
  const evidence = useManaged<Evidence[]>([...refresh, item.id, 'evidence'], `/task-assignments/${item.id}/evidence`, { enabled: waiting || item.status === 'COMPLETED' });
  return <Row title={item.applicantName} status={assignmentLabels[item.status]} lines={[item.scheduledStartAt ? formatRange(item.scheduledStartAt, item.scheduledEndAt) : null, item.workLocation, item.submissionNote ? `Báo cáo: ${item.submissionNote}` : null, item.reviewNote ? `Nhận xét: ${item.reviewNote}` : null]}>
    {evidence.data?.map((file) => <PrivateImage key={file.id} path={`/task-evidence/${file.id}/file`} label={`Ảnh minh chứng của ${item.applicantName}`} />)}
    {waiting && campaignStatus !== 'CANCELLED' && <>
      <Field label="Nhận xét" multiline maxLength={3000} value={note} onChangeText={setNote} />
      <Failure error={review.error} />
      <Action title="Đạt yêu cầu" icon="checkmark" disabled={review.isPending} onPress={() => review.mutate('APPROVE')} />
      {campaignStatus !== 'COMPLETED' && <Action muted title="Yêu cầu làm lại" icon="refresh-outline" disabled={review.isPending || !note.trim()} onPress={() => review.mutate('REWORK')} />}
    </>}
  </Row>;
}
