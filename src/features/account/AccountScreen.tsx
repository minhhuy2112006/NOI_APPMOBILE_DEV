import type { Section } from "./model";
import { openAccount } from "./navigation";
import { PageHeader } from "../../components/PageHeader";
import { ErrorState, LoadingState, SignInPrompt } from "../../components/AsyncStates";
import { useSession } from "../../lib/auth/session";
import { formatDuration, formatShortMoney, formatNumber } from "../../lib/format";
import { Avatar } from "../../components/Avatar";
import { useMyOrganizations, useNotifications, usePoints, useProfile, useRoleLabel, useStats } from "../../lib/queries";
import { useState, type ComponentProps } from "react";
import {
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
  useWindowDimensions,
} from "react-native";
import { Text } from "../../components/Text";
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
    color: theme.colors.primary,
    tint: theme.soft.pink,
  },
  {
    title: "Đăng ký của tôi",
    subtitle: "Chiến dịch đã đăng ký và công việc được giao",
    section: "registrations",
    icon: "clipboard",
    color: theme.colors.violet,
    tint: theme.soft.violet,
  },
  {
    title: "Lịch sử quyên góp",
    subtitle: "Theo dõi lịch sử và đóng góp của bạn",
    section: "donations",
    icon: "heart",
    color: theme.colors.primary,
    tint: theme.soft.pink,
  },
  {
    title: "Điểm Phước",
    subtitle: "Xem điểm, hạng và các phần thưởng",
    section: "points",
    icon: "star",
    color: theme.colors.warningInk,
    tint: theme.soft.warning,
  },
  {
    title: "Chiến dịch đã lưu",
    subtitle: "Những chiến dịch bạn muốn quay lại",
    section: "favorites",
    icon: "bookmark",
    color: theme.colors.success,
    tint: theme.soft.success,
  },
  {
    title: "Hỗ trợ",
    subtitle: "Câu hỏi thường gặp và liên hệ với NOI",
    section: "support",
    icon: "headset",
    color: theme.colors.blue,
    tint: theme.soft.blue,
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
  const role = useRoleLabel();
  const currentStats: { value: string; label: string; icon: Icon; tint: string; color: string; section: Section }[] = [
    { value: totals.data ? String(totals.data.completedActivities) : "—", label: "Hoạt động\nđã tham gia", icon: "clipboard", tint: theme.soft.pink, color: theme.colors.primary, section: "registrations" },
    { value: totals.data ? formatDuration(totals.data.serviceMinutes) : "—", label: "Thời gian\ntình nguyện", icon: "time", tint: theme.soft.success, color: theme.colors.success, section: "registrations" },
    { value: totals.data ? formatShortMoney(totals.data.donatedAmountVnd) : "—", label: "Đã quyên góp", icon: "heart", tint: theme.soft.pink, color: theme.colors.primary, section: "donations" },
    { value: points.data ? formatNumber(points.data.balance) : "—", label: "Điểm Phước", icon: "star", tint: theme.soft.warning, color: theme.colors.warningInk, section: "points" },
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
    <LinearGradient colors={theme.gradients.page} style={s.fill}>
      <SafeAreaView edges={["top", "left", "right"]} style={s.fill}>
        <ScrollView
          contentContainerStyle={s.content}
          showsVerticalScrollIndicator={false}
          refreshControl={session.signedIn ? <RefreshControl refreshing={refreshing} onRefresh={() => void refresh()} tintColor={colors.primary} /> : undefined}
        >
          <View style={s.headerArea}>
  <PageHeader
    title="TÀI KHOẢN"
    subtitle="Hồ sơ và hoạt động"
  />

  <View style={s.actions}>
    {width >= 360 && <Pressable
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
    </Pressable>}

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
                    <Text numberOfLines={1} adjustsFontSizeToFit style={s.statValue}>{stat.value}</Text>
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
                  <View style={[s.menuIcon, { backgroundColor: theme.soft.violet }]}>
                    <Ionicons name="business" size={23} color={theme.colors.violet} />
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
                  <View style={[s.menuIcon, { backgroundColor: theme.soft.blue }]}>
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
                  <View style={[s.menuIcon, { backgroundColor: theme.soft.pink }]}>
                    <Ionicons
                      name="log-out-outline"
                      size={23}
                      color={theme.colors.danger}
                    />
                  </View>
                  <View style={s.menuCopy}>
                    <Text style={[s.menuTitle, { color: theme.colors.danger }]}>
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
  unread: { position: "absolute", top: 4, right: 2, minWidth: 18, height: 18, borderRadius: 9, paddingHorizontal: 4, alignItems: "center", justifyContent: "center", backgroundColor: theme.colors.primary },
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
    backgroundColor: theme.soft.neutral,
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
    backgroundColor: theme.soft.pinkStrong,
    borderRadius: 20,
    paddingVertical: 4,
    paddingHorizontal: 9,
  },
  roleText: { fontSize: 12, color: colors.primaryInk, fontWeight: "600" },
  quote: { fontSize: 13, lineHeight: 20, color: colors.text },
  stats: {
    flexDirection: "row",
    flexWrap: "wrap",
    paddingVertical: 14,
    backgroundColor: theme.colors.surface,
    borderRadius: 20,
  },
  stat: {
    alignItems: "center",
    paddingHorizontal: 2,
    paddingVertical: 3,
    gap: 4,
  },
  divider: { borderLeftWidth: 1, borderLeftColor: theme.colors.border },
  statIcon: {
    height: 32,
    width: 32,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  statValue: { fontSize: 13, lineHeight: 19, fontWeight: "700", color: colors.text },
  statLabel: {
    fontSize: 12,
    lineHeight: 17,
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
    borderRadius: 12,
    backgroundColor: theme.colors.surface,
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
  subtitle: { fontSize: 12, lineHeight: 17, color: colors.muted },
  pressed: { opacity: 0.65 },
  footer: {
    fontSize: 12,
    color: colors.muted,
    textAlign: "center",
    paddingTop: 5,
  },
  guest: { gap: 20, padding: 24, borderRadius: 20, backgroundColor: "white" },
});
