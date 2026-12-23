import { ShortList } from "../../components/ShortList";
import { Sheet, Copy } from '../account/AccountScreenShared';
import { useAboutTypography } from './aboutTypography';
import { theme } from '../../theme/tokens';
import { Image, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { Text } from "../../components/Text";
import { SafeAreaView } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import Ionicons from "@expo/vector-icons/Ionicons";
import { Stack } from "expo-router";
import { useState } from "react";
import { ScreenHeader } from '../../components/ScreenHeader';
import { FilterBar } from '../../components/ui';

const articles = [
  {
    id: "6",
    category: "Câu chuyện",
    title: "Món quà nhỏ, niềm vui dài",
    date: "18/12/2026",
    description: "Tặng đúng thứ người nhận cần quan trọng hơn tặng nhiều.",
    body: "Trước khi quyên góp hiện vật, hãy đọc danh sách nhu cầu của chiến dịch. Đồ dùng nên sạch, còn dùng tốt và được phân loại sẵn. Một tấm thiệp viết tay đôi khi là phần được giữ lại lâu nhất.",
    image: require("../../../assets/about/stories/giving.webp"),
  },
  {
    id: "5",
    category: "Hoạt động",
    title: "Đưa một góc đọc sách đến trường",
    date: "02/12/2026",
    description: "Từ thùng sách cũ đến kệ sách các em tự quản lý.",
    body: "Chọn sách theo độ tuổi, kiểm tra trang rách và ghi nhãn trước khi chuyển đi. Khi bàn giao, hãy cùng các em lập sổ mượn trả và chọn bạn phụ trách mỗi tuần, để góc đọc vẫn hoạt động sau khi đoàn rời trường.",
    image: require("../../../assets/about/stories/reading.webp"),
  },
  {
    id: "4",
    category: "Câu chuyện",
    title: "Đi cùng nhau, bớt một chuyến xe",
    date: "15/11/2026",
    description: "Rủ bạn gần nhà đi chung để đến điểm hẹn đúng giờ.",
    body: "Nhiều hoạt động bắt đầu từ sáng sớm. Hẹn nhau đi chung giúp tiết kiệm chi phí, an toàn hơn và dễ làm quen với cả nhóm. Đừng quên báo người phụ trách nếu bạn đến muộn hoặc phải đổi phương tiện.",
    image: require("../../../assets/about/stories/school.webp"),
  },
  {
    id: "1",
    category: "Câu chuyện",
    title: "Chuẩn bị cho lần tình nguyện đầu tiên",
    date: "12/10/2026",
    description: "Một vài điều nên hỏi người phụ trách trước ngày tham gia.",
    body: "Trước khi đăng ký, hãy đọc thời gian, địa điểm, yêu cầu và công việc của chiến dịch. Trao đổi với người phụ trách về những điều bạn chưa rõ, chuẩn bị đồ dùng cá nhân và đến đúng giờ.",
    image: require("../../../assets/about/stories/first-time.webp"),
  },
  {
    id: "2",
    category: "Hoạt động",
    title: "Phối hợp tốt trong một nhóm tình nguyện",
    date: "05/10/2026",
    description: "Công việc rõ ràng giúp mọi người biết mình cần làm gì.",
    body: "Thống nhất người phụ trách, chia công việc theo khả năng và báo tiến độ khi có thay đổi. Nếu gặp khó khăn, hãy trao đổi sớm để cả nhóm cùng điều chỉnh. Sau hoạt động, kiểm kê vật tư và chia sẻ những điều cần cải thiện.",
    image: require("../../../assets/about/stories/teamwork.webp"),
  },
  {
    id: "3",
    category: "Tin tức",
    title: "Các mục bạn có thể khám phá trên NOI",
    date: "28/09/2026",
    description: "Làm quen với Chiến dịch, Đóng góp, Về NOI, Cửa hàng và Tài khoản.",
    body: "Tại Chiến dịch, bạn có thể tìm hoạt động phù hợp. Mục Đóng góp tập hợp các chương trình cần hỗ trợ. Về NOI giới thiệu sứ mệnh và cách tham gia; Tài khoản giúp theo dõi đăng ký, công việc và lịch sử của bạn.",
    image: require("../../../assets/about/stories/explore.webp"),
  },
];

const filters = ["Tất cả", "Câu chuyện", "Hoạt động", "Tin tức"];

export default function StoriesScreen() {
  const typography = useAboutTypography();
  const [reading, setReading] = useState<(typeof articles)[number] | null>(null);
  const [selected, setSelected] = useState("Tất cả");

  const filtered =
    selected === "Tất cả"
      ? articles
      : articles.filter((item) => item.category === selected);

  return (
    <>
      <Stack.Screen options={{ headerShown: false }} />

      <LinearGradient
        colors={theme.gradients.pale}
        style={s.screen}
      >
        <SafeAreaView style={s.safe} edges={["top", "left", "right"]}>
          <ScreenHeader title="Tin tức & câu chuyện" fallback="/about" />
          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={s.content}
          >

            <View style={s.hero}>
  <View style={s.heroCopy}>
    <Text style={[s.heroTitle, typography.hero]}>
    Những câu chuyện{"\n"}
  lan tỏa <Text style={[s.heroPink, typography.accent]}>yêu thương</Text>
    </Text>

    <Text style={s.heroDescription}>
      Cập nhật tin tức, hoạt động và những câu chuyện tích cực từ cộng đồng NOI.
    </Text>
  </View>

  <Image source={require('../../../assets/about/stories.webp')} style={{ position: 'absolute', right: 0, top: 0, width: '30%', height: 116, borderRadius: 24 }} resizeMode="cover" accessibilityLabel="Lan tỏa những câu chuyện tích cực" />
</View>

            <FilterBar bleed={16} value={selected} onChange={setSelected} options={filters.map((label) => ({ value: label, label }))} />

            <View style={s.articleList}>
              <ShortList items={filtered} key={selected}>{(article) => (
                <Pressable
                  key={article.id}
                  accessibilityRole="button"
                  onPress={() => setReading(article)}
                  style={({ pressed }) => [
                    s.article,
                    pressed && { opacity: 0.9 },
                  ]}
                >
                  <Image
                    source={article.image}
                    style={s.articleImage}
                    resizeMode="cover"
                  />

                  <View style={s.articleContent}>
                    <Text style={s.articleTitle} numberOfLines={2}>
                      {article.title}
                    </Text>

                    <Text style={s.articleDate}>{article.date}</Text>

                    <Text style={s.articleDescription} numberOfLines={2}>
                      {article.description}
                    </Text>
                  </View>

                  <Ionicons name="chevron-forward" size={21} color={theme.colors.text} />
                </Pressable>
              )}</ShortList>
            </View>
          </ScrollView>
        </SafeAreaView>
      </LinearGradient>
      <Sheet title={reading?.title ?? 'Câu chuyện'} visible={!!reading} close={() => setReading(null)}>{reading ? <><View style={{ width: '100%', aspectRatio: 1.8, borderRadius: 16, overflow: 'hidden' }}><Image source={reading.image} style={{ position: 'absolute', width: '100%', height: '100%' }} resizeMode="cover"/></View><Copy>{reading.description}</Copy><Copy>{reading.body}</Copy></> : null}</Sheet>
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

  articleList: {
    gap: 11,
  },
  
  article: {
    minHeight: 121,
  
    padding: 10,
  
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
  
  articleImage: {
    width: 99,
    height: 99,
  
    borderRadius: 12,
  
    backgroundColor: theme.soft.neutral,
  },
  
  articleContent: {
    flex: 1,
  
    paddingLeft: 12,
    paddingRight: 5,
  },
  
  articleTitle: {
    fontSize: 14,
    lineHeight: 18,
  
    fontWeight: "800",
  
    color: theme.colors.text,
  },
  
  articleDate: {
    marginTop: 4,
  
    fontSize: 12,
  
    color: theme.colors.muted,
  },
  
  articleDescription: {
    marginTop: 3,
  
    fontSize: 12,
    lineHeight: 16,
  
    color: theme.colors.muted,
  },
  
});
