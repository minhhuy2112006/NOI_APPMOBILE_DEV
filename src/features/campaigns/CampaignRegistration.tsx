import { router } from 'expo-router';
import { ActionBackground as BrandActionBackground } from '../../components/ui';
import { theme as buttonTheme , theme } from '../../theme/tokens';

import { CelebrationFireworks } from "../../components/CelebrationFireworks";
import { useCallback, useRef, useState, type ComponentProps } from 'react';
import { Keyboard, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { Text, TextInput } from '../../components/Text';
import { LinearGradient } from 'expo-linear-gradient';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import { CampaignImage } from '../../components/CampaignImage';
import { LoadingState } from '../../components/AsyncStates';
import { request } from '../../lib/api';
import { errorMessage } from '../../lib/api/client';
import type { CampaignDetail, Position } from '../../lib/api/types';
import { formatTime, formatDays } from '../../lib/format';
import { keys, useAction, useProfile } from '../../lib/queries';
import { isFull, seatsLabel } from './model';
import { emptyRegistration, normalizePhone, validatePhone, validateRegistration, type RegistrationErrors, type RegistrationForm } from './registration';
import { showMessage } from '../../lib/confirm';

type Icon = ComponentProps<typeof Ionicons>['name'];
const ink = '#081B55';
const muted = '#62739A';
const accents = ['#50669C', '#50669C', '#50669C', '#F39A26'];
const skills = [
  { label: 'Từng tham gia tình nguyện', icon: 'heart-circle-outline' },
  { label: 'Tổ chức sự kiện', icon: 'calendar-outline' },
  { label: 'Chụp ảnh / Quay phim', icon: 'camera-outline' },
  { label: 'Hoạt náo', icon: 'happy-outline' },
  { label: 'Sơ cứu cơ bản', icon: 'medkit-outline' },
  { label: 'Khác', icon: 'ellipsis-horizontal' },
] as const;

function Heading({ icon, title, edit }: { icon: Icon; title: string; edit?: () => void }) {
  return <View style={s.section}><Ionicons name={icon} size={23} color="#FF168D" /><Text accessibilityRole="header" style={s.sectionTitle}>{title}</Text>{edit && <Pressable accessibilityRole="button" accessibilityLabel={'Chỉnh sửa ' + title} onPress={edit} style={s.edit}><Ionicons name="create-outline" size={17} color="#2475F5" /><Text style={s.editLabel}>Chỉnh sửa</Text></Pressable>}</View>;
}
function Action({ label, onPress, secondary = false, inline = false }: { label: string; onPress: () => void; secondary?: boolean; inline?: boolean }) {
  return <Pressable accessibilityRole="button" onPress={onPress} style={(state) => [(({ pressed }) => [s.action, inline && { flex: 1 }, pressed && { opacity: secondary ? 0.8 : 1 }])(state), { overflow: 'hidden', borderColor: 'transparent' }]}>
{({ pressed }) => <><BrandActionBackground radius={0} disabled={false} /><>
{secondary ? <View style={[s.secondary, { backgroundColor: 'transparent', borderColor: 'transparent' }]}><Text style={[s.secondaryText, { color: buttonTheme.buttons.primaryText }]}>{label}</Text></View> : <LinearGradient colors={(pressed ? theme.buttons.pressedGradient : theme.buttons.gradient)} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={s.primary}><Text style={[s.primaryText, { color: buttonTheme.buttons.primaryText }]}>{label}</Text><Ionicons name="chevron-forward" size={18} color={buttonTheme.buttons.primaryText} /></LinearGradient>}
</></>}
</Pressable>;
}

export function CampaignRegistration({ campaign, positions, place, onClose }: { campaign: CampaignDetail; positions: Position[]; place: string; onClose: () => void }) {
  const profile = useProfile().data;
  const [step, setStep] = useState<0 | 1 | 2 | 3>(0);
  const [form, setForm] = useState<RegistrationForm>({ ...emptyRegistration });
  const phone = form.phone ?? profile?.phone ?? '';
  const role = positions.find(item => item.id === form.positionId);
  const submit = useAction(() => request<unknown>(`/campaigns/${campaign.id}/applications`, { method: 'POST', body: { positionId: form.positionId, contactPhone: normalizePhone(phone), skills: form.skills, ...(form.message.trim() ? { motivation: form.message.trim() } : {}) } }), [keys.applications, keys.campaign(campaign.id), keys.campaigns]);
  const [errors, setErrors] = useState<RegistrationErrors>({});
  const [consent, setConsent] = useState(false);
  const [editing, setEditing] = useState(false);
  const [celebrating, setCelebrating] = useState(false);
  const finishCelebration = useCallback(() => setCelebrating(false), []);
  const scroll = useRef<import('react').ComponentRef<typeof ScrollView>>(null);
  const phoneInput = useRef<import('react').ComponentRef<typeof TextInput>>(null);
  const { width, fontScale } = useWindowDimensions();
  const compact = width < 350 || fontScale > 1.25;
  const changeStep = (next: typeof step) => { Keyboard.dismiss(); setStep(next); scroll.current?.scrollTo({ y: 0, animated: false }); };
  const edit = (next: 0 | 1) => { setEditing(true); setConsent(false); changeStep(next); };
  const back = () => {
    if (submit.isPending) return;
    if (editing) { setEditing(false); changeStep(2); return; }
    if (step === 3 || step === 0) { setCelebrating(false); onClose(); return; }
    changeStep(step === 2 ? 1 : 0);
  };
  const setPhone = (value: string) => { setForm(current => ({ ...current, phone: value })); setErrors({}); setConsent(false); };
  const validateFirst = () => {
    const problem = validatePhone(phone);
    setErrors(problem ? { phone: problem } : {});
    if (problem) phoneInput.current?.focus();
    else { changeStep(editing ? 2 : 1); setEditing(false); }
  };
  const next = () => {
    if (step === 0) { validateFirst(); return; }
    if (step === 1) {
      if (!role) { setErrors({ position: 'Chọn vị trí bạn muốn tham gia.' }); scroll.current?.scrollTo({ y: 0, animated: true }); return; }
      setErrors({}); setEditing(false); changeStep(2); return;
    }
    const nextErrors = validateRegistration({ ...form, phone }, consent);
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length) {
      if (nextErrors.phone) changeStep(0);
      else if (nextErrors.position || nextErrors.message) changeStep(1);
      else scroll.current?.scrollToEnd({ animated: true });
      return;
    }
    submit.mutate(undefined, { onSuccess: () => { setCelebrating(true); changeStep(3); }, onError: error => { setErrors({ submit: errorMessage(error) }); scroll.current?.scrollToEnd({ animated: true }); } });
  };
  const showRules = () => showMessage('Quy định tham gia', '• Có mặt đúng thời gian đã đăng ký.\n• Làm theo hướng dẫn của điều phối viên.\n• Tôn trọng người tham gia và giữ gìn khu vực hoạt động.\n• Báo lại ban tổ chức nếu lịch tham gia thay đổi.');
  const summary = <View style={[s.summary, compact && { flexDirection: 'column' }]}>
    <View style={[s.photoFrame, compact && { width: '100%', aspectRatio: 2.3 }]}><CampaignImage value={campaign.coverImageUrl} category={campaign.category} style={StyleSheet.absoluteFill} /></View>
    <View style={s.summaryCopy}><Text style={s.badge}>Tình nguyện viên</Text><Text style={s.campaignTitle}>{campaign.title}</Text>
      <View style={s.detailRow}><Ionicons name="calendar-outline" size={15} color={accents[0]} /><Text style={s.detailText}>{formatDays(campaign.startAt, campaign.endAt)}</Text></View>
      <View style={s.detailRow}><Ionicons name="time-outline" size={15} color={accents[2]} /><Text style={s.detailText}>{formatTime(campaign.startAt)}{campaign.endAt ? `–${formatTime(campaign.endAt)}` : ''}</Text></View>
      <View style={s.detailRow}><Ionicons name="location-outline" size={15} color={accents[1]} /><Text style={s.detailText}>{place}</Text></View>
    </View>
  </View>;
  const tags = (items: string[]) => <View style={s.tags}>{items.length ? items.map(text => <View key={text} style={[s.tag, { backgroundColor: '#FFF0F8' }]}><Text style={[s.tagText, { color: '#F5168B' }]}>{text}</Text></View>) : <Text style={s.body}>Chưa chọn kỹ năng</Text>}</View>;
  const review = (editable: boolean) => <>
    <Heading icon="person-circle-outline" title="Thông tin của bạn" edit={editable ? () => edit(0) : undefined} />
    <View style={s.card}>{([{ label: 'Họ tên', value: profile?.name ?? '', icon: 'person-outline' }, { label: 'Số điện thoại', value: phone.trim(), icon: 'call-outline' }, { label: 'Email', value: profile?.email ?? '', icon: 'mail-outline' }] as const).map(item => <View key={item.label} style={s.reviewRow}><Ionicons name={item.icon} size={21} color={accents[0]} /><View style={s.grow}><Text style={s.small}>{item.label}</Text><Text style={s.value}>{item.value}</Text></View></View>)}</View>
    <Heading icon="people-outline" title="Vị trí tham gia" edit={editable ? () => edit(1) : undefined} />{tags(role ? [role.name] : [])}
    <Heading icon="star-outline" title="Kỹ năng / Kinh nghiệm" edit={editable ? () => edit(1) : undefined} />{tags(form.skills)}
    <Heading icon="chatbox-outline" title="Lời nhắn cho Ban tổ chức" edit={editable ? () => edit(1) : undefined} />
    <View style={s.card}><Text style={s.body}>{form.message.trim() || 'Không có lời nhắn.'}</Text></View>
  </>;
  const footer = (<View style={s.footer}>
            {step < 3 ? <View style={[s.buttons, compact && { flexDirection: 'column' }]}>{step === 2 && <Action inline={!compact} label="Quay lại" secondary onPress={back} />}<Action inline={!compact} label={submit.isPending ? 'Đang gửi…' : step === 2 ? 'Xác nhận đăng ký' : editing ? 'Lưu chỉnh sửa' : 'Tiếp tục'} onPress={next} /></View> : <View style={s.buttons}>
              <Action inline label="Xem đăng ký của tôi" onPress={() => { setCelebrating(false); onClose(); router.push({ pathname: "/account/[section]", params: { section: "registrations" } }); }} />
              <Action inline label="Về trang chiến dịch" secondary onPress={() => { setCelebrating(false); onClose(); }} />
           
</View>}
          </View>);
  return <Modal visible animationType="slide" presentationStyle="fullScreen" statusBarTranslucent navigationBarTranslucent onRequestClose={back}>
    <SafeAreaProvider style={s.fill}>
    <LinearGradient colors={['#FFFCFF', '#FFFFFF', '#F8FCFF']} style={s.fill}>
      <SafeAreaView edges={['top', 'bottom', 'left', 'right']} style={s.fill}>
        <View style={s.header}><Pressable accessibilityRole="button" accessibilityLabel="Quay lại" onPress={back} style={s.back}><Ionicons name="chevron-back" size={25} color={ink} /></Pressable><Text accessibilityRole="header" style={s.headerTitle}>{step === 2 ? 'Xác nhận đăng ký' : step === 3 ? 'Kết quả đăng ký' : 'Đăng ký tham gia'}</Text><View style={{ width: 44 }} /></View>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={s.fill}>
          <ScrollView ref={scroll} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" showsVerticalScrollIndicator={false} contentContainerStyle={s.content}>
            {step === 3 && <View style={s.success}>
              <View style={s.successHalo}><LinearGradient colors={['#FF5FB9', '#9626EB']} style={s.successMark}><Ionicons name="paper-plane-outline" size={34} color="white" /></LinearGradient></View>
              <Text accessibilityRole="header" style={s.successTitle}>Đã gửi đăng ký!</Text>
              <Text style={s.successText}>Cảm ơn bạn đã sẵn sàng góp sức. Ban tổ chức sẽ xem xét và phản hồi cho bạn.</Text>
            </View>}
            {summary}
            {step < 3 && <View style={s.steps}>{['Thông tin', 'Bổ sung', 'Xác nhận'].map((label, index) => <View key={label} style={s.stepItem}><View style={[s.stepCircle, index <= step && s.stepActive]}>{index < step ? <Ionicons name="checkmark" size={15} color="white" /> : <Text style={{ color: index <= step ? 'white' : muted, fontWeight: '700' }}>{index + 1}</Text>}</View><Text style={[s.stepLabel, index === step && { color: ink, fontWeight: '700' }]}>{label}</Text></View>)}</View>}
            {step === 0 && (!profile ? <LoadingState /> : <>
            <Heading icon="person-outline" title="Thông tin của bạn" />
            <Text style={s.body}>Họ tên và email lấy từ tài khoản của bạn. Kiểm tra số điện thoại để ban tổ chức liên hệ.</Text>
            <View style={s.card}>{([{ label: 'Họ tên', value: profile.name, icon: 'person-outline' }, { label: 'Email', value: profile.email, icon: 'mail-outline' }] as const).map(item => <View key={item.label} style={s.reviewRow}><Ionicons name={item.icon} size={21} color={accents[0]} /><View style={s.grow}><Text style={s.small}>{item.label}</Text><Text style={s.value}>{item.value}</Text></View></View>)}</View>
            <Text style={s.label}>Số điện thoại <Text style={s.required}>*</Text></Text>
            <View style={[s.inputRow, errors.phone && s.invalid]}><Ionicons name="call-outline" size={21} color={accents[1]} /><TextInput ref={phoneInput} accessibilityLabel="Số điện thoại, bắt buộc" value={phone} onChangeText={setPhone} placeholder="Nhập số điện thoại" placeholderTextColor="#8792A8" keyboardType="phone-pad" autoComplete="tel" maxLength={24} style={s.input} /></View>
            {errors.phone && <Text accessibilityLiveRegion="polite" style={s.error}>{errors.phone}</Text>}
           
</>)}
            {step === 1 && <>
              <Heading icon="people-outline" title="Vị trí tham gia" /><Text style={s.body}>{positions.length ? "Chọn một vị trí phù hợp với bạn." : "Ban tổ chức chưa mở vị trí nào. Vui lòng quay lại sau."}</Text>
              <View style={s.options}>{positions.map((position, index) => {
              const checked = form.positionId === position.id; const color = checked ? '#F5168B' : '#50669C';
              const taken = isFull(position) && campaign.recruitmentStatus !== 'WAITLIST_ONLY';
              return <Pressable key={position.id} accessibilityRole="radio" accessibilityState={{ checked, disabled: taken }} disabled={taken} onPress={() => { setForm(current => ({ ...current, positionId: position.id })); setErrors({}); setConsent(false); }} style={[s.option, compact && { width: '100%' }, { borderColor: checked ? color : '#E6EBF4', backgroundColor: checked ? '#FFF2F9' : '#F7F9FE', opacity: taken ? 0.5 : 1 }]}><Ionicons name={(['cube-outline', 'hand-left-outline', 'people-outline', 'flag-outline', 'ellipsis-horizontal'] as const)[index % 5]} size={22} color={color} /><Text style={s.optionLabel}>{position.name}{'\n'}<Text style={s.small}>{taken ? 'Đã đủ' : seatsLabel(position)}</Text></Text>{checked && <Ionicons name="checkmark-circle" size={17} color={color} />}</Pressable>;
            })}</View>
            {errors.position && <Text accessibilityLiveRegion="polite" style={s.error}>{errors.position}</Text>}
              <Heading icon="ribbon-outline" title="Kinh nghiệm / Kỹ năng" /><Text style={s.body}>Chọn các kỹ năng bạn có (không bắt buộc).</Text>
              <View style={s.options}>{skills.map(skill => {
                const checked = form.skills.includes(skill.label); const color = checked ? '#F5168B' : '#50669C';
                return <Pressable key={skill.label} accessibilityRole="checkbox" accessibilityState={{ checked }} onPress={() => { setForm(current => ({ ...current, skills: checked ? current.skills.filter(value => value !== skill.label) : [...current.skills, skill.label] })); setConsent(false); }} style={[s.option, compact && { width: '100%' }, { borderColor: checked ? color : '#E6EBF4', backgroundColor: checked ? '#FFF2F9' : '#F7F9FE' }]}><Ionicons name={skill.icon} size={22} color={color} /><Text style={s.optionLabel}>{skill.label}</Text>{checked && <Ionicons name="checkmark-circle" size={17} color={color} />}</Pressable>;
              })}</View>
              <Heading icon="chatbubble-outline" title="Lời nhắn cho Ban tổ chức" /><Text style={s.small}>Không bắt buộc</Text>
              <TextInput accessibilityLabel="Lời nhắn cho Ban tổ chức" value={form.message} onChangeText={message => { setForm(current => ({ ...current, message })); setConsent(false); }} multiline maxLength={300} textAlignVertical="top" placeholder="Bạn có điều gì muốn Ban tổ chức biết?" placeholderTextColor="#8792A8" style={s.message} />
              <Text style={s.counter}>{form.message.length}/300</Text>
           
</>}
            {step === 2 && <>
              {review(true)}
              <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: consent }} onPress={() => { setConsent(!consent); setErrors(current => ({ ...current, consent: undefined })); }} style={s.consent}><Ionicons name={consent ? 'checkbox' : 'square-outline'} size={25} color="#FF168D" /><Text style={[s.body, s.grow]}>Tôi xác nhận có thể tham gia trong thời gian trên và đồng ý với quy định của chiến dịch.</Text></Pressable>
              <Pressable accessibilityRole="button" onPress={showRules} style={s.rules}><Text style={s.editLabel}>Xem quy định</Text></Pressable>
              {(errors.consent || errors.submit) && <Text accessibilityLiveRegion="polite" style={s.error}>{errors.consent || errors.submit}</Text>}
              
           
</>}
            {step === 3 && <>
              <View style={s.statusCard}><Ionicons name="time-outline" size={27} color={accents[3]} /><View style={s.grow}><Text style={s.itemTitle}>Trạng thái đăng ký</Text><Text style={s.pending}>Chờ duyệt</Text><Text style={s.body}>Theo dõi cập nhật trong mục Đăng ký của tôi.</Text></View></View>
              <View style={s.card}><Heading icon="bulb-outline" title="Lưu ý" /><Text style={s.body}>Khi được chọn, bạn cần bấm xác nhận tham gia trong mục “Đăng ký của tôi” trước thời hạn để giữ chỗ.</Text></View>
              {review(false)}
           
</>}
            {step >= 3 && footer}
          </ScrollView>
          {step < 3 && footer}
        </KeyboardAvoidingView>
      </SafeAreaView>
      {step === 3 && celebrating && <CelebrationFireworks onFinish={finishCelebration} />}
    </LinearGradient>
    </SafeAreaProvider>
  </Modal>;
}

const s = StyleSheet.create({
  fill: { flex: 1 }, grow: { flex: 1 }, header: { flexShrink: 0, minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 14, paddingVertical: 8, width: '100%', maxWidth: 680, alignSelf: 'center' }, back: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: 'white' }, headerTitle: { flex: 1, textAlign: 'center', fontSize: 17, lineHeight: 24, fontWeight: '700', color: ink },
  content: { padding: 16, gap: 12, width: '100%', maxWidth: 680, alignSelf: 'center', paddingBottom: 10 },
  summary: { flexDirection: 'row', gap: 12, padding: 10, borderRadius: 16, backgroundColor: '#F4F7FE' }, photoFrame: { width: 92, aspectRatio: 0.8, borderRadius: 12, overflow: 'hidden', alignSelf: 'flex-start' }, photo: { width: '100%', height: '100%' }, summaryCopy: { flex: 1, gap: 7 }, badge: { alignSelf: 'flex-start', color: '#F5168B', backgroundColor: '#FFF0F8', fontSize: 11, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 10 }, campaignTitle: { fontSize: 15, lineHeight: 21, fontWeight: '800', color: ink }, detailRow: { flexDirection: 'row', gap: 7, alignItems: 'flex-start' }, detailText: { flex: 1, fontSize: 11, lineHeight: 16, color: ink },
  steps: { flexDirection: 'row', gap: 7, paddingVertical: 14, borderTopWidth: 1, borderTopColor: '#E8EDF5' }, stepItem: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 6 }, stepCircle: { width: 25, height: 25, borderRadius: 13, backgroundColor: '#E9EDF5', alignItems: 'center', justifyContent: 'center' }, stepActive: { backgroundColor: '#F5168B' }, stepLabel: { flexShrink: 1, color: muted, fontSize: 11, lineHeight: 15 },
  section: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 8 }, sectionTitle: { flex: 1, fontSize: 15, lineHeight: 22, fontWeight: '700', color: ink }, body: { fontSize: 12, lineHeight: 19, color: muted }, small: { fontSize: 11, lineHeight: 17, color: muted }, label: { fontSize: 12, fontWeight: '600', color: ink, marginTop: 8 }, required: { color: '#B44C4C' }, inputRow: { flexDirection: 'row', alignItems: 'center', gap: 10, borderWidth: 1, borderColor: '#D1DBEA', borderRadius: 12, paddingHorizontal: 12, backgroundColor: 'white' }, input: { flex: 1, minWidth: 0, minHeight: 48, paddingVertical: 12, fontSize: 14, color: ink }, invalid: { borderColor: '#C24F4F' }, error: { color: '#AC303F', fontSize: 11, lineHeight: 17 },
  options: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, justifyContent: 'space-between' }, option: { width: '48%', flexDirection: 'row', alignItems: 'center', gap: 8, borderWidth: 1, borderRadius: 13, padding: 10, minHeight: 54 }, optionLabel: { flex: 1, fontSize: 11, lineHeight: 16, color: ink }, message: { minHeight: 100, borderWidth: 1, borderColor: '#D7DFEC', borderRadius: 13, backgroundColor: 'white', padding: 12, fontSize: 12, lineHeight: 20, color: ink }, counter: { textAlign: 'right', fontSize: 11, color: muted },
  card: { backgroundColor: '#F5F7FE', borderRadius: 15, padding: 14, gap: 12 }, reviewRow: { flexDirection: 'row', alignItems: 'center', gap: 12 }, value: { fontSize: 13, lineHeight: 20, color: ink }, edit: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 4 }, editLabel: { color: '#2475F5', fontSize: 11, fontWeight: '600' }, tags: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 }, tag: { borderRadius: 12, paddingHorizontal: 11, paddingVertical: 8 }, tagText: { fontSize: 11, lineHeight: 17 }, consent: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, paddingTop: 10 }, rules: { alignSelf: 'flex-end', minHeight: 44, justifyContent: 'center' }, demo: { textAlign: 'center', fontSize: 11, color: muted, lineHeight: 16 },
  footer: { paddingHorizontal: 16, paddingVertical: 8, gap: 8, width: '100%', maxWidth: 680, alignSelf: 'center', backgroundColor: '#FFFFFFE8' }, buttons: { flexDirection: 'row', gap: 9 }, action: { minHeight: 44, borderRadius: 14 }, primary: { minHeight: 44, borderRadius: 14, padding: 9, flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'center' }, primaryText: { color: theme.buttons.primaryText, fontSize: 11, lineHeight: 16, fontWeight: '700', flexShrink: 1, textAlign: 'center' }, secondary: { minHeight: 44, borderRadius: 14, padding: 9, backgroundColor: theme.buttons.secondaryBackground, alignItems: 'center', justifyContent: 'center' }, secondaryText: { color: theme.buttons.text, fontSize: 11, lineHeight: 16, fontWeight: '600', textAlign: 'center' },
  success: { alignItems: 'center', gap: 9, paddingVertical: 8 }, successHalo: { padding: 8, borderRadius: 44, backgroundColor: '#FCDFFF' }, successMark: { width: 64, height: 64, borderRadius: 32, alignItems: 'center', justifyContent: 'center' }, successTitle: { color: ink, fontSize: 25, lineHeight: 33, fontWeight: '800', textAlign: 'center' }, successText: { fontSize: 13, lineHeight: 21, color: muted, textAlign: 'center' }, statusCard: { flexDirection: 'row', gap: 12, backgroundColor: '#FFF8EE', borderWidth: 1, borderColor: '#F5E8D0', padding: 14, borderRadius: 16 }, itemTitle: { fontSize: 13, fontWeight: '700', color: ink }, pending: { fontSize: 12, color: '#E98013', marginVertical: 8, fontWeight: '600', alignSelf: 'flex-start', backgroundColor: '#FFF0CC', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 16 },
});





