import { ShortList } from '../../components/ShortList';
import { ActionBackground as BrandActionBackground, FilterBar } from '../../components/ui';
import { theme } from '../../theme/tokens';
import DonationDetail from './DonationDetail';
import { useState, type ComponentProps } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { Text } from '../../components/Text';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { router, Stack } from 'expo-router';
import Ionicons from '@expo/vector-icons/Ionicons';
import { CampaignImage } from '../../components/CampaignImage';
import { QueryView } from '../../components/AsyncStates';
import type { MyDonation } from '../../lib/api/types';
import { formatDate, formatDateTime, formatMoney as money } from '../../lib/format';
import { useMyDonations } from '../../lib/queries';
import { donationLabels, donationMatches, donationState, paidTotal } from './model';
import { Sheet, Copy } from './AccountScreenShared';
import { ScreenHeader } from '../../components/ScreenHeader';

type Icon = ComponentProps<typeof Ionicons>['name'];
function Bubble({ icon, color }: { icon: Icon; color: string }) { return <View style={[s.bubble, { backgroundColor: color + '12' }]}><Ionicons name={icon} size={24} color={color}/></View>; }
function status(entry: MyDonation) {
  const state = donationState(entry.donationStatus);
  if (state === 'paid') return { text: donationLabels.paid, color: theme.colors.success, background: theme.soft.success, icon: 'checkmark-circle' as Icon };
  if (state === 'expired') return { text: donationLabels.expired, color: theme.colors.muted, background: theme.soft.neutral, icon: 'close-circle' as Icon };
  return { text: entry.donationStatus === 'PARTIALLY_PAID' ? 'Chưa đủ tiền' : donationLabels.pending, color: theme.colors.blue, background: theme.soft.blue, icon: 'time-outline' as Icon };
}
export default function DonationsScreen() {
  const query = useMyDonations();
  const entries = query.data ?? [];
  const [filter, setFilter] = useState('Tất cả');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selected = entries.find(entry => entry.donationId === selectedId);
  const [sheet, setSheet] = useState<'receipts' | null>(null);
  const confirmed = entries.filter(e => donationState(e.donationStatus) === 'paid');
  const visible = entries.filter(e => donationMatches(e, filter));
  const latest = formatDate(confirmed[0]?.paidAt ?? confirmed[0]?.createdAt, '—');
  if (selected) return <DonationDetail entry={selected} close={() => setSelectedId(null)}/>;
  return <LinearGradient colors={theme.gradients.page} style={s.fill}><Stack.Screen options={{ headerShown: false }}/><SafeAreaView edges={['top', 'left', 'right', 'bottom']} style={s.fill}>
    <ScreenHeader title="Lịch sử quyên góp" fallback="/account" />
    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={s.content} refreshControl={<RefreshControl refreshing={query.isRefetching} onRefresh={() => void query.refetch()} />}>
      <View style={s.summary}>{[{ icon: 'heart' as Icon, color: theme.colors.primary, value: money(paidTotal(entries)), label: 'Tổng đã đóng góp' }, { icon: 'document-text-outline' as Icon, color: theme.colors.success, value: String(new Set(confirmed.map(e => e.campaignId)).size), label: 'Số chiến dịch' }, { icon: 'calendar' as Icon, color: theme.colors.blue, value: latest, label: 'Lần gần nhất' }].map((stat, index) => <View key={stat.label} style={[s.stat, index > 0 && s.statBorder]}><Bubble icon={stat.icon} color={stat.color}/><Text adjustsFontSizeToFit numberOfLines={1} style={s.statValue}>{stat.value}</Text><Text style={s.statLabel}>{stat.label}</Text></View>)}</View>
      <FilterBar bleed={16} value={filter} onChange={setFilter} options={['Tất cả', ...Object.values(donationLabels)].map(label => ({ value: label, label }))} />
      <QueryView query={query}>{() => <>
      <ShortList items={visible} key={filter}>{entry => { const badge = status(entry); return <View key={entry.donationId} style={s.card}><CampaignImage value={entry.campaignCoverImageUrl} category={entry.campaignCategory} style={s.photo}/><View style={s.cardCopy}><View style={s.cardTop}><Text style={s.campaignTitle}>{entry.campaignTitle}</Text><View style={[s.badge, { backgroundColor: badge.background }]}><Ionicons name={badge.icon} size={12} color={badge.color}/><Text style={[s.badgeText, { color: badge.color }]}>{badge.text}</Text></View></View><Text numberOfLines={2} style={s.description}>{entry.message ?? `Mã đối chiếu ${entry.reference}`}</Text><View style={s.dateRow}><Ionicons name="calendar-outline" size={16} color={theme.colors.muted}/><Text style={s.date}>{formatDateTime(entry.createdAt)}</Text></View><View style={s.cardBottom}><Text style={s.amount}>{money(entry.amountVnd)}</Text><Pressable accessibilityRole="button" accessibilityLabel={`Xem chi tiết quyên góp ${entry.campaignTitle}`} onPress={() => setSelectedId(entry.donationId)} style={[s.detailButton, { overflow: 'hidden', borderColor: 'transparent' }]}><BrandActionBackground radius={0} disabled={false} /><Text style={[s.detailText, { color: theme.buttons.primaryText }]}>Xem chi tiết</Text></Pressable></View></View></View>; }}</ShortList>
      {!visible.length && <View style={s.empty}><Bubble icon="heart-outline" color={theme.colors.primary}/><Text style={s.emptyTitle}>{entries.length ? 'Không có giao dịch phù hợp' : 'Bạn chưa có khoản quyên góp'}</Text><Text style={s.emptyCopy}>{entries.length ? 'Thử chọn trạng thái khác để xem lịch sử của bạn.' : 'Những đóng góp của bạn sẽ xuất hiện tại đây để dễ dàng theo dõi.'}</Text><Pressable accessibilityRole="button" onPress={() => entries.length ? setFilter('Tất cả') : router.navigate('/contributions')} style={[s.emptyButton, { overflow: 'hidden', borderColor: 'transparent' }]}><BrandActionBackground radius={0} disabled={false} /><Text style={[s.detailText, { color: theme.buttons.primaryText }]}>{entries.length ? 'Xem tất cả' : 'Khám phá chiến dịch'}</Text><Ionicons name="arrow-forward" size={17} color={theme.buttons.primaryText}/></Pressable></View>}
      </>}</QueryView>
      <Pressable accessibilityRole="button" onPress={() => setSheet('receipts')} style={s.receipts}><Bubble icon="document-text-outline" color={theme.colors.primary}/><View style={s.receiptCopy}><Text style={s.receiptTitle}>Biên nhận & sao kê</Text><Text style={s.description}>Xem biên nhận các khoản quyên góp của bạn</Text></View><Ionicons name="chevron-forward" size={23} color={theme.colors.muted}/></Pressable>
    </ScrollView>
    <Sheet title="Biên nhận & sao kê" visible={sheet !== null} close={() => { setSelectedId(null); setSheet(null); }}>
      <><Copy>Các khoản đã được ngân hàng xác nhận. Chọn một khoản để xem mã đối chiếu.</Copy>{confirmed.length ? <ShortList items={confirmed} initial={6}>{entry => <Pressable accessibilityRole="button" accessibilityLabel={`Xem giao dịch ${entry.reference}`} key={entry.donationId} onPress={() => { setSheet(null); setSelectedId(entry.donationId); }} style={s.receiptItem}><Text style={s.campaignTitle}>{entry.campaignTitle}</Text><Text style={s.amount}>{money(entry.amountVnd)}</Text><Copy>{formatDateTime(entry.paidAt)} · {entry.reference}</Copy></Pressable>}</ShortList> : <Copy>Chưa có khoản quyên góp được xác nhận.</Copy>}</>
    </Sheet>
  </SafeAreaView></LinearGradient>;
}
const s = StyleSheet.create({
  fill: { flex: 1 }, content: { width: '100%', maxWidth: 700, alignSelf: 'center', paddingHorizontal: 16, paddingBottom: 18, gap: 11 }, summary: { flexDirection: 'row', backgroundColor: theme.colors.surface, borderRadius: 20, paddingVertical: 16, marginTop: 4, marginBottom: 2 }, stat: { flex: 1, alignItems: 'center', gap: 7, paddingHorizontal: 2 }, statBorder: { borderLeftWidth: 1, borderLeftColor: theme.colors.border }, bubble: { width: 43, height: 43, borderRadius: 21.5, alignItems: 'center', justifyContent: 'center' }, statValue: { fontSize: 14, lineHeight: 22, fontWeight: '700', color: theme.colors.text, width: '100%', textAlign: 'center' }, statLabel: { fontSize: 12, color: theme.colors.muted, textAlign: 'center' }, card: { backgroundColor: theme.colors.surface, borderRadius: 16, padding: 10, flexDirection: 'row', gap: 11 }, photo: { width: '25%', maxWidth: 115, aspectRatio: 0.8, alignSelf: 'flex-start', flexShrink: 0, overflow: 'hidden', borderRadius: 12 }, cardCopy: { flex: 1, gap: 7 }, cardTop: { flexDirection: 'row', gap: 5, alignItems: 'flex-start', flexWrap: 'wrap' }, campaignTitle: { color: theme.colors.text, fontSize: 15, lineHeight: 20, fontWeight: '700', flexShrink: 1 }, badge: { flexDirection: 'row', alignItems: 'center', gap: 3, borderRadius: 12, paddingVertical: 4, paddingHorizontal: 7 }, badgeText: { fontSize: 12 }, description: { color: theme.colors.muted, fontSize: 12, lineHeight: 18 }, dateRow: { flexDirection: 'row', alignItems: 'center', gap: 7 }, date: { flex: 1, fontSize: 12, color: theme.colors.muted }, cardBottom: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 6, flexWrap: 'wrap', marginTop: 'auto' }, amount: { fontSize: 18, fontWeight: '700', color: theme.colors.primary }, detailButton: { borderRadius: 12, borderWidth: 1, borderColor: theme.colors.selectedBorder, minHeight: 34, paddingHorizontal: 11, alignItems: 'center', justifyContent: 'center' }, detailText: { color: theme.colors.primary, fontSize: 12 }, receipts: { flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: 16, padding: 13, backgroundColor: theme.colors.surface }, receiptCopy: { flex: 1, gap: 4 }, receiptTitle: { color: theme.colors.text, fontSize: 16, fontWeight: '700' }, empty: { backgroundColor: theme.colors.surface, borderRadius: 20, paddingVertical: 30, paddingHorizontal: 24, alignItems: 'center', gap: 13 }, emptyTitle: { fontSize: 16, fontWeight: '600', textAlign: 'center', color: theme.colors.text }, emptyCopy: { fontSize: 13, lineHeight: 20, color: theme.colors.muted, textAlign: 'center' }, emptyButton: { flexDirection: 'row', alignItems: 'center', gap: 9, borderWidth: 1, borderColor: theme.colors.selectedBorder, borderRadius: 20, paddingHorizontal: 20, paddingVertical: 12 }, receiptItem: { borderWidth: 1, borderColor: theme.colors.border, borderRadius: 12, padding: 14, gap: 7 },
});



