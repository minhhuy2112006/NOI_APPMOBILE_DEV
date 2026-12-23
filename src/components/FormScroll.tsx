import { KeyboardAvoidingView, Platform, ScrollView, type ScrollViewProps } from 'react-native';

/**
 * Vùng cuộn cho trang có ô nhập: bàn phím bật lên thì ô đang gõ vẫn nằm trong tầm nhìn.
 * iOS tự nới lề cuộn; Android tràn viền không còn tự co cửa sổ nên phải chừa chỗ cho bàn phím.
 */
export function FormScroll(props: ScrollViewProps) {
  return <KeyboardAvoidingView behavior="padding" enabled={Platform.OS === 'android'} style={{ flex: 1 }}>
    <ScrollView automaticallyAdjustKeyboardInsets keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} {...props} />
  </KeyboardAvoidingView>;
}
