import { File } from 'expo-file-system';
import { request } from './index';

/** FormData chứa tệp trên máy; expo/fetch đọc File trực tiếp từ đĩa và tự lấy tên tệp (`_name` chỉ cần trên web). */
export async function fileForm(uri: string, fields: Record<string, string> = {}, _name?: string) {
  const form = new FormData();
  Object.entries(fields).forEach(([key, value]) => form.append(key, value));
  form.append('file', new File(uri) as unknown as Blob);
  return form;
}

/** Tải ảnh lên và trả về đường dẫn dạng /media/<id> để lưu vào hồ sơ, chiến dịch. */
export async function uploadImage(uri: string) {
  const { url } = await request<{ url: string }>('/media', { method: 'POST', form: await fileForm(uri), timeoutMs: 60_000 });
  return url;
}
