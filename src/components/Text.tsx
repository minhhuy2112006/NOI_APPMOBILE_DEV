import { createContext, use, type ComponentProps, type ComponentRef } from 'react';
import { StyleSheet, Text as NativeText, TextInput as NativeTextInput, type TextProps, type TextStyle } from 'react-native';

/** Máy đặt cỡ chữ rất lớn vẫn được phóng to, nhưng không đến mức vỡ bố cục. */
const MAX_SCALE = 1.3;

const byWeight: Record<string, string> = {
  normal: 'BeVietnamPro_400Regular',
  '500': 'BeVietnamPro_500Medium',
  '600': 'BeVietnamPro_600SemiBold',
  '700': 'BeVietnamPro_700Bold',
  bold: 'BeVietnamPro_700Bold',
  '800': 'BeVietnamPro_800ExtraBold',
  '900': 'BeVietnamPro_800ExtraBold',
};

/** Mỗi độ đậm là một tệp chữ riêng; bỏ fontWeight/fontStyle để máy không tự làm đậm hay nghiêng thêm lần nữa. */
function face(style: TextStyle): TextStyle {
  const weight = byWeight[String(style.fontWeight ?? 'normal')] ?? byWeight.normal;
  const fontFamily = style.fontFamily
    ?? (style.fontStyle === 'italic' && weight === byWeight.normal ? 'BeVietnamPro_400Regular_Italic' : weight);
  return { fontFamily, fontWeight: 'normal', fontStyle: 'normal' };
}

/** Kiểu chữ của Text bao ngoài; null khi không nằm trong Text nào. */
const Parent = createContext<TextStyle | null>(null);

export function Text({ style, ...props }: TextProps) {
  const parent = use(Parent);
  const own = StyleSheet.flatten(style) ?? {};
  const { fontFamily, fontWeight, fontStyle } = own;
  const merged: TextStyle = {
    fontFamily: fontFamily ?? parent?.fontFamily,
    fontWeight: fontWeight ?? parent?.fontWeight,
    fontStyle: fontStyle ?? parent?.fontStyle,
  };
  return <Parent value={merged}>
    <NativeText maxFontSizeMultiplier={MAX_SCALE} {...props} style={[own, face(merged)]} />
  </Parent>;
}

export type TextInput = ComponentRef<typeof NativeTextInput>;

// eslint-disable-next-line @typescript-eslint/no-redeclare -- cùng tên cho kiểu và component như react-native
export function TextInput({ style, ...props }: ComponentProps<typeof NativeTextInput>) {
  const own = StyleSheet.flatten(style) ?? {};
  return <NativeTextInput maxFontSizeMultiplier={MAX_SCALE} {...props} style={[own, face(own)]} />;
}
