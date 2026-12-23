import { useState } from 'react';
import { Image, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { imageSource, spriteIndex } from '../lib/images';
import { theme } from '../theme/tokens';

/** Ảnh chiến dịch phủ kín khung chứa; tự lùi về ảnh minh họa khi tải lỗi. */
export function CampaignImage({ value, category, style, label, fit = 'cover' }: { value: string | null | undefined; category?: string | null; style?: StyleProp<ViewStyle>; label?: string; fit?: 'cover' | 'contain' }) {
  const [failed, setFailed] = useState<string | null>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const sprite = spriteIndex(value);
  if (sprite !== null) {
    // Tấm ghép 3×3 ô vuông: phóng ô được chọn cho vừa khung rồi cắt phần thừa.
    const cell = Math[fit === 'cover' ? 'max' : 'min'](size.width, size.height);
    return <View accessible={!!label} accessibilityLabel={label} style={[s.frame, style]} onLayout={(event) => setSize(event.nativeEvent.layout)}>
      {cell > 0 && <Image accessible={false} source={require('../../assets/contributions/campaigns.webp')} style={{ position: 'absolute', width: cell * 3, height: cell * 3, left: -(sprite % 3) * cell - (cell - size.width) / 2, top: -Math.floor(sprite / 3) * cell - (cell - size.height) / 2 }} />}
    </View>;
  }
  return <View style={[s.frame, fit === 'contain' && s.clear, style]}>
    <Image accessible={!!label} accessibilityLabel={label} source={failed === value ? imageSource(null, category) : imageSource(value, category)} onError={() => setFailed(value ?? null)} resizeMode={fit} style={s.fill} />
  </View>;
}
const s = StyleSheet.create({ frame: { overflow: 'hidden', backgroundColor: theme.soft.violet }, clear: { backgroundColor: 'transparent' }, fill: { position: 'absolute', top: 0, left: 0, width: '100%', height: '100%' } });
