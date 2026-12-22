import { AppState, Platform } from 'react-native';
import { QueryClient, focusManager } from '@tanstack/react-query';
import { ApiError } from './api/client';

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      gcTime: 10 * 60_000,
      // Lỗi 4xx là câu trả lời dứt khoát; chỉ thử lại lỗi mạng hoặc máy chủ.
      retry: (count, error) => count < 2 && (!(error instanceof ApiError) || error.retryable) && !(error instanceof ApiError && error.status === 429),
    },
    // Không tự gửi lại thao tác ghi: có thể tạo trùng đơn hoặc trùng đóng góp.
    mutations: { retry: false },
  },
});

// Làm mới dữ liệu cũ khi người dùng quay lại app.
if (Platform.OS !== 'web') AppState.addEventListener('change', (state) => focusManager.setFocused(state === 'active'));

// Màn hình trong tab và ngăn xếp không bị gỡ khi rời đi, nên lúc quay lại phải tự lấy phần đã cũ.
export const refreshOutdated = () => void queryClient.refetchQueries({ type: 'active', stale: true }, { cancelRefetch: false });
