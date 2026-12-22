import type { TokenStore, Tokens } from '../api/client';

const KEY = 'noi.session.v1';

// SecureStore không hỗ trợ web; bản web chỉ dùng để xem thử trong lúc phát triển.
export const tokenStore: TokenStore = {
  read: async () => {
    const value = globalThis.localStorage?.getItem(KEY);
    return value ? (JSON.parse(value) as Tokens) : null;
  },
  write: async (tokens) => { globalThis.localStorage?.setItem(KEY, JSON.stringify(tokens)); },
  clear: async () => { globalThis.localStorage?.removeItem(KEY); },
};

/** Các tab dùng chung một phiên nên phải làm mới token lần lượt. */
export const exclusive: (<T>(run: () => Promise<T>) => Promise<T>) | undefined = <T>(run: () => Promise<T>) =>
  (globalThis.navigator?.locks ? (globalThis.navigator.locks.request(KEY, run) as Promise<T>) : run());
