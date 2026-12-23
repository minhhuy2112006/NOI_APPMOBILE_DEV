import { Ionicons } from '@expo/vector-icons';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import { Text } from '../Text';
import type { ComponentProps, PropsWithChildren } from 'react';
import { LinearGradient } from 'expo-linear-gradient';
import { useTabScroll } from '../../lib/useTabScroll';
import { theme } from '../../theme/tokens';

export function ActionBackground({ radius = 12, pressed = false, disabled = false, loading = false }: { radius?: number; pressed?: boolean; disabled?: boolean; loading?: boolean }) {
  return <LinearGradient pointerEvents="none" colors={loading ? theme.buttons.gradient : disabled ? theme.buttons.disabledGradient : pressed ? theme.buttons.pressedGradient : theme.buttons.gradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={[StyleSheet.absoluteFill, { borderRadius: radius }]} />;
}

export function Card({ children }: PropsWithChildren) {
  return <View style={styles.card}>{children}</View>;
}

export function Button({ title, onPress, disabled = false, loading = false, loadingTitle = 'Đang xử lý…', secondary = false }: { title: string; onPress: () => void; disabled?: boolean; loading?: boolean; loadingTitle?: string; secondary?: boolean }) {
  const blocked = disabled || loading;
  return <Pressable accessibilityRole="button" accessibilityState={{ disabled: blocked, busy: loading }} disabled={blocked} onPress={onPress} style={styles.button}>
    {({ pressed }) => <>
      {secondary ? <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.secondary, pressed && { opacity: 0.6 }]} /> : <ActionBackground pressed={pressed} disabled={disabled} loading={loading} radius={theme.radius.sm} />}
      {loading && <ActivityIndicator color={theme.buttons.primaryText} style={{ position: 'absolute', left: theme.space.md }} />}
      <Text style={[styles.buttonText, secondary && { color: theme.colors.text }, disabled && !loading && { color: theme.buttons.disabledText }]}>{loading ? loadingTitle : title}</Text>
    </>}
  </Pressable>;
}

export type FilterOption<V extends string = string> = { value: V; label: string; icon?: ComponentProps<typeof Ionicons>['name']; color?: string };

/** Nút lọc dùng chung cho mọi trang. */
export function Chip({ label, selected, onPress, icon, color = theme.colors.muted, role = 'button', onLayout }: { label: string; selected: boolean; onPress: () => void; icon?: FilterOption['icon']; color?: string; role?: 'button' | 'tab' | 'radio'; onLayout?: (event: LayoutChangeEvent) => void }) {
  return <Pressable accessibilityRole={role} accessibilityState={role === 'radio' ? { checked: selected } : { selected }} hitSlop={{ top: 3, bottom: 3 }} onPress={onPress} onLayout={onLayout}
    style={({ pressed }) => [styles.chip, role === 'radio' && styles.fit, selected && styles.selected, pressed && { opacity: 0.7 }]}>
    {icon ? <Ionicons name={icon} size={16} color={selected ? theme.colors.primary : color} /> : null}
    <Text style={[styles.chipText, selected && { color: theme.colors.primary }]}>{label}</Text>
  </Pressable>;
}

/** Hàng nút lọc cuộn ngang; mục đang chọn luôn được kéo vào tầm nhìn. `bleed` là lề trang để hàng nút chạm mép màn hình. */
export function FilterBar<V extends string>({ options, value, onChange, bleed = 0, role = 'tab' }: { options: readonly FilterOption<V>[]; value: V; onChange: (value: V) => void; bleed?: number; role?: 'button' | 'tab' }) {
  const { bar, measure, reveal } = useTabScroll();
  return <ScrollView ref={bar} horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0, marginHorizontal: -bleed }} contentContainerStyle={[styles.filterBar, { paddingHorizontal: bleed }]}>
    {options.map((option) => <Chip key={option.value} role={role} label={option.label} icon={option.icon} color={option.color} selected={value === option.value} onLayout={measure(option.value)} onPress={() => { onChange(option.value); reveal(option.value); }} />)}
  </ScrollView>;
}

/** Tiêu đề một mục trên trang chính, kèm nút mở rộng ở bên phải. */
export function SectionHeader({ title, action, icon = 'chevron-forward', onAction }: { title: string; action?: string; icon?: FilterOption['icon']; onAction?: () => void }) {
  return <View style={styles.section}>
    <Text accessibilityRole="header" style={styles.sectionTitle}>{title}</Text>
    {action ? <Pressable accessibilityRole="button" accessibilityLabel={`${action}: ${title}`} onPress={onAction} style={({ pressed }) => [styles.sectionAction, pressed && { opacity: 0.6 }]}>
      <Text style={styles.sectionActionText}>{action}</Text><Ionicons name={icon} size={16} color={theme.colors.primary} />
    </Pressable> : null}
  </View>;
}

export const typography = StyleSheet.create({
  heading: { fontSize: 21, fontWeight: '700', lineHeight: 29, color: theme.colors.text },
});

const styles = StyleSheet.create({
  card: { padding: 14, gap: 12, backgroundColor: theme.colors.surface, borderRadius: theme.radius.md, borderWidth: 1, borderColor: theme.colors.border },
  button: { minHeight: 48, padding: theme.space.md, borderRadius: theme.radius.sm, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', backgroundColor: theme.buttons.secondaryBackground },
  secondary: { backgroundColor: theme.soft.blue, borderWidth: 1, borderColor: theme.colors.blueBorder, borderRadius: theme.radius.sm },
  buttonText: { ...theme.buttons.label, color: theme.buttons.primaryText, textAlign: 'center' },
  chip: { minHeight: 40, paddingHorizontal: 14, paddingVertical: 8, borderRadius: theme.radius.pill, backgroundColor: theme.colors.surface, borderWidth: 1, borderColor: theme.colors.border, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  fit: { maxWidth: '100%' },
  filterBar: { gap: 8, paddingVertical: 4 },
  section: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, minHeight: 44 },
  sectionTitle: { fontSize: 18, lineHeight: 26, fontWeight: '800', color: theme.colors.primaryInk, flexShrink: 1 },
  sectionAction: { flexDirection: 'row', alignItems: 'center', gap: 2, minHeight: 44, paddingLeft: 12 },
  sectionActionText: { fontSize: 13, lineHeight: 20, fontWeight: '600', color: theme.colors.primary },
  selected: { backgroundColor: theme.colors.primarySoft, borderColor: theme.colors.selectedBorder },
  chipText: { flexShrink: 1, fontSize: 13, lineHeight: 20, fontWeight: '600', color: theme.colors.text },
});
