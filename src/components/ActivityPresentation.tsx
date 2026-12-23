import { StyleSheet, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Text } from './Text';
import { CampaignImage } from './CampaignImage';
import { theme } from '../theme/tokens';
export function ActivityPhoto({ value, category, compact = false }: { value?: string | null; category?: string | null; compact?: boolean }) { return <CampaignImage value={value} category={category} style={compact ? s.thumbnail : s.photo} />; }
export function StatusPill({ label, tone = 'info' }: { label: string; tone?: 'info' | 'success' | 'warning' | 'error' }) { const color = { info: [theme.soft.blue, theme.colors.blue], success: [theme.soft.success, theme.colors.success], warning: [theme.soft.warning, theme.colors.warningInk], error: [theme.soft.danger, theme.colors.danger] }[tone]; return <View style={[s.badge, { backgroundColor: color[0] }]}><Text style={[s.label, { color: color[1] }]}>{label}</Text></View>; }
export function CaptureSteps({ step }: { step: 1 | 2 | 3 }) { return <View style={s.steps}>{['Chụp ảnh', 'Xác thực vị trí', 'Hoàn tất'].map((label, index) => {
  const done = index < step - 1 || step === 3;
  const reached = index < step;
  return <View key={label} style={s.step}><View style={[s.circle, reached && s.circleOn]}>{done ? <Ionicons name="checkmark" size={17} color="#FFFFFF" /> : <Text style={[s.label, reached && { color: '#FFFFFF' }]}>{index + 1}</Text>}</View><Text style={[s.caption, reached && { color: theme.colors.text, fontWeight: '600' }]}>{label}</Text></View>;
})}</View>; }
const s = StyleSheet.create({ photo: { width: '100%', height: 150, borderRadius: 12 }, thumbnail: { width: 70, height: 70, borderRadius: 12 }, badge: { alignSelf: 'flex-start', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 16 }, label: { fontSize: 12, lineHeight: 18, fontWeight: '600', color: theme.colors.text }, steps: { flexDirection: 'row', gap: 8 }, step: { flex: 1, alignItems: 'center', gap: 6 }, circle: { width: 28, height: 28, borderRadius: 14, backgroundColor: theme.soft.neutral, alignItems: 'center', justifyContent: 'center' }, circleOn: { backgroundColor: theme.colors.primary }, caption: { fontSize: 12, lineHeight: 17, textAlign: 'center', color: theme.colors.muted } });
