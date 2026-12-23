/** Mọi ngày giờ hiển thị theo giờ Việt Nam, không phụ thuộc múi giờ của máy. */
const ZONE = 'Asia/Ho_Chi_Minh';
const OFFSET_MS = 7 * 3_600_000;

const show = (value: string | null | undefined, options: Intl.DateTimeFormatOptions, fallback: string) => {
  if (!value || !Number.isFinite(Date.parse(value))) return fallback;
  return new Intl.DateTimeFormat('vi-VN', { timeZone: ZONE, ...options }).format(new Date(value));
};

export const formatDate = (value: string | null | undefined, fallback = 'Chưa cập nhật') =>
  show(value, { day: '2-digit', month: '2-digit', year: 'numeric' }, fallback);

export const formatTime = (value: string | null | undefined, fallback = '--:--') =>
  show(value, { hour: '2-digit', minute: '2-digit', hour12: false }, fallback);

export const formatDateTime = (value: string | null | undefined, fallback = 'Chưa cập nhật') =>
  value && Number.isFinite(Date.parse(value)) ? `${formatTime(value)} · ${formatDate(value)}` : fallback;

const WEEKDAYS = ['Chủ nhật', 'Thứ hai', 'Thứ ba', 'Thứ tư', 'Thứ năm', 'Thứ sáu', 'Thứ bảy'];

export function formatWeekday(value: string | null | undefined, fallback = 'Chưa cập nhật') {
  if (!value || !Number.isFinite(Date.parse(value))) return fallback;
  return `${WEEKDAYS[new Date(Date.parse(value) + OFFSET_MS).getUTCDay()]}, ${formatDate(value)}`;
}

/** Hoạt động một ngày hiện kèm thứ; nhiều ngày hiện ngày đầu và ngày cuối. */
export const formatDays = (start: string | null | undefined, end: string | null | undefined) =>
  start && end && dayKey(start) !== dayKey(end) ? `${formatDate(start)} – ${formatDate(end)}` : formatWeekday(start);

/** Ngày theo giờ Việt Nam, dạng YYYY-MM-DD, dùng để gom nhóm. */
export const dayKey = (value: string | number) => new Date(new Date(value).getTime() + OFFSET_MS).toISOString().slice(0, 10);

export function formatRange(start: string | null | undefined, end: string | null | undefined) {
  if (!start) return 'Chưa cập nhật thời gian';
  if (!end) return `${formatWeekday(start)} · ${formatTime(start)}`;
  if (dayKey(start) === dayKey(end)) return `${formatWeekday(start)} · ${formatTime(start)}–${formatTime(end)}`;
  return `${formatTime(start)} ${formatDate(start)} – ${formatTime(end)} ${formatDate(end)}`;
}

export const formatNumber = (value: number) => String(Math.round(value)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
export const formatMoney = (value: number) => `${formatNumber(value)}đ`;

/** Rút gọn cho ô hẹp: 16.020.000 → "16,02 triệu"; luôn làm tròn xuống để không báo dư. */
export function formatShortMoney(value: number) {
  const [unit, name] = value >= 1e9 ? [1e9, 'tỷ'] : [1e6, 'triệu'];
  if (value < unit) return formatMoney(value);
  return `${String(Math.floor((value * 100) / unit) / 100).replace('.', ',')} ${name}`;
}

/** Làm tròn xuống: 45 phút không thể thành 1 giờ. */
export function formatDuration(minutes: number) {
  const total = Math.max(0, Math.floor(minutes));
  const hours = Math.floor(total / 60);
  const rest = total % 60;
  if (!hours) return `${rest} phút`;
  return rest ? `${hours} giờ ${rest} phút` : `${hours} giờ`;
}

export const percent = (value: number, goal: number | null | undefined) =>
  goal && goal > 0 ? Math.min(100, Math.max(0, Math.round((value / goal) * 100))) : 0;

/** DD/MM/YYYY ↔ YYYY-MM-DD cho ngày sinh. */
export const toDisplayBirthday = (value: string | null | undefined) =>
  value ? value.slice(0, 10).split('-').reverse().join('/') : '';
export const toIsoBirthday = (value: string) => {
  const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(value.trim());
  return match ? `${match[3]}-${match[2]}-${match[1]}` : null;
};

/**
 * "DD/MM/YYYY HH:mm" theo giờ Việt Nam → ISO. Trả null khi ngày không có thật
 * (ví dụ 31/02), thay vì để JavaScript tự nhảy sang tháng sau.
 */
export function parseLocalDateTime(value: string) {
  const match = /^(\d{2})\/(\d{2})\/(\d{4})\s+(\d{2}):(\d{2})$/.exec(value.trim());
  if (!match) return null;
  const [, day, month, year, hour, minute] = match.map(Number);
  const utc = new Date(Date.UTC(year, month - 1, day, hour, minute));
  if (utc.getUTCFullYear() !== year || utc.getUTCMonth() !== month - 1 || utc.getUTCDate() !== day || hour > 23 || minute > 59) return null;
  return new Date(utc.getTime() - OFFSET_MS).toISOString();
}
export const toLocalInput = (value: string | null | undefined) => (value ? `${formatDate(value)} ${formatTime(value)}` : '');

export function timeLeft(value: string | null | undefined, now = Date.now()) {
  if (!value) return null;
  const ms = Date.parse(value) - now;
  if (!Number.isFinite(ms)) return null;
  if (ms <= 0) return 'Đã kết thúc';
  const days = Math.floor(ms / 86_400_000);
  if (days > 0) return `Còn ${days} ngày`;
  const hours = Math.floor(ms / 3_600_000);
  return hours > 0 ? `Còn ${hours} giờ` : `Còn ${Math.max(1, Math.ceil(ms / 60_000))} phút`;
}
