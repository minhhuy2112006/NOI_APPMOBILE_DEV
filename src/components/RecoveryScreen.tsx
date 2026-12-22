import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Text } from './Text';
import { LinearGradient } from 'expo-linear-gradient';
import { router, type ErrorBoundaryProps } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';

export function RecoveryScreen({ retry }: { retry?: () => void }) {
  const insets = useSafeAreaInsets();
  return <LinearGradient colors={['#FFF0F8', '#F1EDFD', '#E5F3FF']} style={s.fill}>
    <ScrollView contentContainerStyle={[s.content, { paddingTop: insets.top + 28, paddingBottom: insets.bottom + 20 }]}>
      <View style={s.card}>
        <View style={s.icon}><Ionicons name={retry ? 'cloud-offline-outline' : 'compass-outline'} size={44} color="#D64995" /></View>
        <Text accessibilityRole="header" style={s.title}>{retry ? 'Chưa thể mở nội dung' : 'Không tìm thấy trang'}</Text>
        <Text style={s.copy}>{retry ? 'Đã có lỗi khi hiển thị trang. Bạn có thể thử tải lại để tiếp tục hành trình cùng NOI.' : 'Liên kết này không còn khả dụng. Hãy trở về trang chiến dịch để khám phá những hoạt động đang chờ bạn.'}</Text>
        {retry ? <Pressable accessibilityRole="button" onPress={retry} style={s.button}><LinearGradient colors={['#EF65B7', '#6C78EF', '#3698F3']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={s.gradient}><Ionicons name="refresh-outline" color="white" size={19}/><Text style={s.buttonText}>Thử lại</Text></LinearGradient></Pressable> : null}
        <Pressable accessibilityRole="button" onPress={() => router.replace('/')} style={s.home}><Text style={s.homeText}>Về trang chiến dịch</Text><Ionicons name="arrow-forward" color="#D64995" size={18}/></Pressable>
      </View>
    </ScrollView>
  </LinearGradient>;
}

export function RouteErrorBoundary({ retry }: ErrorBoundaryProps) {
  return <RecoveryScreen retry={() => { void retry(); }} />;
}

export function RouteLoading() {
  return <View style={s.loading} accessibilityLiveRegion="polite"><ActivityIndicator color="#D64995" size="large"/><Text style={s.copy}>Đang mở nội dung…</Text></View>;
}

const s = StyleSheet.create({
  fill: { flex: 1 }, content: { flexGrow: 1, justifyContent: 'center', paddingHorizontal: 20 },
  card: { width: '100%', maxWidth: 480, alignSelf: 'center', backgroundColor: '#FFFFFFE8', borderRadius: 24, padding: 24, alignItems: 'center', gap: 18 },
  icon: { width: 84, height: 84, borderRadius: 28, backgroundColor: '#FCE8F5', alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 22, lineHeight: 29, color: '#101F50', fontWeight: '700', textAlign: 'center' },
  copy: { fontSize: 14, lineHeight: 22, color: '#687B9C', textAlign: 'center' },
  button: { width: '100%', borderRadius: 14, overflow: 'hidden' },
  gradient: { minHeight: 46, padding: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  buttonText: { color: 'white', fontSize: 14, fontWeight: '600' },
  home: { minHeight: 44, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, flexWrap: 'wrap' },
  homeText: { color: '#D64995', fontSize: 14, fontWeight: '600' },
  loading: { flex: 1, backgroundColor: '#FFF8FD', alignItems: 'center', justifyContent: 'center', gap: 16 },
});
