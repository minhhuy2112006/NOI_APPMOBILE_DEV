import type { ApplicationStatus, CampaignCard } from '../../lib/api/types';

type Seats = Pick<CampaignCard, 'capacity' | 'registeredCount'>;
export const isFull = (item: Seats) => item.capacity !== null && item.registeredCount >= item.capacity;
export const seatsLabel = (item: Seats) => (item.capacity === null ? `${item.registeredCount}` : `${item.registeredCount}/${item.capacity}`);

export const applicationLabels: Record<ApplicationStatus, string> = {
  PENDING_REVIEW: 'Đang chờ duyệt',
  SELECTED_PENDING_CONFIRMATION: 'Chờ bạn xác nhận',
  CONFIRMED: 'Đã xác nhận',
  WAITLISTED: 'Danh sách chờ',
  WAITLIST_INVITED: 'Được mời từ danh sách chờ',
  REJECTED: 'Không được duyệt',
  DECLINED: 'Bạn đã từ chối',
  CONFIRMATION_EXPIRED: 'Hết hạn xác nhận',
  WITHDRAW_REQUESTED: 'Đang chờ duyệt rút đơn',
  WITHDRAWN: 'Đã rút đơn',
  PARTICIPATION_COMPLETED: 'Đã tham gia',
};

const ACTIVE: ApplicationStatus[] = ['PENDING_REVIEW', 'SELECTED_PENDING_CONFIRMATION', 'CONFIRMED', 'WAITLISTED', 'WAITLIST_INVITED', 'WITHDRAW_REQUESTED', 'PARTICIPATION_COMPLETED'];
export const isActiveApplication = (status: ApplicationStatus | undefined) => !!status && ACTIVE.includes(status);
/** Người dùng phải bấm xác nhận thì mới giữ được chỗ. */
export const needsConfirmation = (status: ApplicationStatus | undefined) => status === 'SELECTED_PENDING_CONFIRMATION' || status === 'WAITLIST_INVITED';
export const canWithdraw = (status: ApplicationStatus | undefined) => !!status && ['PENDING_REVIEW', 'WAITLISTED', 'CONFIRMED', 'SELECTED_PENDING_CONFIRMATION', 'WAITLIST_INVITED'].includes(status);
export const isParticipant = (status: ApplicationStatus | undefined) => !!status && ['CONFIRMED', 'WITHDRAW_REQUESTED', 'PARTICIPATION_COMPLETED'].includes(status);

/** Lý do không thể gửi đơn mới, hoặc null khi được phép đăng ký. */
export function registrationBlock(campaign: Pick<CampaignCard, 'status' | 'recruitmentStatus' | 'applicationDeadline'> & Seats, now = Date.now()) {
  if (campaign.status === 'COMPLETED') return 'Chiến dịch đã hoàn thành';
  if (campaign.status === 'CANCELLED') return 'Chiến dịch đã hủy';
  if (campaign.recruitmentStatus === 'CLOSED') return 'Đã ngừng nhận đăng ký';
  if (campaign.applicationDeadline && Date.parse(campaign.applicationDeadline) < now) return 'Đã hết hạn đăng ký';
  if (isFull(campaign) && campaign.recruitmentStatus !== 'WAITLIST_ONLY') return 'Đã đủ số lượng';
  return null;
}
