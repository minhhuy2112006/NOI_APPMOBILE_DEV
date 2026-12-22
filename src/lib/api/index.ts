import { fetch as expoFetch } from 'expo/fetch';
import { exclusive, tokenStore } from '../auth/tokenStore';
import { createApiClient, type RequestOptions } from './client';
import { API_URL } from './config';

export { ApiError, errorMessage } from './client';
export { API_URL } from './config';

const expiredListeners = new Set<() => void>();
export const onSessionExpired = (listener: () => void) => {
  expiredListeners.add(listener);
  return () => { expiredListeners.delete(listener); };
};

export const client = createApiClient({
  baseUrl: API_URL,
  // expo/fetch gửi được File của expo-file-system trong FormData.
  fetch: (url, init) => expoFetch(url, init as Parameters<typeof expoFetch>[1]) as unknown as Promise<Response>,
  store: tokenStore,
  exclusive,
  onSessionExpired: () => expiredListeners.forEach((listener) => listener()),
});

type Envelope<T, M = undefined> = { data: T; meta: M };

/** Endpoint trả thẳng kết quả, không bọc trong { data }. */
export const requestRaw = client.request;

export async function request<T>(path: string, options?: RequestOptions) {
  return (await client.request<Envelope<T>>(path, options))?.data;
}

export const requestPage = <T, M>(path: string, options?: RequestOptions) => client.request<Envelope<T, M>>(path, options);
