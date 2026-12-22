import type { ImageSourcePropType } from 'react-native';
import { API_URL } from './api/config';

const bundled: Record<string, number> = {
  garden: require('../../assets/campaigns/garden.webp'),
  books: require('../../assets/campaigns/books.webp'),
  meals: require('../../assets/campaigns/meals.webp'),
  community: require('../../assets/campaigns/community.webp'),
  medical: require('../../assets/campaigns/medical.webp'),
};
const byCategory: Record<string, keyof typeof bundled> = {
  'Môi trường': 'garden', 'Giáo dục': 'books', 'Y tế': 'medical', 'Khẩn cấp': 'medical', 'Cộng đồng': 'community',
  'Xóa đói': 'meals', 'Trẻ em': 'books', 'Người già': 'community', 'Thiên tai': 'community', 'Nhà ở': 'community',
};

/** Ảnh đã tải lên nằm ở /media/<id> trên backend; ảnh khác là URL https đầy đủ. */
export const mediaUrl = (value: string) => (value.startsWith('/') ? `${API_URL}${value}` : value);

/** Vị trí trong tấm ảnh ghép 3×3 của mục Đóng góp, hoặc null nếu là ảnh thường. */
export function spriteIndex(value: string | null | undefined) {
  const match = /^asset:contribution-([0-8])$/.exec(value ?? '');
  return match ? Number(match[1]) : null;
}

/** Luôn trả về một ảnh dùng được, kể cả khi chiến dịch chưa có ảnh bìa. */
export function imageSource(value: string | null | undefined, category?: string | null): ImageSourcePropType {
  const key = value?.startsWith('asset:') ? value.slice(6) : null;
  if (key && bundled[key]) return bundled[key];
  if (value && !value.startsWith('asset:')) return { uri: mediaUrl(value) };
  return bundled[byCategory[category ?? ''] ?? 'community'];
}
