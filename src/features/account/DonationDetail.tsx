import { donationLabels, donationState } from './model';
import { ActionBackground as BrandActionBackground } from '../../components/ui';
import { theme } from '../../theme/tokens';
import { useState, type ComponentProps } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Text } from '../../components/Text';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import Ionicons from '@expo/vector-icons/Ionicons';
import * as Clipboard from 'expo-clipboard';
import { CampaignImage } from '../../components/CampaignImage';
import type { MyDonation } from '../../lib/api/types';
import { formatDateTime, formatMoney } from '../../lib/format';
import { useCampaign } from '../../lib/queries';
import { Action, Copy, Sheet } from './AccountScreenShared';
import { showMessage } from '../../lib/confirm';
import { ScreenHeader } from '../../components/ScreenHeader';

type Icon = ComponentProps<typeof Ionicons>['name'];
function Bubble({ icon, color }: { icon: Icon; color: string }) { return <View style={[s.bubble, { backgroundColor: color + '12' }]}><Ionicons name={icon} color={color} size={22}/></View>; }
export default function DonationDetail({ entry, close }: { entry: MyDonation; close: () => void }) {
  const [receipt, setReceipt] = useState(false);
  const campaign = useCampaign(entry.campaignId).data;
  const state = donationState(entry.donationStatus);
  const paid = state === 'paid';
  const cancelled = state === 'expired';
  const label = donationLabels[state];
  const rows: { label: string; value: string; icon: Icon; color: string }[] = [
    { label: 'Số tiền đóng góp', value: formatMoney(entry.amountVnd), icon: 'cash-outline', color: theme.colors.primary },
    ...(entry.receivedAmountVnd !== entry.amountVnd ? [{ label: 'Đã nhận', value: formatMoney(entry.receivedAmountVnd), icon: 'wallet-outline' as Icon, color: theme.colors.success }] : []),
    { label: paid ? 'Ngày xác nhận' : 'Ngày tạo', value: formatDateTime(entry.paidAt ?? entry.createdAt), icon: 'calendar', color: theme.colors.blue },
    { label: 'Mã đối chiếu', value: entry.reference, icon: 'document-text-outline', color: theme.colors.success },
    { label: 'Hình thức', value: 'Chuyển khoản ngân hàng', icon: 'card-outline', color: theme.colors.violet },
    { label: 'Tổ chức tiếp nhận', value: campaign?.organizationName || 'Chưa cập nhật', icon: 'heart', color: theme.colors.primary },
  ];
  return <Modal visible animationType="slide" presentationStyle="fullScreen" onRequestClose={close}><SafeAreaProvider><LinearGradient colors={theme.gradients.page} style={s.fill}><SafeAreaView edges={['top', 'left', 'right', 'bottom']} style={s.fill}>
    <ScreenHeader title="Chi tiết đóng góp" onBack={close} backLabel="Quay lại Lịch sử quyên góp" />
    <ScrollView contentContainerStyle={s.content} showsVerticalScrollIndicator={false}>
      <View style={s.hero}><CampaignImage value={entry.campaignCoverImageUrl} category={entry.campaignCategory} style={s.heroImage}/><View style={s.heroTitleRow}><Text style={s.heroTitle}>{entry.campaignTitle}</Text><View style={[s.badge, { backgroundColor: paid ? theme.soft.success : cancelled ? theme.soft.neutral : theme.soft.blue }]}><Ionicons name={paid ? 'checkmark-circle' : cancelled ? 'close-circle' : 'time-outline'} size={15} color={paid ? theme.colors.success : theme.colors.muted}/><Text style={[s.badgeText, { color: paid ? theme.colors.success : theme.colors.muted }]}>{label}</Text></View></View><Text style={s.description}>{entry.message ? `Lời nhắn: ${entry.message}` : campaign?.summary ?? 'Đóng góp cho hoạt động cộng đồng.'}</Text></View>
      <View style={s.details}>{rows.map((row, index) => <View key={row.label} style={[s.row, index > 0 && s.divider]}><Bubble icon={row.icon} color={row.color}/><Text style={s.rowLabel}>{row.label}</Text><Text selectable style={[s.rowValue, index === 0 && s.amount]}>{row.value}</Text></View>)}</View>
      <View style={s.noteCard}><Bubble icon="leaf" color={theme.colors.success}/><View style={s.noteCopy}><Text accessibilityRole="header" style={s.noteTitle}>Tác động từ đóng góp</Text><Text style={s.description}>{campaign?.beneficiary ?? campaign?.summary ?? 'Cùng hỗ trợ những hoạt động cộng đồng và những hoàn cảnh cần được sẻ chia.'}</Text><Text style={s.description}>Kết quả sử dụng khoản đóng góp sẽ được cập nhật khi có báo cáo từ tổ chức.</Text></View></View>
      <View style={s.noteCard}><Bubble icon="document-text-outline" color={theme.colors.primary}/><View style={s.noteCopy}><Text accessibilityRole="header" style={s.noteTitle}>Ghi chú / biên nhận</Text><Text style={s.description}>{paid ? 'Khoản đóng góp của bạn đã được hệ thống xác nhận. Cảm ơn bạn đã cùng NOI lan tỏa những điều tốt đẹp.' : cancelled ? 'Yêu cầu này đã hết hạn và chưa nhận đủ tiền. Nếu bạn đã chuyển khoản, hãy gửi yêu cầu hỗ trợ kèm mã đối chiếu.' : 'Khoản đóng góp đang chờ ngân hàng xác nhận. Trạng thái sẽ tự cập nhật.'}</Text></View></View>
      <View style={s.actions}><Pressable accessibilityRole="button" onPress={() => setReceipt(true)} style={[s.receiptButton, { overflow: 'hidden', borderColor: 'transparent' }]}><BrandActionBackground radius={0} disabled={false} /><Text style={[s.receiptText, { color: theme.buttons.primaryText }]}>Xem biên nhận</Text></Pressable><Pressable accessibilityRole="button" onPress={() => { close(); router.push({ pathname: '/contributions/donate/[id]', params: state === 'pending' ? { id: entry.campaignId, donation: entry.donationId } : { id: entry.campaignId } }); }} style={[s.donateButton, { overflow: 'hidden', borderColor: 'transparent' }]}><BrandActionBackground radius={0} disabled={false} /><LinearGradient colors={theme.buttons.gradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={s.donateFill}><Text style={[s.donateText, { color: theme.buttons.primaryText }]}>{state === 'pending' ? 'Xem mã chuyển khoản' : 'Đóng góp lại'}</Text></LinearGradient></Pressable></View>
    </ScrollView>
    <Sheet title="Biên nhận đóng góp" visible={receipt} close={() => setReceipt(false)}><Copy>Mã đối chiếu: {entry.reference}</Copy><Copy>Chiến dịch: {entry.campaignTitle}</Copy><Copy>Tổ chức tiếp nhận: {campaign?.organizationName ?? 'Đang tải…'}</Copy><Copy>Số tiền đã nhận: {formatMoney(entry.receivedAmountVnd)}</Copy><Copy>{paid ? `Ngân hàng xác nhận lúc ${formatDateTime(entry.paidAt)}.` : 'Chưa có xác nhận thanh toán cho khoản này.'}</Copy><Copy>Đây là xác nhận trên ứng dụng, không thay thế chứng từ thuế hoặc hóa đơn của tổ chức tiếp nhận.</Copy><Action title="Sao chép mã đối chiếu" icon="copy-outline" onPress={() => { void Clipboard.setStringAsync(entry.reference).then(() => showMessage('Đã sao chép', entry.reference)); }}/></Sheet>
  </SafeAreaView></LinearGradient></SafeAreaProvider></Modal>;
}
const s = StyleSheet.create({
  fill: { flex: 1 }, content: { width: '100%', maxWidth: 700, alignSelf: 'center', paddingHorizontal: 16, paddingBottom: 10, gap: 10 }, hero: { borderRadius: 20, padding: 7, paddingBottom: 13, backgroundColor: theme.colors.surface, gap: 9 }, heroImage: { width: '100%', aspectRatio: 2.3, maxHeight: 240, overflow: 'hidden', borderRadius: 12 }, heroTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 9, paddingHorizontal: 3, flexWrap: 'wrap' }, heroTitle: { color: theme.colors.text, fontSize: 20, lineHeight: 26, fontWeight: '700', flexGrow: 1, flexShrink: 1 }, badge: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 9, paddingVertical: 5, borderRadius: 16 }, badgeText: { fontSize: 12 }, description: { color: theme.colors.muted, fontSize: 13, lineHeight: 20 }, details: { backgroundColor: theme.colors.surface, paddingHorizontal: 12, borderRadius: 20, paddingVertical: 5 }, row: { flexDirection: 'row', alignItems: 'center', minHeight: 45, gap: 9, paddingVertical: 5 }, divider: { borderTopWidth: 1, borderTopColor: theme.colors.border }, bubble: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' }, rowLabel: { flex: 0.9, color: theme.colors.muted, fontSize: 12, lineHeight: 17 }, rowValue: { flex: 1.2, fontSize: 13, lineHeight: 19, color: theme.colors.text }, amount: { color: theme.colors.primary, fontSize: 18, fontWeight: '700' }, noteCard: { backgroundColor: theme.colors.surface, borderRadius: 20, padding: 13, flexDirection: 'row', alignItems: 'flex-start', gap: 12 }, noteCopy: { flex: 1, gap: 6 }, noteTitle: { color: theme.colors.text, fontSize: 16, fontWeight: '700' }, actions: { flexDirection: 'row', gap: 8 }, receiptButton: { flex: 1, minHeight: 44, borderRadius: 12, borderWidth: 1, borderColor: theme.colors.primary, alignItems: 'center', justifyContent: 'center', backgroundColor: '#FFFFFFBB', padding: 9 }, receiptText: { color: theme.colors.primary, fontSize: 14, fontWeight: '700' }, donateButton: { flex: 1, borderRadius: 12, overflow: 'hidden' }, donateFill: { flex: 1, minHeight: 44, padding: 9, alignItems: 'center', justifyContent: 'center' }, donateText: { color: '#FFFFFF', fontSize: 14, fontWeight: '700' },
});

