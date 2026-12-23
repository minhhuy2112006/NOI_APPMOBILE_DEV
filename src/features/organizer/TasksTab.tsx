import { ShortList } from '../../components/ShortList';
import { useState } from 'react';
import * as DocumentPicker from 'expo-document-picker';
import { Linking } from 'react-native';
import { EmptyState, QueryView } from '../../components/AsyncStates';
import { PrivateImage } from '../../components/PrivateImage';
import { API_URL, request } from '../../lib/api';
import { fileForm } from '../../lib/api/upload';
import { confirmAction } from '../../lib/confirm';
import { formatDateTime, formatRange, parseLocalDateTime, toLocalInput } from '../../lib/format';
import { useAction } from '../../lib/queries';
import { Action, ActionRow, Copy } from '../account/AccountScreenShared';
import { assignmentLabels } from './model';
import { manageKey, useManaged, type Application, type Assignment, type Evidence, type ImportResult, type ManagedCampaign, type ManagedPosition, type Task } from './queries';
import { Check, Chips, Expand, Failure, Field, Row, Success } from './ui';

const priorities = [['LOW', 'Thấp'], ['NORMAL', 'Bình thường'], ['HIGH', 'Cao'], ['URGENT', 'Gấp']] as const;
type Priority = (typeof priorities)[number][0];
const ANY = 'ANY';

export function TasksTab({ campaign }: { campaign: ManagedCampaign }) {
  const closed = campaign.status === 'COMPLETED' || campaign.status === 'CANCELLED';
  const assigning = campaign.status === 'PUBLISHED' || campaign.status === 'ONGOING';
  const base = `/campaigns/${campaign.id}/tasks`;
  const key = manageKey('campaign', campaign.id, 'tasks');
  const query = useManaged<Task[]>(key, base);
  return <>
    {!closed && <Expand title="Thêm công việc"><TaskForm campaignId={campaign.id} path={base} refresh={key} /></Expand>}
    {assigning && <ImportTasks campaignId={campaign.id} refresh={key} />}
    <QueryView query={query}>{(items) => {
      const active = items.filter((item) => item.isActive);
      return active.length ? <><ShortList items={active}>{(item) => <TaskCard key={item.id} task={item} campaign={campaign} path={`${base}/${item.id}`} refresh={key} editable={!closed} />}</ShortList></> : <EmptyState icon="clipboard-outline" title="Chưa có công việc" copy="Thêm công việc rồi giao cho tình nguyện viên đã xác nhận tham gia." />;
    }}</QueryView>
  </>;
}

function TaskForm({ campaignId, path, refresh, item, onSaved }: { campaignId: string; path: string; refresh: readonly unknown[]; item?: Task; onSaved?: () => void }) {
  const blank = { code: item?.code ?? '', title: item?.title ?? '', instructions: item?.instructions ?? '', dueAt: toLocalInput(item?.dueAt), priority: (item?.priority ?? 'NORMAL') as Priority, requiresEvidence: item?.requiresEvidence ?? true, positionId: item?.positionId ?? ANY };
  const [form, setForm] = useState(blank);
  const positions = useManaged<ManagedPosition[]>(manageKey('campaign', campaignId, 'positions'), `/campaigns/${campaignId}/positions`);
  const dueAt = parseLocalDateTime(form.dueAt);
  const instructions = form.instructions.trim();
  const save = useAction(() => request<unknown>(path, { method: item ? 'PATCH' : 'POST', body: {
    code: form.code.trim().toUpperCase(), title: form.title.trim(), priority: form.priority, requiresEvidence: form.requiresEvidence,
    // Khi sửa, trường để trống gửi null để xóa nội dung cũ.
    ...(instructions || item ? { instructions: instructions || null } : {}), ...(dueAt || item ? { dueAt } : {}), ...(form.positionId !== ANY || item ? { positionId: form.positionId === ANY ? null : form.positionId } : {}),
  } }), [refresh]);
  const ready = /^[A-Za-z0-9_-]{2,60}$/.test(form.code.trim()) && !!form.title.trim() && (!form.dueAt.trim() || !!dueAt);
  const places = positions.data?.filter((position) => position.isActive !== false) ?? [];
  return <>
    <Field label="Mã công việc" hint="HC-001" autoCapitalize="characters" maxLength={60} value={form.code} onChangeText={(code) => setForm({ ...form, code })} />
    <Field label="Tên công việc" maxLength={180} value={form.title} onChangeText={(title) => setForm({ ...form, title })} />
    <Field label="Hướng dẫn" multiline maxLength={5000} value={form.instructions} onChangeText={(value) => setForm({ ...form, instructions: value })} />
    <Field label="Hạn hoàn thành (không bắt buộc)" hint="31/12/2026 17:00" value={form.dueAt} onChangeText={(value) => setForm({ ...form, dueAt: value })} />
    <Chips label="Mức ưu tiên" options={priorities} value={form.priority} onChange={(priority) => setForm({ ...form, priority })} />
    {places.length > 0 && <Chips label="Dành cho vị trí" options={[[ANY, 'Mọi vị trí'], ...places.map((position) => [position.id, position.name] as const)]} value={form.positionId} onChange={(positionId) => setForm({ ...form, positionId })} />}
    <Check label="Cần ảnh minh chứng khi nộp" value={form.requiresEvidence} onChange={(requiresEvidence) => setForm({ ...form, requiresEvidence })} />
    <Failure error={form.dueAt.trim() && !dueAt ? 'Hạn cần theo dạng 31/12/2026 17:00.' : save.error} />
    <Action title={save.isPending ? 'Đang lưu…' : item ? 'Lưu thay đổi' : 'Thêm công việc'} icon={item ? 'save-outline' : 'add'} disabled={!ready || save.isPending} onPress={() => save.mutate(undefined, { onSuccess: () => { if (item) onSaved?.(); else setForm(blank); } })} />
  </>;
}

const XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

/** Giao việc hàng loạt: kiểm tra tệp trước, chỉ ghi những dòng hợp lệ khi người dùng đồng ý. */
function ImportTasks({ campaignId, refresh }: { campaignId: string; refresh: readonly unknown[] }) {
  const [file, setFile] = useState<{ uri: string; name: string } | null>(null);
  const send = async (target: { uri: string; name: string }, preview: boolean) => request<ImportResult>(`/campaigns/${campaignId}/task-assignments/import`, { method: 'POST', query: preview ? { preview: true } : undefined, form: await fileForm(target.uri, {}, target.name), timeoutMs: 60_000 });
  const check = useAction((target: { uri: string; name: string }) => send(target, true), []);
  const save = useAction(async () => (file ? send(file, false) : null), [refresh]);
  // Trình duyệt không báo khi người dùng đóng hộp chọn tệp, nên chỉ tính là đang kiểm tra khi đã có tệp.
  const pick = async () => {
    const picked = await DocumentPicker.getDocumentAsync({ type: XLSX, base64: false });
    if (picked.canceled) return;
    const { uri, name } = picked.assets[0];
    save.reset();
    setFile({ uri, name });
    check.mutate({ uri, name });
  };
  const report = save.data ?? check.data;
  const failed = report?.results.filter((row) => row.status === 'FAILED') ?? [];
  return <Expand title="Giao việc bằng Excel" icon="document-attach-outline">
    <Copy>Mỗi dòng giao một công việc cho một tình nguyện viên đã xác nhận. NOI kiểm tra tệp trước, bạn xem lại rồi mới giao.</Copy>
    <Action muted title="Tải tệp mẫu" icon="download-outline" onPress={() => void Linking.openURL(`${API_URL}/public/templates/task-assignments.xlsx`)} />
    <Action muted={!!check.data && !save.data} title={check.isPending ? 'Đang kiểm tra…' : 'Chọn tệp Excel'} icon="folder-open-outline" disabled={check.isPending || save.isPending} onPress={() => void pick()} />
    <Failure error={check.error ?? save.error} />
    {report && !check.isPending && <>
      {file && <Copy>{file.name}</Copy>}
      {save.data ? <Success>{`Đã giao ${save.data.successCount} công việc.`}</Success> : <Copy>{`${report.readyCount} trong ${report.totalRows} dòng sẵn sàng để giao.`}</Copy>}
      {failed.map((row) => <Failure key={row.row} error={`Dòng ${row.row}${row.taskCode ? ` (${row.taskCode})` : ''}: ${row.message ?? 'Chưa hợp lệ.'}`} />)}
      {!save.data && report.readyCount > 0 && <Action title={save.isPending ? 'Đang giao…' : `Giao ${report.readyCount} công việc`} icon="send-outline" disabled={save.isPending} onPress={() => save.mutate(undefined)} />}
    </>}
  </Expand>;
}

function TaskCard({ task, campaign, path, refresh, editable }: { task: Task; campaign: ManagedCampaign; path: string; refresh: readonly unknown[]; editable: boolean }) {
  const [open, setOpen] = useState<'edit' | 'people' | null>(null);
  const remove = useAction(() => request<unknown>(path, { method: 'DELETE' }), [refresh]);
  const toggle = (panel: 'edit' | 'people') => setOpen(open === panel ? null : panel);
  return <Row title={`${task.code} · ${task.title}`} lines={[`Ưu tiên: ${priorities.find(([key]) => key === task.priority)?.[1] ?? 'Bình thường'}`, task.positionName ? `Vị trí: ${task.positionName}` : null, task.dueAt ? `Hạn ${formatDateTime(task.dueAt)}` : null, task.requiresEvidence ? 'Cần ảnh minh chứng' : null, task.instructions]}>
    <ActionRow><Action muted title={open === 'people' ? 'Thu gọn' : 'Giao và nghiệm thu'} icon="people-outline" onPress={() => toggle('people')} />
    {editable && <Action muted title={open === 'edit' ? 'Đóng' : 'Sửa'} icon={open === 'edit' ? 'close' : 'create-outline'} onPress={() => toggle('edit')} />}</ActionRow>
    <Failure error={remove.error} />
    {open === 'people' && <Assignments task={task} campaign={campaign} />}
    {open === 'edit' && <>
      <TaskForm campaignId={campaign.id} path={path} refresh={refresh} item={task} onSaved={() => setOpen(null)} />
      <Action muted title="Xóa công việc" icon="trash-outline" disabled={remove.isPending} onPress={() => confirmAction({ title: 'Xóa công việc này?', message: 'Việc đã giao vẫn được giữ trong lịch sử của tình nguyện viên.', action: 'Xóa', onConfirm: () => remove.mutate(undefined) })} />
    </>}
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
    <ShortList items={query.data ?? []}>{(item) => <AssignmentCard key={item.id} item={item} base={base} refresh={key} campaignStatus={campaign.status} />}</ShortList>
    {!active ? (campaign.status === 'DRAFT' || campaign.status === 'PENDING_REVIEW') && <Copy>Bạn giao việc được sau khi chiến dịch lên NOI.</Copy> : free.length ? <Expand nested title="Giao cho tình nguyện viên" icon="person-add-outline">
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
  return <Row nested title={item.applicantName} status={assignmentLabels[item.status]} lines={[item.scheduledStartAt ? formatRange(item.scheduledStartAt, item.scheduledEndAt) : null, item.workLocation, item.submissionNote ? `Báo cáo: ${item.submissionNote}` : null, item.reviewNote ? `Nhận xét: ${item.reviewNote}` : null]}>
    {evidence.data?.map((file) => <PrivateImage key={file.id} path={`/task-evidence/${file.id}/file`} label={`Ảnh minh chứng của ${item.applicantName}`} />)}
    {waiting && campaignStatus !== 'CANCELLED' && <>
      <Field label="Nhận xét (cần có khi yêu cầu làm lại)" multiline maxLength={3000} value={note} onChangeText={setNote} />
      <Failure error={review.error} />
      <ActionRow><Action title="Đạt yêu cầu" icon="checkmark" disabled={review.isPending} onPress={() => review.mutate('APPROVE')} />
      {campaignStatus !== 'COMPLETED' && <Action muted title="Yêu cầu làm lại" icon="refresh-outline" disabled={review.isPending || !note.trim()} onPress={() => review.mutate('REWORK')} />}</ActionRow>
    </>}
  </Row>;
}
