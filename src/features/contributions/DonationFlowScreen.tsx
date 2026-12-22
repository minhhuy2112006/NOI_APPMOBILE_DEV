import { useEffect, useState, type ReactNode } from 'react';
import { Image, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Switch, View } from 'react-native';
import { Text, TextInput } from '../../components/Text';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';
import * as Clipboard from 'expo-clipboard';
import Ionicons from '@expo/vector-icons/Ionicons';
import { QueryView, SignedIn } from '../../components/AsyncStates';
import { CampaignImage } from '../../components/CampaignImage';
import { CelebrationFireworks } from '../../components/CelebrationFireworks';
import { ActionBackground, Button } from '../../components/ui';
import { requestRaw } from '../../lib/api';
import { errorMessage } from '../../lib/api/client';
import type { CampaignDetail, CreatedDonation, DonationPayment, DonationSummary } from '../../lib/api/types';
import { formatDateTime, formatMoney, formatNumber, timeLeft } from '../../lib/format';
import { keys, useAction, useCampaign, useDonation, useDonationSummary } from '../../lib/queries';
import { theme } from '../../theme/tokens';
import { openAccount } from '../account/navigation';
import { useAssistant, useAssistantContext } from '../assistant/Assistant';
import { KissThanks } from './KissThanks';
import { amountError, donationBlock, isPaid, isWaiting } from './model';

/*
 * Luồng quyên góp: nhập số tiền → xác nhận → chuyển khoản → cảm ơn.
 * Mã khoản quyên góp nằm trên URL (?donation=…) nên có thể mở lại đúng mã chuyển
 * khoản từ Lịch sử. Màn cảm ơn chỉ hiện khi backend báo ngân hàng đã xác nhận.
 */
const PINK = '#E957AE';
const BLUE = '#347CD5';
const NAVY = '#122453';
const TEXT = '#22304A';
const MUTED = '#748097';
const BORDER = '#E8EBF1';
const BG = '#FFFFFF';
const QUICK_AMOUNTS = [20000, 50000, 100000, 200000, 500000];

type IconName = keyof typeof Ionicons.glyphMap;
type Draft = { amount: string; message: string; anonymous: boolean };

export default function DonationFlowScreen() {
  const params = useLocalSearchParams<{ id: string; amount?: string; donation?: string }>();
  const campaign = useCampaign(params.id);
  const summary = useDonationSummary(params.id);
  const [draft, setDraft] = useState<Draft>({ amount: /^\d+$/.test(params.amount ?? '') ? params.amount! : '100000', message: '', anonymous: false });
  const [confirming, setConfirming] = useState(false);
  useAssistantContext('Quyên góp', { donationStep: params.donation ? 'payment' : confirming ? 'confirm' : 'amount', campaignId: params.id });
  const back = () => {
    if (confirming && !params.donation) setConfirming(false);
    else if (router.canGoBack()) router.back();
    else router.replace('/contributions');
  };
  const title = params.donation ? 'Chuyển khoản đóng góp' : confirming ? 'Xác nhận đóng góp' : 'Đóng góp';
  return <SafeAreaView style={s.safe} edges={['top', 'left', 'right', 'bottom']}>
    <View style={s.header}>
      <Pressable accessibilityRole="button" accessibilityLabel="Quay lại" onPress={back} style={s.headerButton}><Ionicons name="chevron-back" size={26} color={NAVY} /></Pressable>
      <Text accessibilityRole="header" numberOfLines={1} style={s.headerTitle}>{title}</Text>
      <View style={s.headerRight}><Ionicons name="heart" size={22} color="#F4B8DB" /></View>
    </View>
    <SignedIn copy="Đăng nhập để NOI ghi nhận và gửi xác nhận khoản đóng góp cho bạn.">
      <QueryView query={campaign}>{item => params.donation
        ? <PaymentStep campaign={item} donationId={params.donation} />
        : <QueryView query={summary}>{limits => {
          const blocked = donationBlock(item);
          if (blocked) return <View style={s.center}><Text style={s.emptyText}>{blocked}</Text><Button title="Xem chiến dịch khác" onPress={() => router.replace('/contributions')} /></View>;
          return confirming
            ? <ConfirmStep campaign={item} draft={draft} />
            : <AmountStep campaign={item} limits={limits} draft={draft} setDraft={setDraft} onContinue={() => setConfirming(true)} />;
        }}</QueryView>}</QueryView>
    </SignedIn>
  </SafeAreaView>;
}

function CampaignMiniCard({ campaign, compact = false }: { campaign: CampaignDetail; compact?: boolean }) {
  return <View style={s.campaignCard}>
    <CampaignImage value={campaign.coverImageUrl} category={campaign.category} style={compact ? s.campaignImageSmall : s.campaignImage} />
    <View style={s.campaignCopy}>
      {!compact && campaign.category ? <View style={s.categoryBadge}><Text style={s.categoryText}>{campaign.category}</Text></View> : null}
      <Text numberOfLines={compact ? 2 : 3} style={s.campaignTitle}>{campaign.title}</Text>
      <Text style={s.campaignOrg}>{campaign.organizationName}</Text>
      {!compact && <View style={s.donorRow}><Ionicons name="people-outline" size={15} color={MUTED} /><Text style={s.donorText}>{formatNumber(campaign.donation.donorCount)} người đóng góp</Text></View>}
    </View>
  </View>;
}

function AmountStep({ campaign, limits, draft, setDraft, onContinue }: { campaign: CampaignDetail; limits: DonationSummary; draft: Draft; setDraft: (value: Draft) => void; onContinue: () => void }) {
  const amount = Number(draft.amount);
  const problem = amountError(amount, limits);
  const quick = QUICK_AMOUNTS.filter(value => !amountError(value, limits));
  return <>
    <KeyboardAvoidingView style={s.fill} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
        <CampaignMiniCard campaign={campaign} />
        <SectionHeading icon="cash-outline" title="Số tiền đóng góp" />
        <View style={s.amountInput}>
          <TextInput accessibilityLabel="Số tiền đóng góp (đồng)" value={draft.amount ? formatNumber(amount) : ''} placeholder="0" keyboardType="number-pad" maxLength={13} onChangeText={text => setDraft({ ...draft, amount: text.replace(/\D/g, '').replace(/^0+/, '') })} style={s.amountInputText} />
          <Text style={s.currency}>đ</Text>
        </View>
        {problem ? <Text accessibilityRole="alert" style={s.problem}>{problem}</Text> : null}
        <View style={s.quickGrid}>{quick.map(value => {
          const selected = amount === value;
          return <Pressable key={value} accessibilityRole="button" accessibilityState={{ selected }} onPress={() => setDraft({ ...draft, amount: String(value) })} style={[s.quickAmount, selected && s.quickAmountSelected]}><Text style={[s.quickAmountText, selected && s.quickAmountTextSelected]}>{formatMoney(value)}</Text></Pressable>;
        })}</View>
        <SectionHeading icon="chatbubble-ellipses-outline" title="Lời nhắn" note="(không bắt buộc)" />
        <View style={s.messageBox}>
          <TextInput accessibilityLabel="Lời nhắn" multiline maxLength={200} value={draft.message} onChangeText={message => setDraft({ ...draft, message })} placeholder="Gửi một lời nhắn yêu thương đến chiến dịch..." placeholderTextColor="#A2AABC" style={s.messageInput} />
          <Text style={s.counter}>{draft.message.length}/200</Text>
        </View>
        {limits.allowAnonymous && <View style={s.anonymousRow}>
          <View style={s.anonymousIcon}><Ionicons name="eye-off-outline" size={22} color={NAVY} /></View>
          <View style={s.fill}><Text style={s.rowTitle}>Đóng góp ẩn danh</Text><Text style={s.rowDescription}>Tên của bạn sẽ không hiển thị công khai.</Text></View>
          <Switch accessibilityLabel="Đóng góp ẩn danh" value={draft.anonymous} onValueChange={anonymous => setDraft({ ...draft, anonymous })} trackColor={{ false: '#E1E5ED', true: '#F3B5D9' }} thumbColor="#FFFFFF" />
        </View>}
        <View style={s.trustBox}><Ionicons name="shield-checkmark" size={25} color={PINK} /><Text style={s.trustText}>Tiền chuyển thẳng vào tài khoản của tổ chức tiếp nhận. Khoản đóng góp hiện trên trang chiến dịch sau khi ngân hàng xác nhận.</Text></View>
      </ScrollView>
    </KeyboardAvoidingView>
    <BottomButton title={problem ? 'Tiếp tục' : `Tiếp tục · ${formatMoney(amount)}`} disabled={!!problem} onPress={onContinue} />
  </>;
}

function ConfirmStep({ campaign, draft }: { campaign: CampaignDetail; draft: Draft }) {
  const message = draft.message.trim();
  const create = useAction(
    () => requestRaw<CreatedDonation>(`/campaigns/${campaign.id}/donations`, { method: 'POST', body: { amountVnd: Number(draft.amount), anonymous: draft.anonymous, ...(message ? { message } : {}) } }),
    [keys.donations],
  );
  return <>
    <ScrollView style={s.fill} showsVerticalScrollIndicator={false} contentContainerStyle={s.content}>
      <CampaignMiniCard campaign={campaign} compact />
      <View style={s.confirmTable}>
        <ConfirmRow label="Số tiền đóng góp" value={formatMoney(Number(draft.amount))} highlight />
        <ConfirmRow label="Đơn vị tiếp nhận" value={campaign.organizationName} />
        <ConfirmRow label="Hình thức" value="Chuyển khoản ngân hàng (VietQR)" />
        {message ? <ConfirmRow label="Lời nhắn" value={message} /> : null}
        <ConfirmRow label="Hiển thị tên" value={draft.anonymous ? 'Ẩn danh' : 'Công khai'} last />
      </View>
      <View style={s.noteBox}><Ionicons name="information-circle" size={22} color={BLUE} /><View style={s.fill}><Text style={s.noteTitle}>Bước tiếp theo</Text><Text style={s.noteText}>NOI tạo mã QR và nội dung chuyển khoản riêng cho bạn. Chưa có khoản tiền nào bị trừ ở bước này.</Text></View></View>
      {create.error ? <Text accessibilityRole="alert" style={s.problem}>{errorMessage(create.error)}</Text> : null}
    </ScrollView>
    <BottomButton title={create.isPending ? 'Đang tạo mã…' : 'Tạo mã chuyển khoản'} disabled={create.isPending} onPress={() => create.mutate(undefined, { onSuccess: created => router.setParams({ donation: created.donationId }) })} />
  </>;
}

function PaymentStep({ campaign, donationId }: { campaign: CampaignDetail; donationId: string }) {
  const query = useDonation(donationId);
  return <QueryView query={query} loading="Đang mở mã chuyển khoản…">{donation => {
    if (isPaid(donation.donationStatus)) return <SuccessStep campaign={campaign} donation={donation} />;
    if (!isWaiting(donation.donationStatus)) return <ExpiredStep campaign={campaign} donation={donation} />;
    const remaining = donation.amountVnd - donation.receivedAmountVnd;
    const partial = donation.donationStatus === 'PARTIALLY_PAID';
    return <>
      <ScrollView style={s.fill} showsVerticalScrollIndicator={false} contentContainerStyle={s.content}>
        <CampaignMiniCard campaign={campaign} compact />
        {partial && <View style={s.paymentNotice}><Ionicons name="alert-circle" size={23} color={BLUE} /><Text style={s.paymentNoticeText}>Đã nhận {formatMoney(donation.receivedAmountVnd)}. Vui lòng chuyển thêm {formatMoney(remaining)} với cùng nội dung để hoàn tất.</Text></View>}
        <BankTransferCard donation={donation} amount={remaining} showQr={!partial} />
        <View style={s.noteBox}><Ionicons name="time-outline" size={22} color={BLUE} /><View style={s.fill}><Text style={s.noteTitle}>Đang chờ ngân hàng xác nhận</Text><Text style={s.noteText}>Giữ nguyên nội dung chuyển khoản để hệ thống ghi nhận tự động. Trang này tự cập nhật; bạn có thể đóng lại và xem tiếp trong Lịch sử quyên góp.{donation.expiresAt ? ` ${timeLeft(donation.expiresAt)} để chuyển khoản.` : ''}</Text></View></View>
      </ScrollView>
      <BottomButton title={query.isFetching ? 'Đang kiểm tra…' : 'Tôi đã chuyển khoản, kiểm tra lại'} onPress={() => void query.refetch()} />
    </>;
  }}</QueryView>;
}

function BankTransferCard({ donation, amount, showQr }: { donation: DonationPayment; amount: number; showQr: boolean }) {
  const [qrFailed, setQrFailed] = useState(false);
  return <View style={s.bankCard}>
    <View style={s.bankHeader}><Ionicons name="business-outline" size={22} color={BLUE} /><Text style={s.bankHeaderTitle}>Thông tin chuyển khoản</Text><Text style={s.vietqr}>VIETQR</Text></View>
    {showQr && donation.qrUrl && !qrFailed && <View style={s.qrWrap}><Image accessibilityLabel="Mã QR chuyển khoản" source={{ uri: donation.qrUrl }} onError={() => setQrFailed(true)} resizeMode="contain" style={s.qr} /></View>}
    {qrFailed && <Text style={s.qrFallback}>Chưa tải được mã QR. Bạn vẫn có thể chuyển khoản theo thông tin bên dưới.</Text>}
    <View style={s.bankInfo}>
      <CopyRow label="Số tiền" value={formatMoney(amount)} copy={String(amount)} />
      <CopyRow label="Ngân hàng" value={donation.recipientBank} />
      <CopyRow label="Số tài khoản" value={donation.recipientAccountNumber} copy={donation.recipientAccountNumber} />
      <CopyRow label="Tên tài khoản" value={donation.recipientAccountHolderName} />
      <CopyRow label="Nội dung chuyển khoản" value={donation.transferDescription} copy={donation.transferDescription} />
    </View>
  </View>;
}

function CopyRow({ label, value, copy }: { label: string; value: string | null; copy?: string | null }) {
  const [copied, setCopied] = useState(false);
  const run = async () => { await Clipboard.setStringAsync(copy!); setCopied(true); };
  return <View style={s.copyRow}>
    <View style={s.fill}><Text style={s.bankLabel}>{label}</Text><Text selectable style={copy ? s.accountNumber : s.bankValue}>{value ?? 'Chưa cập nhật'}</Text></View>
    {copy ? <Pressable accessibilityRole="button" accessibilityLabel={`Sao chép ${label.toLowerCase()}`} onPress={() => void run().catch(() => setCopied(false))} style={s.copyButton}><Ionicons name={copied ? 'checkmark' : 'copy-outline'} size={18} color={BLUE} /><Text style={s.transferCodeText}>{copied ? 'Đã chép' : 'Chép'}</Text></Pressable> : null}
  </View>;
}

function ExpiredStep({ campaign, donation }: { campaign: CampaignDetail; donation: DonationPayment }) {
  return <ScrollView contentContainerStyle={s.content}>
    <CampaignMiniCard campaign={campaign} compact />
    <View style={s.paymentNotice}><Ionicons name="time-outline" size={23} color={BLUE} /><Text style={s.paymentNoticeText}>Mã chuyển khoản này đã hết hạn. Nếu bạn đã chuyển tiền, hãy gửi yêu cầu hỗ trợ kèm mã {donation.reference}.</Text></View>
    <View style={s.stack}>
      <Button title="Tạo khoản đóng góp mới" onPress={() => router.replace({ pathname: '/contributions/donate/[id]', params: { id: campaign.id, amount: String(donation.amountVnd) } })} />
      <Button title="Liên hệ hỗ trợ" onPress={() => openAccount('support')} />
    </View>
  </ScrollView>;
}

function SuccessStep({ campaign, donation }: { campaign: CampaignDetail; donation: DonationPayment }) {
  const setBottomInset = useFooterInset();
  const [fireworks, setFireworks] = useState(true);
  return <>
    {fireworks && <CelebrationFireworks onFinish={() => setFireworks(false)} />}
    <ScrollView contentContainerStyle={s.successContent} showsVerticalScrollIndicator={false}>
      <KissThanks />
      <Text accessibilityRole="header" style={s.successTitle}>Cảm ơn bạn{'\n'}đã đóng góp!</Text>
      <Text style={s.successDescription}>Sự chung tay của bạn giúp tạo nên những thay đổi tích cực cho cộng đồng.</Text>
      <View style={s.receiptCard}>
        <CampaignMiniCard campaign={campaign} compact />
        <ConfirmRow label="Số tiền đã nhận" value={formatMoney(donation.receivedAmountVnd)} highlight />
        <ConfirmRow label="Thời gian" value={formatDateTime(donation.paidAt)} />
        <ConfirmRow label="Mã đối chiếu" value={donation.reference} />
        <ConfirmRow label="Đơn vị tiếp nhận" value={campaign.organizationName} />
        {donation.message ? <ConfirmRow label="Lời nhắn" value={donation.message} /> : null}
        <ConfirmRow label="Hiển thị tên" value={donation.anonymous ? 'Ẩn danh' : 'Công khai'} last />
      </View>
      <View style={s.successNotice}><Ionicons name="heart" size={25} color={PINK} /><Text style={s.successNoticeText}>Ngân hàng đã xác nhận khoản đóng góp. Bạn xem lại biên nhận bất cứ lúc nào trong Lịch sử quyên góp.</Text></View>
    </ScrollView>
    <View style={s.successFooter} onLayout={event => setBottomInset(event.nativeEvent.layout.height)}>
      <FooterButton title="Xem lịch sử" onPress={() => router.replace({ pathname: '/account/[section]', params: { section: 'donations' } })} />
      <FooterButton title="Về chiến dịch" onPress={() => router.replace({ pathname: '/contributions/[id]', params: { id: campaign.id } })} />
    </View>
  </>;
}

function FooterButton({ title, onPress }: { title: string; onPress: () => void }) {
  return <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [s.successAction, { opacity: pressed ? 0.75 : 1 }]}><ActionBackground radius={12} /><Text style={s.successActionText}>{title}</Text></Pressable>;
}

function ConfirmRow({ label, value, highlight = false, last = false }: { label: string; value: string; highlight?: boolean; last?: boolean }) {
  return <View style={[s.confirmRow, last && { borderBottomWidth: 0 }]}><Text style={s.confirmLabel}>{label}</Text><Text style={[s.confirmValue, highlight && s.confirmHighlight]}>{value}</Text></View>;
}

function SectionHeading({ icon, title, note }: { icon: IconName; title: string; note?: ReactNode }) {
  return <View style={s.sectionHeading}><Ionicons name={icon} size={22} color={PINK} /><Text style={s.sectionHeadingText}>{title}</Text>{note ? <Text style={s.sectionNote}>{note}</Text> : null}</View>;
}

function useFooterInset() {
  const { setBottomInset } = useAssistant();
  useEffect(() => () => setBottomInset(0), [setBottomInset]);
  return setBottomInset;
}

function BottomButton({ title, onPress, disabled = false }: { title: string; onPress: () => void; disabled?: boolean }) {
  const setBottomInset = useFooterInset();
  return <View style={s.bottomBar} onLayout={event => setBottomInset(event.nativeEvent.layout.height)}><Pressable accessibilityRole="button" accessibilityState={{ disabled }} disabled={disabled} onPress={onPress} style={[s.continueButton, s.continuePressable]}>
    {({ pressed }) => <><ActionBackground radius={14} pressed={pressed} disabled={disabled} /><Text style={[s.continueButtonText, { color: disabled ? theme.buttons.disabledText : theme.buttons.primaryText }]}>{title}</Text><Ionicons name="arrow-forward" size={21} color={disabled ? theme.buttons.disabledText : theme.buttons.primaryText} /></>}
  </Pressable></View>;
}

const s = StyleSheet.create({
  fill: { flex: 1 },
  stack: { gap: 10 },
  problem: { marginTop: 6, marginBottom: 6, fontSize: 12, lineHeight: 18, color: '#B12C5F' },
  qrWrap: { alignItems: 'center', paddingVertical: 14 },
  qr: { width: 240, height: 240 },
  qrFallback: { padding: 14, fontSize: 12, lineHeight: 18, color: MUTED },
  copyRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 7 },
  copyButton: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 10, borderRadius: 8, backgroundColor: '#EFF7FF' },
  successFooter: { flexDirection: 'row', gap: 9, paddingHorizontal: 18, paddingTop: 8, paddingBottom: 6 },
  successAction: { flex: 1, minHeight: 40, borderRadius: 12, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 8, paddingVertical: 10 },
  successActionText: { fontSize: 13, lineHeight: 18, fontWeight: '600', color: '#FFFFFF', textAlign: 'center' },
  safe: {
    flex: 1,
    backgroundColor: BG,
  },
  center: {
    flex: 1,
    gap: 16,
    padding: 24,
    justifyContent: "center",
    alignItems: "center",
  },
  emptyText: {
    fontSize: 15,
    color: MUTED,
  },
  header: {
    height: 58,
    flexDirection: "row",
    alignItems: "center",
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: BORDER,
    paddingHorizontal: 12,
    backgroundColor: "#FFFFFF",
  },
  headerButton: {
    width: 42,
    height: 42,
    justifyContent: "center",
    alignItems: "flex-start",
  },
  headerTitle: {
    flex: 1,
    textAlign: "center",
    fontSize: 17,
    fontWeight: "800",
    color: NAVY,
  },
  headerRight: {
    width: 42,
    alignItems: "flex-end",
  },
  content: {
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 8,
  },
  campaignCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginBottom: 10,
  },
  campaignImage: {
    width: 120,
    height: 130,
    borderRadius: 12,
  },
  campaignImageSmall: {
    width: 82,
    height: 68,
    borderRadius: 10,
  },
  campaignCopy: {
    flex: 1,
    justifyContent: "center",
  },
  categoryBadge: {
    alignSelf: "flex-start",
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
    backgroundColor: "#FDEAF5",
    marginBottom: 6,
  },
  categoryText: {
    fontSize: 11,
    fontWeight: "700",
    color: PINK,
  },
  campaignTitle: {
    fontSize: 17,
    lineHeight: 22,
    fontWeight: "800",
    color: NAVY,
  },
  campaignOrg: {
    marginTop: 5,
    fontSize: 11.5,
    lineHeight: 16,
    color: MUTED,
  },
  donorRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    marginTop: 7,
  },
  donorText: {
    fontSize: 11,
    color: MUTED,
  },
  sectionHeading: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    marginTop: 2,
    marginBottom: 6,
  },
  sectionHeadingText: {
    fontSize: 15,
    fontWeight: "800",
    color: NAVY,
  },
  sectionNote: {
    fontSize: 11.5,
    color: MUTED,
  },
  amountInput: {
    height: 64,
    borderWidth: 1,
    borderColor: "#DDE1E9",
    borderRadius: 10,
    paddingHorizontal: 16,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFFFFF",
  },
  amountInputText: {
    flex: 1, minWidth: 0,
    fontSize: 28,
    fontWeight: "500",
    color: NAVY,
  },
  currency: {
    fontSize: 22,
    color: MUTED,
  },
  quickGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginTop: 10,
    marginBottom: 20,
  },
  quickAmount: {
    width: "31.5%",
    minHeight: 45,
    borderWidth: 1,
    borderColor: BORDER,
    borderRadius: 9,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#FFFFFF",
  },
  quickAmountSelected: {
    borderColor: theme.buttons.text,
    backgroundColor: theme.buttons.secondaryBackground,
  },
  quickAmountText: {
    fontSize: 13,
    fontWeight: "600",
    color: NAVY,
  },
  quickAmountTextSelected: {
    color: theme.buttons.text,
  },
  messageBox: {
    height: 100,
    borderWidth: 1,
    borderColor: BORDER,
    borderRadius: 10,
    padding: 12,
    marginBottom: 8,
    backgroundColor: "#FFFFFF",
  },
  messageInput: {
    flex: 1,
    textAlignVertical: "top",
    fontSize: 13,
    lineHeight: 19,
    color: TEXT,
  },
  counter: {
    textAlign: "right",
    fontSize: 11,
    color: "#98A1B3",
  },
  anonymousRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 12,
  },
  anonymousIcon: {
    width: 30,
    alignItems: "center",
  },
  rowTitle: {
    fontSize: 14,
    fontWeight: "700",
    color: NAVY,
  },
  rowDescription: {
    marginTop: 3,
    fontSize: 11,
    lineHeight: 15,
    color: MUTED,
  },
  trustBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: "#FFF1FA",
    borderRadius: 10,
    padding: 11,
    marginTop: 12,
  },
  trustText: {
    flex: 1,
    fontSize: 11.5,
    lineHeight: 17,
    color: TEXT,
  },
  confirmTable: {
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: BORDER,
    marginBottom: 18,
  },
  confirmRow: {
    minHeight: 50,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 20,
    borderBottomWidth: 1,
    borderBottomColor: BORDER,
    paddingVertical: 10,
  },
  confirmLabel: {
    fontSize: 12,
    color: MUTED,
  },
  confirmValue: {
    flex: 1,
    textAlign: "right",
    fontSize: 12,
    fontWeight: "600",
    color: NAVY,
  },
  confirmHighlight: {
    fontSize: 18,
    fontWeight: "800",
    color: BLUE,
  },
  bankCard: {
    borderWidth: 1,
    borderColor: BORDER,
    borderRadius: 11,
    overflow: "hidden",
    marginBottom: 14,
    backgroundColor: "#FFFFFF",
  },
  bankHeader: {
    height: 47,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 12,
    backgroundColor: "#F8FBFF",
  },
  bankHeaderTitle: {
    flex: 1,
    fontSize: 14,
    fontWeight: "700",
    color: NAVY,
  },
  vietqr: {
    fontSize: 17,
    fontWeight: "900",
    color: "#D71920",
  },
  bankInfo: {
    paddingHorizontal: 14,
    paddingBottom: 10,
  },
  bankLabel: {
    marginTop: 5,
    fontSize: 11,
    color: MUTED,
  },
  bankValue: {
    marginTop: 1,
    fontSize: 11,
    lineHeight: 15,
    fontWeight: "600",
    color: NAVY,
  },
  accountNumber: {
    fontSize: 15,
    fontWeight: "800",
    color: NAVY,
  },
  transferCodeText: {
    fontSize: 12,
    fontWeight: "700",
    color: BLUE,
  },
  noteBox: {
    flexDirection: "row",
    gap: 9,
    padding: 12,
    borderRadius: 10,
    backgroundColor: "#EEF7FF",
  },
  noteTitle: {
    fontSize: 13,
    fontWeight: "700",
    color: NAVY,
  },
  noteText: {
    marginTop: 4,
    fontSize: 11,
    lineHeight: 16,
    color: MUTED,
  },
  paymentNotice: {
    flexDirection: "row",
    gap: 9,
    padding: 14,
    borderRadius: 10,
    backgroundColor: "#F2F8FF",
    marginBottom: 14,
  },
  paymentNoticeText: {
    flex: 1,
    fontSize: 12,
    lineHeight: 18,
    color: TEXT,
  },
  bottomBar: {
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 18,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: BORDER,
    backgroundColor: "#FFFFFF",
  },
  continueButton: {
    height: 54,
    borderRadius: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
  },
  continueButtonText: {
    fontSize: 16,
    fontWeight: "800",
    color: theme.buttons.primaryText,
  },
  successContent: {
    paddingHorizontal: 18,
    paddingTop: 14,
    paddingBottom: 12,
  },
  successTitle: {
    marginTop: 8,
    textAlign: "center",
    fontSize: 27,
    lineHeight: 33,
    fontWeight: "900",
    color: NAVY,
  },
  successDescription: {
    marginTop: 8,
    textAlign: "center",
    fontSize: 13,
    lineHeight: 19,
    color: MUTED,
    paddingHorizontal: 20,
  },
  receiptCard: {
    marginTop: 20,
    borderWidth: 1,
    borderColor: BORDER,
    borderRadius: 14,
    padding: 12,
    backgroundColor: "#FFFFFF",
  },
  successNotice: {
    marginTop: 16,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    padding: 12,
    borderRadius: 10,
    backgroundColor: "#FFF1FA",
  },
  successNoticeText: {
    flex: 1,
    fontSize: 11.5,
    lineHeight: 17,
    color: TEXT,
  },
  continuePressable: {
    borderRadius: 14,
    overflow: "hidden",
  },
});
