import { ShortList } from '../../components/ShortList';
import { useState, type PropsWithChildren } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Text, TextInput } from '../../components/Text';
import { LinearGradient } from 'expo-linear-gradient';
import { router, Stack } from 'expo-router';
import Ionicons from '@expo/vector-icons/Ionicons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ActionBackground, FilterBar } from '../../components/ui';
import { CampaignImage } from '../../components/CampaignImage';
import { QueryView, SignedIn } from '../../components/AsyncStates';
import { request } from '../../lib/api';
import { errorMessage } from '../../lib/api/client';
import { formatMoney as money, formatNumber } from '../../lib/format';
import { keys, useAction, useCampaigns } from '../../lib/queries';
import { useDebounced } from '../../lib/useDebounced';
import { CoinToss } from './CoinToss';
import { openAccount } from '../account/navigation';
import { medicalFilters, medicalFormValid, medicalState, medicalTicket, type MedicalFilter } from './model';
import { ScreenHeader } from '../../components/ScreenHeader';
import { theme } from '../../theme/tokens';


const pink = theme.colors.primary;
const navy = theme.colors.text;
const digits = (text: string) => text.replace(/\D/g, '').replace(/^0+/, '');
const grouped = (text: string) => text ? formatNumber(Number(text)) : '';

function Frame({ title, children, onBack }: PropsWithChildren<{ title: string; onBack?: () => void }>) {
  return <LinearGradient colors={theme.gradients.page} style={s.fill}>
    <Stack.Screen options={{ headerShown: false }} />
    <SafeAreaView style={s.fill}>
      <ScreenHeader title={title} fallback="/contributions" onBack={onBack} />
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={s.content}>{children}</ScrollView>
    </SafeAreaView>
  </LinearGradient>;
}

function Button({ title, onPress, disabled = false }: { title: string; onPress: () => void; disabled?: boolean }) {
  return <Pressable accessibilityRole="button" accessibilityState={{ disabled }} disabled={disabled} onPress={onPress} style={s.compactButton}>
    {({ pressed }) => <><ActionBackground radius={12} pressed={pressed} disabled={disabled} /><Text style={[s.compactButtonText, disabled && { color: theme.buttons.disabledText }]}>{title}</Text></>}
  </Pressable>;
}

function Card({ children }: PropsWithChildren) {
  return <View style={s.card}>{children}</View>;
}

export function CompanionScreen() {
  const [amount, setAmount] = useState('50000');
  // Quỹ vận hành là một chiến dịch riêng do NOI mở, nên tiền không lẫn với quyên góp cho hoàn cảnh.
  const query = useCampaigns({ donation: 'true', category: 'Vận hành NOI' });
  const fund = query.data?.items.find(item => item.donation.open);
  const value = Number(amount);
  const valid = /^\d+$/.test(amount) && Number.isSafeInteger(value) && value >= 10000 && value <= 100000000;

  return <Frame key="companion" title="Thùng đồng hành NOI">
    <LinearGradient colors={theme.gradients.panel} style={s.fundHero}>
      <Text style={s.eyebrow}>GÓP NHỎ • ĐỒNG HÀNH DÀI LÂU</Text>
      <Text style={[s.title, { textAlign: 'center' }]}>Nuôi dưỡng những{ '\n' }<Text style={s.accent}>kết nối tốt đẹp.</Text></Text>
      <CoinToss />
      <Text style={s.centerBody}>Cùng NOI duy trì máy chủ và chăm sóc ứng dụng mỗi ngày.</Text>
    </LinearGradient>
    <View style={s.fundPanel}>
      <View style={s.row}><Text style={[s.heading, s.flex]}>Bạn muốn góp bao nhiêu?</Text><Ionicons name="heart-outline" size={23} color={pink} /></View>
      <View style={s.amounts}>{[20000, 50000, 100000, 200000].map(n => <Pressable key={n} accessibilityRole="button" accessibilityState={{ selected: value === n }} onPress={() => setAmount(String(n))} style={[s.amount, s.amountChoice, value === n && s.selected]}><Text style={[s.amountText, value === n && { color: pink }]}>{money(n)}</Text></Pressable>)}</View>
      <View style={[s.search, s.amountField]}><TextInput accessibilityLabel="Số tiền ủng hộ" keyboardType="number-pad" value={grouped(amount)} onChangeText={text => setAmount(digits(text))} maxLength={13} style={s.searchInput} placeholder="Số tiền khác" /><Text style={s.small}>VNĐ</Text></View>
      {!valid && <Text accessibilityRole="alert" style={s.error}>Nhập từ 10.000đ đến 100.000.000đ.</Text>}
      {fund ? <Button title="Tiếp tục ủng hộ" disabled={!valid} onPress={() => router.push({ pathname: '/contributions/donate/[id]', params: { id: fund.id, amount } })} /> : <Text style={s.centerBody}>{query.isPending ? 'Đang kiểm tra quỹ vận hành…' : query.error ? errorMessage(query.error) : 'NOI chưa mở nhận ủng hộ vận hành. Bạn có thể đóng góp cho các chiến dịch đang gây quỹ.'}</Text>}
      {!fund && !query.isPending && <Button title="Xem chiến dịch đang gây quỹ" onPress={() => router.replace('/contributions')} />}
      
    </View>
    <Text style={s.heading}>Mỗi đồng đều có một ý nghĩa</Text>
    <View style={s.purposeGrid}>
      {([
        ['cloud-outline', 'Máy chủ', 'Duy trì kết nối'],
        ['construct-outline', 'Bảo trì', 'Cải thiện ứng dụng'],
        ['people-outline', 'Cộng đồng', 'Hỗ trợ người dùng'],
      ] as const).map(([icon, title, subtitle]) => <View key={title} style={s.purpose}><Ionicons name={icon} size={24} color={pink} /><Text style={s.purposeTitle}>{title}</Text><Text style={s.purposeCopy}>{subtitle}</Text></View>)}
    </View>
    <View style={s.note}><Ionicons name="receipt-outline" size={22} color={pink} /><View style={s.flex}><Text style={s.entryTitle}>Rõ ràng để cùng đi xa</Text><Text style={s.small}>Khoản ủng hộ vận hành được tách riêng khỏi quyên góp cho các hoàn cảnh.</Text></View></View>
  </Frame>;
}


export function EmergencyMedicalScreen() {
  const [filter, setFilter] = useState<MedicalFilter>('Cần hỗ trợ');
  const [search, setSearch] = useState('');
  const [showProcess, setShowProcess] = useState(false);
  const query = useCampaigns({ donation: 'any', category: 'Y tế', q: useDebounced(search.trim()) || undefined });
  const cases = (query.data?.items ?? []).filter(item => medicalState(item) === filter);
  return <Frame title="Y tế khẩn cấp">
    <View style={s.medicalIntro}>
      <View style={s.flex}><Text style={s.medicalEyebrow}>CÙNG TRAO CƠ HỘI CHỮA LÀNH</Text><Text style={s.title}>Kịp thời sẻ chia.{ '\n' }<Text style={s.accent}>Nối dài hy vọng.</Text></Text></View>
      <View style={s.medicalBadge}><Ionicons name="medkit-outline" size={30} color={theme.colors.muted} /></View>
    </View>
    <Text style={s.body}>Hỗ trợ người bệnh khó khăn qua hồ sơ điều trị được đối chiếu với bệnh viện.</Text>
    <View style={s.search}><Ionicons name="search-outline" size={20} color={theme.colors.muted} /><TextInput accessibilityLabel="Tìm hồ sơ y tế" value={search} onChangeText={setSearch} placeholder="Tên hồ sơ hoặc bệnh viện…" style={s.searchInput} /></View>
    <FilterBar bleed={16} value={filter} onChange={setFilter} options={medicalFilters.map(label => ({ value: label, label }))} />
    <View style={s.row}><Text style={[s.heading, s.flex]}>Hồ sơ hỗ trợ</Text><Text style={s.small}>{cases.length} hồ sơ</Text></View>
    <QueryView query={query}>{() => cases.length ? <ShortList items={cases} key={filter} pages={query}>{item => <Pressable key={item.id} accessibilityRole="button" accessibilityLabel={`Xem hồ sơ ${item.title}`} onPress={() => router.push({ pathname: '/contributions/[id]', params: { id: item.id } })}><Card>
      <CampaignImage value={item.coverImageUrl} category={item.category} style={{ width: '100%', aspectRatio: 2.2, borderRadius: 12 }} />
      <Text style={s.entryTitle}>{item.title}</Text>
      <Text numberOfLines={3} style={s.body}>{item.summary}</Text>
      <Text style={[s.entryTitle, { color: pink }]}>{money(item.donation.raisedAmountVnd)}{item.donation.goalAmountVnd ? ` / ${money(item.donation.goalAmountVnd)}` : ''}</Text>
    </Card></Pressable>}</ShortList> : <Card>
      <View style={s.emptyArt}><Ionicons name="folder-open-outline" size={32} color={theme.colors.subtle} /></View>
      <Text style={[s.entryTitle, { textAlign: 'center' }]}>{search.trim() ? 'Chưa tìm thấy hồ sơ phù hợp' : filter === 'Cần hỗ trợ' ? 'Chưa có hồ sơ được xác minh' : filter === 'Đủ kinh phí' ? 'Chưa có hồ sơ đủ kinh phí' : 'Chưa có hồ sơ đã giải ngân'}</Text>
      <Text style={s.centerBody}>Hồ sơ sẽ hiển thị sau khi minh chứng và xác nhận bệnh viện được kiểm tra.</Text>
    </Card>}</QueryView>
    <LinearGradient colors={theme.gradients.panel} style={s.requestBanner}>
      <View style={s.row}><View style={s.round}><Ionicons name="document-text-outline" size={23} color={theme.colors.muted} /></View><View style={s.flex}><Text style={s.entryTitle}>Cần hỗ trợ cho người thân?</Text><Text style={s.small}>Chuẩn bị thông tin và minh chứng.</Text></View></View>
      <Button title="Chuẩn bị hồ sơ" onPress={() => router.push('/contributions/medical-request')} />
    </LinearGradient>
    <Pressable accessibilityRole="button" accessibilityState={{ expanded: showProcess }} onPress={() => setShowProcess(v => !v)} style={s.processToggle}><Ionicons name="shield-checkmark-outline" size={22} color={theme.colors.muted} /><Text style={[s.entryTitle, s.flex]}>Hồ sơ được xác minh thế nào?</Text><Ionicons name={showProcess ? 'chevron-up' : 'chevron-down'} size={18} color={theme.colors.muted} /></Pressable>
    {showProcess && <Card>
      {['Tiếp nhận minh chứng điều trị', 'Đối chiếu xác nhận bệnh viện', 'Công khai nhu cầu đã xác minh', 'Cập nhật giải ngân và chứng từ'].map((label, index) => <View key={label} style={s.row}><View style={s.step}><Text style={s.stepText}>{index + 1}</Text></View><Text style={[s.body, s.flex]}>{label}</Text></View>)}
      <Text style={s.small}>Thời gian xử lý phụ thuộc việc xác minh và phối hợp với bệnh viện; không tự động giải ngân chỉ từ thao tác gửi hồ sơ.</Text>
    </Card>}
    
  </Frame>;
}

export function MedicalRequestScreen() {
  return <Frame title="Gửi hồ sơ"><SignedIn copy="Đăng nhập để gửi hồ sơ và theo dõi phản hồi của NOI."><MedicalForm /></SignedIn></Frame>;
}
function MedicalForm() {
  const [form, setForm] = useState({ contact: '', phone: '', relationship: '', hospital: '', cost: '', summary: '' });
  const [checked, setChecked] = useState<string[]>([]);
  const [review, setReview] = useState(false);
  const fields = [
    ['contact', 'Họ tên người liên hệ', 'Người bệnh hoặc người đại diện'],
    ['phone', 'Số điện thoại liên hệ', 'Số điện thoại tại Việt Nam'],
    ['relationship', 'Quan hệ với người bệnh', 'Bản thân, cha/mẹ, người thân…'],
    ['hospital', 'Bệnh viện đang điều trị', 'Nhập tên bệnh viện'],
    ['cost', 'Chi phí cần hỗ trợ (VNĐ)', 'Theo dự toán từ bệnh viện'],
    ['summary', 'Nội dung cần hỗ trợ', 'Mô tả ngắn gọn nhu cầu hỗ trợ'],
  ] as const;
  const valid = medicalFormValid(form);
  const send = useAction(() => request<unknown>('/support/tickets', { method: 'POST', body: medicalTicket(form, checked) }), [keys.tickets]);
  if (send.isSuccess) return <Card><Text accessibilityRole="header" style={s.heading}>Đã gửi hồ sơ</Text><Text style={s.body}>NOI sẽ liên hệ để đối chiếu minh chứng. Bạn theo dõi phản hồi trong Tài khoản → Hỗ trợ.</Text><Button title="Theo dõi yêu cầu" onPress={() => openAccount('support')} /></Card>;
  return <>
    <Text style={s.title}>Bắt đầu từ{'\n'}<Text style={s.accent}>thông tin rõ ràng.</Text></Text>
    <Text style={s.body}>Chuẩn bị thông tin liên hệ, chi phí điều trị và các minh chứng cần thiết.</Text>
    <Card>
      {fields.map(([key, label, placeholder]) => <View key={key} style={{ gap: 7 }}>
        <Text style={s.label}>{label}</Text>
        <TextInput accessibilityLabel={label} placeholder={placeholder} placeholderTextColor={theme.colors.muted} value={key === 'cost' ? grouped(form.cost) : form[key]} onChangeText={text => { setReview(false); setForm(previous => ({ ...previous, [key]: key === 'cost' ? digits(text) : text })); }} keyboardType={key === 'phone' ? 'phone-pad' : key === 'cost' ? 'number-pad' : 'default'} multiline={key === 'summary'} maxLength={key === 'summary' ? 500 : key === 'cost' ? 15 : 100} style={[s.input, key === 'summary' && { minHeight: 96, textAlignVertical: 'top' }]} />
      </View>)}
    </Card>
    <Card>
      <Text style={s.heading}>Minh chứng cần chuẩn bị</Text>
      <Text style={s.small}>Đánh dấu các tài liệu bạn đã chuẩn bị.</Text>
      {['Chỉ định điều trị / phẫu thuật', 'Dự toán chi phí từ bệnh viện', 'Đầu mối xác nhận tại bệnh viện', 'Sự đồng ý của người bệnh / đại diện'].map(label => <Pressable key={label} accessibilityRole="checkbox" accessibilityState={{ checked: checked.includes(label) }} onPress={() => setChecked(previous => previous.includes(label) ? previous.filter(item => item !== label) : [...previous, label])} style={[s.row, { minHeight: 44 }]}><Ionicons name={checked.includes(label) ? 'checkbox' : 'square-outline'} color={pink} size={24} /><Text style={[s.body, s.flex]}>{label}</Text></Pressable>)}
      
    </Card>
    <Button title="Kiểm tra thông tin" onPress={() => setReview(true)} />
    {review && <Card><Text accessibilityRole="alert" style={[s.entryTitle, { color: valid ? theme.colors.success : theme.colors.danger }]}>{valid ? 'Thông tin cơ bản đã đầy đủ' : 'Vui lòng kiểm tra lại thông tin'}</Text><Text style={s.body}>{valid ? `Đã chuẩn bị ${checked.length}/4 loại minh chứng. Bấm “Gửi hồ sơ” để NOI tiếp nhận và liên hệ xác minh.` : 'Cần đủ tên, số điện thoại hợp lệ, quan hệ, bệnh viện, chi phí bằng số và mô tả ít nhất 10 ký tự.'}</Text>{send.error ? <Text accessibilityRole="alert" style={s.error}>{errorMessage(send.error)}</Text> : null}{valid && <Button title={send.isPending ? 'Đang gửi…' : 'Gửi hồ sơ'} disabled={send.isPending} onPress={() => send.mutate(undefined)} />}</Card>}
  </>;
}
const s = StyleSheet.create({
  compactButton: { minHeight: 44, paddingHorizontal: 16, paddingVertical: 12, borderRadius: 12, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  compactButtonText: { color: '#FFFFFF', fontSize: 14, lineHeight: 20, fontWeight: '600', textAlign: 'center' },
  fundHero: { padding: 16, gap: 8, borderRadius: 24 },
  fundPanel: { borderRadius: 24, padding: 16, gap: 12, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: theme.colors.border },
  purposeGrid: { flexDirection: 'row', gap: 8 },
  purpose: { flex: 1, minWidth: 0, alignItems: 'center', paddingVertical: 16, paddingHorizontal: 5, gap: 7, backgroundColor: '#FFFFFFBB', borderRadius: 20 },
  purposeTitle: { fontSize: 13, fontWeight: '700', color: navy, textAlign: 'center' },
  purposeCopy: { fontSize: 12, lineHeight: 17, color: theme.colors.muted, textAlign: 'center' },
  medicalIntro: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  medicalEyebrow: { color: theme.colors.muted, fontSize: 12, fontWeight: '700', letterSpacing: 0.4, marginBottom: 9 },
  medicalBadge: { width: 50, height: 62, borderRadius: 20, backgroundColor: theme.soft.blue, alignItems: 'center', justifyContent: 'center' },
  requestBanner: { padding: 16, borderRadius: 20, gap: 14 },
  processToggle: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10, gap: 10 },
  fill: { flex: 1 }, flex: { flex: 1, minWidth: 0 },
  content: { paddingHorizontal: 16, paddingTop: 6, paddingBottom: 12, gap: 12, maxWidth: 640, width: '100%', alignSelf: 'center' },
  eyebrow: { color: theme.colors.muted, fontSize: 12, fontWeight: '700', letterSpacing: 1.3, textAlign: 'center' },
  title: { color: navy, fontSize: 24, lineHeight: 34, fontFamily: 'Lora_400Regular' },
  accent: { color: pink, fontFamily: 'Lora_400Regular_Italic' },
  heading: { color: navy, fontSize: 20, lineHeight: 27, fontWeight: '700' },
  body: { color: theme.colors.muted, fontSize: 15, lineHeight: 23 },
  centerBody: { color: theme.colors.muted, fontSize: 15, lineHeight: 23, textAlign: 'center' },
  small: { color: theme.colors.muted, fontSize: 13, lineHeight: 20 },
  card: { backgroundColor: theme.colors.surface, borderRadius: 24, borderWidth: 1, borderColor: '#FFFFFF', padding: 16, gap: 12 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  round: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.soft.pink },
  entryTitle: { fontSize: 16, lineHeight: 23, fontWeight: '700', color: navy },
  amounts: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  amountField: { borderWidth: 1, borderColor: theme.colors.border, backgroundColor: theme.soft.neutral },
  amountChoice: { flexGrow: 1, flexBasis: '40%', alignItems: 'center' },
  amount: { minHeight: 44, paddingHorizontal: 12, paddingVertical: 10, borderRadius: 22, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: theme.colors.border },
  amountText: { fontSize: 14, color: navy, fontWeight: '600' },
  selected: { borderColor: theme.colors.selectedBorder, backgroundColor: theme.soft.pink },
  label: { color: navy, fontSize: 14, fontWeight: '600' },
  input: { borderWidth: 1, borderColor: theme.colors.border, backgroundColor: theme.soft.neutral, borderRadius: 12, padding: 13, color: navy, fontSize: 15, minHeight: 48 },
  error: { fontSize: 13, color: theme.colors.danger },
  note: { flexDirection: 'row', gap: 10, padding: 12, borderRadius: 12, backgroundColor: theme.soft.blue },
  step: { width: 30, height: 30, borderRadius: 15, backgroundColor: theme.soft.blue, alignItems: 'center', justifyContent: 'center' },
  stepText: { fontWeight: '700', color: theme.colors.muted },
  search: { flexDirection: 'row', alignItems: 'center', gap: 10, borderRadius: 20, backgroundColor: theme.colors.surface, paddingHorizontal: 14 },
  searchInput: { flex: 1, minWidth: 0, minHeight: 50, fontSize: 14, color: navy },
  emptyArt: { alignSelf: 'center', width: 74, height: 74, borderRadius: 37, backgroundColor: theme.soft.blue, alignItems: 'center', justifyContent: 'center' },
});
