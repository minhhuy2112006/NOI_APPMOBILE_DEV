import { Alert, Platform } from 'react-native';

/** Hỏi lại trước thao tác khó hoàn tác. Alert không có nút bấm trên web nên dùng hộp thoại của trình duyệt. */
export function confirmAction({ title, message, action, onConfirm }: { title: string; message?: string; action: string; onConfirm: () => void }) {
  if (Platform.OS === 'web') {
    if (window.confirm([title, message].filter(Boolean).join('\n\n'))) onConfirm();
    return;
  }
  Alert.alert(title, message, [
    { text: 'Quay lại', style: 'cancel' },
    { text: action, style: 'destructive', onPress: onConfirm },
  ]);
}

/** Thông báo ngắn chỉ cần đóng lại. */
export function showMessage(title: string, message?: string) {
  if (Platform.OS === 'web') window.alert([title, message].filter(Boolean).join('\n\n'));
  else Alert.alert(title, message);
}
