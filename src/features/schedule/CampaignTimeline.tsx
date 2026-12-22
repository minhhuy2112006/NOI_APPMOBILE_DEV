import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Text } from '../../components/Text';
import { router } from 'expo-router';
import { StatusPill } from '../../components/ActivityPresentation';
import { QueryView } from '../../components/AsyncStates';
import { Button, Card, typography } from '../../components/ui';
import { dayKey, formatDateTime, formatTime } from '../../lib/format';
import { useMilestones, useMyAssignments } from '../../lib/queries';
import Ionicons from '@expo/vector-icons/Ionicons';
import { theme } from '../../theme/tokens';
import { useAssistantContext } from '../assistant/Assistant';
import { byDay, milestoneStatus, statusLabels } from './model';

const dayLabel = (date: string) => date.split('-').reverse().join('/');

export default function CampaignTimeline({ campaignId }: { campaignId: string }) {
  const [now, setNow] = useState(Date.now);
  const query = useMilestones(campaignId);
  const mine = (useMyAssignments().data ?? []).filter((item) => item.campaignId === campaignId);
  const [selectedDay, setSelectedDay] = useState('');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(timer);
  }, []);
  const days = byDay(query.data ?? []);
  const day = days.find((entry) => entry.date === selectedDay) ?? days.find((entry) => entry.date >= dayKey(now)) ?? days[0];
  useAssistantContext('Lịch trình', { campaignId, milestones: days.flatMap((entry) => entry.items).slice(0, 30).map((item) => ({ id: item.id, title: item.title, start: item.startAt, end: item.endAt, status: statusLabels[milestoneStatus(item, now)] })) }, 30);

  return <View style={s.list}>
    <Text style={typography.heading}>Lịch trình chiến dịch</Text>
    <QueryView query={query}>{() => !day ? <Text style={s.body}>Ban tổ chức chưa công bố lịch trình chi tiết.</Text> : <>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.people}>{days.map((entry, index) => {
        const selected = entry.date === day.date;
        return <Pressable key={entry.date} accessibilityRole="tab" accessibilityState={{ selected }} onPress={() => setSelectedDay(entry.date)} style={[s.dayTab, selected && s.daySelected]}><Text style={s.time}>{dayLabel(entry.date).slice(0, 5)}</Text><Text style={s.body}>Ngày {index + 1}</Text></Pressable>;
      })}</ScrollView>
      <Text style={s.day}>{dayLabel(day.date)}</Text>
      {day.items.map((item) => {
        const status = milestoneStatus(item, now);
        const open = expandedId === item.id;
        return <View key={item.id} style={s.timeline}>
          <View style={s.track}><View style={[s.dot, { backgroundColor: status === 'ENDED' ? '#43A578' : status === 'ONGOING' ? '#608AFF' : '#B0B8CD' }]} /><View style={s.line} /></View>
          <View style={s.card}><Card>
            <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }} onPress={() => setExpandedId(open ? null : item.id)} style={s.summary}>
              <View style={{ flex: 1, gap: 6 }}><Text style={s.time}>{formatTime(item.startAt)}{item.endAt ? `–${formatTime(item.endAt)}` : ''}</Text><Text style={s.activityTitle}>{item.title}</Text></View><Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={18} color={theme.colors.muted} />
            </Pressable>
            {open && <>
              <StatusPill label={statusLabels[status]} tone={status === 'ENDED' ? 'success' : 'info'} />
              {item.locationName ? <Text style={s.body}>{item.locationName}</Text> : null}
              <Text style={s.body}>{item.description ?? 'Điều phối viên sẽ hướng dẫn chi tiết.'}</Text>
              {item.endAt && dayKey(item.endAt) !== day.date ? <Text style={s.body}>Kết thúc {formatDateTime(item.endAt)}</Text> : null}
            </>}
          </Card></View>
        </View>;
      })}
    </>}</QueryView>
    {mine.length > 0 && <View style={s.taskNotice}><Text style={s.body}>Bạn có {mine.length} công việc trong chiến dịch này</Text><Button title="Xem công việc" onPress={() => router.push({ pathname: '/assignments', params: { campaignId } })} /></View>}
  </View>;
}
const s = StyleSheet.create({ dayTab: { minWidth: 94, padding: 12, gap: 4, alignItems: 'center', borderRadius: 13, borderWidth: 1, borderColor: '#E4E8F3', backgroundColor: '#FFFFFF' }, daySelected: { borderColor: '#8DABF1', backgroundColor: '#EEF2FF' }, summary: { flexDirection: 'row', gap: 10, alignItems: 'center', minHeight: 64 }, activityTitle: { fontSize: 16, lineHeight: 23, fontWeight: '700', color: '#122453' }, progressTrack: { height: 7, borderRadius: 4, overflow: 'hidden', backgroundColor: '#E7EDFA' }, progressFill: { height: 7, backgroundColor: '#7BAAFF' }, taskNotice: { padding: 10, gap: 8, backgroundColor: '#F3F0FD', borderRadius: 12 }, list: { gap: 14 }, people: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 }, body: { fontSize: 14, lineHeight: 21, color: theme.colors.muted }, day: { fontSize: 18, fontWeight: '700', color: theme.colors.text }, timeline: { flexDirection: 'row', gap: 10 }, track: { width: 12, alignItems: 'center' }, dot: { width: 10, height: 10, borderRadius: 5, backgroundColor: theme.colors.text, marginTop: 8 }, line: { width: 1, flex: 1, backgroundColor: theme.colors.border, marginTop: 5 }, card: { flex: 1 }, time: { fontSize: 14, fontWeight: '700', color: theme.colors.text }, status: { color: theme.colors.text, fontWeight: '600' }, success: { color: '#267050', lineHeight: 21 }, warning: { color: '#915F16' }, error: { color: '#B12E46' } });
