import { ShortList } from '../../components/ShortList';
import { useState } from 'react';
import * as Location from 'expo-location';
import { EmptyState, LoadingState, QueryView } from '../../components/AsyncStates';
import { PrivateImage } from '../../components/PrivateImage';
import { request } from '../../lib/api';
import { ApiError } from '../../lib/api/client';
import type { AttendanceSettings } from '../../lib/api/types';
import { confirmAction } from '../../lib/confirm';
import { formatTime, toLocalInput } from '../../lib/format';
import { useAction } from '../../lib/queries';
import { Action, Copy } from '../account/AccountScreenShared';
import { attendanceBody, type AttendanceForm } from './model';
import { manageKey, useManaged, type AttendanceRow, type ManagedCampaign } from './queries';
import { Check, Expand, Failure, Field, Row, Success } from './ui';

const labels = {
  NOT_CHECKED_IN: { label: 'Chưa check-in', tone: 'info' }, CHECKED_IN: { label: 'Đã check-in', tone: 'warning' },
  CHECKED_OUT: { label: 'Đã check-out', tone: 'success' }, ABSENT: { label: 'Vắng mặt', tone: 'error' },
} as const;
const shift = (value: string | null, minutes: number) => (value ? toLocalInput(new Date(Date.parse(value) + minutes * 60_000).toISOString()) : '');

export function AttendanceTab({ campaign }: { campaign: ManagedCampaign }) {
  const key = manageKey('campaign', campaign.id, 'attendance');
  const settings = useManaged<AttendanceSettings>([...key, 'settings'], `/campaigns/${campaign.id}/attendance/settings`, { raw: true });
  const rows = useManaged<AttendanceRow[]>(key, `/campaigns/${campaign.id}/attendance`, { raw: true });
  const missing = settings.error instanceof ApiError && settings.error.code === 'ATTENDANCE_SETTINGS_NOT_CONFIGURED';
  const closed = campaign.status === 'COMPLETED' || campaign.status === 'CANCELLED';
  const [now] = useState(Date.now);
  // Backend chỉ cho đánh dấu vắng sau khi hết giờ check-in.
  const canMark = !!settings.data && Math.max(now, rows.dataUpdatedAt) > Date.parse(settings.data.checkInClosesAt);
  const absent = useAction((applicationId: string) => request<unknown>(`/campaigns/${campaign.id}/attendance/applications/${applicationId}/absent`, { method: 'POST' }), [key]);
  return <>
    {closed ? null : settings.data || missing ? <SettingsForm campaign={campaign} current={settings.data ?? null} refresh={key} /> : settings.error ? <Failure error={settings.error} /> : <LoadingState />}
    <Failure error={absent.error} />
    <QueryView query={rows}>{(items) => items.length ? <><ShortList items={items} initial={6}>{(item) => <Person key={item.applicationId} item={item} campaignId={campaign.id} canMark={canMark} markAbsent={() => confirmAction({ title: `Đánh dấu ${item.applicantName} vắng mặt?`, action: 'Đánh dấu vắng', onConfirm: () => absent.mutate(item.applicationId) })} busy={absent.isPending} />}</ShortList></> : <EmptyState icon="people-outline" title="Chưa có tình nguyện viên" copy="Danh sách hiện ra khi có người xác nhận tham gia." />}</QueryView>
  </>;
}

function Person({ item, campaignId, canMark, markAbsent, busy }: { item: AttendanceRow; campaignId: string; canMark: boolean; markAbsent: () => void; busy: boolean }) {
  const [photos, setPhotos] = useState(false);
  const path = `/campaigns/${campaignId}/attendance/${item.attendanceId}/photos`;
  return <Row title={item.applicantName} status={labels[item.attendanceStatus]} lines={[item.positionName, item.checkInAt ? `Vào ${formatTime(item.checkInAt)}${item.checkOutAt ? ` · Ra ${formatTime(item.checkOutAt)}` : ''}` : null, item.checkInDistanceMeters !== null ? `Cách điểm tập trung ${Math.round(item.checkInDistanceMeters)} m` : null]}>
    {(item.hasCheckInPhoto || item.hasCheckOutPhoto) && <Action muted title={photos ? 'Ẩn ảnh' : 'Xem ảnh điểm danh'} icon="image-outline" onPress={() => setPhotos(!photos)} />}
    {photos && item.hasCheckInPhoto && <PrivateImage path={`${path}/check-in`} label={`Ảnh check-in của ${item.applicantName}`} />}
    {photos && item.hasCheckOutPhoto && <PrivateImage path={`${path}/check-out`} label={`Ảnh check-out của ${item.applicantName}`} />}
    {canMark && item.attendanceStatus === 'NOT_CHECKED_IN' && item.applicationStatus === 'CONFIRMED' && <Action muted title="Đánh dấu vắng" icon="person-remove-outline" disabled={busy} onPress={markAbsent} />}
  </Row>;
}

function SettingsForm({ campaign, current, refresh }: { campaign: ManagedCampaign; current: AttendanceSettings | null; refresh: readonly unknown[] }) {
  const [form, setForm] = useState<AttendanceForm>(() => ({
    latitude: current ? String(current.latitude) : '', longitude: current ? String(current.longitude) : '', radiusMeters: String(current?.radiusMeters ?? 150), requiresPhoto: current?.requiresPhoto ?? true,
    checkInOpensAt: current ? toLocalInput(current.checkInOpensAt) : shift(campaign.startAt, -30), checkInClosesAt: current ? toLocalInput(current.checkInClosesAt) : shift(campaign.startAt, 60), checkOutClosesAt: current ? toLocalInput(current.checkOutClosesAt) : shift(campaign.endAt, 60),
  }));
  const result = attendanceBody(form);
  const locate = useAction(async () => {
    if ((await Location.requestForegroundPermissionsAsync()).status !== 'granted') throw new ApiError(0, 'LOCATION_DENIED', 'Hãy cấp quyền vị trí cho NOI trong cài đặt, hoặc nhập tọa độ.');
    const { coords } = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
    setForm((value) => ({ ...value, latitude: coords.latitude.toFixed(6), longitude: coords.longitude.toFixed(6) }));
  }, []);
  const save = useAction((body: Record<string, unknown>) => request<unknown>(`/campaigns/${campaign.id}/attendance/settings`, { method: 'PUT', body }), [refresh]);
  return <Expand title={current ? 'Cài đặt điểm danh' : 'Thiết lập điểm danh'} icon="location-outline" initial={!current}>
    <Copy>Tình nguyện viên check-in được khi đứng trong bán kính quanh điểm tập trung.</Copy>
    <Action muted title={locate.isPending ? 'Đang lấy vị trí…' : 'Dùng vị trí hiện tại của tôi'} icon="locate-outline" disabled={locate.isPending} onPress={() => locate.mutate(undefined)} />
    <Failure error={locate.error} />
    <Field label="Vĩ độ" hint="10.776900" value={form.latitude} onChangeText={(latitude) => setForm({ ...form, latitude })} />
    <Field label="Kinh độ" hint="106.700900" value={form.longitude} onChangeText={(longitude) => setForm({ ...form, longitude })} />
    <Field label="Bán kính (mét)" keyboardType="number-pad" maxLength={4} value={form.radiusMeters} onChangeText={(radiusMeters) => setForm({ ...form, radiusMeters })} />
    <Field label="Mở check-in" hint="31/12/2026 07:30" value={form.checkInOpensAt} onChangeText={(checkInOpensAt) => setForm({ ...form, checkInOpensAt })} />
    <Field label="Đóng check-in" hint="31/12/2026 09:00" value={form.checkInClosesAt} onChangeText={(checkInClosesAt) => setForm({ ...form, checkInClosesAt })} />
    <Field label="Đóng check-out" hint="31/12/2026 18:00" value={form.checkOutClosesAt} onChangeText={(checkOutClosesAt) => setForm({ ...form, checkOutClosesAt })} />
    <Check label="Yêu cầu chụp ảnh khi điểm danh" value={form.requiresPhoto} onChange={(requiresPhoto) => setForm({ ...form, requiresPhoto })} />
    <Failure error={'error' in result ? result.error : save.error} />{save.isSuccess && <Success>Đã lưu cài đặt điểm danh.</Success>}
    <Action title={save.isPending ? 'Đang lưu…' : 'Lưu cài đặt'} icon="save-outline" disabled={'error' in result || save.isPending} onPress={() => { if ('body' in result) save.mutate(result.body); }} />
  </Expand>;
}
