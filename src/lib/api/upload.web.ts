import { request } from './index';

export async function fileForm(uri: string, fields: Record<string, string> = {}, name = 'photo.jpg') {
  const form = new FormData();
  Object.entries(fields).forEach(([key, value]) => form.append(key, value));
  form.append('file', await (await fetch(uri)).blob(), name);
  return form;
}

export async function uploadImage(uri: string) {
  const { url } = await request<{ url: string }>('/media', { method: 'POST', form: await fileForm(uri), timeoutMs: 60_000 });
  return url;
}
