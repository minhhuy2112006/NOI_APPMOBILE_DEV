import { donationLabels, donationState } from './model';
import { ActionBackground as BrandActionBackground } from '../../components/ui';
import { theme as buttonTheme } from '../../theme/tokens';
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
    { label: 'Số tiền đóng góp', value: formatMoney(entry.amountVnd), icon: 'cash-outline', color: '#E3448C' },
    ...(entry.receivedAmountVnd !== entry.amountVnd ? [{ label: 'Đã nhận', value: formatMoney(entry.receivedAmountVnd), icon: 'wallet-outline' as Icon, color: '#50A988' }] : []),
    { label: paid ? 'Ngày xác nhận' : 'Ngày tạo', value: formatDateTime(entry.paidAt ?? entry.createdAt), icon: 'calendar', color: '#399FD7' },
    { label: 'Mã đối chiếu', value: entry.reference, icon: 'document-text-outline', color: '#50A988' },
    { label: 'Hình thức', value: 'Chuyển khoản ngân hàng', icon: 'card-outline', color: '#9275D7' },
    { label: 'Tổ chức tiếp nhận', value: campaign?.organizationName || 'Chưa cập nhật', icon: 'heart', color: '#EC599B' },
  ];
  return <Modal visible animationType="slide" presentationStyle="fullScreen" onRequestClose={close}><SafeAreaProvider><LinearGradient colors={['#FFF2F8', '#F9F8FF', '#EDF7FF']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0.7 }} style={s.fill}><SafeAreaView edges={['top', 'left', 'right', 'bottom']} style={s.fill}>
    <View style={s.header}><Pressable accessibilityRole="button" accessibilityLabel="Quay lại Lịch sử quyên góp" onPress={close} style={s.back}><Ionicons name="arrow-back" size={25} color="#11182B"/></Pressable><Text accessibilityRole="header" style={s.headerTitle}>Chi tiết đóng góp</Text><View style={s.back}/></View>
    <ScrollView contentContainerStyle={s.content} showsVerticalScrollIndicator={false}>
      <View style={s.hero}><CampaignImage value={entry.campaignCoverImageUrl} category={entry.campaignCategory} style={s.heroImage}/><View style={s.heroTitleRow}><Text style={s.heroTitle}>{entry.campaignTitle}</Text><View style={[s.badge, { backgroundColor: paid ? '#E7F7EE' : cancelled ? '#F0EDF4' : '#EAF5FF' }]}><Ionicons name={paid ? 'checkmark-circle' : cancelled ? 'close-circle' : 'time-outline'} size={15} color={paid ? '#329C71' : '#688BAA'}/><Text style={[s.badgeText, { color: paid ? '#329C71' : '#688BAA' }]}>{label}</Text></View></View><Text style={s.description}>{entry.message ? `Lời nhắn: ${entry.message}` : campaign?.summary ?? 'Đóng góp cho hoạt động cộng đồng.'}</Text></View>
      <View style={s.details}>{rows.map((row, index) => <View key={row.label} style={[s.row, index > 0 && s.divider]}><Bubble icon={row.icon} color={row.color}/><Text style={s.rowLabel}>{row.label}</Text><Text selectable style={[s.rowValue, index === 0 && s.amount]}>{row.value}</Text></View>)}</View>
      <View style={s.noteCard}><Bubble icon="leaf" color="#38A474"/><View style={s.noteCopy}><Text accessibilityRole="header" style={s.noteTitle}>Tác động từ đóng góp</Text><Text style={s.description}>{campaign?.beneficiary ?? campaign?.summary ?? 'Cùng hỗ trợ những hoạt động cộng đồng và những hoàn cảnh cần được sẻ chia.'}</Text><Text style={s.description}>Kết quả sử dụng khoản đóng góp sẽ được cập nhật khi có báo cáo từ tổ chức.</Text></View></View>
      <View style={s.noteCard}><Bubble icon="document-text-outline" color="#E74387"/><View style={s.noteCopy}><Text accessibilityRole="header" style={s.noteTitle}>Ghi chú / biên nhận</Text><Text style={s.description}>{paid ? 'Khoản đóng góp của bạn đã được hệ thống xác nhận. Cảm ơn bạn đã cùng NOI lan tỏa những điều tốt đẹp.' : cancelled ? 'Yêu cầu này đã hết hạn và chưa nhận đủ tiền. Nếu bạn đã chuyển khoản, hãy gửi yêu cầu hỗ trợ kèm mã đối chiếu.' : 'Khoản đóng góp đang chờ ngân hàng xác nhận. Trạng thái sẽ tự cập nhật.'}</Text></View></View>
      <View style={s.actions}><Pressable accessibilityRole="button" onPress={() => setReceipt(true)} style={[s.receiptButton, { overflow: 'hidden', borderColor: 'transparent' }]}><BrandActionBackground radius={0} disabled={false} /><Text style={[s.receiptText, { color: buttonTheme.buttons.primaryText }]}>Xem biên nhận</Text></Pressable><Pressable accessibilityRole="button" onPress={() => { close(); router.push({ pathname: '/contributions/donate/[id]', params: state === 'pending' ? { id: entry.campaignId, donation: entry.donationId } : { id: entry.campaignId } }); }} style={[s.donateButton, { overflow: 'hidden', borderColor: 'transparent' }]}><BrandActionBackground radius={0} disabled={false} /><LinearGradient colors={buttonTheme.buttons.gradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={s.donateFill}><Text style={[s.donateText, { color: buttonTheme.buttons.primaryText }]}>{state === 'pending' ? 'Xem mã chuyển khoản' : 'Đóng góp lại'}</Text></LinearGradient></Pressable></View>
    </ScrollView>
    <Sheet title="Biên nhận đóng góp" visible={receipt} close={() => setReceipt(false)}><Copy>Mã đối chiếu: {entry.reference}</Copy><Copy>Chiến dịch: {entry.campaignTitle}</Copy><Copy>Tổ chức tiếp nhận: {campaign?.organizationName ?? 'Đang tải…'}</Copy><Copy>Số tiền đã nhận: {formatMoney(entry.receivedAmountVnd)}</Copy><Copy>{paid ? `Ngân hàng xác nhận lúc ${formatDateTime(entry.paidAt)}.` : 'Chưa có xác nhận thanh toán cho khoản này.'}</Copy><Copy>Đây là xác nhận trên ứng dụng, không thay thế chứng từ thuế hoặc hóa đơn của tổ chức tiếp nhận.</Copy><Action title="Sao chép mã đối chiếu" icon="copy-outline" onPress={() => { void Clipboard.setStringAsync(entry.reference).then(() => showMessage('Đã sao chép', entry.reference)); }}/></Sheet>
  </SafeAreaView></LinearGradient></SafeAreaProvider></Modal>;
}
const s = StyleSheet.create({
  fill: { flex: 1 }, header: { minHeight: 59, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 10 }, back: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }, headerTitle: { flex: 1, fontSize: 22, fontWeight: '700', textAlign: 'center', color: '#111629' }, content: { width: '100%', maxWidth: 700, alignSelf: 'center', paddingHorizontal: 14, paddingBottom: 10, gap: 10 }, hero: { borderRadius: 18, padding: 7, paddingBottom: 13, backgroundColor: '#FFFFFFEB', gap: 9 }, heroImage: { width: '100%', aspectRatio: 2.3, maxHeight: 240, overflow: 'hidden', borderRadius: 12 }, placeholder: { backgroundColor: '#FCEAF3', alignItems: 'center', justifyContent: 'center' }, heroTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 9, paddingHorizontal: 3, flexWrap: 'wrap' }, heroTitle: { color: '#141827', fontSize: 20, lineHeight: 26, fontWeight: '700', flexGrow: 1, flexShrink: 1 }, badge: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 9, paddingVertical: 5, borderRadius: 16 }, badgeText: { fontSize: 11 }, description: { color: '#828B98', fontSize: 13, lineHeight: 20 }, details: { backgroundColor: '#FFFFFFEA', paddingHorizontal: 12, borderRadius: 18, paddingVertical: 5 }, row: { flexDirection: 'row', alignItems: 'center', minHeight: 45, gap: 9, paddingVertical: 5 }, divider: { borderTopWidth: 1, borderTopColor: '#F0F0F5' }, bubble: { width: 34, height: 34, borderRadius: 21, alignItems: 'center', justifyContent: 'center' }, rowLabel: { flex: 0.9, color: '#8A929E', fontSize: 12, lineHeight: 17 }, rowValue: { flex: 1.2, fontSize: 13, lineHeight: 19, color: '#202338' }, amount: { color: '#DF3C82', fontSize: 18, fontWeight: '700' }, noteCard: { backgroundColor: '#FFFFFFEB', borderRadius: 18, padding: 13, flexDirection: 'row', alignItems: 'flex-start', gap: 12 }, noteCopy: { flex: 1, gap: 6 }, noteTitle: { color: '#171D2B', fontSize: 17, fontWeight: '700' }, actions: { flexDirection: 'row', gap: 8 }, receiptButton: { flex: 1, minHeight: 44, borderRadius: 27, borderWidth: 1, borderColor: '#E34D8B', alignItems: 'center', justifyContent: 'center', backgroundColor: '#FFFFFFBB', padding: 9 }, receiptText: { color: '#DF3179', fontSize: 14, fontWeight: '700' }, donateButton: { flex: 1, borderRadius: 27, overflow: 'hidden' }, donateFill: { flex: 1, minHeight: 44, padding: 9, alignItems: 'center', justifyContent: 'center' }, donateText: { color: '#FFFFFF', fontSize: 14, fontWeight: '700' },
});

