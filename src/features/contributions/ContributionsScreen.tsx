import { ShortList } from '../../components/ShortList';
import { theme } from '../../theme/tokens';
import { PageHeader } from "../../components/PageHeader";
import { useState, type ComponentProps } from "react";
import {
  Image,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
  useWindowDimensions,
} from "react-native";
import { Text } from "../../components/Text";
import { LinearGradient } from "expo-linear-gradient";
import { SafeAreaView } from "react-native-safe-area-context";
import Ionicons from "@expo/vector-icons/Ionicons";
import { CampaignImage } from "../../components/CampaignImage";
import { EmptyState, QueryView } from "../../components/AsyncStates";
import type { CampaignCard as Campaign } from "../../lib/api/types";
import { useRequireSignIn } from "../../lib/auth/session";
import { formatMoney as money, percent as percentOf, timeLeft } from "../../lib/format";
import { useCampaigns, useFavorite, useFavorites } from "../../lib/queries";
import { openAccount } from "../account/navigation";
import { ActionBackground, FilterBar, SectionHeader } from '../../components/ui';

import { router } from "expo-router";

type Icon = ComponentProps<typeof Ionicons>["name"];

const openDetail = (item: Campaign) => {
  router.push({
    pathname: "/contributions/[id]",
    params: {
      id: item.id,
    },
  });
};

const categories: { name: string; icon: Icon; color: string; tint: string }[] =
  [
    {
      name: "Quỹ dự phòng",
      icon: "shield-checkmark",
      color: theme.colors.violet,
      tint: theme.soft.violet,
    },
    { name: "Trẻ em", icon: "person", color: theme.colors.primaryInk, tint: theme.soft.pinkStrong },
    { name: "Người già", icon: "people", color: theme.colors.blue, tint: theme.soft.blueStrong },
    { name: "Thiên tai", icon: "rainy", color: theme.colors.warningInk, tint: theme.soft.warningStrong },
    { name: "Xóa đói", icon: "restaurant", color: theme.colors.success, tint: theme.soft.successStrong },
    { name: "Y tế", icon: "medkit", color: theme.colors.violet, tint: theme.soft.violet },
    { name: "Giáo dục", icon: "school", color: theme.colors.blue, tint: theme.soft.blueStrong },
    { name: "Môi trường", icon: "leaf", color: theme.colors.success, tint: theme.soft.successStrong },
    { name: "Nhà ở", icon: "home", color: theme.colors.primaryInk, tint: theme.soft.pinkStrong },
  ];
const contributionActions = [
  { mode: "companion", title: "Thùng đồng hành NOI", icon: "heart-outline", color: theme.colors.primary, tint: theme.soft.pink },
  { mode: "medical", title: "Y tế khẩn cấp", icon: "medkit-outline", color: theme.colors.muted, tint: theme.soft.blue },
  {
    mode: "history",
    title: "Lịch sử đóng góp",
    icon: "time-outline",
    color: theme.colors.warningInk,
    tint: theme.soft.warning,
  },
  {
    mode: "favorites",
    title: "Chiến dịch yêu thích",
    icon: "heart-outline",
    color: theme.colors.danger,
    tint: theme.soft.danger,
  },
] as const;
const colorFor = (item: Campaign) =>
  item.category === "Môi trường" ? theme.colors.success : item.category === "Giáo dục" || item.category === "Thiên tai" ? theme.colors.blue : theme.colors.primary;
const HERO_LIMIT = 6;
function Photo({ item }: { item: Campaign }) {
  return <CampaignImage value={item.coverImageUrl} category={item.category} style={s.photo} />;
}
function Progress({ item }: { item: Campaign }) {
  const { raisedAmountVnd: raised, goalAmountVnd: goal, donorCount, closesAt } = item.donation;
  const percent = percentOf(raised, goal);
  const left = timeLeft(closesAt ?? item.endAt);
  return (
    <View style={s.progressBlock}>
      <Text style={s.amount}>
        {money(raised)}{goal ? <Text style={s.target}> / {money(goal)}</Text> : null}
      </Text>
      <View style={s.progressRow}>
        <View
          accessibilityRole="progressbar"
          accessibilityValue={{ min: 0, max: 100, now: percent }}
          style={s.track}
        >
          <View
            style={{
              width: `${percent}%`,
              height: "100%",
              backgroundColor: colorFor(item),
              borderRadius: 5,
            }}
          />
        </View>
        <Text style={[s.percent, { color: colorFor(item) }]}>{percent}%</Text>
      </View>
      <View style={s.facts}>
        <View style={s.factItem}><Ionicons name="people-outline" size={12} color={theme.colors.muted} /><Text style={s.fact}>{donorCount} người đóng góp</Text></View>
        {left ? <View style={s.factItem}><Ionicons name="time-outline" size={12} color={theme.colors.primary} /><Text style={[s.fact, s.days]}>{left}</Text></View> : null}
      </View>
    </View>
  );
}
function FavoriteButton({ item }: { item: Campaign }) {
  const requireSignIn = useRequireSignIn();
  const { saved, toggle } = useFavorite(item.id);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${saved ? "Bỏ yêu thích" : "Yêu thích"} ${item.title}`}
      accessibilityState={{ selected: saved }}
      onPress={() => requireSignIn(toggle)}
      style={s.favorite}
    >
      <Ionicons name={saved ? "heart" : "heart-outline"} size={23} color={saved ? theme.colors.primary : "#FFFFFF"} />
    </Pressable>
  );
}
function DetailButton({ onPress }: { onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={(state) => [(({ pressed }) => [
        s.detailButton,
        pressed && {
          opacity: 1,
          transform: [{ scale: 0.98 }],
        },
      ])(state), { overflow: 'hidden', borderColor: 'transparent' }]}
    >
{({ pressed }) => <>
<ActionBackground pressed={pressed} radius={12} /><Text style={[s.detailButtonText, { color: theme.buttons.primaryText }]}>Xem chi tiết</Text>

      <Ionicons name="arrow-forward" size={14} color={theme.buttons.primaryText} />
</>}
</Pressable>
  );
}
export default function ContributionsScreen() {
  const requireSignIn = useRequireSignIn();
  const [category, setCategory] = useState("");
  const query = useCampaigns({ donation: "true", category: category || undefined });
  const saved = useFavorites();
  const [savedOnly, setSavedOnly] = useState(false);
  const [allGroup, setAllGroup] = useState<string | null>(null);
  const [page, setPage] = useState(0);
  const { width, fontScale } = useWindowDimensions();
  const contentWidth = Math.min(width, 680) - 32;
  const compact = width < 370 || fontScale > 1.3;
  const cardWidth = Math.min(240, contentWidth * (compact ? 0.82 : 0.59));
  const favoriteIds = new Set(saved.data?.map((item) => item.id));
  const filtered = (query.data?.items ?? []).filter((item) => !savedOnly || favoriteIds.has(item.id));
  const featured = filtered.filter((item) => item.featured).slice(0, HERO_LIMIT);
  const inGroup = (group: string | null) => (group === "featured" ? filtered.filter((item) => item.featured) : filtered);
  const badge = (item: Campaign) => {
    const cat = categories.find((c) => c.name === item.category) ?? { name: item.category ?? "Cộng đồng", color: theme.colors.violet, tint: theme.soft.violet };
    return (
      <View style={[s.badge, { backgroundColor: cat.tint }]}>
        <Text style={[s.badgeText, { color: cat.color }]}>{cat.name}</Text>
      </View>
    );
  };
  const heading = (title: string, group?: string) => (
    <SectionHeader title={title} action={group ? "Xem tất cả" : undefined} onAction={() => setAllGroup(group ?? null)} />
  );
  const row = (item: Campaign, hideArrow = false) => (
    <Pressable
      key={item.id}
      accessibilityRole="button"
      accessibilityLabel={"Xem chi tiết " + item.title}
      onPress={() => {
        setAllGroup(null);

        openDetail(item);
      }}
      style={({ pressed }) => [
        s.row,
        pressed && {
          opacity: 0.88,
          transform: [{ scale: 0.99 }],
        },
      ]}
    >
      {/* ẢNH */}
      <View
        style={{
          width: compact ? 76 : 92,
        }}
      >
        <CampaignImage value={item.coverImageUrl} category={item.category} style={s.rowPhoto} />

        <View style={s.rowBadge}>{badge(item)}</View>
      </View>

      {/* NỘI DUNG */}
      <View style={s.rowBody}>
        <Text style={s.rowTitle}>{item.title}</Text>

        <Text numberOfLines={2} style={s.description}>
          {item.description}
        </Text>

        <Progress item={item} />
      </View>
      {!hideArrow && (
        <View style={s.rowArrow}>
          <Ionicons name="chevron-forward" size={18} color={theme.colors.muted} />
        </View>
      )}
    </Pressable>
  );
  return (
    <LinearGradient colors={theme.gradients.page} style={s.fill}>
      <SafeAreaView edges={["top", "left", "right"]} style={s.fill}>
        <ScrollView contentContainerStyle={s.content} refreshControl={<RefreshControl refreshing={query.isRefetching && !query.isFetchingNextPage} onRefresh={() => void query.refetch()} tintColor={theme.colors.primary} />}>
          <PageHeader
            title="ĐÓNG GÓP"
            subtitle="Góp chút yêu thương, nối dài hy vọng"
          />
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.actionRow} contentContainerStyle={{ flexGrow: 1, justifyContent: "space-around", paddingHorizontal: 4, paddingVertical: 8, alignItems: "flex-start" }}>
            {contributionActions.map((item) => (
              <Pressable
                key={item.mode}
                accessibilityRole="button"
                accessibilityLabel={item.title}
                accessibilityState={
                  item.mode === "favorites"
                    ? { selected: savedOnly }
                    : undefined
                }
                onPress={() => {
                  if (item.mode === "companion") {
                    router.push("/contributions/companion");
                  } else if (item.mode === "medical") {
                    router.push("/contributions/emergency-medical");
                  } else if (item.mode === "favorites") {
                    requireSignIn(() => { setSavedOnly(!savedOnly); setCategory(""); setPage(0); });
                  } else openAccount("donations");
                }}
                style={({ pressed }) => [
                  s.actionCard,
                  (pressed || (item.mode === "favorites" && savedOnly)) && {
                    backgroundColor: theme.soft.pink,
                  },
                ]}
              >
                <View style={[s.actionIcon, { backgroundColor: item.tint }]}>
                  {item.mode === "companion"
                    ? <Image source={require("../../../assets/contributions/pig-icon.webp")} style={s.pigIcon} resizeMode="contain" />
                    : <Ionicons name={item.icon} size={21} color={item.color} />}
                </View>
                <Text style={s.actionLabel}>
                  {item.mode === "companion" ? "Thùng đồng\nhành NOI" : item.mode === "medical" ? "Y tế\nkhẩn cấp" : item.mode === "history" ? "Lịch sử\nđóng góp" : "Chiến dịch\nyêu thích"}
                </Text>
              </Pressable>
            ))}
          </ScrollView>
          {heading("Danh mục thiện nguyện", "categories")}
          <FilterBar bleed={16} role="button" value={category} onChange={(name) => { setCategory(category === name ? "" : name); setPage(0); }}
            options={categories.map((cat) => ({ value: cat.name, label: cat.name, icon: cat.icon, color: cat.color }))} />
          {(category || savedOnly) && (
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                setCategory("");
                setSavedOnly(false);
                setPage(0);
              }}
              style={s.link}
            >
              <Text style={s.linkText}>
                {category || "Đã yêu thích"} · {filtered.length} kết quả · Xóa
                lọc
              </Text>
            </Pressable>
          )}
          <QueryView query={query} loading="Đang tải chiến dịch gây quỹ…">{() => (
    <>
    {/* ==============================
        CHIẾN DỊCH NỔI BẬT
    ============================== */}
    {heading("Chiến dịch nổi bật", "featured")}

    {featured.length > 0 ? (
      <>
        <ScrollView
          key={`${category}-${savedOnly}-${cardWidth}`}
          horizontal
          snapToInterval={cardWidth + 10}
          decelerationRate="fast"
          showsHorizontalScrollIndicator={false}
          scrollEventThrottle={100}
          onScroll={(e) => {
            setPage(
              Math.min(
                featured.length - 1,
                Math.round(
                  e.nativeEvent.contentOffset.x /
                    (cardWidth + 10),
                ),
              ),
            );
          }}
          contentContainerStyle={{
            gap: 10,
            paddingHorizontal: 16,
          }}
          style={s.bleed}
        >
          {featured.map((item) => (
            <View
              key={item.id}
              style={[
                s.featured,
                { width: cardWidth },
              ]}
            >
              {/* ẢNH */}
              <Pressable
  accessibilityRole="button"
  accessibilityLabel={`Xem chi tiết ${item.title}`}
  onPress={() => openDetail(item)}
>
                <Photo item={item} />

                <View style={s.featuredBadge}>
                  {badge(item)}
                </View>
              </Pressable>
                                <FavoriteButton item={item} />

              {/* NỘI DUNG CARD */}
              <Pressable
  accessibilityRole="button"
  accessibilityLabel={`Xem chi tiết ${item.title}`}
  onPress={() => openDetail(item)}
  style={s.cardBody}
>
                <Text style={s.rowTitle}>
                  {item.title}
                </Text>

                <Text
                  numberOfLines={2}
                  style={[
                    s.description,
                  ]}
                >
                  {item.description}
                </Text>

                <Progress item={item} />
              </Pressable>

              {/* XEM CHI TIẾT */}
              <View
                style={{
                  padding: 9,
                  paddingTop: 0,
                }}
              >
                <DetailButton
                  onPress={() => openDetail(item)}
                />
              </View>
            </View>
          ))}
        </ScrollView>

        {/* DOT INDICATOR */}
        <View style={s.dots}>
          {featured.map((item, index) => (
            <View
              key={item.id}
              style={[
                s.dot,
                index === page && {
                  backgroundColor: theme.colors.primary,
                },
              ]}
            />
          ))}
        </View>
      </>
    ) : (
      <Text style={s.empty}>
        Chưa có chiến dịch phù hợp với bộ lọc.
      </Text>
    )}

        {heading("Chiến dịch tổ chức")}
        <ShortList key={`${category}-${savedOnly}`} items={filtered} total={savedOnly ? filtered.length : query.data?.total} pages={query} style={s.list}>{(item) => row(item, true)}</ShortList>
        {!filtered.length && <EmptyState icon="heart-outline" title={savedOnly ? "Bạn chưa lưu chiến dịch gây quỹ nào" : "Chưa có chiến dịch phù hợp"} />}
    </>
)}</QueryView>
        </ScrollView>
        <Modal
          visible={allGroup !== null}
          transparent
          animationType="slide"
          onRequestClose={() => {
            setAllGroup(null);
          }}
        >
          <View style={s.overlay}>
            <Pressable
              style={StyleSheet.absoluteFill}
              accessibilityRole="button"
              accessibilityLabel="Đóng"
              onPress={() => {
                setAllGroup(null);
              }}
            />
            <SafeAreaView edges={["bottom"]} style={s.sheet}>
            <View style={s.sheetHeader}>
                  <Text style={s.sheetTitle}>
                  {allGroup === "categories"
    ? "Danh mục thiện nguyện"
    : allGroup === "organization"
      ? "Chiến dịch tổ chức"
        : allGroup === "featured"
          ? "Chiến dịch nổi bật"
          : "Danh sách chiến dịch"}
                  </Text>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Đóng"
                    style={s.menu}
                    hitSlop={10}
                    onPress={() => {
                      setAllGroup(null);
                    }}
                  >
                    <Ionicons name="close" size={24} color={theme.colors.text} />
                  </Pressable>
                </View>
              <ScrollView
                showsVerticalScrollIndicator={false}
                contentContainerStyle={s.sheetContent}
              >
                
                {allGroup === "categories" ? (
                  categories.map((cat) => (
                    <Pressable
                      key={cat.name}
                      accessibilityRole="button"
                      style={[s.category, { backgroundColor: cat.tint }]}
                      onPress={() => {
                        setCategory(cat.name);
                        setPage(0);
                        setAllGroup(null);
                      }}
                    >
                      <Ionicons name={cat.icon} size={20} color={cat.color} />
                      <Text style={{ color: cat.color }}>{cat.name}</Text>
                    </Pressable>
                  ))
                ) : inGroup(allGroup).length ? (
                  inGroup(allGroup).map((item) => row(item))
                ) : (
                  <Text style={s.empty}>Chưa có chiến dịch phù hợp.</Text>
                )}
              </ScrollView>
            </SafeAreaView>
          </View>
        </Modal>
      </SafeAreaView>
    </LinearGradient>
  );
}
const s = StyleSheet.create({
  actionRow: {
    flexGrow: 0, alignSelf: "stretch", backgroundColor: "#FFFFFF",
    borderRadius: 16, borderWidth: 1, borderColor: theme.colors.border,
    marginTop: 0, marginBottom: 8,
  },
  actionCard: {
    flex: 1, minWidth: 64, alignItems: "center",
    paddingHorizontal: 0, paddingVertical: 4, gap: 4, borderRadius: 12,
  },
  actionIcon: {
    width: 40, height: 40, borderRadius: 20, backgroundColor: theme.soft.neutral,
    alignItems: "center", justifyContent: "center",
  },
  pigIcon: { width: 31, height: 28 },
  actionLabel: { fontSize: 12, lineHeight: 17, fontWeight: "600", color: theme.colors.text, textAlign: "center" },
  detailButton: {
    width: "100%",
    minHeight: 40,

    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 7,

    paddingHorizontal: 12,
    paddingVertical: 8,

    backgroundColor: theme.buttons.secondaryBackground,
    borderRadius: 12,

    borderWidth: 0,
  },

  detailButtonText: {
    fontSize: 13,
    lineHeight: 18,
    fontWeight: "700",
    color: theme.buttons.primaryText,
  },

  fill: { flex: 1 },
  content: {
    width: "100%",
    maxWidth: 680,
    alignSelf: "center",
    paddingHorizontal: 16,
    paddingBottom: 20,
  },
  menu: {
    minWidth: 44,
    minHeight: 44,
    alignItems: "center",
    justifyContent: "center",
  },
  link: { minHeight: 44, justifyContent: "center" },
  linkText: { fontSize: 12, color: theme.buttons.text, fontWeight: "600" },
  category: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
    minHeight: 44,
    borderRadius: 16,
    paddingHorizontal: 11,
    borderWidth: 1,
    borderBottomWidth: 3,
  },
  list: { gap: 10 },
  bleed: { marginHorizontal: -16, flexGrow: 0 },
  photo: {
    width: "100%",
    aspectRatio: 1,
    overflow: "hidden",
    backgroundColor: theme.soft.neutral,
  },
  featured: {
    borderRadius: 12,
    overflow: "hidden",
    backgroundColor: theme.colors.surface,
  },
  featuredBadge: { position: "absolute", left: 7, top: 8 },
  badge: {
    alignSelf: "flex-start",
    paddingHorizontal: 7,
    paddingVertical: 4,
    borderRadius: 12,
  },
  badgeText: { fontSize: 12, fontWeight: "600" },
  favorite: {
    position: "absolute",
    right: 0,
    top: 0,
    minWidth: 44,
    minHeight: 44,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#13214735",
    borderBottomLeftRadius: 16,
  },
  cardBody: { padding: 9, gap: 5 },
  rowTitle: {
    fontSize: 13,
    lineHeight: 18,
    fontWeight: "800",
    color: theme.colors.text,
  },
  description: { fontSize: 12, lineHeight: 17, color: theme.colors.muted },
  progressBlock: { gap: 4, marginTop: 3 },
  amount: { fontSize: 12, lineHeight: 17, fontWeight: "700", color: theme.colors.text },
  target: { fontSize: 12, fontWeight: "400", color: theme.colors.muted },
  progressRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  track: { flex: 1, height: 5, borderRadius: 5, backgroundColor: theme.soft.neutral },
  percent: { fontSize: 12, fontWeight: "700" },
  facts: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "space-between",
    columnGap: 8,
    width: "100%",
  },
  factItem: { flexDirection: "row", alignItems: "center", gap: 3 },
  fact: { fontSize: 12, lineHeight: 17, color: theme.colors.muted },
  days: { color: theme.colors.primary, fontWeight: "600" },
  dots: {
    flexDirection: "row",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 10,
  },
  dot: { width: 5, height: 5, borderRadius: 2.5, backgroundColor: theme.soft.track },
  row: {
    flexDirection: "row",
    alignItems: "stretch",
    backgroundColor: theme.colors.surface,
    borderRadius: 16,
    padding: 10,
    gap: 12,
  },
  rowPhoto: { flex: 1, minHeight: 92, borderRadius: 12 },
  rowBody: { flex: 1, gap: 3 },
  rowBadge: { position: "absolute", left: 5, top: 5 },
  empty: { fontSize: 12, color: theme.colors.muted, paddingVertical: 15 },
  rowArrow: {
    width: 24,

    alignItems: "center",
    justifyContent: "center",
  },
  overlay: {
    flex: 1,
    justifyContent: "flex-end",
    backgroundColor: "#151B4255",
  },
  sheet: {
    maxHeight: "82%",
  
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
  
    backgroundColor: theme.soft.neutral,
  
    overflow: "hidden",
  },
  sheetHeader: {
    height: 48,
  
    flexDirection: "row",
    alignItems: "center",
  
    paddingLeft: 16,
    paddingRight: 8,
  
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border,
  
    backgroundColor: theme.soft.neutral,
  },
  
  sheetTitle: {
    flex: 1,
  
    fontSize: 18,
    lineHeight: 26,
    fontWeight: "700",
  
    color: theme.colors.text,
  },
  
  sheetContent: {
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 18,
    gap: 10,
  },
});

