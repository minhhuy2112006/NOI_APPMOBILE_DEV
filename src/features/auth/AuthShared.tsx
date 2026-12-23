import { useState, type ComponentProps, type PropsWithChildren } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Text, TextInput } from '../../components/Text';
import { LinearGradient } from 'expo-linear-gradient';
import { SafeAreaView } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Stack } from 'expo-router';
import { Logo } from '../../components/Logo';
import { ScreenHeader } from '../../components/ScreenHeader';
import { theme } from '../../theme/tokens';

export function AuthLayout({ title, subtitle, children }: PropsWithChildren<{ title: string; subtitle: string }>) {
  return <LinearGradient colors={theme.gradients.page} style={s.fill}>
    <Stack.Screen options={{ headerShown: false }} />
    <SafeAreaView style={s.fill}>
      <ScreenHeader title="" />
      <KeyboardAvoidingView style={s.fill} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={s.content}>
          <Logo size={76} style={{ alignSelf: 'center' }} />
          <Text accessibilityRole="header" style={s.title}>{title}</Text>
          <Text style={s.subtitle}>{subtitle}</Text>
          <View style={s.card}>{children}</View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  </LinearGradient>;
}

export function Field({ label, secure = false, hint, ...input }: ComponentProps<typeof TextInput> & { label: string; secure?: boolean; hint?: string }) {
  const [hidden, setHidden] = useState(secure);
  return <View style={s.field}>
    <Text style={s.label}>{label}</Text>
    <View style={s.inputRow}>
      <TextInput accessibilityLabel={label} placeholderTextColor={theme.colors.muted} autoCapitalize="none" autoCorrect={false} secureTextEntry={hidden} {...input} style={[s.input, input.multiline && { minHeight: 90, textAlignVertical: 'top' }]} />
      {secure && <Pressable accessibilityRole="button" accessibilityLabel={hidden ? 'Hiện mật khẩu' : 'Ẩn mật khẩu'} onPress={() => setHidden(!hidden)} style={s.eye}><Ionicons name={hidden ? 'eye-outline' : 'eye-off-outline'} size={21} color={theme.colors.muted} /></Pressable>}
    </View>
    {hint ? <Text style={s.hint}>{hint}</Text> : null}
  </View>;
}

export function FormMessage({ error, notice }: { error?: string | null; notice?: string | null }) {
  if (error) return <Text accessibilityRole="alert" style={s.error}>{error}</Text>;
  if (notice) return <Text accessibilityLiveRegion="polite" style={s.notice}>{notice}</Text>;
  return null;
}

export function TextLink({ title, onPress }: { title: string; onPress: () => void }) {
  return <Pressable accessibilityRole="link" onPress={onPress} style={s.link}><Text style={s.linkText}>{title}</Text></Pressable>;
}

const s = StyleSheet.create({
  fill: { flex: 1 },
  content: { flexGrow: 1, width: '100%', maxWidth: 480, alignSelf: 'center', paddingHorizontal: 16, paddingBottom: 40, gap: 8 },
  title: { fontSize: 24, lineHeight: 33, fontWeight: '800', color: theme.colors.primaryInk, textAlign: 'center' },
  subtitle: { fontSize: 14, lineHeight: 21, color: theme.colors.muted, marginBottom: 10, textAlign: 'center' },
  card: { backgroundColor: theme.colors.surface, borderRadius: 20, padding: 18, gap: 14 },
  field: { gap: 6 },
  label: { fontSize: 13, fontWeight: '600', color: theme.colors.text },
  inputRow: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderColor: theme.colors.border, borderRadius: 12, backgroundColor: '#FFFFFF' },
  input: { flex: 1, minWidth: 0, minHeight: 48, paddingHorizontal: 13, paddingVertical: 10, fontSize: 15, color: theme.colors.text },
  eye: { width: 46, height: 46, alignItems: 'center', justifyContent: 'center' },
  hint: { fontSize: 12, lineHeight: 17, color: theme.colors.muted },
  error: { fontSize: 13, lineHeight: 19, color: theme.colors.danger },
  notice: { fontSize: 13, lineHeight: 19, color: theme.colors.success },
  link: { minHeight: 40, alignItems: 'center', justifyContent: 'center' },
  linkText: { fontSize: 14, fontWeight: '600', color: theme.colors.primary, textAlign: 'center' },
});
