import { ShortList } from '../../components/ShortList';
import { useState } from 'react';
import { Image, Modal, Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { Text, TextInput } from '../../components/Text';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { Stack, router, useLocalSearchParams } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import Ionicons from '@expo/vector-icons/Ionicons';
import * as ImagePicker from 'expo-image-picker';
import { useQuery } from '@tanstack/react-query';
import { EmptyState, QueryView, SignedIn } from '../../components/AsyncStates';
import { Button, Card, Chip, typography } from '../../components/ui';
import { request, requestRaw } from '../../lib/api';
import { errorMessage } from '../../lib/api/client';
import type { MyAssignment } from '../../lib/api/types';
import { fileForm } from '../../lib/api/upload';
import { formatDateTime } from '../../lib/format';
import { keys, useAction, useMyAssignments } from '../../lib/queries';
import { theme } from '../../theme/tokens';
import { useAssistantContext } from '../assistant/Assistant';
import { displayStatus, labels, nextAction, sortAssignments } from './model';
import { TaskAction, TaskCard, TaskDetail } from './TaskPresentation';
import { showMessage } from '../../lib/confirm';

type Evidence = { id: string; originalName?: string; createdAt: string };
const evidenceKey = (id: string) => [...keys.assignments, id, 'evidence'] as const;

export default function AssignmentsScreen() {
  return <SafeAreaView edges={['left', 'right', 'bottom']} style={s.fill}>
    <Stack.Screen options={{ title: 'Công việc của tôi', headerShown: true, headerTintColor: theme.colors.text, headerBackButtonDisplayMode: 'minimal' }} />
    <SignedIn copy="Đăng nhập để xem các công việc bạn được phân công."><Assignments /></SignedIn>
  </SafeAreaView>;
}

function Assignments() {
  const { campaignId, assignmentId } = useLocalSearchParams<{ campaignId?: string; assignmentId?: string }>();
  const query = useMyAssignments();
  const [selectedId, setSelectedId] = useState<string | null>(assignmentId ?? null);
  const [filter, setFilter] = useState<'open' | 'all'>('open');
  const all = sortAssignments((query.data ?? []).filter((item) => !campaignId || item.campaignId === campaignId));
  const visible = filter === 'all' ? all : all.filter((item) => item.assignmentStatus !== 'COMPLETED');
  const selected = query.data?.find((item) => item.assignmentId === selectedId);
  useAssistantContext('Công việc', { tasks: all.slice(0, 30).map((item) => ({ id: item.assignmentId, title: item.taskTitle, campaign: item.campaignTitle, status: labels[displayStatus(item)], deadline: item.dueAt })) });

  const closeDetail = () => {
    setSelectedId(null);
    // Mở thẳng từ thông báo hoặc trang đăng ký thì đóng là quay về đó.
    if (assignmentId) {
      if (router.canGoBack()) router.back();
      else router.replace({ pathname: '/account/[section]', params: { section: 'registrations' } });
    }
  };

  return <>
    <ScrollView contentContainerStyle={s.content} refreshControl={<RefreshControl refreshing={query.isRefetching} onRefresh={() => void query.refetch()} />}>
      <Text style={s.body}>Các nhiệm vụ được giao trong chiến dịch bạn tham gia.</Text>
      {campaignId ? <Card><Text style={s.label}>{all[0]?.campaignTitle ?? 'Công việc theo chiến dịch'}</Text><Button title="Xem tất cả chiến dịch" onPress={() => router.setParams({ campaignId: '' })} /></Card> : null}
      <View style={s.row}><Chip label="Chưa hoàn thành" selected={filter === 'open'} onPress={() => setFilter('open')} /><Chip label="Tất cả" selected={filter === 'all'} onPress={() => setFilter('all')} /></View>
      <QueryView query={query}>{() => visible.length
        ? <ShortList items={visible} key={`${filter}-${campaignId ?? ''}`}>{(item) => <TaskCard key={item.assignmentId} assignment={item} open={() => setSelectedId(item.assignmentId)} />}</ShortList>
        : <EmptyState icon="checkmark-done-outline" title={all.length ? 'Bạn đã hoàn thành mọi công việc' : 'Chưa có công việc nào'} copy="Công việc sẽ xuất hiện khi ban tổ chức phân công cho bạn." />}</QueryView>
    </ScrollView>
    <Modal visible={selectedId !== null} animationType="slide" onRequestClose={closeDetail}><SafeAreaProvider><LinearGradient colors={['#FFF0F8', '#F3EEFF', '#EBF2FF']} style={{ flex: 1 }}><SafeAreaView style={{ flex: 1 }}>
      <View style={s.detailHeader}><Pressable accessibilityRole="button" accessibilityLabel="Quay lại danh sách công việc" onPress={closeDetail} style={s.detailBack}><Ionicons name="chevron-back" size={28} color="#ED1685"/></Pressable><Text style={s.detailTitle}>Chi tiết công việc</Text><View style={s.detailBack}/></View>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={s.detailContent}>
        <QueryView query={query}>{() => selected ? <Detail key={selected.assignmentId} item={selected} /> : <Card><Text style={typography.heading}>Không tìm thấy công việc</Text><Text style={s.body}>Công việc không còn tồn tại hoặc không thuộc tài khoản này.</Text><Button title="Về danh sách công việc" onPress={closeDetail} /></Card>}</QueryView>
      </ScrollView>
    </SafeAreaView></LinearGradient></SafeAreaProvider></Modal>
  </>;
}

/** Giới hạn ảnh minh chứng cho mỗi công việc, khớp với backend. */
const MAX_PHOTOS = 5;

function Detail({ item }: { item: MyAssignment }) {
  const [note, setNote] = useState('');
  const [photo, setPhoto] = useState<string | null>(null);
  const action = nextAction(item);
  const evidence = useQuery({ queryKey: evidenceKey(item.assignmentId), queryFn: async ({ signal }) => {
    const body = await requestRaw<Evidence[] | { data: Evidence[] }>(`/task-assignments/${item.assignmentId}/evidence`, { signal });
    return Array.isArray(body) ? body : body.data;
  } });
  const refresh = [keys.assignments, evidenceKey(item.assignmentId), keys.stats, keys.points];
  const start = useAction(() => request<unknown>(`/tasks/mine/${item.assignmentId}/start`, { method: 'POST' }), refresh);
  const upload = useAction(async (uri: string) => requestRaw<unknown>(`/task-assignments/${item.assignmentId}/evidence`, { method: 'POST', form: await fileForm(uri), timeoutMs: 60_000 }), refresh);
  const submit = useAction(() => request<unknown>(`/tasks/mine/${item.assignmentId}/submit`, { method: 'POST', body: note.trim() ? { submissionNote: note.trim() } : {} }), refresh);
  const busy = start.isPending || upload.isPending || submit.isPending;
  const error = start.error ?? upload.error ?? submit.error;
  const count = evidence.data?.length ?? 0;

  const pick = async (source: 'camera' | 'library') => {
    try {
      if (source === 'camera' && !(await ImagePicker.requestCameraPermissionsAsync()).granted) {
        showMessage('Chưa có quyền camera', 'Hãy cấp quyền camera cho NOI trong Cài đặt.');
        return;
      }
      const options: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 0.5, exif: false };
      const result = await (source === 'camera' ? ImagePicker.launchCameraAsync(options) : ImagePicker.launchImageLibraryAsync(options));
      const uri = result.canceled ? null : result.assets[0]?.uri;
      if (uri) { setPhoto(uri); upload.mutate(uri, { onSuccess: () => setPhoto(null) }); }
    } catch {
      showMessage('Chưa mở được ảnh', 'Vui lòng thử lại.');
    }
  };

  return <TaskDetail assignment={item}>
    {action === 'submit' && <Card>
      <Text style={s.label}>Ảnh minh chứng{item.requiresEvidence ? ' (bắt buộc)' : ' (không bắt buộc)'}</Text>
      <Text style={s.body}>{count ? `Đã tải lên ${count}/${MAX_PHOTOS} ảnh.` : 'Chưa có ảnh nào.'}</Text>
      {photo && <Image source={{ uri: photo }} style={{ width: '100%', height: 170, borderRadius: 12 }} resizeMode="cover" />}
      <View style={s.row}><Button title="Chụp ảnh" disabled={busy || count >= MAX_PHOTOS} loading={upload.isPending} loadingTitle="Đang tải…" onPress={() => void pick('camera')} /><Button title="Chọn từ thư viện" disabled={busy || count >= MAX_PHOTOS} onPress={() => void pick('library')} /></View>
      {photo && upload.isError && <Button title="Tải lại ảnh này" onPress={() => upload.mutate(photo, { onSuccess: () => setPhoto(null) })} />}
      <Text style={s.label}>Ghi chú khi nộp</Text>
      <TextInput accessibilityLabel="Ghi chú khi nộp" value={note} onChangeText={setNote} multiline maxLength={2000} placeholder="Kết quả, khó khăn hoặc điều cần lưu ý" placeholderTextColor="#8792A8" style={[s.input, s.multiline]} />
    </Card>}
    {item.submissionNote && action !== 'submit' ? <Card><Text style={s.label}>Ghi chú đã nộp</Text><Text style={s.body}>{item.submissionNote}</Text>{item.submittedAt && <Text style={s.body}>{formatDateTime(item.submittedAt)}</Text>}</Card> : null}
    {error ? <Text accessibilityRole="alert" style={s.error}>{errorMessage(error)}</Text> : null}
    {action === 'start' && <TaskAction title={busy ? 'Đang xử lý…' : item.assignmentStatus === 'NEEDS_REWORK' ? 'Bắt đầu thực hiện lại' : 'Bắt đầu công việc'} disabled={busy} onPress={() => start.mutate(undefined)} />}
    {action === 'submit' && <TaskAction title={submit.isPending ? 'Đang gửi…' : 'Gửi xác nhận hoàn thành'} disabled={busy || (item.requiresEvidence && !count)} onPress={() => submit.mutate(undefined)} />}
    {!action && <TaskAction title={item.assignmentStatus === 'PENDING_REVIEW' ? 'Đã gửi, chờ xác nhận' : item.assignmentStatus === 'COMPLETED' ? 'Đã hoàn thành' : 'Không còn nhận nộp việc'} disabled />}
  </TaskDetail>;
}
const s = StyleSheet.create({
  detailHeader: { flexDirection: 'row', alignItems: 'center', minHeight: 58 }, detailBack: { width: 46, height: 46, alignItems: 'center', justifyContent: 'center' }, detailTitle: { flex: 1, textAlign: 'center', color: '#111111', fontSize: 20, fontWeight: '700' }, detailContent: { padding: 14, paddingBottom: 20, gap: 12, width: '100%', maxWidth: 700, alignSelf: 'center' },
  fill: { flex: 1, backgroundColor: theme.colors.background },
  content: { padding: 16, paddingBottom: 20, gap: 16, width: '100%', maxWidth: 680, alignSelf: 'center' },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 }, field: { gap: 10 },
  label: { fontSize: 14, fontWeight: '700', color: theme.colors.text }, body: { fontSize: 14, lineHeight: 21, color: theme.colors.muted },
  input: { borderWidth: 1, borderColor: theme.colors.border, borderRadius: 12, padding: 12, minHeight: 48, color: theme.colors.text, backgroundColor: theme.colors.surface },
  multiline: { minHeight: 88, textAlignVertical: 'top' }, status: { color: theme.colors.text, fontWeight: '700' },
  success: { color: '#267050', lineHeight: 21 }, warning: { color: '#915F16', lineHeight: 21 }, error: { color: '#B12E46', lineHeight: 21 },
});



