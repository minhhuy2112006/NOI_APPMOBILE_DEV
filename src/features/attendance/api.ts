import { request } from '../../lib/api';
import { fileForm } from '../../lib/api/upload';
import type { Capture, Kind } from './model';

/** Gửi ảnh và vị trí lên backend; chỉ thành công khi backend chấp nhận. */
export async function sendAttendance(campaignId: string, kind: Kind, capture: Capture) {
  const path = `/campaigns/${campaignId}/attendance/check-${kind}`;
  const { photo, latitude, longitude, accuracy } = capture;
  const fields = { latitude, longitude, ...(accuracy === null ? {} : { accuracy }) };
  if (!photo) return request<unknown>(path, { method: 'POST', body: fields });
  const form = await fileForm(photo, Object.fromEntries(Object.entries(fields).map(([key, value]) => [key, String(value)])));
  return request<unknown>(path, { method: 'POST', form, timeoutMs: 60_000 });
}
