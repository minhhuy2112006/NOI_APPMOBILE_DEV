import { Image, type ImageStyle, type StyleProp } from 'react-native';

const marks = { color: require('../../assets/branding/noi-mark.webp'), white: require('../../assets/branding/noi-mark-white.webp') };

/** Biểu tượng NOI: năm trái tim chụm lại thành một bông hoa. */
export function Logo({ size = 48, white = false, style, onLoad, decorative = false }: { size?: number; white?: boolean; style?: StyleProp<ImageStyle>; onLoad?: () => void; decorative?: boolean }) {
  return <Image source={white ? marks.white : marks.color} accessible={!decorative} accessibilityLabel={decorative ? undefined : 'NOI'} onLoad={onLoad} onError={onLoad} resizeMode="contain" fadeDuration={0} style={[{ width: size, height: size }, style]} />;
}
