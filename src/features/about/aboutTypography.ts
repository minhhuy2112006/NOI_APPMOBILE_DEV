import { useWindowDimensions, type TextStyle } from 'react-native';

/** Uses the same scale and typography as ImpactScreen. */
export function useAboutTypography() {
  const { width } = useWindowDimensions();
  const u = Math.min(width, 520) / 853;
  return {
    header: { fontSize: 29 * u, lineHeight: 37 * u, fontWeight: '700', color: '#0D2E68' } as TextStyle,
    hero: { fontFamily: 'Lora_400Regular', fontSize: 58 * u, lineHeight: 65 * u, letterSpacing: -1.9 * u, fontWeight: '400', color: '#0C2D67' } as TextStyle,
    accent: { fontFamily: 'Lora_400Regular_Italic', color: '#EE579D' } as TextStyle,
  };
}
