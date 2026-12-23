import { ShortList } from '../../components/ShortList';
import { useEffect, useRef, useState } from 'react';
import { Image, Linking, Modal, Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { Text } from '../../components/Text';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Stack, router, useLocalSearchParams } from 'expo-router';
import { ScreenHeader } from '../../components/ScreenHeader';
import { ActivityPhoto, CaptureSteps, StatusPill } from '../../components/ActivityPresentation';
import { EmptyState, ErrorState, LoadingState, SignedIn } from '../../components/AsyncStates';
import { Button, Card, FilterBar, typography } from '../../components/ui';
import { ApiError, errorMessage } from '../../lib/api/client';
import type { MyAttendance } from '../../lib/api/types';
import { dayKey, formatDateTime, formatDuration, formatRange, formatTime } from '../../lib/format';
import { keys, useAction, useMyApplications, useMyAttendance } from '../../lib/queries';
import Ionicons from '@expo/vector-icons/Ionicons';
import { theme } from '../../theme/tokens';
import { useAssistantContext } from '../assistant/Assistant';
import { sendAttendance } from './api';
import { PermissionError } from './captureFlow';
import { takeEvidence } from './device';
import { attendanceState, blockReason, labels, monthCells, nextKind, servedMinutes, validateCapture, type Capture, type Kind } from './model';

type Filter = 'all' | 'today' | 'upcoming' | 'active' | 'history';
type Pending = { item: MyAttendance; kind: Kind; capture: Capture; distance: number };
const FILTERS: readonly { value: Filter; label: string }[] = [{ value: 'all', label: 'Tất cả' }, { value: 'today', label: 'Hôm nay' }, { value: 'upcoming', label: 'Sắp tới' }, { value: 'active', label: 'Đang tham gia' }, { value: 'history', label: 'Đã hoàn thành' }];

export default function AttendanceScreen() {
  return <LinearGradient colors={theme.gradients.page} style={s.fill}><SafeAreaView style={s.fill}>
    <Stack.Screen options={{ headerShown: false }} />
    <ScreenHeader title="Điểm danh" fallback="/account" />
    <SignedIn copy="Đăng nhập để điểm danh các chiến dịch bạn đã được xác nhận tham gia."><Attendance /></SignedIn>
  </SafeAreaView></LinearGradient>;
}

/** Hoạt động nhiều ngày vẫn được tính cho mọi ngày nằm giữa. */
const onDay = (item: MyAttendance, day: string) => !!item.startAt && dayKey(item.startAt) <= day && dayKey(item.endAt ?? item.startAt) >= day;

function Attendance() {
  const query = useMyAttendance();
  const applications = useMyApplications();
  const { campaignId } = useLocalSearchParams<{ campaignId?: string }>();
  const [now, setNow] = useState(Date.now);
  const [month, setMonth] = useState(() => dayKey(Date.now()).slice(0, 7));
  const [day, setDay] = useState<string | null>(null);
  const [filter, setFilter] = useState<Filter>('all');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [permission, setPermission] = useState(false);
  const [pending, setPending] = useState<Pending | null>(null);
  const [selected, setSelected] = useState<string | null>(campaignId ?? null);
  const [resultId, setResultId] = useState<string | null>(null);
  const lock = useRef(false);
  const send = useAction((input: Pending) => sendAttendance(input.item.campaignId, input.kind, input.capture), [keys.attendance, keys.stats, keys.points, keys.applications]);

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(timer);
  }, []);

  const items = query.data ?? [];
  const result = items.find((item) => item.campaignId === resultId) ?? null;
  const today = dayKey(now);

  // Khóa bằng ref để hai lần chạm liên tiếp không mở camera hoặc gửi hai lần.
  const run = async (work: () => Promise<void>) => {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError('');
    setPermission(false);
    try { await work(); } catch (e) {
      setError(e instanceof ApiError ? errorMessage(e) : e instanceof Error ? e.message : 'Không thể thực hiện. Hãy thử lại.');
      setPermission(e instanceof PermissionError);
    } finally {
      lock.current = false;
      setBusy(false);
    }
  };

  const begin = (item: MyAttendance) => void run(async () => {
    const blocked = blockReason(item, Date.now(), formatDateTime);
    if (blocked || !item.settings) throw Error(blocked ?? 'Chưa thể điểm danh.');
    const capture = await takeEvidence(item.settings.requiresPhoto);
    if (!capture) return;
    setPending({ item, kind: nextKind(item), capture, distance: validateCapture(item.settings, capture, Date.now()) });
  });
  const confirm = (input: Pending) => void run(async () => {
    if (input.item.settings) validateCapture(input.item.settings, input.capture, Date.now());
    await send.mutateAsync(input);
    setPending(null);
    setResultId(input.item.campaignId);
    setNow(Date.now());
  });

  const sections: [string, MyAttendance[]][] = [['Hoạt động hôm nay', []], ['Hoạt động đang tham gia', []], ['Hoạt động sắp tới', []], ['Đã hoàn thành / lịch sử', []]];
  for (const item of items) {
    const done = !!item.attendance?.checkOutAt;
    const active = !!item.attendance?.checkInAt && !done;
    const isToday = onDay(item, today);
    const upcoming = !item.startAt || (Date.parse(item.startAt) > now && !item.attendance);
    if (day && !onDay(item, day)) continue;
    if ((filter === 'today' && !isToday) || (filter === 'upcoming' && !upcoming) || (filter === 'active' && !active) || (filter === 'history' && !done)) continue;
    sections[done ? 3 : active ? 1 : isToday ? 0 : upcoming ? 2 : 3][1].push(item);
  }
  const [year, monthNumber] = month.split('-').map(Number);
  const shiftMonth = (step: number) => {
    const d = new Date(Date.UTC(year, monthNumber - 1 + step, 1));
    setMonth(`${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`);
    setDay(null);
  };
  useAssistantContext('Điểm danh', { filter, hasAttendanceError: !!error, activities: items.slice(0, 30).map((item) => ({ id: item.campaignId, title: item.campaignTitle, status: labels[attendanceState(item, now)], start: item.startAt, end: item.endAt, radiusMeters: item.settings?.radiusMeters ?? null })) });

  if (query.isPending) return <LoadingState />;
  if (query.error && !query.data) return <ErrorState error={query.error} retry={() => void query.refetch()} />;

  return <>
    <ScrollView contentContainerStyle={s.content} refreshControl={<RefreshControl refreshing={query.isRefetching} onRefresh={() => void query.refetch()} />}>
      <Text style={s.body}>Chụp ảnh tại hoạt động và bật vị trí để check-in, check-out. Kết quả được gửi thẳng đến ban tổ chức.</Text>
      {!pending && error ? <Text accessibilityRole="alert" style={s.error}>{error}</Text> : null}
      {permission && <><Text style={s.body}>Bạn có thể cấp quyền trong Cài đặt rồi thử lại.</Text><Button title="Mở cài đặt quyền" onPress={() => void Linking.openSettings().catch(() => setError('Không mở được Cài đặt. Vui lòng mở thủ công.'))} /></>}
      <Card>
        <View style={s.row}><Pressable accessibilityRole="button" accessibilityLabel="Tháng trước" onPress={() => shiftMonth(-1)} style={s.monthArrow}><Ionicons name="chevron-back" size={20} color={theme.colors.primary} /></Pressable><Text style={s.title}>Tháng {monthNumber}, {year}</Text><Pressable accessibilityRole="button" accessibilityLabel="Tháng sau" onPress={() => shiftMonth(1)} style={s.monthArrow}><Ionicons name="chevron-forward" size={20} color={theme.colors.primary} /></Pressable></View>
        <View style={s.calendar}>
          {['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'].map((d) => <Text key={d} style={s.weekday}>{d}</Text>)}
          {monthCells(year, monthNumber - 1).map((d, index) => {
            const busyDay = !!d && items.some((item) => onDay(item, d));
            const chosen = !!d && day === d;
            return <Pressable key={d ?? `blank-${index}`} disabled={!d} accessibilityRole="button" accessibilityLabel={d ? `${d}${d === today ? ', hôm nay' : ''}${busyDay ? ', có hoạt động' : ''}` : undefined} accessibilityState={{ selected: chosen }} onPress={() => setDay(chosen ? null : d)} style={[s.cell, d === today && s.todayCell, chosen && s.selected]}><Text style={[s.calendarDay, d === today && s.calendarToday, chosen && { color: '#FFFFFF' }]}>{d ? Number(d.slice(-2)) : ''}</Text>{busyDay ? <View style={[s.dot, chosen && { backgroundColor: '#FFFFFF' }]} /> : null}</Pressable>;
          })}
        </View>
        {day ? <Button secondary title={`Bỏ lọc ngày ${day.split('-').reverse().join('/')}`} onPress={() => setDay(null)} /> : null}
      </Card>
      <FilterBar bleed={16} value={filter} onChange={setFilter} options={FILTERS} />
      {sections.every(([, list]) => !list.length) && <EmptyState icon="calendar-outline" title="Chưa có hoạt động phù hợp" copy="Chỉ đăng ký đã được xác nhận tham gia mới xuất hiện ở đây." action={items.length ? undefined : <Button title="Tìm chiến dịch" onPress={() => router.replace('/')} />} />}
      {sections.map(([heading, list]) => list.length ? <View key={heading} style={s.section}>
        <Text style={typography.heading}>{heading}</Text>
        <ShortList items={list} initial={3}>{(item) => {
          const state = attendanceState(item, now);
          const record = item.attendance;
          const blocked = blockReason(item, now, formatDateTime);
          const application = applications.data?.find((entry) => entry.id === item.applicationId);
          const open = selected === item.campaignId;
          return <Card key={item.applicationId}>
            <View style={{ flexDirection: 'row', gap: 12 }}><ActivityPhoto value={application?.campaignCoverImageUrl} category={application?.campaignCategory} compact /><View style={{ flex: 1, gap: 6 }}><Text style={s.title}>{item.campaignTitle}</Text><Text style={s.body}>Vị trí: {item.positionName}</Text></View></View>
            <Text style={s.body}>{formatRange(item.startAt, item.endAt)}</Text>
            <Text style={s.body}>{item.locationName ?? 'Địa điểm sẽ cập nhật'}</Text>
            <StatusPill label={labels[state]} tone={state === 'DONE' ? 'success' : state === 'ABSENT' ? 'error' : record ? 'info' : 'warning'} />
            {record?.checkInAt && <View style={s.attendanceTrack}>
              <View style={s.attendanceStep}><Ionicons name="checkmark-circle" size={18} color={theme.colors.success} /><Text style={s.stepLabel}>Check-in</Text><Text style={s.stepLabel}>{formatTime(record.checkInAt)}</Text></View>
              <View style={s.stepLine} /><View style={s.attendanceStep}><Ionicons name="ellipse" size={18} color={record.checkOutAt ? theme.colors.success : theme.colors.primary} /><Text style={s.stepLabel}>{record.checkOutAt ? 'Tham gia' : 'Đang tham gia'}</Text></View><View style={s.stepLine} />
              <View style={s.attendanceStep}><Ionicons name={record.checkOutAt ? 'checkmark-circle' : 'ellipse-outline'} size={18} color={record.checkOutAt ? theme.colors.success : theme.colors.subtle} /><Text style={s.stepLabel}>Check-out</Text>{record.checkOutAt && <Text style={s.stepLabel}>{formatTime(record.checkOutAt)}</Text>}</View>
            </View>}
            {state === 'DONE' && <Text style={s.success}>Tổng thời gian: {formatDuration(servedMinutes(item))}</Text>}
            {!blocked ? <><Button title={`${item.settings?.requiresPhoto === false ? 'Lấy vị trí' : 'Chụp ảnh'} ${record ? 'check-out' : 'check-in'}`} disabled={busy} onPress={() => begin(item)} />{item.settings?.requiresLocation && <Text style={s.stepLabel}>{item.settings.requiresPhoto ? 'Ảnh mới và GPS' : 'GPS'} trong bán kính {item.settings.radiusMeters} m</Text>}</> : state !== 'DONE' && <Text style={s.body}>{blocked}</Text>}
            <Button secondary title={open ? 'Thu gọn' : 'Xem chi tiết hoạt động'} onPress={() => setSelected(open ? null : item.campaignId)} />
            {open && <>
              {item.settings && <Text style={s.body}>Check-in: {formatDateTime(item.settings.checkInOpensAt)} – {formatDateTime(item.settings.checkInClosesAt)}{'\n'}Check-out trước: {formatDateTime(item.settings.checkOutClosesAt)}</Text>}
              {record?.checkInAt && <Text style={s.body}>Đã check-in: {formatDateTime(record.checkInAt)}</Text>}
              {record?.checkOutAt && <Text style={s.body}>Đã check-out: {formatDateTime(record.checkOutAt)}</Text>}
              <Button secondary title="Mở trang chiến dịch" onPress={() => router.push({ pathname: '/campaigns/[id]', params: { id: item.campaignId } })} />
            </>}
          </Card>;
        }}</ShortList>
      </View> : null)}
    </ScrollView>
    <Modal visible={!!pending || !!result} animationType="slide" onRequestClose={() => { if (!busy) { setPending(null); setResultId(null); } }}>
      <SafeAreaProvider><LinearGradient colors={theme.gradients.page} style={s.fill}><SafeAreaView style={s.fill}>
      <ScreenHeader title={pending?.kind === 'out' ? 'Check-out' : pending ? 'Check-in' : 'Kết quả điểm danh'} backLabel="Đóng" onBack={() => { if (!busy) { setPending(null); setResultId(null); } }} />
      <ScrollView contentContainerStyle={s.content}>
        {pending && <>
          <CaptureSteps step={2} />
          {pending.capture.photo && <Image accessibilityLabel="Ảnh điểm danh vừa chụp" source={{ uri: pending.capture.photo }} resizeMode="contain" style={s.photo} />}
          <Text style={s.title}>{pending.kind === 'in' ? 'Xác nhận check-in' : 'Xác nhận check-out'}</Text>
          <Text style={s.body}>Cách địa điểm: {Math.round(pending.distance)} m · Sai số GPS: {pending.capture.accuracy === null ? 'không rõ' : `${Math.round(pending.capture.accuracy)} m`}</Text>
          <Text style={s.body}>Ảnh và vị trí chỉ có hiệu lực trong thời gian ngắn. Nếu quá hạn, hãy đóng và chụp lại.</Text>
          <Button title="Gửi điểm danh" loading={busy} loadingTitle="Đang gửi…" onPress={() => confirm(pending)} />
        </>}
        {!pending && result && <>
          <CaptureSteps step={3} />
          <View style={s.done}><View style={s.doneMark}><Ionicons name="checkmark" size={38} color="#FFFFFF" /></View>
            <Text style={[typography.heading, { textAlign: 'center' }]}>{result.attendance?.checkOutAt ? 'Hoàn tất điểm danh!' : 'Check-in thành công!'}</Text>
            <Text style={[s.body, { textAlign: 'center' }]}>Ban tổ chức đã nhận kết quả của bạn.{result.attendance?.checkOutAt ? '' : ' Nhớ check-out khi ra về nhé.'}</Text></View>
          <Card><Text style={s.title}>{result.campaignTitle}</Text><Text style={s.body}>Check-in: {formatDateTime(result.attendance?.checkInAt)}</Text>{result.attendance?.checkOutAt ? <><Text style={s.body}>Check-out: {formatDateTime(result.attendance.checkOutAt)}</Text><Text style={s.success}>{formatDuration(servedMinutes(result))}</Text></> : null}</Card>
          <Button title="Quay về điểm danh" onPress={() => setResultId(null)} />
        </>}
        {pending && error ? <Text accessibilityRole="alert" style={s.error}>{error}</Text> : null}
      </ScrollView></SafeAreaView></LinearGradient></SafeAreaProvider>
    </Modal>
  </>;
}
const s = StyleSheet.create({ monthArrow: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }, calendarDay: { fontSize: 13, color: theme.colors.text }, calendarToday: { color: theme.colors.primary, fontWeight: '700' }, todayCell: { borderRadius: 12, backgroundColor: theme.soft.pink }, attendanceTrack: { flexDirection: 'row', alignItems: 'flex-start', paddingVertical: 10 }, attendanceStep: { alignItems: 'center', gap: 4, flex: 1 }, stepLine: { height: 1, width: 20, marginTop: 13, backgroundColor: theme.soft.blueStrong }, stepLabel: { fontSize: 12, lineHeight: 17, color: theme.colors.muted, textAlign: 'center' }, fill: { flex: 1 }, content: { padding: 16, paddingTop: 4, paddingBottom: 84, gap: 16, maxWidth: 680, width: '100%', alignSelf: 'center' }, section: { gap: 12 }, row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center', justifyContent: 'space-between' }, title: { fontSize: 15, fontWeight: '700', color: theme.colors.text }, body: { fontSize: 14, lineHeight: 21, color: theme.colors.muted }, calendar: { flexDirection: 'row', flexWrap: 'wrap' }, weekday: { width: '14.2857%', textAlign: 'center', paddingVertical: 8, color: theme.colors.text }, cell: { width: '14.2857%', minHeight: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 12 }, selected: { backgroundColor: theme.colors.primary }, dot: { width: 4, height: 4, borderRadius: 2, backgroundColor: theme.colors.primary }, error: { color: theme.colors.danger, lineHeight: 21 }, success: { color: theme.colors.success, lineHeight: 21 }, photo: { width: '100%', height: 400, borderRadius: 20, backgroundColor: theme.soft.neutral }, done: { alignItems: 'center', gap: 8, paddingVertical: 8 }, doneMark: { width: 68, height: 68, borderRadius: 34, marginBottom: 4, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.colors.success } });

