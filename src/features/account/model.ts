import type { ApplicationStatus, DonationStatus } from '../../lib/api/types';

export const sections = {
  profile: 'Hồ sơ cá nhân', edit: 'Chỉnh sửa hồ sơ', registrations: 'Đăng ký của tôi', favorites: 'Chiến dịch đã lưu',
  donations: 'Lịch sử quyên góp', points: 'Điểm Phước', notifications: 'Thông báo', verification: 'Xác minh danh tính',
  support: 'Hỗ trợ', settings: 'Cài đặt', security: 'Bảo mật tài khoản', password: 'Đổi mật khẩu', devices: 'Thiết bị đăng nhập',
  delete: 'Xóa tài khoản', terms: 'Điều khoản sử dụng', privacy: 'Chính sách bảo mật',
} as const;
export type Section = keyof typeof sections;
/** Trang đọc được mà không cần đăng nhập. */
export const isPublicSection = (section: Section) => section === 'terms' || section === 'privacy' || section === 'support';

export const registrationFilters: { label: string; statuses: ApplicationStatus[] | null }[] = [
  { label: 'Tất cả', statuses: null },
  { label: 'Đang chờ', statuses: ['PENDING_REVIEW', 'WAITLISTED', 'SELECTED_PENDING_CONFIRMATION', 'WAITLIST_INVITED'] },
  { label: 'Đã xác nhận', statuses: ['CONFIRMED', 'WITHDRAW_REQUESTED'] },
  { label: 'Đã tham gia', statuses: ['PARTICIPATION_COMPLETED'] },
  { label: 'Đã hủy', statuses: ['WITHDRAWN', 'DECLINED', 'CONFIRMATION_EXPIRED'] },
  { label: 'Không được duyệt', statuses: ['REJECTED'] },
];
export function registrationMatches(status: ApplicationStatus, filter: string) {
  const statuses = registrationFilters.find((item) => item.label === filter)?.statuses;
  return statuses === null || !!statuses?.includes(status);
}

export type DonationState = 'paid' | 'pending' | 'expired';
export const donationState = (status: DonationStatus): DonationState =>
  status === 'SUCCESS' || status === 'OVERPAID' ? 'paid' : status === 'EXPIRED' ? 'expired' : 'pending';
export const donationLabels: Record<DonationState, string> = { paid: 'Hoàn tất', pending: 'Đang chờ', expired: 'Hết hạn' };
type DonationTotals = { donationStatus: DonationStatus; receivedAmountVnd: number };
/** Chỉ cộng tiền ngân hàng đã xác nhận nhận được. */
export const paidTotal = (entries: DonationTotals[]) =>
  entries.filter((entry) => donationState(entry.donationStatus) === 'paid').reduce((sum, entry) => sum + entry.receivedAmountVnd, 0);
export const donationMatches = (entry: Pick<DonationTotals, 'donationStatus'>, filter: string) =>
  filter === 'Tất cả' || donationLabels[donationState(entry.donationStatus)] === filter;

export const goalPercent = (current: number, goal: number) => (goal > 0 ? Math.min(100, Math.max(0, Math.round((current / goal) * 100))) : 0);
export const splitTags = (value: string) => [...new Set(value.split(/[,;\n]/).map((item) => item.trim()).filter(Boolean))];
export const normalizeSearch = (value: string) => value.toLocaleLowerCase('vi').normalize('NFD').replace(/\p{M}/gu, '').replace(/đ/g, 'd').trim();

export const faqs = [
  { question: 'Làm thế nào để đăng ký tham gia chiến dịch?', answer: 'Mở chiến dịch bạn quan tâm, chọn Đăng ký tham gia, chọn vị trí và gửi đơn. Khi ban tổ chức chọn bạn, hãy vào Đăng ký của tôi và bấm xác nhận tham gia trước thời hạn để giữ chỗ.' },
  { question: 'Làm sao để theo dõi lịch sử đóng góp?', answer: 'Vào Tài khoản và mở Lịch sử quyên góp để xem từng khoản cùng trạng thái và mã đối chiếu.' },
  { question: 'Tôi có thể hủy đăng ký tham gia không?', answer: 'Có. Vào Đăng ký của tôi và chọn Rút đơn. Nếu bạn đã được xác nhận tham gia, yêu cầu rút cần ban tổ chức duyệt để kịp tìm người thay.' },
  { question: 'Làm thế nào để nhận điểm Phước?', answer: 'Điểm được cộng khi ban tổ chức xác nhận bạn đã hoàn thành chiến dịch hoặc hoàn thành công việc được giao. Đóng góp tiền không đổi thành điểm.' },
  { question: 'Khi nào hoạt động xuất hiện trong Điểm danh?', answer: 'Khi đăng ký của bạn đã được xác nhận tham gia. Đăng ký đang chờ chưa thể điểm danh.' },
  { question: 'Vì sao tôi chưa thể check-in?', answer: 'Cần quyền camera, vị trí và ảnh chụp tại hoạt động. Bạn phải ở trong bán kính và khung giờ do ban tổ chức thiết lập. Trang Điểm danh hiển thị lý do cụ thể.' },
  { question: 'Điểm Phước có đổi thành tiền không?', answer: 'Không. Điểm Phước ghi nhận đóng góp công sức và có thể dùng để đổi quà trong Cửa hàng.' },
  { question: 'Giao dịch chưa được xác nhận thì làm gì?', answer: 'Kiểm tra lại số tiền và nội dung chuyển khoản. Nếu đã chuyển đúng mà sau 15 phút vẫn chưa được xác nhận, hãy gửi yêu cầu hỗ trợ kèm mã đối chiếu.' },
  { question: 'Tôi gặp lỗi khi sử dụng ứng dụng, phải làm sao?', answer: 'Ghi lại màn hình gặp lỗi, các bước đã thực hiện và mã lỗi nếu có, rồi gửi qua mục Gửi yêu cầu hỗ trợ ở trang này.' },
];
