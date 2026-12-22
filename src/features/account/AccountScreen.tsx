import type { Section } from "./model";
import { openAccount } from "./navigation";
import { PageHeader } from "../../components/PageHeader";
import { ErrorState, LoadingState, SignInPrompt } from "../../components/AsyncStates";
import { useSession } from "../../lib/auth/session";
import { formatDuration, formatMoney, formatNumber } from "../../lib/format";
import { Avatar } from "../../components/Avatar";
import { useMyOrganizations, useNotifications, usePoints, useProfile, useStats } from "../../lib/queries";
import { useState, type ComponentProps } from "react";
import {
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Ionicons from "@expo/vector-icons/Ionicons";
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import { theme } from "../../theme/tokens";
import { confirmAction } from '../../lib/confirm';

type Icon = ComponentProps<typeof Ionicons>["name"];
const colors = theme.colors;
const menus: {
  title: string;
  subtitle: string;
  icon: Icon;
  color: string;
  tint: string;
  section: Section;
}[] = [
  {
    title: "Hồ sơ cá nhân",
    subtitle: "Xem và cập nhật thông tin của bạn",
    section: "profile",
    icon: "person",
    color: "#B8459A",
    tint: "#F7D4EF",
  },
  {
    title: "Đăng ký của tôi",
    subtitle: "Chiến dịch đã đăng ký và công việc được giao",
    section: "registrations",
    icon: "clipboard",
    color: "#9255D1",
    tint: "#F1EAFB",
  },
  {
    title: "Lịch sử quyên góp",
    subtitle: "Theo dõi lịch sử và đóng góp của bạn",
    section: "donations",
    icon: "heart",
    color: "#D54C8D",
    tint: "#FFD7E9",
  },
  {
    title: "Điểm Phước",
    subtitle: "Xem điểm, hạng và các phần thưởng",
    section: "points",
    icon: "star",
    color: "#B47A16",
    tint: "#FFF4D8",
  },
  {
    title: "Chiến dịch đã lưu",
    subtitle: "Những chiến dịch bạn muốn quay lại",
    section: "favorites",
    icon: "bookmark",
    color: "#479779",
    tint: "#E6F5ED",
  },
  {
    title: "Hỗ trợ",
    subtitle: "Câu hỏi thường gặp và liên hệ với NOI",
    section: "support",
    icon: "headset",
    color: "#3686CF",
    tint: "#D5E9FF",
  },
];

export default function AccountScreen() {
  const session = useSession();
  const profile = useProfile();
  const totals = useStats();
  const points = usePoints();
  const notifications = useNotifications();
  const organizations = useMyOrganizations();
  const [refreshing, setRefreshing] = useState(false);
  const unread = notifications.data?.meta.unread ?? 0;
  const role = profile.data?.role === "ADMIN" ? "Quản trị viên" : organizations.data?.length ? "Ban tổ chức" : "Tình nguyện viên";
  const currentStats: { value: string; label: string; icon: Icon; tint: string; color: string; section: Section }[] = [
    { value: totals.data ? String(totals.data.completedActivities) : "—", label: "Hoạt động\nđã tham gia", icon: "clipboard", tint: "#F7D4EF", color: "#B8459A", section: "registrations" },
    { value: totals.data ? formatDuration(totals.data.serviceMinutes) : "—", label: "Thời gian\ntình nguyện", icon: "time", tint: "#E6F5ED", color: "#479779", section: "registrations" },
    { value: totals.data ? formatMoney(totals.data.donatedAmountVnd) : "—", label: "Đã quyên góp", icon: "heart", tint: "#FFD7E9", color: "#D54C8D", section: "donations" },
    { value: points.data ? formatNumber(points.data.balance) : "—", label: "Điểm Phước", icon: "star", tint: "#FFF4D8", color: "#B47A16", section: "points" },
  ];
  const refresh = async () => {
    setRefreshing(true);
    await Promise.all([profile, totals, points, notifications, organizations].map((query) => query.refetch()));
    setRefreshing(false);
  };
  const { width, fontScale } = useWindowDimensions();
  const compact = width < 360 || fontScale > 1.2;
  const logout = () =>
    confirmAction({ title: "Bạn có chắc muốn đăng xuất?", message: "Bạn có thể đăng nhập lại bất cứ lúc nào.", action: "Đăng xuất", onConfirm: () => void session.signOut() });
  return (
    <LinearGradient colors={theme.gradients.soft} style={s.fill}>
      <SafeAreaView edges={["top", "left", "right"]} style={s.fill}>
        <ScrollView
          contentContainerStyle={s.content}
          showsVerticalScrollIndicator={false}
          refreshControl={session.signedIn ? <RefreshControl refreshing={refreshing} onRefresh={() => void refresh()} tintColor={colors.primary} /> : undefined}
        >
          <View style={s.headerArea}>
  <PageHeader
    title="TÀI KHOẢN"
    subtitle="Quản lý hồ sơ và thông tin cá nhân"
  />

  <View style={s.actions}>
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Tìm chiến dịch"
      onPress={() => router.navigate('/')}
      style={s.iconButton}
    >
      <Ionicons
        name="search-outline"
        size={23}
        color={colors.text}
      />
    </Pressable>

    <Pressable
      accessibilityRole="button"
      accessibilityLabel={unread ? `Thông báo, ${unread} chưa đọc` : "Thông báo"}
        onPress={() => openAccount("notifications")}
      style={s.iconButton}
    >
      <Ionicons
        name="notifications-outline"
        size={23}
        color={colors.text}
      />
        {unread > 0 && <View style={s.unread}><Text style={s.unreadText}>{unread > 9 ? "9+" : unread}</Text></View>}
    </Pressable>

    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Trợ giúp"
      onPress={() => openAccount("support")}
      style={s.iconButton}
    >
      <Ionicons
        name="help-circle-outline"
        size={26}
        color={colors.text}
      />
    </Pressable>
  </View>
</View>
          {session.status === "loading" || (session.signedIn && profile.isPending) ? (
            <LoadingState />
          ) : !session.signedIn ? (
            <View style={s.guest}>
              <SignInPrompt copy="Đăng nhập để đăng ký tham gia chiến dịch, theo dõi đóng góp và tích điểm Phước." />
            </View>
          ) : !profile.data ? (
            <ErrorState error={profile.error} retry={() => void profile.refetch()} />
          ) : (
            <>
              <LinearGradient
                colors={theme.gradients.profile}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={[
                  s.profile,
                  compact && { flexDirection: "column", alignItems: "stretch" },
                ]}
              >
                <View style={s.avatar}>
                  <Avatar name={profile.data.name} url={profile.data.avatarUrl} size={76} />
                </View>
                <View style={s.profileCopy}>
                  <View style={s.nameRow}>
                    <Text style={s.name}>{profile.data.name}</Text> 
                  </View>
                  <View style={s.role}>
                    <Ionicons name="leaf" size={13} color={colors.primary} />
                    <Text style={s.roleText}>{role}</Text>
                  </View>
                  {profile.data.bio ? <Text style={s.quote}>“{profile.data.bio}”</Text> : null}
                </View>
              </LinearGradient>

              <View style={s.stats}>
                {currentStats.map((stat, index) => (
                  <Pressable
                    key={stat.label}
                    accessibilityRole="button"
                    accessibilityLabel={`${stat.value} ${stat.label.replace("\n", " ")}`}
                    onPress={() => openAccount(stat.section)}
                    style={[
                      s.stat,
                      { width: compact ? "50%" : "25%" },
                      index > 0 && !compact && s.divider,
                    ]}
                  >
                    <View style={[s.statIcon, { backgroundColor: stat.tint }]}>
                      <Ionicons name={stat.icon} size={19} color={stat.color} />
                    </View>
                    <Text style={s.statValue}>{stat.value}</Text>
                    <Text style={s.statLabel}>{stat.label}</Text>
                  </Pressable>
                ))}
              </View>

              <View style={s.menuList}>
                {menus.map((menu) => (
                  <Pressable
                    key={menu.title}
                    accessibilityRole="button"
                    onPress={() => openAccount(menu.section)}
                    style={({ pressed }) => [s.menu, pressed && s.pressed]}
                  >
                    <View style={[s.menuIcon, { backgroundColor: menu.tint }]}>
                      <Ionicons name={menu.icon} size={23} color={menu.color} />
                    </View>
                    <View style={s.menuCopy}>
                      <Text style={s.menuTitle}>{menu.title}</Text>
                      <Text style={s.subtitle}>{menu.subtitle}</Text>
                    </View>
                    <Ionicons
                      name="chevron-forward"
                      size={19}
                      color={colors.primary}
                    />
                  </Pressable>
                ))}
              </View>
              <View style={s.menuList}>
                <Pressable accessibilityRole="button" onPress={() => router.push("/organizer")} style={({ pressed }) => [s.menu, pressed && s.pressed]}>
                  <View style={[s.menuIcon, { backgroundColor: "#F1EAFB" }]}>
                    <Ionicons name="business" size={23} color="#9255D1" />
                  </View>
                  <View style={s.menuCopy}>
                    <Text style={s.menuTitle}>{profile.data.role === "ADMIN" ? "Quản trị & tổ chức" : "Dành cho ban tổ chức"}</Text>
                    <Text style={s.subtitle}>{organizations.data?.length ? "Quản lý chiến dịch và tình nguyện viên" : "Tạo tổ chức và mở chiến dịch của bạn"}</Text>
                  </View>
                  <Ionicons name="chevron-forward" size={19} color={colors.primary} />
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => openAccount("settings")}
                  style={({ pressed }) => [s.menu, pressed && s.pressed]}
                >
                  <View style={[s.menuIcon, { backgroundColor: "#D5E9FF" }]}>
                    <Ionicons
                      name="settings-outline"
                      size={23}
                      color={colors.blue}
                    />
                  </View>
                  <View style={s.menuCopy}>
                    <Text style={s.menuTitle}>Cài đặt</Text>
                    <Text style={s.subtitle}>
                      Tùy chọn ứng dụng và tài khoản
                    </Text>
                  </View>
                  <Ionicons
                    name="chevron-forward"
                    size={19}
                    color={colors.primary}
                  />
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  onPress={logout}
                  style={({ pressed }) => [s.menu, pressed && s.pressed]}
                >
                  <View style={[s.menuIcon, { backgroundColor: "#FFE0EC" }]}>
                    <Ionicons
                      name="log-out-outline"
                      size={23}
                      color="#C73F55"
                    />
                  </View>
                  <View style={s.menuCopy}>
                    <Text style={[s.menuTitle, { color: "#C73F55" }]}>
                      Đăng xuất
                    </Text>
                    <Text style={s.subtitle}>Thoát khỏi tài khoản của bạn</Text>
                  </View>
                  <Ionicons
                    name="chevron-forward"
                    size={19}
                    color={colors.primary}
                  />
                </Pressable>
              </View>
              <Text style={s.footer}>Mỗi việc tốt đều đáng được ghi nhận.</Text>
            </>
          )}
        </ScrollView>
      </SafeAreaView>
    </LinearGradient>
  );
}

const s = StyleSheet.create({
  unread: { position: "absolute", top: 4, right: 2, minWidth: 18, height: 18, borderRadius: 9, paddingHorizontal: 4, alignItems: "center", justifyContent: "center", backgroundColor: "#D7266F" },
  unreadText: { color: "#FFFFFF", fontSize: 11, lineHeight: 14, fontWeight: "700" },
  fill: { flex: 1 },
  content: {
    paddingHorizontal: 16,
    paddingBottom: 20,
    gap: 10,
    width: "100%",
    maxWidth: 640,
    alignSelf: "center",
  },
  topbar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  brand: { width: 62, transform: [{ rotate: "-6deg" }] },
  logo: { fontSize: 32, fontWeight: "900", letterSpacing: -2 },
  brandCaption: {
    fontSize: 8,
    lineHeight: 11,
    color: "#5C6A80",
    fontStyle: "italic",
  },
  headerArea: {
    position: 'relative',
    marginBottom: -10,
  },
  
  actions: {
    position: 'absolute',
    right: 0,
    top: 14,
  
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  
    zIndex: 2,
  },
  
  iconButton: {
    width: 44,
    height: 44,
    justifyContent: 'center',
    alignItems: 'center',
  },
  profile: {
    borderRadius: 20,
    padding: 16,
    borderWidth: 1,
    borderColor: "#FFFFFF",
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    minHeight: 142,
  },
  avatar: {
    width: 82,
    height: 82,
    borderRadius: 41,
    backgroundColor: "#FFF8FC",
    borderWidth: 3,
    borderColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
  },
  profileCopy: { flex: 1, gap: 7 },
  nameRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
    flexWrap: "wrap",
  },
  name: { fontSize: 24, fontWeight: "700", color: colors.text, flexShrink: 1 },
  role: {
    flexDirection: "row",
    gap: 4,
    alignSelf: "flex-start",
    alignItems: "center",
    backgroundColor: "#F2C6E7",
    borderRadius: 20,
    paddingVertical: 4,
    paddingHorizontal: 9,
  },
  roleText: { fontSize: 11, color: colors.primaryInk, fontWeight: "600" },
  quote: { fontSize: 12, lineHeight: 19, color: colors.muted },
  stats: {
    flexDirection: "row",
    flexWrap: "wrap",
    paddingVertical: 14,
    backgroundColor: "#FFFFFFE8",
    borderRadius: 18,
  },
  stat: {
    alignItems: "center",
    paddingHorizontal: 4,
    paddingVertical: 3,
    gap: 4,
  },
  divider: { borderLeftWidth: 1, borderLeftColor: "#EEEAF5" },
  statIcon: {
    height: 32,
    width: 32,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  statValue: { fontSize: 14, fontWeight: "700", color: colors.text },
  statLabel: {
    fontSize: 10,
    lineHeight: 14,
    color: colors.muted,
    textAlign: "center",
  },
  menuList: { gap: 8 },
  menu: {
    flexDirection: "row",
    alignItems: "center",
    gap: 13,
    paddingHorizontal: 13,
    paddingVertical: 12,
    minHeight: 64,
    borderRadius: 15,
    backgroundColor: "#FFFFFFF0",
  },
  menuIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
  },
  menuCopy: { flex: 1, gap: 3 },
  menuTitle: { fontSize: 14, fontWeight: "700", color: colors.text },
  subtitle: { fontSize: 11, lineHeight: 17, color: colors.muted },
  pressed: { opacity: 0.65 },
  footer: {
    fontSize: 11,
    color: colors.muted,
    textAlign: "center",
    paddingTop: 5,
  },
  guest: { gap: 20, padding: 24, borderRadius: 20, backgroundColor: "white" },
  body: { fontSize: 15, lineHeight: 24, color: colors.muted },
  overlay: {
    flex: 1,
    justifyContent: "flex-end",
    backgroundColor: "#17243B66",
  },
  sheet: {
    maxHeight: "90%",
    padding: 22,
    paddingBottom: 36,
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    backgroundColor: "#FFFFFF",
  },
  sheetTitle: { fontSize: 21, fontWeight: "700", color: colors.text, flex: 1 },
  sheetContent: { gap: 15, paddingVertical: 10 },
  input: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    padding: 14,
    fontSize: 16,
    color: colors.text,
    backgroundColor: "#FAF8FC",
  },
  pageHeaderWrap: {
    flex: 1,
    minWidth: 0,
  },
});
