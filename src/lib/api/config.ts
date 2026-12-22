import Constants from 'expo-constants';

/**
 * EXPO_PUBLIC_API_URL là bắt buộc khi phát hành. Lúc phát triển, nếu chưa đặt,
 * app dùng chính máy đang chạy Metro để điện thoại thật cũng gọi được backend.
 */
function resolveApiUrl() {
  const configured = process.env.EXPO_PUBLIC_API_URL?.trim();
  if (configured) return configured.replace(/\/+$/, '');
  if (__DEV__) {
    const host = Constants.expoConfig?.hostUri?.split(':')[0] ?? 'localhost';
    return `http://${host}:3000`;
  }
  throw new Error('Thiếu EXPO_PUBLIC_API_URL khi đóng gói ứng dụng.');
}

export const API_URL = resolveApiUrl();
