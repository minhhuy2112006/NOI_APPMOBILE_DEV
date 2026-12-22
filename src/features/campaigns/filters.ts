import type { CampaignFilters } from '../../lib/queries';

export const options = {
  city: [
    'Hà Nội', 'TP. Hồ Chí Minh', 'Hải Phòng', 'Huế', 'Đà Nẵng', 'Cần Thơ', 'An Giang', 'Bắc Ninh', 'Cà Mau', 'Cao Bằng',
    'Điện Biên', 'Đắk Lắk', 'Đồng Nai', 'Đồng Tháp', 'Gia Lai', 'Hà Tĩnh', 'Hưng Yên', 'Khánh Hòa', 'Lai Châu', 'Lâm Đồng',
    'Lạng Sơn', 'Lào Cai', 'Nghệ An', 'Ninh Bình', 'Phú Thọ', 'Quảng Ngãi', 'Quảng Ninh', 'Quảng Trị', 'Sơn La', 'Tây Ninh',
    'Thanh Hóa', 'Thái Nguyên', 'Tuyên Quang', 'Vĩnh Long',
  ],
  category: ['Giáo dục', 'Môi trường', 'Cộng đồng', 'Y tế', 'Khẩn cấp'],
  skill: ['Giao tiếp', 'Làm việc nhóm', 'Đọc sách', 'Nấu ăn', 'Hậu cần', 'Chụp ảnh', 'Sơ cứu'],
  format: ['Trực tiếp', 'Trực tuyến'],
  status: ['Đang tuyển', 'Đủ số lượng'],
};
export type Filters = { query: string } & Record<keyof typeof options, string>;
export const emptyFilters: Filters = { query: '', city: '', category: '', skill: '', format: '', status: '' };

/** Đổi lựa chọn trên màn hình thành tham số tìm kiếm của backend. */
export function toCampaignQuery(filters: Filters): CampaignFilters {
  return {
    volunteer: 'true',
    ...(filters.query.trim() ? { q: filters.query.trim() } : {}),
    ...(filters.city ? { city: filters.city } : {}),
    ...(filters.category ? { category: filters.category } : {}),
    ...(filters.skill ? { skill: filters.skill } : {}),
    ...(filters.format ? { format: filters.format === 'Trực tuyến' ? 'ONLINE' : 'ONSITE' } : {}),
    ...(filters.status ? { recruiting: filters.status === 'Đủ số lượng' ? 'FULL' : 'OPEN' } : {}),
  };
}
