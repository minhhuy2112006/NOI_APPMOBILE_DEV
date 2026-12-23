import { useState } from 'react';
import { Sheet, Copy, Action } from '../account/AccountScreenShared';
import { useAboutTypography } from './aboutTypography';
import { theme } from "../../theme/tokens";
import { formatMoney } from "../../lib/format";
import { usePublicStats } from "../../lib/queries";
import { Image, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { Text } from "../../components/Text";
import { SafeAreaView } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import Ionicons from "@expo/vector-icons/Ionicons";
import { router, Stack } from "expo-router";
import { ScreenHeader } from '../../components/ScreenHeader';

const transparencyItems = [
  {
    title: "Công khai thông tin",
    description: "Thông tin chiến dịch, mục tiêu và nhu cầu được trình bày rõ ràng.",
    icon: "document-text-outline",
    iconColor: theme.colors.blue,
    background: theme.soft.blue,
  },
  {
    title: "Báo cáo định kỳ",
    description: "Tiến độ và kết quả hoạt động được cập nhật trong suốt chiến dịch.",
    icon: "stats-chart-outline",
    iconColor: theme.colors.violet,
    background: theme.soft.violet,
  },
  {
    title: "Chứng từ rõ ràng",
    description: "Hóa đơn, hình ảnh và tài liệu liên quan được lưu trữ minh bạch.",
    icon: "folder-outline",
    iconColor: theme.colors.warning,
    background: theme.soft.warning,
  },
  {
    title: "Giám sát cộng đồng",
    description: "Cộng đồng có thể theo dõi, đặt câu hỏi và đóng góp ý kiến.",
    icon: "people-outline",
    iconColor: theme.colors.primary,
    background: theme.soft.pink,
  },
];

export default function TransparencyScreen() {
  const typography = useAboutTypography();
  const stats = usePublicStats().data;
  const [reading, setReading] = useState<string | null>(null);
  return (
    <>
      <Stack.Screen options={{ headerShown: false }} />

      <LinearGradient
        colors={theme.gradients.pale}
        style={s.screen}
      >
        <SafeAreaView style={s.safe} edges={["top", "left", "right"]}>
          <ScreenHeader title="Cam kết minh bạch" fallback="/about" />
          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={s.content}
          >

            <View style={s.hero}>
  <View style={s.heroCopy}>
    <Text style={[s.heroTitle, typography.hero]}>
    Minh bạch để{"\n"}
  lan tỏa <Text style={[s.heroPink, typography.accent]}>niềm tin</Text>
    </Text>

    <Text style={s.heroDescription}>
      NOI cam kết công khai, rõ ràng và trung thực trong mọi hoạt động.
    </Text>
  </View>

  <Image source={require('../../../assets/about/transparency.webp')} style={{ position: 'absolute', right: 0, top: 0, width: '30%', height: 110, borderRadius: 24 }} resizeMode="cover" accessibilityLabel="Ghi chép và công khai thông tin minh bạch" />
</View>

            <View style={s.list}>
              {transparencyItems.map((item) => (
                <Pressable
                  key={item.title}
                  accessibilityRole="button" onPress={() => setReading(item.title)}
                  style={({ pressed }) => [
                    s.card,
                    pressed && { opacity: 0.9 },
                  ]}
                >
                  <View style={[s.iconCircle, { backgroundColor: item.background }]}>
                    <Ionicons
                      name={item.icon as any}
                      size={28}
                      color={item.iconColor}
                    />
                  </View>

                  <View style={s.cardContent}>
                    <Text style={s.cardTitle}>{item.title}</Text>
                    <Text style={s.cardDescription}>{item.description}</Text>
                  </View>

                  <Ionicons name="chevron-forward" size={20} color={theme.colors.text} />
                </Pressable>
              ))}
            </View>

            <Pressable accessibilityRole="button" onPress={() => setReading("Báo cáo minh bạch")} style={({ pressed }) => pressed && { opacity: 0.88 }}>
              <LinearGradient
                colors={theme.buttons.gradient}
                start={{ x: 0, y: 0.5 }}
                end={{ x: 1, y: 0.5 }}
                style={s.cta}
              >
                <Text style={[s.ctaText, { color: theme.buttons.primaryText }]}>Xem báo cáo minh bạch</Text>
                <Ionicons name="arrow-forward" size={21} color={theme.buttons.primaryText} />
              </LinearGradient>
            </Pressable>
          </ScrollView>
        </SafeAreaView>
      </LinearGradient>
      <Sheet title={reading ?? 'Minh bạch'} visible={!!reading} close={() => setReading(null)}><Copy>{transparencyItems.find(item => item.title === reading)?.description ?? (stats ? `Các chiến dịch trên NOI đã nhận ${formatMoney(stats.raisedAmountVnd)} và công khai báo cáo chi ${formatMoney(stats.reportedSpendingVnd)}. Xem mục Minh bạch trong từng chiến dịch để tra cứu chứng từ.` : 'Chưa tải được số liệu tổng hợp. Bạn có thể xem mục Minh bạch trong từng chiến dịch quyên góp.')}</Copy><Copy>Đối chiếu mục tiêu, đơn vị tiếp nhận, tiến độ và chứng từ được công bố trong trang chi tiết. Nếu cần làm rõ thông tin, hãy gửi câu hỏi qua mục Hỗ trợ.</Copy><Action title="Khám phá chiến dịch quyên góp" onPress={() => { setReading(null); router.push('/contributions'); }}/></Sheet>
    </>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1 },
  safe: { flex: 1 },

  content: {
    paddingHorizontal: 16,
    paddingBottom: 36,
  },

  hero: {
    position: "relative",
  
    marginTop: 22,
    marginBottom: 22,
  },
  
  heroCopy: {
    width: "66%",
  },

  heroTitle: {
    fontSize: 28,
    lineHeight: 34,
    fontWeight: "900",
    letterSpacing: -0.65,
    color: theme.colors.text,
  },
  heroPink: {
    color: theme.colors.primary,
  },
  heroDescription: {
    marginTop: 11,
    fontSize: 14,
    lineHeight: 21,
    fontWeight: "400",
    color: theme.colors.muted,
  },

  list: {
    gap: 10,
  },

  card: {
    minHeight: 105,
  
    paddingHorizontal: 14,
    paddingVertical: 12,
  
    borderRadius: 20,
  
    backgroundColor: "#FFFFFF",
  
    flexDirection: "row",
    alignItems: "center",
  
    borderWidth: 1,
    borderColor: theme.colors.border,
  
    shadowColor: "#4B5E83",
    shadowOpacity: 0.025,
    shadowRadius: 6,
    shadowOffset: {
      width: 0,
      height: 3,
    },
  
    elevation: 1,
  },
  
  iconCircle: {
    width: 57,
    height: 57,
  
    borderRadius: 28.5,
  
    alignItems: "center",
    justifyContent: "center",
  
    marginRight: 13,
  },
  
  cardContent: {
    flex: 1,
  
    paddingRight: 6,
  },
  
  cardTitle: {
    fontSize: 15,
    lineHeight: 20,
  
    fontWeight: "800",
  
    color: theme.colors.text,
  },
  
  cardDescription: {
    marginTop: 3,
  
    fontSize: 13,
    lineHeight: 18,
  
    color: theme.colors.muted,
  },

  cta: {
    height: 55,
  
    marginTop: 13,
  
    borderRadius: 20,
  
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
  
    gap: 11,
  },
  
  ctaText: {
    fontSize: 15,
  
    fontWeight: "800",
  
    color: theme.colors.text,
  },
});