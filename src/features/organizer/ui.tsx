import { useState, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, View, type TextInputProps } from 'react-native';
import { Text, TextInput } from '../../components/Text';
import { StatusPill } from '../../components/ActivityPresentation';
import { errorMessage } from '../../lib/api/client';
import { useTabScroll } from '../../lib/useTabScroll';
import { Icon, Panel, pink, type IconName } from '../account/AccountScreenShared';

export function Field({ label, hint, multiline, style, ...props }: { label: string; hint?: string } & TextInputProps) {
  return <View style={s.field}>
    <Text style={s.label}>{label}</Text>
    <TextInput accessibilityLabel={label} placeholder={hint} placeholderTextColor="#7B89A8" multiline={multiline} {...props} style={[s.input, multiline && s.area, style]} />
  </View>;
}

export function Chips<V extends string>({ label, options, value, onChange }: { label: string; options: readonly (readonly [V, string])[]; value: V | null; onChange: (value: V) => void }) {
  return <View style={s.field}>
    <Text style={s.label}>{label}</Text>
    <View style={s.chips}>{options.map(([key, title]) => <Pressable key={key} accessibilityRole="radio" accessibilityState={{ checked: value === key }} onPress={() => onChange(key)} style={[s.chip, value === key && s.chipOn]}><Text style={[s.chipText, value === key && s.chipTextOn]}>{title}</Text></Pressable>)}</View>
  </View>;
}

export function Tabs<V extends string>({ options, value, onChange }: { options: readonly (readonly [V, string])[]; value: V; onChange: (value: V) => void }) {
  const { bar, measure, reveal } = useTabScroll();
  return <ScrollView ref={bar} horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.tabs}>{options.map(([key, title]) => <Pressable key={key} accessibilityRole="tab" accessibilityState={{ selected: value === key }} onPress={() => { onChange(key); reveal(key); }} onLayout={measure(key)} style={[s.chip, value === key && s.chipOn]}><Text style={[s.chipText, value === key && s.chipTextOn]}>{title}</Text></Pressable>)}</ScrollView>;
}

export function Check({ label, value, onChange }: { label: string; value: boolean; onChange: (value: boolean) => void }) {
  return <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: value }} onPress={() => onChange(!value)} style={s.check}><Icon name={value ? 'checkbox' : 'square-outline'} color={pink} /><Text style={s.checkText}>{label}</Text></Pressable>;
}

export function Failure({ error }: { error: unknown }) {
  if (!error) return null;
  return <Text accessibilityRole="alert" style={s.error}>{typeof error === 'string' ? error : errorMessage(error)}</Text>;
}
export function Success({ children }: { children: ReactNode }) { return <Text accessibilityLiveRegion="polite" style={s.success}>{children}</Text>; }

/** Một dòng thông tin có nhãn trạng thái, dùng cho mọi danh sách quản lý. */
export function Row({ title, lines, status, onPress, children }: { title: string; lines?: (string | null | undefined | false)[]; status?: { label: string; tone: 'info' | 'success' | 'warning' | 'error' }; onPress?: () => void; children?: ReactNode }) {
  const body = <><View style={s.rowHead}><Text style={s.rowTitle}>{title}</Text>{onPress ? <Icon name="chevron-forward" size={18} /> : null}</View>
    {status ? <StatusPill label={status.label} tone={status.tone} /> : null}
    {lines?.filter(Boolean).map((line, index) => <Text key={index} style={s.line}>{line}</Text>)}</>;
  return <Panel>{onPress ? <Pressable accessibilityRole="button" accessibilityLabel={title} onPress={onPress} style={({ pressed }) => [s.rowBody, pressed && { opacity: 0.65 }]}>{body}</Pressable> : <View style={s.rowBody}>{body}</View>}{children}</Panel>;
}

/** Biểu mẫu thu gọn: chỉ mở ra khi cần dùng. */
export function Expand({ title, icon = 'add-circle-outline', initial = false, children }: { title: string; icon?: IconName; initial?: boolean; children: ReactNode }) {
  const [open, setOpen] = useState(initial);
  return <Panel>
    <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }} onPress={() => setOpen(!open)} style={s.expand}><Icon name={icon} /><Text style={s.expandText}>{title}</Text><Icon name={open ? 'chevron-up' : 'chevron-down'} size={18} /></Pressable>
    {open ? children : null}
  </Panel>;
}

const s = StyleSheet.create({
  field: { gap: 6 }, label: { fontSize: 13, lineHeight: 18, fontWeight: '600', color: '#24365F' },
  input: { minHeight: 46, borderWidth: 1, borderColor: '#D5DBEC', borderRadius: 13, backgroundColor: '#FFFFFF', paddingHorizontal: 13, paddingVertical: 10, fontSize: 15, color: '#102252' },
  area: { minHeight: 92, textAlignVertical: 'top' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 }, tabs: { gap: 8, paddingVertical: 2 },
  chip: { minHeight: 44, justifyContent: 'center', borderRadius: 22, borderWidth: 1, borderColor: '#D5DBEC', backgroundColor: '#FFFFFF', paddingHorizontal: 15 }, chipOn: { backgroundColor: '#C4136C', borderColor: '#C4136C' },
  chipText: { fontSize: 14, color: '#39578F', fontWeight: '600' }, chipTextOn: { color: '#FFFFFF' },
  check: { flexDirection: 'row', alignItems: 'center', gap: 9, minHeight: 44 }, checkText: { flex: 1, fontSize: 14, lineHeight: 20, color: '#24365F' },
  error: { color: '#B12E46', fontSize: 14, lineHeight: 21 }, success: { color: '#23795C', fontSize: 14, lineHeight: 21 },
  rowBody: { gap: 6, alignItems: 'flex-start' }, rowHead: { flexDirection: 'row', alignItems: 'center', gap: 8, width: '100%' }, rowTitle: { flex: 1, fontSize: 16, lineHeight: 22, fontWeight: '700', color: '#07164E' }, line: { fontSize: 13, lineHeight: 19, color: '#5B6B8C' },
  expand: { flexDirection: 'row', alignItems: 'center', gap: 9, minHeight: 44 }, expandText: { flex: 1, fontSize: 15, fontWeight: '700', color: '#07164E' },
});
