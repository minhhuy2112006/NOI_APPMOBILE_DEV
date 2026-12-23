import { useWindowDimensions, type TextStyle } from 'react-native';
import { theme } from '../../theme/tokens';

/** Uses the same scale and typography as ImpactScreen. */
export function useAboutTypography() {
  const { width } = useWindowDimensions();
  const u = Math.min(width, 520) / 853;
  return {
    header: { fontSize: 29 * u, lineHeight: 37 * u, fontWeight: '700', color: theme.colors.text } as TextStyle,
    hero: { fontFamily: 'Lora_400Regular', fontSize: 58 * u, lineHeight: 65 * u, letterSpacing: -1.9 * u, fontWeight: '400', color: theme.colors.text } as TextStyle,
    accent: { fontFamily: 'Lora_400Regular_Italic', color: theme.colors.primary } as TextStyle,
  };
}
