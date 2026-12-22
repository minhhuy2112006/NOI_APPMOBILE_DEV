import { request } from '../../lib/api';
import { fileForm } from '../../lib/api/upload';
import type { Capture, Kind } from './model';

/** Gửi ảnh và vị trí lên backend; chỉ thành công khi backend chấp nhận. */
export async function sendAttendance(campaignId: string, kind: Kind, capture: Capture) {
  const form = await fileForm(capture.photo, {
    latitude: String(capture.latitude),
    longitude: String(capture.longitude),
    ...(capture.accuracy === null ? {} : { accuracy: String(capture.accuracy) }),
  });
  return request<unknown>(`/campaigns/${campaignId}/attendance/check-${kind}`, { method: 'POST', form, timeoutMs: 60_000 });
}
