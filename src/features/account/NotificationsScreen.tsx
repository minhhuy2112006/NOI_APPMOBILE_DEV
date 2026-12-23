import { ShortList } from '../../components/ShortList';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from '../../components/Text';
import { router } from 'expo-router';
import { EmptyState, QueryView } from '../../components/AsyncStates';
import { request } from '../../lib/api';
import type { AppNotification } from '../../lib/api/types';
import { formatDateTime } from '../../lib/format';
import { keys, useAction, useNotifications } from '../../lib/queries';
import { Action, Icon, Layout, type IconName } from './AccountScreenShared';
import { openAccount } from './navigation';
import { theme } from '../../theme/tokens';

const icons: Record<AppNotification['type'], IconName> = { CAMPAIGN: 'megaphone-outline', ATTENDANCE: 'camera-outline', DONATION: 'heart-outline', SYSTEM: 'notifications-outline' };

/** Mở đúng nơi người dùng cần xử lý, theo dữ liệu đi kèm thông báo. */
function openTarget({ type, data }: AppNotification) {
  if (data?.screen === 'assignments') router.push('/assignments');
  else if (data?.managedCampaignId) router.push({ pathname: '/organizer/campaign/[id]', params: { id: data.managedCampaignId } });
  else if (type === 'DONATION') openAccount('donations');
  else if (data?.screen === 'attendance') router.push({ pathname: '/attendance', params: data.campaignId ? { campaignId: data.campaignId } : {} });
  else if (data?.screen === 'registrations') openAccount('registrations');
  else if (data?.screen === 'verification') openAccount('verification');
  else if (data?.screen === 'organizer') router.push('/organizer');
  else if (data?.organizationId) router.push({ pathname: '/organizer/organization/[id]', params: { id: data.organizationId } });
  else if (data?.ticketId) openAccount('support');
  else if (data?.redemptionId) openAccount('points');
  else if (data?.campaignId) router.push({ pathname: '/campaigns/[id]', params: { id: data.campaignId } });
}

export default function NotificationsScreen() {
  const query = useNotifications();
  const read = useAction((id: string) => request<unknown>(`/me/notifications/${id}/read`, { method: 'POST' }), [keys.notifications]);
  const readAll = useAction(() => request<unknown>('/me/notifications/read-all', { method: 'POST' }), [keys.notifications]);
  return <Layout title="Thông báo" refresh={() => query.refetch()}>
    <QueryView query={query}>{({ data, meta }) => data.length ? <>
      {meta.unread > 0 && <Action muted title={`Đánh dấu đã đọc tất cả (${meta.unread})`} icon="checkmark-done-outline" disabled={readAll.isPending} onPress={() => readAll.mutate(undefined)} />}
      <ShortList items={data} initial={8}>{(item) => <Pressable key={item.id} accessibilityRole="button" accessibilityLabel={`${item.readAt ? '' : 'Chưa đọc. '}${item.title}`} onPress={() => { if (!item.readAt) read.mutate(item.id); openTarget(item); }} style={({ pressed }) => [s.item, !item.readAt && s.fresh, pressed && { opacity: 0.7 }]}>
        <View style={s.icon}><Icon name={icons[item.type]} /></View>
        <View style={s.copy}>
          <Text style={[s.title, !item.readAt && { fontWeight: '700' }]}>{item.title}</Text>
          {item.body ? <Text style={s.body}>{item.body}</Text> : null}
          <Text style={s.time}>{formatDateTime(item.createdAt)}</Text>
        </View>
        {!item.readAt && <View style={s.dot} />}
      </Pressable>}</ShortList>
    </> : <EmptyState icon="notifications-outline" title="Chưa có thông báo" copy="Kết quả đăng ký, công việc và đóng góp của bạn sẽ xuất hiện ở đây." />}</QueryView>
  </Layout>;
}

const s = StyleSheet.create({
  item: { flexDirection: 'row', gap: 12, padding: 14, borderRadius: 16, backgroundColor: '#FFFFFFB8' }, fresh: { backgroundColor: '#FFFFFF' },
  icon: { width: 42, height: 42, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.soft.pink }, copy: { flex: 1, gap: 4 },
  title: { fontSize: 15, lineHeight: 21, color: theme.colors.text, fontWeight: '500' }, body: { fontSize: 14, lineHeight: 20, color: theme.colors.muted }, time: { fontSize: 12, color: theme.colors.muted },
  dot: { width: 9, height: 9, borderRadius: 4.5, marginTop: 6, backgroundColor: theme.colors.primary },
});
