import { useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, View, type TextInputProps } from 'react-native';
import { Text, TextInput } from '../../components/Text';
import { StatusPill } from '../../components/ActivityPresentation';
import { errorMessage } from '../../lib/api/client';
import { Icon, Panel, pink, type IconName } from '../account/AccountScreenShared';
import { theme } from '../../theme/tokens';
import { Chip, FilterBar } from '../../components/ui';

export function Field({ label, hint, multiline, style, ...props }: { label: string; hint?: string } & TextInputProps) {
  return <View style={s.field}>
    <Text style={s.label}>{label}</Text>
    <TextInput accessibilityLabel={label} placeholder={hint} placeholderTextColor={theme.colors.muted} multiline={multiline} {...props} style={[s.input, multiline && s.area, style]} />
  </View>;
}

export function Chips<V extends string>({ label, options, value, onChange }: { label: string; options: readonly (readonly [V, string])[]; value: V | null; onChange: (value: V) => void }) {
  return <View style={s.field}>
    <Text style={s.label}>{label}</Text>
    <View style={s.chips}>{options.map(([key, title]) => <Chip key={key} role="radio" label={title} selected={value === key} onPress={() => onChange(key)} />)}</View>
  </View>;
}

export function Tabs<V extends string>({ options, value, onChange }: { options: readonly (readonly [V, string])[]; value: V; onChange: (value: V) => void }) {
  return <FilterBar bleed={16} value={value} onChange={onChange} options={options.map(([key, label]) => ({ value: key, label }))} />;
}

export function Check({ label, value, onChange }: { label: string; value: boolean; onChange: (value: boolean) => void }) {
  return <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: value }} onPress={() => onChange(!value)} style={s.check}><Icon name={value ? 'checkbox' : 'square-outline'} color={pink} /><Text style={s.checkText}>{label}</Text></Pressable>;
}

export function Failure({ error }: { error: unknown }) {
  if (!error) return null;
  return <Text accessibilityRole="alert" style={s.error}>{typeof error === 'string' ? error : errorMessage(error)}</Text>;
}
export function Success({ children }: { children: ReactNode }) { return <Text accessibilityLiveRegion="polite" style={s.success}>{children}</Text>; }

/** Khung con nằm trong một thẻ khác: nền nhạt để không lẫn vào thẻ cha. */
function Frame({ nested, children }: { nested?: boolean; children: ReactNode }) {
  return nested ? <View style={s.nested}>{children}</View> : <Panel>{children}</Panel>;
}

/** Một dòng thông tin có nhãn trạng thái, dùng cho mọi danh sách quản lý. */
export function Row({ title, lines, status, onPress, nested, children }: { nested?: boolean; title: string; lines?: (string | null | undefined | false)[]; status?: { label: string; tone: 'info' | 'success' | 'warning' | 'error' }; onPress?: () => void; children?: ReactNode }) {
  const body = <><View style={s.rowHead}><Text style={s.rowTitle}>{title}</Text>{onPress ? <Icon name="chevron-forward" size={18} /> : null}</View>
    {status ? <StatusPill label={status.label} tone={status.tone} /> : null}
    {lines?.filter(Boolean).map((line, index) => <Text key={index} style={s.line}>{line}</Text>)}</>;
  return <Frame nested={nested}>{onPress ? <Pressable accessibilityRole="button" accessibilityLabel={title} onPress={onPress} style={({ pressed }) => [s.rowBody, pressed && { opacity: 0.65 }]}>{body}</Pressable> : <View style={s.rowBody}>{body}</View>}{children}</Frame>;
}

/** Biểu mẫu thu gọn: chỉ mở ra khi cần dùng. */
export function Expand({ title, icon = 'add-circle-outline', initial = false, nested, children }: { nested?: boolean; title: string; icon?: IconName; initial?: boolean; children: ReactNode }) {
  const [open, setOpen] = useState(initial);
  return <Frame nested={nested}>
    <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }} onPress={() => setOpen(!open)} style={s.expand}><Icon name={icon} /><Text style={s.expandText}>{title}</Text><Icon name={open ? 'chevron-up' : 'chevron-down'} size={18} /></Pressable>
    {open ? children : null}
  </Frame>;
}

const s = StyleSheet.create({
  field: { gap: 6 }, label: { fontSize: 13, lineHeight: 18, fontWeight: '600', color: theme.colors.text },
  input: { minHeight: 46, borderWidth: 1, borderColor: theme.colors.border, borderRadius: 12, backgroundColor: '#FFFFFF', paddingHorizontal: 13, paddingVertical: 10, fontSize: 15, color: theme.colors.text },
  area: { minHeight: 92, textAlignVertical: 'top' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  check: { flexDirection: 'row', alignItems: 'center', gap: 9, minHeight: 44 }, checkText: { flex: 1, fontSize: 14, lineHeight: 20, color: theme.colors.text },
  error: { color: theme.colors.danger, fontSize: 14, lineHeight: 21 }, success: { color: theme.colors.success, fontSize: 14, lineHeight: 21 },
  nested: { gap: 10, paddingHorizontal: 12, paddingVertical: 10, borderRadius: 14, backgroundColor: theme.soft.neutral },
  rowBody: { gap: 6, alignItems: 'flex-start' }, rowHead: { flexDirection: 'row', alignItems: 'center', gap: 8, width: '100%' }, rowTitle: { flex: 1, fontSize: 16, lineHeight: 22, fontWeight: '700', color: theme.colors.text }, line: { fontSize: 13, lineHeight: 19, color: theme.colors.muted },
  expand: { flexDirection: 'row', alignItems: 'center', gap: 9, minHeight: 44 }, expandText: { flex: 1, fontSize: 15, fontWeight: '700', color: theme.colors.text },
});
