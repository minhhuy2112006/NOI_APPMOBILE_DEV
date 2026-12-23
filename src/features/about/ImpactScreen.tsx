import { Image, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { Text } from '../../components/Text';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Stack } from 'expo-router';
import { useAssistantContext } from '../assistant/Assistant';
import { formatNumber } from '../../lib/format';
import { usePublicStats } from '../../lib/queries';
import { ScreenHeader } from '../../components/ScreenHeader';
import { theme } from '../../theme/tokens';

// Vị trí bốn khung số theo ảnh nền; con số lấy từ dữ liệu thật của hệ thống.
const slots = [
  { key: 'volunteers', label: 'Tình nguyện viên', description: 'Đã cùng chung tay', x: 210, y: 811, width: 270 },
  { key: 'serviceHours', label: 'Giờ phục vụ cộng đồng', description: 'Ghi nhận qua điểm danh', x: 465, y: 988, width: 370 },
  { key: 'campaigns', label: 'Chiến dịch', description: 'Đã được công khai', x: 175, y: 1146, width: 290 },
  { key: 'organizations', label: 'Tổ chức đã xác minh', description: 'Cùng lan tỏa điều tốt', x: 500, y: 1349, width: 335 },
] as const;

export default function ImpactScreen() {
  const { width, fontScale } = useWindowDimensions();
  const base = Math.min(width, 520) / 853;
  // Ảnh nền có chỗ chữ cố định; máy hẹp hoặc đặt chữ lớn thì xếp dọc cho dễ đọc.
  const largeText = fontScale > 1.05 || width < 350;
  const u = largeText ? Math.max(base, 0.47) : base;
  const s = styles(u);
  const stats = usePublicStats().data;
  const metrics = slots.map(slot => ({ ...slot, value: stats ? formatNumber(stats[slot.key]) : '—' }));
  useAssistantContext('Tác động cộng đồng', { metrics: metrics.map(({ value, label }) => ({ value, label })) });
  return <View style={s.screen}>
    <Stack.Screen options={{ headerShown: false }} />
    <SafeAreaView edges={['top', 'left', 'right']} style={s.screen}>
      <ScreenHeader title="Tác động cộng đồng" fallback="/about" />
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={s.content}>
        <View style={largeText ? s.readingLayout : s.canvas}>
          {!largeText && <Image source={require('../../../assets/about/impact-editorial-background.webp')} style={s.artwork} resizeMode="stretch" accessible={false} />}
          <View style={largeText ? s.readingBlock : s.hero}>
            <Text accessibilityRole="header" style={s.heroTitle}>Những{'\n'}thay đổi từ{'\n'}những <Text style={s.heroPink}>hành động nhỏ</Text></Text>
            <Text style={s.heroDescription}>Mỗi đóng góp, dù nhỏ, đều có thể{'\n'}tạo nên thay đổi tích cực.</Text>
          </View>
          <View style={largeText ? s.readingBlock : s.quotePanel}>
            <Text style={s.quoteMark}>“</Text><Text style={s.quote}>Những điều lớn lao{'\n'}luôn bắt đầu từ{'\n'}những hành động nhỏ.</Text>
            {!largeText && <View style={s.quoteDivider} />}
            <Text style={[s.quoteBody, largeText && { flex: 0, marginTop: 0 }]}>Cùng nhau, chúng ta lan tỏa những giá trị tốt đẹp và bền vững cho cộng đồng.</Text>
          </View>
          <View style={largeText ? s.readingBlock : s.sectionHeading}>
            <Text style={s.eyebrow}>NHỮNG GIÁ TRỊ ĐÃ TẠO RA</Text>
            <Text accessibilityRole="header" style={[s.sectionTitle, largeText && { textAlign: 'left' }]}>Cộng đồng hôm nay <Text style={s.italicPink}>tốt đẹp hơn</Text></Text>
          </View>
          {metrics.map(item => <View key={item.label} style={largeText ? s.readingBlock : [s.metric, { left: item.x * u, top: (item.y - 120) * u, width: item.width * u }]}>
            <Text style={s.number}>{item.value}</Text><Text style={s.metricLabel}>{item.label}</Text><Text style={s.metricDescription}>{item.description}</Text>
          </View>)}
          <View style={largeText ? s.readingBlock : s.footer}>
            <Text accessibilityRole="header" style={s.footerTitle}>Mỗi con số{'\n'}là một cuộc đời <Text style={s.italicPink}>tốt đẹp hơn.</Text></Text>
            <View style={s.underline} />
            <Text style={s.footerDescription}>Và tất cả đều bắt đầu{'\n'}từ những hành động nhỏ{'\n'}của cộng đồng.</Text>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  </View>;
}
const styles = (u: number) => {
  const serif = 'Lora_400Regular';
  const italic = 'Lora_400Regular_Italic';
  return StyleSheet.create({
    screen: { flex: 1, backgroundColor: theme.soft.neutral },
    content: { width: '100%', maxWidth: 520, alignSelf: 'center', paddingBottom: 8 },
    canvas: { height: 1724 * u, overflow: 'hidden' },
    artwork: { position: 'absolute', left: 0, top: -120 * u, width: 853 * u, height: 1844 * u },
    hero: { position: 'absolute', top: 26 * u, left: 49 * u, width: 610 * u },
    heroTitle: { fontFamily: serif, color: theme.colors.text, fontSize: 58 * u, lineHeight: 65 * u, letterSpacing: -1.9 * u },
    heroPink: { fontFamily: italic, color: theme.colors.primary },
    heroDescription: { marginTop: 14 * u, fontSize: 27 * u, lineHeight: 36 * u, color: theme.colors.muted },
    quotePanel: { position: 'absolute', top: 380 * u, left: 65 * u, right: 65 * u, flexDirection: 'row', alignItems: 'flex-start' },
    quoteMark: { fontSize: 76 * u, lineHeight: 80 * u, color: theme.colors.primary, fontFamily: serif, width: 60 * u },
    quote: { fontFamily: italic, fontSize: 28 * u, lineHeight: 38 * u, color: theme.colors.text, width: 315 * u },
    quoteDivider: { width: 1, height: 116 * u, backgroundColor: theme.soft.pinkStrong, marginTop: 35 * u, marginHorizontal: 20 * u },
    quoteBody: { flex: 1, marginTop: 28 * u, fontSize: 26.5 * u, lineHeight: 35 * u, color: theme.colors.muted },
    sectionHeading: { position: 'absolute', top: 598 * u, left: 30 * u, right: 30 * u, alignItems: 'center', gap: 4 * u },
    eyebrow: { fontSize: 26.5 * u, lineHeight: 34 * u, color: theme.colors.muted, letterSpacing: 0.8 * u, fontWeight: '600' },
    sectionTitle: { fontFamily: serif, fontSize: 34 * u, lineHeight: 44 * u, color: theme.colors.text, textAlign: 'center', letterSpacing: -1 * u },
    italicPink: { fontFamily: italic, color: theme.colors.primary },
    metric: { position: 'absolute' },
    number: { fontFamily: serif, fontSize: 44 * u, lineHeight: 49 * u, color: theme.colors.text },
    metricLabel: { fontSize: 26.5 * u, lineHeight: 33 * u, color: theme.colors.text, fontWeight: '600' },
    metricDescription: { fontSize: 26.5 * u, lineHeight: 33 * u, color: theme.colors.muted },
    footer: { position: 'absolute', top: 1425 * u, left: 60 * u, width: 520 * u },
    footerTitle: { fontFamily: serif, fontSize: 36 * u, lineHeight: 44 * u, color: theme.colors.text, letterSpacing: -1.2 * u },
    underline: { width: 76 * u, height: 3 * u, backgroundColor: theme.colors.primary, marginVertical: 13 * u, transform: [{ rotate: '-4deg' }] },
    footerDescription: { fontSize: 27 * u, lineHeight: 36 * u, color: theme.colors.muted },
    readingLayout: { padding: 20, gap: 24 },
    readingBlock: { gap: 8 },
  });
};
