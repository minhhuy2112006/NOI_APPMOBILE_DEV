import { Sheet, Copy, Action } from '../account/AccountScreenShared';
import { CampaignImage } from '../../components/CampaignImage';
import { QueryView } from '../../components/AsyncStates';
import type { PublicOrganization as Organization } from '../../lib/api/types';
import { useCampaigns, usePublicOrganizations } from '../../lib/queries';
import { searchOrganizations } from './content';
import { useAboutTypography } from './aboutTypography';
import { ActionBackground as BrandActionBackground } from '../../components/ui';
import { theme as buttonTheme } from '../../theme/tokens';
import { useMemo, useState } from "react";
import {
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

import { SafeAreaView } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import Ionicons from "@expo/vector-icons/Ionicons";
import { router, Stack } from "expo-router";

/* =========================================================
   CATEGORY
========================================================= */


/* =========================================================
   CATEGORY CONFIG
========================================================= */

const categoryStyles: Record<string, { icon: "leaf" | "school" | "people" | "medkit"; color: string; background: string }> = {
  "Môi trường": { icon: "leaf", color: "#259C69", background: "#E9F8EE" },
  "Giáo dục": { icon: "school", color: "#8253C9", background: "#F4E7FC" },
  "Y tế": { icon: "medkit", color: "#2673B8", background: "#E4F1FC" },
};
const categoryStyle = (label: string) => categoryStyles[label] ?? { icon: "people" as const, color: "#D54DA5", background: "#FDE7F5" };

/* =========================================================
   ORGANIZATION CARD
========================================================= */

function OrganizationCard({
  item,
}: {
  item: Organization;
}) {
  const [expanded, setExpanded] = useState(false);
  const [details, setDetails] = useState(false);
  const related = useCampaigns({ organizationId: item.id }, details);

  const label = item.categories[0] ?? "Cộng đồng";
  const category = categoryStyle(label);

  return (
    <Pressable
      onPress={() => setExpanded((value) => !value)}
      style={({ pressed }) => [
        styles.organizationCard,
        pressed && styles.cardPressed,
      ]}
    >
      {/* đường pastel phía trên */}
      <LinearGradient
        colors={["#F2B3E3", "#B7D1FF"]}
        start={{ x: 0, y: 0.5 }}
        end={{ x: 1, y: 0.5 }}
        style={styles.cardAccent}
      />

      <View style={styles.cardMain}>
        {/* ẢNH */}
        <CampaignImage value={item.logoUrl} category={label} style={styles.organizationImage} />

        {/* NỘI DUNG */}
        <View style={styles.organizationContent}>
          <View style={styles.organizationTitleRow}>
            <Text
              style={styles.organizationName}
              numberOfLines={2}
            >
              {item.name}
            </Text>

            <Ionicons
              name={
                expanded
                  ? "chevron-up"
                  : "chevron-down"
              }
              size={20}
              color="#6656A5"
            />
          </View>

          <Text
            style={styles.organizationDescription}
            numberOfLines={expanded ? undefined : 2}
          >
            {item.description ?? "Tổ chức đồng hành cùng NOI."}
          </Text>

          <View style={styles.organizationBottom}>
            {/* CATEGORY */}
            <View
              style={[
                styles.categoryBadge,
                {
                  backgroundColor:
                    category.background,
                },
              ]}
            >
              <Ionicons
  name={category.icon}
  size={14}
  color={category.color}
/>

              <Text
                style={[
                  styles.categoryBadgeText,
                  {
                    color: category.color,
                  },
                ]}
              >
                {label}
              </Text>
            </View>

            {/* SỐ CHIẾN DỊCH */}
            <View style={styles.campaignCount}>
              <Ionicons
                name="stats-chart"
                size={14}
                color="#6869BA"
              />

              <Text style={styles.campaignCountText}>
                {item.campaignCount} chiến dịch
              </Text>
            </View>
          </View>
        </View>
      </View>

      {/* PHẦN MỞ RỘNG */}
      {expanded && (
        <View style={styles.expandedArea}>
          <View style={styles.expandedLine} />

          <View style={styles.expandedInfo}>
            <Ionicons
              name="information-circle-outline"
              size={19}
              color="#66789A"
            />

            <Text style={styles.expandedText}>
              Xem các chiến dịch đang được tổ chức
              triển khai trên NOI.
            </Text>
          </View>

          <Pressable
            accessibilityRole="button" onPress={(event) => { event.stopPropagation(); setDetails(true); }}
            style={(state) => [(({ pressed }) => [
              styles.detailButtonWrap,
              pressed && {
                opacity: 0.85,
              },
            ])(state), { overflow: 'hidden', borderColor: 'transparent' }]}
          ><BrandActionBackground radius={0} disabled={false} />
            <LinearGradient
              colors={buttonTheme.buttons.gradient}
              start={{ x: 0, y: 0.5 }}
              end={{ x: 1, y: 0.5 }}
              style={styles.detailButton}
            >
              <Text style={[styles.detailButtonText, { color: buttonTheme.buttons.primaryText }]}>
                Xem tổ chức
              </Text>

              <Ionicons
                name="arrow-forward"
                size={17}
                color={buttonTheme.buttons.primaryText}
              />
            </LinearGradient>
          </Pressable>
        </View>
      )}
      <Sheet title={item.name} visible={details} close={() => setDetails(false)}>{item.description ? <Copy>{item.description}</Copy> : null}<QueryView query={related}>{({ items }) => <><Copy>{items.length ? "Chiến dịch đang diễn ra" : "Tổ chức chưa có chiến dịch đang mở."}</Copy>{items.map(c => <Action key={c.id} title={c.title} onPress={() => { setDetails(false); router.push({ pathname: '/campaigns/[id]', params: { id: c.id } }); }}/>)}</>}</QueryView></Sheet>
    </Pressable>
  );
}

/* =========================================================
   MAIN SCREEN
========================================================= */

export default function OrganizationsScreen() {
  const typography = useAboutTypography();
  const [page, setPage] = useState(0);
  const [showAll, setShowAll] = useState(false);
  const [search, updateSearch] = useState("");
  const setSearch = (value: string) => { updateSearch(value); setPage(0); setShowAll(false); };
  const [selectedCategory, updateCategory] = useState("Tất cả");
  const query = usePublicOrganizations();
  const organizations = useMemo(() => query.data ?? [], [query.data]);
  const categories = ["Tất cả", ...new Set(organizations.flatMap((item) => item.categories))];
  const setSelectedCategory = (value: string) => { updateCategory(value); setPage(0); setShowAll(false); };

  /* =======================================================
     SEARCH + FILTER
  ======================================================= */

  const filteredOrganizations = useMemo(
    () => searchOrganizations(organizations, search, selectedCategory === "Tất cả" ? "" : selectedCategory),
    [organizations, search, selectedCategory],
  );
  const pageCount = Math.max(1, Math.ceil(filteredOrganizations.length / 3));
  const currentPage = Math.min(page, pageCount - 1);
  const visibleOrganizations = showAll ? filteredOrganizations : filteredOrganizations.slice(currentPage * 3, currentPage * 3 + 3);


  return (
    <>
      {/* Tắt header mặc định Expo Router */}
      <Stack.Screen
        options={{
          headerShown: false,
        }}
      />
      <LinearGradient
  colors={[
    "#FFF7FC",
    "#F9F8FF",
    "#F4F8FF",
    "#FFF5FB",
  ]}
  style={styles.screen}
>
<SafeAreaView
  style={styles.screen}
  edges={["top", "left", "right"]}
>
        <ScrollView
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.content}
        >
          {/* =================================================
              HEADER
          ================================================= */}

          <View style={styles.header}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Quay lại Về NOI"
              onPress={() => router.canGoBack() ? router.back() : router.replace("/about")}
              hitSlop={12}
              style={({ pressed }) => [
                styles.backButton,
                pressed && {
                  opacity: 0.55,
                },
              ]}
            >
              <Ionicons
  name="chevron-back"
  size={25}
  color="#122453"
/>
            </Pressable>

            <Text style={[styles.headerTitle, typography.header]}>
              Tổ chức
            </Text>

            {/* giữ cân giữa title */}
            <View style={styles.headerPlaceholder} />
          </View>

          {/* =================================================
              HERO
          ================================================= */}

          <View style={styles.hero}>
            <View style={styles.heroContent}>
              <Text style={[styles.heroTitle, typography.hero]}>
                Những đối tác{"\n"}
                <Text style={[styles.heroHighlight, typography.accent]}>
                  đồng hành{"\n"}cùng NOI
                </Text>
              </Text>
            </View>

            <Image source={require('../../../assets/about/organizations.webp')} style={{ position: 'absolute', right: 0, top: 6, width: '30%', height: 112, borderRadius: 26 }} resizeMode="cover" accessibilityLabel="Các tổ chức chung tay cùng cộng đồng" />
          </View>

          {/* =================================================
              SEARCH
          ================================================= */}

          <View style={styles.searchBox}>
            <Ionicons
              name="search-outline"
              size={24}
              color="#6756A6"
            />

            <TextInput
              value={search}
              onChangeText={setSearch}
              placeholder="Tìm tên tổ chức..."
              placeholderTextColor="#929CAD"
              style={styles.searchInput}
              returnKeyType="search"
            />

            {search.length > 0 ? (
              <Pressable
                onPress={() => setSearch("")}
                hitSlop={8}
                style={styles.searchAction}
              >
                <Ionicons
                  name="close-circle"
                  size={21}
                  color="#9A94B5"
                />
              </Pressable>
            ) : (
              <View style={styles.searchAction}>
                <Ionicons
                  name="options-outline"
                  size={22}
                  color="#31519A"
                />
              </View>
            )}
          </View>

          {/* =================================================
              CATEGORY FILTER
          ================================================= */}

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={
              styles.categoryRow
            }
          >
            {categories.map((item) => {
              const active = selectedCategory === item;
              const icon = item === "Tất cả" ? null : categoryStyle(item).icon;

              if (active) {
                return (
                  <Pressable
                    key={item}
 accessibilityRole="button"
 accessibilityState={{ selected: active }}
                    onPress={() =>
                      setSelectedCategory(item)
                    }
                  ><BrandActionBackground radius={0} disabled={false} />
                    <LinearGradient
                      colors={buttonTheme.buttons.gradient}
                      start={{ x: 0, y: 0.5 }}
                      end={{ x: 1, y: 0.5 }}
                      style={
                        styles.categoryActive
                      }
                    >
                      {icon && (
                        <Ionicons
                          name={icon}
                          size={16}
                          color={buttonTheme.buttons.primaryText}
                        />
                      )}

                      <Text
                        style={[styles.categoryActiveText, { color: buttonTheme.buttons.primaryText }]}
                      >
                        {item}
                      </Text>
                    </LinearGradient>
                  </Pressable>
                );
              }

              return (
                <Pressable
                  key={item}
 accessibilityRole="button"
 accessibilityState={{ selected: active }}
                  onPress={() =>
                    setSelectedCategory(item)
                  }
                  style={({ pressed }) => [
                    styles.categoryButton,
                    pressed && {
                      opacity: 0.7,
                    },
                  ]}
                >
                  {icon && (
                    <Ionicons
                      name={icon}
                      size={16}
                      color="#707B8F"
                    />
                  )}

                  <Text
                    style={styles.categoryText}
                  >
                    {item}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>

          {/* =================================================
              SECTION HEADER
          ================================================= */}

          <View style={styles.sectionHeader}>
            <View style={styles.sectionHeaderText}>
              <Text style={styles.sectionTitle}>
                Khám phá tổ chức
              </Text>

              <Text
                style={styles.sectionDescription}
              >
                Các tổ chức đã được NOI xác minh.
              </Text>
            </View>

            <Text style={styles.resultCount}>
              {filteredOrganizations.length} kết quả
            </Text>
          </View>

          {/* =================================================
              ORGANIZATION LIST
          ================================================= */}

          <QueryView query={query} loading="Đang tải tổ chức…">{() => filteredOrganizations.length > 0 ? (
            <View style={styles.organizationList}>
              {visibleOrganizations.map((item) => (
                <OrganizationCard
                  key={item.id}
                  item={item}
                />
              ))}
              <View style={styles.pagination}>
                <Pressable accessibilityRole="button" accessibilityLabel="Trang tổ chức trước" accessibilityState={{ disabled: showAll || currentPage === 0 }} disabled={showAll || currentPage === 0} onPress={() => setPage(currentPage - 1)} style={[styles.pageArrow, (showAll || currentPage === 0) && styles.pageDisabled]}><Ionicons name="arrow-back" size={19} color="#63559D" /></Pressable>
                <Text style={styles.pageLabel}>{showAll ? 'Tất cả' : `${currentPage + 1} / ${pageCount}`}</Text>
                <Pressable accessibilityRole="button" accessibilityLabel="Trang tổ chức tiếp theo" accessibilityState={{ disabled: showAll || currentPage >= pageCount - 1 }} disabled={showAll || currentPage >= pageCount - 1} onPress={() => setPage(currentPage + 1)} style={[styles.pageArrow, (showAll || currentPage >= pageCount - 1) && styles.pageDisabled]}><Ionicons name="arrow-forward" size={19} color="#63559D" /></Pressable>
              </View>
              {filteredOrganizations.length > 3 && <Pressable accessibilityRole="button" onPress={() => { setShowAll(!showAll); setPage(0); }} style={[styles.viewAll, { overflow: 'hidden', borderColor: 'transparent' }]}><BrandActionBackground radius={0} disabled={false} /><Text style={[styles.pageLabel, { color: buttonTheme.buttons.primaryText }]}>{showAll ? 'Thu gọn' : `Xem tất cả (${filteredOrganizations.length})`}</Text></Pressable>}
            </View>
          ) : (
            <View style={styles.emptyState}>
              <View style={styles.emptyIcon}>
                <Ionicons
                  name="search-outline"
                  size={30}
                  color="#8D82BA"
                />
              </View>

              <Text style={styles.emptyTitle}>
                Chưa tìm thấy tổ chức
              </Text>

              <Text style={styles.emptyDescription}>
                Hãy thử tên khác hoặc chọn một lĩnh
                vực khác.
              </Text>

              <Pressable
                onPress={() => {
                  setSearch("");
                  setSelectedCategory("Tất cả");
                }}
              ><BrandActionBackground radius={0} disabled={false} />
                <LinearGradient
                  colors={buttonTheme.buttons.gradient}
                  start={{ x: 0, y: 0.5 }}
                  end={{ x: 1, y: 0.5 }}
                  style={styles.resetButton}
                >
                  <Text style={[styles.resetButtonText, { color: buttonTheme.buttons.primaryText }]}>
                    Xem tất cả
                  </Text>
                </LinearGradient>
              </Pressable>
            </View>
          )}</QueryView>
        </ScrollView>
      </SafeAreaView>
      </LinearGradient>
    </>
  );
}

/* =========================================================
   STYLES
========================================================= */

const styles = StyleSheet.create({
  /* =======================================================
     SCREEN
  ======================================================= */

  screen: {
    flex: 1,
    backgroundColor: "#FAF8FF",
  },

  content: {
    paddingHorizontal: 18,
    paddingTop: 2,
    paddingBottom: 28,
  },

  /* =======================================================
     HEADER
  ======================================================= */

  header: {
    height: 48,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  
  backButton: {
    width: 38,
    height: 38,
    alignItems: "flex-start",
    justifyContent: "center",
  },
  
  headerPlaceholder: {
    width: 38,
    height: 38,
  },
  
  headerTitle: {
    flex: 1,
    textAlign: "center",
    fontSize: 18,
    lineHeight: 23,
    fontWeight: "700",
    color: "#122453",
  },

  /* =======================================================
     HERO
  ======================================================= */

  partnerIcon: { position: 'absolute', right: 4, top: 12 },
  partnerIconInner: { width: 68, height: 68, borderRadius: 23, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#FFFFFF' },
  pagination: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 8 },
  pageArrow: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  pageDisabled: { opacity: 0.3 },
  pageLabel: { fontSize: 12, color: '#63559D' },
  viewAll: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  hero: {
    position: "relative",
  
    minHeight: 100,
  
    marginTop: 6,
    marginBottom: 8,
  },
  
  heroContent: {
    width: "68%",
    zIndex: 2,
  },
  
  heroTitle: {
    fontSize: 29,
    lineHeight: 33,
  
    fontWeight: "800",
  
    letterSpacing: -0.6,
  
    color: "#0F376F",
  },
  
  heroHighlight: {
    color: "#E943A5",
  },
  
  heroDescription: {
    marginTop: 14,
  
    fontSize: 14,
    lineHeight: 21,
  
    fontWeight: "400",
  
    color: "#687891",
  },

  heroArt: {
    position: "absolute",
  
    right: -10,
    top: 18,
  
    width: 135,
    height: 165,
  },
  
  blobBlue: {
    position: "absolute",
  
    right: 0,
    top: 7,
  
    width: 82,
    height: 115,
  
    borderRadius: 50,
  
    backgroundColor: "#DCEAFF",
  
    opacity: 0.75,
  
    transform: [{ rotate: "26deg" }],
  },
  
  blobPink: {
    position: "absolute",
  
    left: 12,
    bottom: 7,
  
    width: 67,
    height: 84,
  
    borderRadius: 40,
  
    backgroundColor: "#F6DDF1",
  
    opacity: 0.85,
  
    transform: [{ rotate: "-28deg" }],
  },
  
  heroHeartCircle: {
    position: "absolute",
  
    right: 29,
    top: 57,
  
    width: 52,
    height: 52,
  
    borderRadius: 26,
  
    backgroundColor: "#FFF4FA",
  
    alignItems: "center",
    justifyContent: "center",
  },
  
  smallHeart: {
    position: "absolute",
    right: 5,
    top: 18,
  },
  
  sparkle: {
    position: "absolute",
    left: 17,
    top: 42,
  },

  /* =======================================================
     SEARCH
  ======================================================= */

  searchBox: {
    height: 52,
  
    borderRadius: 18,
  
    backgroundColor: "#FFFFFF",
  
    flexDirection: "row",
    alignItems: "center",
  
    paddingLeft: 16,
    paddingRight: 7,
  
    borderWidth: 1,
    borderColor: "#E4E1EC",
  
    shadowColor: "#52648C",
    shadowOpacity: 0.035,
    shadowRadius: 8,
    shadowOffset: {
      width: 0,
      height: 3,
    },
  
    elevation: 1,
  },
  
  searchInput: {
    flex: 1,
    height: "100%",
  
    marginLeft: 9,
  
    fontSize: 14,
  
    color: "#173B70",
  },
  
  searchAction: {
    width: 38,
    height: 38,
  
    borderRadius: 13,
  
    alignItems: "center",
    justifyContent: "center",
  
    backgroundColor: "transparent",
  },

  /* =======================================================
     FILTER
  ======================================================= */

  categoryRow: {
    gap: 8,
    paddingTop: 13,
    paddingBottom: 17,
  },
  
  categoryButton: {
    minHeight: 38,
  
    paddingHorizontal: 13,
  
    borderRadius: 14,
  
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
  
    gap: 5,
  
    backgroundColor: "#F0F2F7",
  
    borderWidth: 1,
    borderColor: "#EDF0F5",
  },
  
  categoryActive: {
    minHeight: 38,
  
    paddingHorizontal: 15,
  
    borderRadius: 14,
  
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
  
    gap: 5,
  },
  
  categoryText: {
    fontSize: 12.5,
    fontWeight: "500",
    color: "#707B8F",
  },
  
  categoryActiveText: {
    fontSize: 12.5,
    fontWeight: "700",
    color: "#343A75",
  },

  /* =======================================================
     SECTION HEADER
  ======================================================= */

  sectionHeader: {
    flexDirection: "row",
    alignItems: "flex-start",
  
    marginTop: 2,
    marginBottom: 12,
  },
  
  sectionHeaderText: {
    flex: 1,
    paddingRight: 10,
  },
  
  sectionTitle: {
    fontSize: 18,
    lineHeight: 23,
  
    fontWeight: "800",
  
    color: "#123970",
  },
  
  sectionDescription: {
    marginTop: 4,
  
    fontSize: 11.5,
    lineHeight: 17,
  
    color: "#8B97A9",
  },
  
  resultCount: {
    marginTop: 3,
  
    fontSize: 11.5,
  
    color: "#98A2B1",
  },

  /* =======================================================
     ORGANIZATION LIST
  ======================================================= */

  organizationList: {
    gap: 12,
  },
  
  organizationCard: {
    borderRadius: 20,
  
    backgroundColor: "#FFFFFF",
  
    overflow: "hidden",
  
    borderWidth: 1,
    borderColor: "#E9E5EF",
  
    shadowColor: "#52648C",
    shadowOpacity: 0.04,
    shadowRadius: 9,
    shadowOffset: {
      width: 0,
      height: 4,
    },
  
    elevation: 1,
  },
  cardPressed: {
    opacity: 0.94,
    transform: [{ scale: 0.995 }],
  },
  cardAccent: {
    position: "absolute",
  
    left: 0,
    right: 0,
    top: 0,
  
    height: 3,
  
    zIndex: 2,
  },
  
  cardMain: {
    minHeight: 126,
  
    flexDirection: "row",
  
    padding: 11,
    paddingTop: 13,
  },
  
  organizationImage: {
    width: 88,
    height: 100,
  
    borderRadius: 15,
  
    alignSelf: "center",
  
    backgroundColor: "#F0F2F5",
  },
  
  organizationContent: {
    flex: 1,
  
    marginLeft: 12,
  
    paddingTop: 2,
  },
  
  organizationTitleRow: {
    flexDirection: "row",
    alignItems: "center",
  
    gap: 5,
  },
  
  organizationName: {
    flex: 1,
  
    fontSize: 15.5,
    lineHeight: 20,
  
    fontWeight: "700",
  
    color: "#123970",
  },
  
  organizationDescription: {
    marginTop: 5,
  
    fontSize: 12.5,
    lineHeight: 18,
  
    fontWeight: "400",
  
    color: "#687891",
  },
  
  organizationBottom: {
    marginTop: "auto",
  
    paddingTop: 7,
  
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  
    gap: 5,
  },

  categoryBadge: {
    minHeight: 29,
  
    paddingHorizontal: 9,
  
    borderRadius: 10,
  
    flexDirection: "row",
    alignItems: "center",
  
    gap: 4,
  },
  
  categoryBadgeText: {
    fontSize: 11.5,
    fontWeight: "600",
  },
  
  campaignCount: {
    flexDirection: "row",
    alignItems: "center",
  
    gap: 5,
  },
  
  campaignCountText: {
    fontSize: 11.5,
  
    color: "#66789A",
  },

  /* =======================================================
     EXPANDED CARD
  ======================================================= */

  expandedArea: {
    paddingHorizontal: 14,
    paddingBottom: 14,
  },

  expandedLine: {
    height: 1,

    backgroundColor: "#EEEAF3",

    marginBottom: 12,
  },

  expandedInfo: {
    flexDirection: "row",
    alignItems: "flex-start",

    gap: 8,

    marginBottom: 12,
  },

  expandedText: {
    flex: 1,

    fontSize: 13,
    lineHeight: 19,

    color: "#718099",
  },

  detailButtonWrap: {
    alignSelf: "flex-start",
  },

  detailButton: {
    minHeight: 40,

    borderRadius: 14,

    paddingHorizontal: 16,

    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",

    gap: 7,
  },

  detailButtonText: {
    fontSize: 14,

    fontWeight: "700",

    color: "#3F467E",
  },

  /* =======================================================
     EMPTY STATE
  ======================================================= */

  emptyState: {
    alignItems: "center",

    paddingTop: 35,
    paddingBottom: 45,

    paddingHorizontal: 30,
  },

  emptyIcon: {
    width: 64,
    height: 64,

    borderRadius: 32,

    backgroundColor: "#F3ECFA",

    alignItems: "center",
    justifyContent: "center",

    marginBottom: 15,
  },

  emptyTitle: {
    fontSize: 18,

    fontWeight: "800",

    color: "#173B70",
  },

  emptyDescription: {
    marginTop: 7,

    textAlign: "center",

    fontSize: 14,
    lineHeight: 21,

    color: "#7B879A",
  },

  resetButton: {
    minHeight: 42,

    marginTop: 18,

    paddingHorizontal: 22,

    borderRadius: 15,

    alignItems: "center",
    justifyContent: "center",
  },

  resetButtonText: {
    fontSize: 14,

    fontWeight: "700",

    color: "#3F467E",
  },
  safeArea: {
    flex: 1,
    backgroundColor: "transparent",
  },
});
