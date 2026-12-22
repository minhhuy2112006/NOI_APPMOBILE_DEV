import type { Gift, RedemptionStatus } from '../../lib/api/types';

/** Khóa ảnh quà đóng gói sẵn trong ứng dụng, khớp với danh sách backend chấp nhận. */
export const GIFT_IMAGES = ['tote', 'tote-mini', 'tote-companion', 'bottle', 'bottle-mini', 'bottle-green', 'pin', 'pin-kind', 'pin-set', 'notebook', 'notebook-mini', 'notebook-set'] as const;
export type GiftImage = (typeof GIFT_IMAGES)[number];
export const giftImage = (gift: Pick<Gift, 'imageKey'>): GiftImage => GIFT_IMAGES.find((key) => key === gift.imageKey) ?? 'pin';

export const redemptionLabels: Record<RedemptionStatus, string> = {
  REQUESTED: 'Đã gửi yêu cầu', PREPARING: 'Đang chuẩn bị', SHIPPED: 'Đang giao', DELIVERED: 'Đã nhận', CANCELLED: 'Đã hủy, hoàn điểm',
};

/** Lý do chưa đổi được quà, hoặc null khi đủ điều kiện. */
export function giftBlock(gift: Pick<Gift, 'points' | 'stock'>, balance: number | undefined) {
  if (gift.stock !== null && gift.stock <= 0) return 'Tạm hết quà';
  if (balance !== undefined && balance < gift.points) return 'Chưa đủ điểm';
  return null;
}

export type Recipient = { name: string; phone: string; address: string };
export const cleanPhone = (value: string) => value.replace(/[\s.()-]/g, '');
export function validateRecipient({ name, phone, address }: Recipient) {
  if (name.trim().length < 2) return 'Nhập họ tên người nhận.';
  if (!/^(0\d{9}|\+84\d{9})$/.test(cleanPhone(phone))) return 'Nhập số điện thoại hợp lệ.';
  if (address.trim().length < 10) return 'Nhập địa chỉ nhận quà đầy đủ (số nhà, đường, phường/xã, tỉnh/thành).';
  return null;
}
