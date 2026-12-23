import { StyleSheet, View } from 'react-native';
import { Text } from './Text';
import { theme } from '../theme/tokens';
import { Logo } from './Logo';

export function PageHeader({ title, subtitle }: { title: string; subtitle: string }) {
  return (
    <View style={styles.header}>
      <Logo size={50} />
      <View style={styles.copy}>
        <Text accessibilityRole="header" maxFontSizeMultiplier={1.1} style={styles.title}>{title}</Text>
        <Text style={styles.subtitle}>{subtitle}</Text>
      </View>
    </View>
  );
}
const styles = StyleSheet.create({
  header: { paddingTop: 12, paddingBottom: 16, flexDirection: 'row', alignItems: 'center', gap: 12 },
  copy: { flex: 1 },
  title: { fontSize: 23, lineHeight: 30, fontWeight: '900', color: theme.colors.primaryInk },
  subtitle: { fontSize: 12, lineHeight: 18, color: theme.colors.muted, marginTop: 2 },
});
