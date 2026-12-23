import { ShortList } from '../../components/ShortList';
import { useState } from 'react';
import * as ImagePicker from 'expo-image-picker';
import { View } from 'react-native';
import { CampaignImage } from '../../components/CampaignImage';
import { request } from '../../lib/api';
import { uploadImage } from '../../lib/api/upload';
import type { Milestone, Post } from '../../lib/api/types';
import { confirmAction } from '../../lib/confirm';
import { formatDateTime, formatMoney, formatRange, parseLocalDateTime, toLocalInput } from '../../lib/format';
import { keys, useAction, usePosts } from '../../lib/queries';
import { Action, ActionRow, Copy, Heading } from '../account/AccountScreenShared';
import { parseAmount } from './model';
import { manageKey, useManaged, type ManagedCampaign } from './queries';
import { Chips, Expand, Failure, Field, Row } from './ui';

export function UpdatesTab({ campaign }: { campaign: ManagedCampaign }) {
  return <><Milestones campaign={campaign} />{['PUBLISHED', 'ONGOING', 'COMPLETED'].includes(campaign.status) ? <Posts campaign={campaign} /> : <Copy>Bạn đăng tin và báo cáo chi tiêu được sau khi chiến dịch lên NOI.</Copy>}</>;
}

function Milestones({ campaign }: { campaign: ManagedCampaign }) {
  const key = manageKey('campaign', campaign.id, 'milestones');
  const refresh = [key, keys.campaign(campaign.id)];
  const base = `/campaigns/${campaign.id}/milestones`;
  const query = useManaged<Milestone[]>(key, base);
  const closed = campaign.status === 'COMPLETED' || campaign.status === 'CANCELLED';
  return <>
    <Heading>Lịch trình</Heading>
    <Failure error={query.error} />
    <ShortList items={query.data ?? []}>{(item) => <MilestoneRow key={item.id} item={item} path={`${base}/${item.id}`} refresh={refresh} editable={!closed} />}</ShortList>
    {!closed && <Expand title="Thêm mốc lịch trình"><MilestoneForm path={base} refresh={refresh} /></Expand>}
  </>;
}

function MilestoneRow({ item, path, refresh, editable }: { item: Milestone; path: string; refresh: (readonly unknown[])[]; editable: boolean }) {
  const [editing, setEditing] = useState(false);
  const remove = useAction(() => request<unknown>(path, { method: 'DELETE' }), refresh);
  return <Row title={item.title} lines={[formatRange(item.startAt, item.endAt), item.locationName, item.description]}>
    {editable && <>
      {editing && <MilestoneForm path={path} refresh={refresh} item={item} onSaved={() => setEditing(false)} />}
      <Failure error={remove.error} />
      <ActionRow><Action muted title={editing ? 'Đóng' : 'Sửa mốc'} icon={editing ? 'close' : 'create-outline'} onPress={() => setEditing(!editing)} />
      {!editing && <Action muted title="Xóa mốc" icon="trash-outline" disabled={remove.isPending} onPress={() => confirmAction({ title: 'Xóa mốc này?', message: item.title, action: 'Xóa', onConfirm: () => remove.mutate(undefined) })} />}</ActionRow>
    </>}
  </Row>;
}

function MilestoneForm({ path, refresh, item, onSaved }: { path: string; refresh: (readonly unknown[])[]; item?: Milestone; onSaved?: () => void }) {
  const blank = { title: item?.title ?? '', description: item?.description ?? '', locationName: item?.locationName ?? '', startAt: toLocalInput(item?.startAt), endAt: toLocalInput(item?.endAt) };
  const [form, setForm] = useState(blank);
  const startAt = parseLocalDateTime(form.startAt);
  const endAt = parseLocalDateTime(form.endAt);
  const badTime = (!!form.startAt.trim() && !startAt) || (!!form.endAt.trim() && !(endAt && startAt && endAt > startAt));
  const save = useAction(() => request<unknown>(path, { method: item ? 'PUT' : 'POST', body: { title: form.title.trim(), startAt, ...(endAt ? { endAt } : {}), ...(form.description.trim() ? { description: form.description.trim() } : {}), ...(form.locationName.trim() ? { locationName: form.locationName.trim() } : {}) } }), refresh);
  return <>
    <Field label="Tên mốc" hint="Tập trung và chia nhóm" maxLength={180} value={form.title} onChangeText={(title) => setForm({ ...form, title })} />
    <Field label="Bắt đầu" hint="31/12/2026 08:00" value={form.startAt} onChangeText={(value) => setForm({ ...form, startAt: value })} />
    <Field label="Kết thúc (không bắt buộc)" hint="31/12/2026 09:00" value={form.endAt} onChangeText={(value) => setForm({ ...form, endAt: value })} />
    <Field label="Địa điểm" maxLength={255} value={form.locationName} onChangeText={(locationName) => setForm({ ...form, locationName })} />
    <Field label="Nội dung" multiline maxLength={2000} value={form.description} onChangeText={(description) => setForm({ ...form, description })} />
    <Failure error={badTime ? 'Giờ cần theo dạng 31/12/2026 08:00 và kết thúc sau bắt đầu.' : save.error} />
    <Action title={save.isPending ? 'Đang lưu…' : item ? 'Lưu thay đổi' : 'Thêm mốc'} icon={item ? 'save-outline' : 'add'} disabled={form.title.trim().length < 2 || !startAt || badTime || save.isPending} onPress={() => save.mutate(undefined, { onSuccess: () => { if (item) onSaved?.(); else setForm(blank); } })} />
  </>;
}

const emptyPost = { type: 'UPDATE' as Post['type'], title: '', body: '', amount: '', images: [] as string[] };
function Posts({ campaign }: { campaign: ManagedCampaign }) {
  const query = usePosts(campaign.id);
  const refresh = [keys.campaign(campaign.id), ['public', 'stats']];
  const base = `/campaigns/${campaign.id}/posts`;
  const [form, setForm] = useState(emptyPost);
  const report = form.type === 'EXPENSE_REPORT';
  const amount = parseAmount(form.amount);
  const pick = useAction(async () => {
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: false, quality: 0.6, exif: false });
    if (result.canceled || !result.assets[0]) return;
    const url = await uploadImage(result.assets[0].uri);
    setForm((value) => ({ ...value, images: [...value.images, url] }));
  }, []);
  const add = useAction(() => request<unknown>(base, { method: 'POST', body: { type: form.type, title: form.title.trim(), ...(form.body.trim() ? { body: form.body.trim() } : {}), ...(report ? { amountVnd: amount, receiptUrls: form.images } : { imageUrls: form.images }) } }), refresh);
  const remove = useAction((id: string) => request<unknown>(`${base}/${id}`, { method: 'DELETE' }), refresh);
  const ready = form.title.trim().length >= 2 && (!report || (amount >= 1 && form.images.length > 0));
  return <>
    <Heading>Tin và báo cáo chi tiêu</Heading>
    <Expand title="Đăng tin mới" icon="create-outline">
      <Chips label="Loại tin" options={[['UPDATE', 'Cập nhật hoạt động'], ['EXPENSE_REPORT', 'Báo cáo chi tiêu']] as const} value={form.type} onChange={(type) => setForm({ ...form, type })} />
      <Field label="Tiêu đề" maxLength={180} value={form.title} onChangeText={(title) => setForm({ ...form, title })} />
      {report && <Field label="Số tiền đã chi (đồng)" hint="2.500.000" keyboardType="number-pad" maxLength={16} value={form.amount} onChangeText={(value) => setForm({ ...form, amount: value })} />}
      <Field label="Nội dung" multiline maxLength={10000} value={form.body} onChangeText={(body) => setForm({ ...form, body })} />
      {form.images.length > 0 && <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{form.images.map((url) => <CampaignImage key={url} value={url} label={report ? 'Ảnh chứng từ' : 'Ảnh hoạt động'} style={{ width: 84, height: 84, borderRadius: 12 }} />)}</View>}
      <Action muted title={pick.isPending ? 'Đang tải ảnh…' : report ? 'Thêm ảnh chứng từ' : 'Thêm ảnh'} icon="image-outline" disabled={pick.isPending || form.images.length >= 12} onPress={() => pick.mutate(undefined)} />
      {report && <Copy>Báo cáo chi tiêu cần ít nhất một ảnh chứng từ và không gỡ được sau khi đăng.</Copy>}
      <Failure error={pick.error ?? add.error} />
      <Action title={add.isPending ? 'Đang đăng…' : 'Đăng tin'} icon="send-outline" disabled={!ready || add.isPending || pick.isPending} onPress={() => add.mutate(undefined, { onSuccess: () => setForm(emptyPost) })} />
    </Expand>
    <Failure error={query.error ?? remove.error} />
    <ShortList items={query.data ?? []}>{(item) => <Row key={item.id} title={item.title} lines={[formatDateTime(item.createdAt), item.type === 'EXPENSE_REPORT' && item.amountVnd ? `Đã chi ${formatMoney(item.amountVnd)}` : null, item.body]}>{item.type !== 'EXPENSE_REPORT' && <Action muted title="Gỡ tin" icon="trash-outline" disabled={remove.isPending} onPress={() => confirmAction({ title: 'Gỡ tin này?', message: item.title, action: 'Gỡ tin', onConfirm: () => remove.mutate(item.id) })} />}</Row>}</ShortList>
  </>;
}
