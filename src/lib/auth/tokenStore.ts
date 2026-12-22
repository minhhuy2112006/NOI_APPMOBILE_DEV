import * as SecureStore from 'expo-secure-store';
import type { TokenStore, Tokens } from '../api/client';

const KEY = 'noi.session.v1';

/** Token nằm trong Keychain (iOS) / Keystore (Android), không nằm trong bộ nhớ thường. */
export const tokenStore: TokenStore = {
  read: async () => {
    const value = await SecureStore.getItemAsync(KEY);
    return value ? (JSON.parse(value) as Tokens) : null;
  },
  write: (tokens) => SecureStore.setItemAsync(KEY, JSON.stringify(tokens), { keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY }),
  clear: () => SecureStore.deleteItemAsync(KEY),
};

/** Ứng dụng trên điện thoại chỉ có một nơi giữ phiên, không cần khóa. */
export const exclusive: (<T>(run: () => Promise<T>) => Promise<T>) | undefined = undefined;
