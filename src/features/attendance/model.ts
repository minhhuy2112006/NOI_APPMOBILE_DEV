import type { AttendanceSettings, MyAttendance } from '../../lib/api/types';

export type Capture = { photo: string | null; capturedAt: number; latitude: number; longitude: number; accuracy: number | null; locationAt: number; mocked?: boolean };
export type Kind = 'in' | 'out';
export type AttendanceState = 'NOT_CONFIGURED' | 'NOT_CHECKED_IN' | 'CHECKED_IN' | 'WAITING_CHECK_OUT' | 'DONE' | 'ABSENT';

export const labels: Record<AttendanceState, string> = {
  NOT_CONFIGURED: 'Chưa mở điểm danh',
  NOT_CHECKED_IN: 'Chưa check-in',
  CHECKED_IN: 'Đang tham gia',
  WAITING_CHECK_OUT: 'Chờ check-out',
  DONE: 'Hoàn tất',
  ABSENT: 'Vắng mặt',
};

const MAX_ACCURACY_METERS = 100;
const PHOTO_LIFETIME_MS = 120_000;
const FIX_LIFETIME_MS = 60_000;

export function attendanceState(item: MyAttendance, now: number): AttendanceState {
  const record = item.attendance;
  if (record?.status === 'ABSENT') return 'ABSENT';
  if (record?.checkOutAt) return 'DONE';
  if (record?.checkInAt) return item.endAt && now >= Date.parse(item.endAt) ? 'WAITING_CHECK_OUT' : 'CHECKED_IN';
  return item.settings ? 'NOT_CHECKED_IN' : 'NOT_CONFIGURED';
}

export const nextKind = (item: MyAttendance): Kind => (item.attendance?.checkInAt ? 'out' : 'in');

/**
 * Lý do chưa điểm danh được, để giải thích cho người dùng trước khi mở camera.
 * Backend vẫn là nơi quyết định cuối cùng.
 */
export function blockReason(item: MyAttendance, now: number, formatDateTime: (value: string) => string): string | null {
  const { settings, attendance } = item;
  if (attendance?.checkOutAt) return 'Bạn đã hoàn tất điểm danh.';
  if (attendance?.status === 'ABSENT') return 'Ban tổ chức đã ghi nhận bạn vắng mặt.';
  if (item.campaignStatus === 'CANCELLED') return 'Chiến dịch đã hủy.';
  if (item.campaignStatus !== 'PUBLISHED' && item.campaignStatus !== 'ONGOING') return 'Chiến dịch đã kết thúc.';
  if (item.applicationStatus !== 'CONFIRMED') return 'Bạn đang xin rút khỏi chiến dịch này.';
  if (!settings) return 'Ban tổ chức chưa mở điểm danh cho chiến dịch này.';
  if (now < Date.parse(settings.checkInOpensAt)) return `Điểm danh mở lúc ${formatDateTime(settings.checkInOpensAt)}.`;
  if (nextKind(item) === 'in') return now > Date.parse(settings.checkInClosesAt) ? 'Đã hết giờ check-in. Hãy liên hệ ban tổ chức.' : null;
  return now > Date.parse(settings.checkOutClosesAt) ? 'Đã hết giờ check-out. Hãy liên hệ ban tổ chức.' : null;
}

export function distanceMeters(lat: number, lng: number, targetLat: number, targetLng: number) {
  const rad = Math.PI / 180;
  const h = Math.sin(((targetLat - lat) * rad) / 2) ** 2 + Math.cos(lat * rad) * Math.cos(targetLat * rad) * Math.sin(((targetLng - lng) * rad) / 2) ** 2;
  return 6371000 * 2 * Math.asin(Math.sqrt(Math.min(1, Math.max(0, h))));
}

/** Loại sớm ảnh/GPS chắc chắn bị từ chối; trả về khoảng cách tới điểm hoạt động (mét). */
export function validateCapture(settings: AttendanceSettings, capture: Capture, now: number) {
  if (settings.requiresPhoto && !capture.photo) throw Error('Cần chụp ảnh để điểm danh.');
  if (!Number.isFinite(capture.capturedAt) || now - capture.capturedAt > PHOTO_LIFETIME_MS) throw Error('Ảnh đã hết hạn. Vui lòng chụp lại.');
  if (!Number.isFinite(capture.latitude) || !Number.isFinite(capture.longitude)) throw Error('Chưa lấy được vị trí. Vui lòng thử lại.');
  const distance = distanceMeters(capture.latitude, capture.longitude, settings.latitude, settings.longitude);
  if (!settings.requiresLocation) return distance;
  if (capture.mocked) throw Error('Thiết bị đang dùng vị trí giả lập. Hãy tắt rồi thử lại.');
  if (!Number.isFinite(capture.locationAt) || now - capture.locationAt > FIX_LIFETIME_MS) throw Error('GPS không còn mới. Vui lòng chụp ảnh và lấy lại vị trí.');
  if (capture.accuracy === null || capture.accuracy < 0 || capture.accuracy > MAX_ACCURACY_METERS) throw Error('GPS chưa đủ chính xác. Hãy ra nơi thoáng và thử lại.');
  if (distance > settings.radiusMeters) throw Error(`Bạn đang cách địa điểm ${Math.ceil(distance)} m, vượt bán kính cho phép ${settings.radiusMeters} m.`);
  return distance;
}

export const servedMinutes = (item: MyAttendance) => {
  const record = item.attendance;
  return record?.checkInAt && record.checkOutAt ? Math.max(0, Math.floor((Date.parse(record.checkOutAt) - Date.parse(record.checkInAt)) / 60_000)) : 0;
};

/** Ô lịch của một tháng, tuần bắt đầu từ thứ hai; null là ô trống. */
export function monthCells(year: number, month: number) {
  const start = new Date(Date.UTC(year, month, 1)).getUTCDay();
  const count = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  return Array.from({ length: Math.ceil((((start + 6) % 7) + count) / 7) * 7 }, (_, i) => {
    const day = i - ((start + 6) % 7) + 1;
    return day >= 1 && day <= count ? `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}` : null;
  });
}
