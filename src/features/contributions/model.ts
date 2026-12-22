import type { CampaignCard, DonationStatus, DonationSummary } from '../../lib/api/types';
import { formatMoney } from '../../lib/format';

type Fund = Pick<CampaignCard, 'status' | 'donation'>;

/** Lý do chưa thể quyên góp, hoặc null khi đang mở nhận. */
export function donationBlock(campaign: Fund) {
  if (campaign.status === 'COMPLETED') return 'Chiến dịch đã kết thúc';
  if (campaign.status === 'CANCELLED') return 'Chiến dịch đã hủy';
  if (!campaign.donation.configured) return 'Chưa mở nhận đóng góp';
  if (!campaign.donation.open) return 'Tạm dừng nhận đóng góp';
  return null;
}

type Limits = Pick<DonationSummary, 'minAmountVnd' | 'maxAmountVnd'>;
export function amountError(amount: number, { minAmountVnd, maxAmountVnd }: Limits) {
  if (!Number.isSafeInteger(amount) || amount <= 0) return 'Nhập số tiền bạn muốn đóng góp.';
  if (amount < minAmountVnd) return `Số tiền tối thiểu là ${formatMoney(minAmountVnd)}.`;
  if (amount > maxAmountVnd) return `Số tiền tối đa là ${formatMoney(maxAmountVnd)}.`;
  return null;
}

/** Chỉ ngân hàng mới xác nhận được giao dịch; app không tự kết luận đã nhận tiền. */
export const isPaid = (status: DonationStatus) => status === 'SUCCESS' || status === 'OVERPAID';
export const isWaiting = (status: DonationStatus) => status === 'PENDING_PAYMENT' || status === 'PARTIALLY_PAID';

export type MedicalFilter = 'Cần hỗ trợ' | 'Đủ kinh phí' | 'Đã giải ngân';
export const medicalFilters: MedicalFilter[] = ['Cần hỗ trợ', 'Đủ kinh phí', 'Đã giải ngân'];
export function medicalState({ status, donation }: Fund): MedicalFilter {
  if (status === 'COMPLETED') return 'Đã giải ngân';
  return donation.goalAmountVnd && donation.raisedAmountVnd >= donation.goalAmountVnd ? 'Đủ kinh phí' : 'Cần hỗ trợ';
}

export type MedicalForm = { contact: string; phone: string; relationship: string; hospital: string; cost: string; summary: string };
export const medicalFormValid = (form: MedicalForm) =>
  form.contact.trim().length > 1 && /^(0\d{9}|\+84\d{9})$/.test(form.phone.replace(/[\s.-]/g, '')) && form.hospital.trim().length > 2 &&
  form.relationship.trim().length > 0 && /^\d+$/.test(form.cost) && Number(form.cost) > 0 && form.summary.trim().length >= 10;
export const medicalTicket = (form: MedicalForm, documents: string[]) => ({
  subject: `Hồ sơ y tế khẩn cấp – ${form.hospital.trim()}`,
  message: [
    `Người liên hệ: ${form.contact.trim()} (${form.relationship.trim()})`,
    `Điện thoại: ${form.phone.trim()}`,
    `Bệnh viện: ${form.hospital.trim()}`,
    `Chi phí cần hỗ trợ: ${formatMoney(Number(form.cost))}`,
    `Minh chứng đã chuẩn bị: ${documents.join('; ') || 'chưa có'}`,
    '',
    form.summary.trim(),
  ].join('\n'),
});
