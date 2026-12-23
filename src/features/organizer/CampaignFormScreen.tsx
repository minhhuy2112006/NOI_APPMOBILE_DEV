import { useState } from 'react';
import { Pressable, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useLocalSearchParams } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import { QueryView, SignedIn } from '../../components/AsyncStates';
import { CampaignImage } from '../../components/CampaignImage';
import { request } from '../../lib/api';
import { uploadImage } from '../../lib/api/upload';
import { useAction } from '../../lib/queries';
import { Action, Copy, Heading, Layout, Panel } from '../account/AccountScreenShared';
import { options } from '../campaigns/filters';
import { campaignBody, campaignFormError, citySuggestions, emptyCampaign, fromCampaign, type CampaignForm } from './model';
import { manageKey, useManaged, type ManagedCampaign } from './queries';
import { Chips, Failure, Field } from './ui';

const categories = options.category.map((item) => [item, item] as const);
const formats = [['ONSITE', 'Trực tiếp'], ['ONLINE', 'Trực tuyến']] as const;
/** Trùng giới hạn galleryUrls của backend. */
const MAX_PHOTOS = 12;

export default function CampaignFormScreen() {
  const { id, organizationId } = useLocalSearchParams<{ id?: string; organizationId?: string }>();
  const query = useManaged<ManagedCampaign>(manageKey('campaign', id ?? ''), `/campaigns/${id}`, { enabled: !!id });
  return <Layout title={id ? 'Sửa chiến dịch' : 'Chiến dịch mới'}><SignedIn copy="Đăng nhập để soạn chiến dịch.">
    {id ? <QueryView query={query}>{(campaign) => <Editor id={id} organizationId={campaign.organizationId} initial={fromCampaign(campaign)} />}</QueryView> : <Editor organizationId={organizationId ?? ''} initial={emptyCampaign} />}
  </SignedIn></Layout>;
}

function Editor({ id, organizationId, initial }: { id?: string; organizationId: string; initial: CampaignForm }) {
  const [form, setForm] = useState(initial);
  const [notice, setNotice] = useState<string | null>(null);
  const set = (key: Exclude<keyof CampaignForm, 'galleryUrls'>) => (value: string) => { setNotice(null); setForm((current) => ({ ...current, [key]: value })); };
  const save = useAction(() => request<{ id: string }>(id ? `/campaigns/${id}` : `/organizations/${organizationId}/campaigns`, { method: id ? 'PATCH' : 'POST', body: campaignBody(form, !!id) }), [manageKey('organization', organizationId, 'campaigns'), ...(id ? [manageKey('campaign', id)] : [])]);
  const cover = useAction(async () => {
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: false, quality: 0.6, exif: false });
    if (!result.canceled && result.assets[0]) set('coverImageUrl')(await uploadImage(result.assets[0].uri));
  }, []);
  const photo = useAction(async () => {
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: false, quality: 0.6, exif: false });
    if (result.canceled || !result.assets[0]) return;
    const url = await uploadImage(result.assets[0].uri);
    setForm((current) => ({ ...current, galleryUrls: [...current.galleryUrls, url] }));
  }, []);
  const dropPhoto = (index: number) => setForm((current) => ({ ...current, galleryUrls: current.galleryUrls.filter((_, position) => position !== index) }));
  const cities = citySuggestions(form.city);
  const submit = () => {
    const problem = campaignFormError(form);
    if (problem) return setNotice(problem);
    save.mutate(undefined, { onSuccess: (campaign) => (id && router.canGoBack() ? router.back() : router.replace({ pathname: '/organizer/campaign/[id]', params: { id: campaign.id } })) });
  };
  return <>
    <Panel><Heading>Giới thiệu</Heading>
      <Field label="Tên chiến dịch" maxLength={180} value={form.title} onChangeText={set('title')} />
      <Field label="Tóm tắt" hint="Một câu nói rõ việc sẽ làm" maxLength={500} value={form.summary} onChangeText={set('summary')} />
      <Field label="Mô tả chi tiết" multiline maxLength={20000} value={form.description} onChangeText={set('description')} />
      <Chips label="Lĩnh vực" options={categories} value={form.category} onChange={set('category')} />
      <CampaignImage value={form.coverImageUrl || null} category={form.category} label="Ảnh bìa" style={{ height: 170, borderRadius: 12 }} />
      <Failure error={cover.error} />
      <Action muted title={cover.isPending ? 'Đang tải ảnh…' : 'Chọn ảnh bìa'} icon="image-outline" disabled={cover.isPending} onPress={() => cover.mutate(undefined)} />
      <Field label="Câu chuyện (không bắt buộc)" hint="Vì sao chiến dịch này cần mọi người" multiline maxLength={20000} value={form.story} onChangeText={set('story')} />
    </Panel>
    <Panel><Heading>Ảnh hoạt động</Heading>
      <Copy>{`Thêm tối đa ${MAX_PHOTOS} ảnh để mọi người hình dung công việc. Chỉ dùng ảnh bạn có quyền đăng.`}</Copy>
      {form.galleryUrls.length > 0 && <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>{form.galleryUrls.map((url, index) => <View key={url + index} style={{ width: 96, height: 96 }}>
        <CampaignImage value={url} label={`Ảnh hoạt động ${index + 1}`} style={{ width: 96, height: 96, borderRadius: 12 }} />
        <Pressable accessibilityRole="button" accessibilityLabel={`Bỏ ảnh ${index + 1}`} hitSlop={10} onPress={() => dropPhoto(index)} style={{ position: 'absolute', top: 4, right: 4, width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: '#122453CC' }}><Ionicons name="close" size={18} color="#FFFFFF" /></Pressable>
      </View>)}</View>}
      <Failure error={photo.error} />
      {form.galleryUrls.length < MAX_PHOTOS && <Action muted title={photo.isPending ? 'Đang tải ảnh…' : 'Thêm ảnh'} icon="images-outline" disabled={photo.isPending} onPress={() => photo.mutate(undefined)} />}
    </Panel>
    <Panel><Heading>Thời gian và địa điểm</Heading>
      <Copy>Nhập giờ Việt Nam theo dạng 31/12/2026 08:00.</Copy>
      <Field label="Bắt đầu" hint="31/12/2026 08:00" value={form.startAt} onChangeText={set('startAt')} />
      <Field label="Kết thúc" hint="31/12/2026 17:00" value={form.endAt} onChangeText={set('endAt')} />
      <Field label="Hạn đăng ký (không bắt buộc)" hint="25/12/2026 23:59" value={form.applicationDeadline} onChangeText={set('applicationDeadline')} />
      <Chips label="Hình thức" options={formats} value={form.format} onChange={set('format')} />
      <Field label="Địa điểm" hint="Địa chỉ hoặc tên nơi tập trung" maxLength={255} value={form.locationName} onChangeText={set('locationName')} />
      <Field label="Tỉnh, thành phố" hint="TP. Hồ Chí Minh" maxLength={120} value={form.city} onChangeText={set('city')} />
      {cities.length > 0 && <Chips label="Chọn đúng tên" options={cities.map((city) => [city, city] as const)} value={null} onChange={set('city')} />}
    </Panel>
    <Panel><Heading>Tình nguyện viên</Heading>
      <Field label="Số tình nguyện viên cần" keyboardType="number-pad" maxLength={6} value={form.capacity} onChangeText={set('capacity')} />
      <Field label="Ai có thể tham gia" multiline maxLength={2000} value={form.audience} onChangeText={set('audience')} />
      <Field label="Cần chuẩn bị" multiline maxLength={2000} value={form.preparation} onChangeText={set('preparation')} />
      <Field label="Kỹ năng" hint="Giao tiếp, Hậu cần" value={form.skills} onChangeText={set('skills')} />
      <Field label="Quyền lợi" hint="Áo tình nguyện, Giấy chứng nhận" value={form.benefits} onChangeText={set('benefits')} />
    </Panel>
    <Panel><Heading>Liên hệ</Heading>
      <Field label="Người hoặc cộng đồng được hỗ trợ" maxLength={255} value={form.beneficiary} onChangeText={set('beneficiary')} />
      <Field label="Người liên hệ" maxLength={120} value={form.contactName} onChangeText={set('contactName')} />
      <Field label="Số điện thoại" keyboardType="phone-pad" value={form.contactPhone} onChangeText={set('contactPhone')} />
    </Panel>
    <Failure error={notice ?? save.error} />
    <Action title={save.isPending ? 'Đang lưu…' : 'Lưu bản nháp'} icon="save-outline" disabled={save.isPending || cover.isPending || photo.isPending} onPress={submit} />
  </>;
}
