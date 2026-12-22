import type { ApplicationStatus, AssignmentStatus, CampaignStatus, VerificationStatus } from '../../lib/api/types';
import { parseLocalDateTime, toLocalInput } from '../../lib/format';
import { normalizeSearch } from '../account/model';
import { options } from '../campaigns/filters';

type Tone = 'info' | 'success' | 'warning' | 'error';
type Labels<K extends string> = Record<K, { label: string; tone: Tone }>;

export const campaignLabels: Labels<CampaignStatus> = {
  DRAFT: { label: 'Bản nháp', tone: 'info' },
  PENDING_REVIEW: { label: 'Chờ NOI duyệt', tone: 'warning' },
  PUBLISHED: { label: 'Đã đăng', tone: 'success' },
  ONGOING: { label: 'Đang diễn ra', tone: 'success' },
  COMPLETED: { label: 'Đã kết thúc', tone: 'info' },
  CANCELLED: { label: 'Đã hủy', tone: 'error' },
};
export const applicationLabels: Labels<ApplicationStatus> = {
  PENDING_REVIEW: { label: 'Chờ xét duyệt', tone: 'warning' },
  SELECTED_PENDING_CONFIRMATION: { label: 'Chờ TNV xác nhận', tone: 'info' },
  CONFIRMED: { label: 'Đã xác nhận', tone: 'success' },
  WAITLISTED: { label: 'Danh sách chờ', tone: 'info' },
  WAITLIST_INVITED: { label: 'Đã mời từ danh sách chờ', tone: 'info' },
  REJECTED: { label: 'Không phù hợp', tone: 'error' },
  DECLINED: { label: 'TNV từ chối', tone: 'error' },
  CONFIRMATION_EXPIRED: { label: 'Quá hạn xác nhận', tone: 'error' },
  WITHDRAW_REQUESTED: { label: 'Xin rút', tone: 'warning' },
  WITHDRAWN: { label: 'Đã rút', tone: 'error' },
  PARTICIPATION_COMPLETED: { label: 'Hoàn thành', tone: 'success' },
};
export const assignmentLabels: Labels<AssignmentStatus> = {
  ASSIGNED: { label: 'Chưa bắt đầu', tone: 'info' },
  IN_PROGRESS: { label: 'Đang làm', tone: 'info' },
  PENDING_REVIEW: { label: 'Chờ nghiệm thu', tone: 'warning' },
  NEEDS_REWORK: { label: 'Cần làm lại', tone: 'error' },
  COMPLETED: { label: 'Hoàn thành', tone: 'success' },
};
export const verificationLabels: Labels<VerificationStatus> = {
  UNVERIFIED: { label: 'Chưa xác minh', tone: 'info' },
  PENDING: { label: 'Đang chờ duyệt', tone: 'warning' },
  VERIFIED: { label: 'Đã xác minh', tone: 'success' },
  REJECTED: { label: 'Chưa được chấp nhận', tone: 'error' },
};
export const roleLabels: Record<string, string> = {
  PRIMARY_REPRESENTATIVE: 'Người đại diện',
  MANAGER: 'Quản lý',
  CAMPAIGN_MANAGER: 'Phụ trách chiến dịch',
  STAFF: 'Thành viên',
};

/** Khớp với bảng phân quyền của backend; backend vẫn là nơi quyết định cuối. */
export const can = {
  manageCampaigns: (role: string | undefined) => ['PRIMARY_REPRESENTATIVE', 'MANAGER', 'CAMPAIGN_MANAGER'].includes(role ?? ''),
  updateOrganization: (role: string | undefined) => ['PRIMARY_REPRESENTATIVE', 'MANAGER'].includes(role ?? ''),
  manageMembers: (role: string | undefined) => role === 'PRIMARY_REPRESENTATIVE',
};

export type CampaignForm = {
  title: string; summary: string; description: string; category: string; city: string; format: 'ONSITE' | 'ONLINE';
  locationName: string; startAt: string; endAt: string; applicationDeadline: string; capacity: string;
  audience: string; preparation: string; skills: string; benefits: string; beneficiary: string;
  contactName: string; contactPhone: string; coverImageUrl: string; story: string; galleryUrls: string[];
};
export const emptyCampaign: CampaignForm = {
  title: '', summary: '', description: '', category: 'Cộng đồng', city: '', format: 'ONSITE',
  locationName: '', startAt: '', endAt: '', applicationDeadline: '', capacity: '',
  audience: '', preparation: '', skills: '', benefits: '', beneficiary: '',
  contactName: '', contactPhone: '', coverImageUrl: '', story: '', galleryUrls: [],
};
const list = (value: string) => value.split(',').map((item) => item.trim()).filter(Boolean);
const PHONE = /^(?:\+84|0)\d{9}$/;

export function fromCampaign(campaign: { [K in keyof CampaignForm]?: unknown }): CampaignForm {
  const text = (value: unknown) => (typeof value === 'string' ? value : '');
  const names = (value: unknown) => (Array.isArray(value) ? value.join(', ') : '');
  return {
    title: text(campaign.title), summary: text(campaign.summary), description: text(campaign.description),
    category: text(campaign.category) || 'Cộng đồng', city: text(campaign.city), format: campaign.format === 'ONLINE' ? 'ONLINE' : 'ONSITE',
    locationName: text(campaign.locationName), startAt: toLocalInput(text(campaign.startAt)), endAt: toLocalInput(text(campaign.endAt)),
    applicationDeadline: toLocalInput(text(campaign.applicationDeadline)), capacity: campaign.capacity ? String(campaign.capacity) : '',
    audience: text(campaign.audience), preparation: text(campaign.preparation), skills: names(campaign.skills), benefits: names(campaign.benefits),
    beneficiary: text(campaign.beneficiary), contactName: text(campaign.contactName), contactPhone: text(campaign.contactPhone), coverImageUrl: text(campaign.coverImageUrl),
    story: text(campaign.story), galleryUrls: Array.isArray(campaign.galleryUrls) ? campaign.galleryUrls : [],
  };
}

/** Kiểm tra biểu mẫu chiến dịch; trả về câu nhắc đầu tiên hoặc null khi hợp lệ. */
export function campaignFormError(form: CampaignForm) {
  if (!form.title.trim()) return 'Nhập tên chiến dịch.';
  const dates = [['startAt', 'Thời gian bắt đầu'], ['endAt', 'Thời gian kết thúc'], ['applicationDeadline', 'Hạn đăng ký']] as const;
  for (const [key, label] of dates) if (form[key].trim() && !parseLocalDateTime(form[key])) return `${label} cần theo dạng 31/12/2026 08:00.`;
  const start = parseLocalDateTime(form.startAt);
  const end = parseLocalDateTime(form.endAt);
  const deadline = parseLocalDateTime(form.applicationDeadline);
  if (start && end && end <= start) return 'Thời gian kết thúc phải sau thời gian bắt đầu.';
  if (deadline && end && deadline > end) return 'Hạn đăng ký phải trước khi chiến dịch kết thúc.';
  if (form.city.trim() && !options.city.includes(form.city.trim())) return 'Chọn tỉnh, thành phố trong danh sách gợi ý.';
  if (form.capacity.trim() && !(/^\d+$/.test(form.capacity.trim()) && Number(form.capacity) >= 1 && Number(form.capacity) <= 100_000)) return 'Số tình nguyện viên cần từ 1 đến 100.000.';
  if (form.contactPhone.trim() && !PHONE.test(form.contactPhone.replace(/[\s.-]/g, ''))) return 'Số điện thoại liên hệ chưa hợp lệ.';
  return null;
}

/** Tạo mới chỉ gửi trường đã nhập; khi sửa, trường bỏ trống gửi null để xóa nội dung cũ. */
export function campaignBody(form: CampaignForm, editing = false) {
  const body: Record<string, unknown> = { title: form.title.trim(), category: form.category, format: form.format, skills: list(form.skills), benefits: list(form.benefits) };
  const put = (key: keyof CampaignForm, value: string | number | null | undefined) => { if (value) body[key] = value; else if (editing) body[key] = null; };
  (['summary', 'description', 'city', 'locationName', 'audience', 'preparation', 'beneficiary', 'contactName', 'coverImageUrl', 'story'] as const).forEach((key) => { put(key, form[key].trim()); });
  if (editing || form.galleryUrls.length) body.galleryUrls = form.galleryUrls;
  put('contactPhone', form.contactPhone.replace(/[\s.-]/g, ''));
  put('capacity', form.capacity.trim() ? Number(form.capacity) : null);
  (['startAt', 'endAt', 'applicationDeadline'] as const).forEach((key) => { put(key, parseLocalDateTime(form[key])); });
  return body;
}

export type AttendanceForm = { latitude: string; longitude: string; radiusMeters: string; requiresPhoto: boolean; checkInOpensAt: string; checkInClosesAt: string; checkOutClosesAt: string };
const decimal = (value: string) => { const text = value.trim().replace(',', '.'); return /^-?\d+(\.\d+)?$/.test(text) ? Number(text) : NaN; };

export function attendanceBody(form: AttendanceForm): { error: string } | { body: Record<string, unknown> } {
  const latitude = decimal(form.latitude);
  const longitude = decimal(form.longitude);
  const radiusMeters = decimal(form.radiusMeters);
  if (!(Math.abs(latitude) <= 90) || !(Math.abs(longitude) <= 180)) return { error: 'Hãy lấy vị trí hiện tại hoặc nhập tọa độ hợp lệ.' };
  if (!(Number.isInteger(radiusMeters) && radiusMeters >= 20 && radiusMeters <= 2000)) return { error: 'Bán kính cần từ 20 đến 2.000 mét.' };
  const [opens, closes, out] = [form.checkInOpensAt, form.checkInClosesAt, form.checkOutClosesAt].map(parseLocalDateTime);
  if (!opens || !closes || !out) return { error: 'Nhập đủ ba mốc giờ theo dạng 31/12/2026 08:00.' };
  if (!(opens < closes && closes < out)) return { error: 'Các mốc giờ phải theo thứ tự: mở check-in, đóng check-in, đóng check-out.' };
  return { body: { latitude, longitude, radiusMeters, requiresLocation: true, requiresPhoto: form.requiresPhoto, checkInOpensAt: opens, checkInClosesAt: closes, checkOutClosesAt: out } };
}

/** Bỏ dấu chấm ngăn cách khi nhập tiền; trả NaN nếu không phải số. */
export const parseAmount = (value: string) => { const digits = value.replace(/[.\s,đ]/g, ''); return /^\d+$/.test(digits) ? Number(digits) : NaN; };

/** Gợi ý tỉnh, thành để chiến dịch luôn khớp với bộ lọc địa phương. */
export function citySuggestions(value: string): string[] {
  const query = normalizeSearch(value);
  if (!query || options.city.includes(value.trim())) return [];
  return options.city.filter((city) => normalizeSearch(city).includes(query)).slice(0, 6);
}
