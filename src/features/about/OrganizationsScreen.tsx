import { ShortList } from '../../components/ShortList';
import { Sheet, Copy } from '../account/AccountScreenShared';
import { CampaignImage } from '../../components/CampaignImage';
import { QueryView } from '../../components/AsyncStates';
import type { PublicOrganization as Organization } from '../../lib/api/types';
import { useCampaigns, usePublicOrganizations } from '../../lib/queries';
import { searchOrganizations } from './content';
import { useAboutTypography } from './aboutTypography';
import { theme } from '../../theme/tokens';
import { useMemo, useState } from "react";
import {
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import { Text, TextInput } from "../../components/Text";

import { SafeAreaView } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import Ionicons from "@expo/vector-icons/Ionicons";
import { router, Stack } from "expo-router";
import { ScreenHeader } from '../../components/ScreenHeader';
import { ActionBackground, FilterBar } from '../../components/ui';

/* =========================================================
   CATEGORY
========================================================= */


/* =========================================================
   CATEGORY CONFIG
========================================================= */

const categoryStyles: Record<string, { icon: "leaf" | "school" | "people" | "medkit"; color: string; background: string }> = {
  "Môi trường": { icon: "leaf", color: theme.colors.success, background: theme.soft.success },
  "Giáo dục": { icon: "school", color: theme.colors.violet, background: theme.soft.violet },
  "Y tế": { icon: "medkit", color: theme.colors.blue, background: theme.soft.blue },
};
const categoryStyle = (label: string) => categoryStyles[label] ?? { icon: "people" as const, color: theme.colors.primary, background: theme.soft.pink };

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
    <>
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
              color={theme.colors.violet}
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
                color={theme.colors.muted}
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
              color={theme.colors.muted}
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
          >
            <View style={styles.detailButton}>
              <ActionBackground />
              <Text style={[styles.detailButtonText, { color: theme.buttons.primaryText }]}>
                Xem tổ chức
              </Text>

              <Ionicons
                name="arrow-forward"
                size={17}
                color={theme.buttons.primaryText}
              />
            </View>
          </Pressable>
        </View>
      )}
    </Pressable>
      <Sheet title={item.name} visible={details} close={() => setDetails(false)}>
        {item.description ? <Copy>{item.description}</Copy> : null}
        <QueryView query={related}>{({ items }) => items.length ? <View>
          <Text accessibilityRole="header" style={styles.relatedHeading}>Chiến dịch đang diễn ra</Text>
          <ShortList items={items} initial={5}>{c => <Pressable key={c.id} accessibilityRole="button" onPress={() => { setDetails(false); router.push({ pathname: '/campaigns/[id]', params: { id: c.id } }); }} style={({ pressed }) => [styles.relatedRow, pressed && { opacity: 0.65 }]}>
            <Text style={styles.relatedTitle}>{c.title}</Text>
            <Ionicons name="chevron-forward" size={20} color={theme.colors.primary} />
          </Pressable>}</ShortList>
        </View> : <Copy>Tổ chức chưa có chiến dịch đang mở.</Copy>}</QueryView>
      </Sheet>
    </>
  );
}

/* =========================================================
   MAIN SCREEN
========================================================= */

export default function OrganizationsScreen() {
  const typography = useAboutTypography();
  const [search, setSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("Tất cả");
  const query = usePublicOrganizations();
  const organizations = useMemo(() => query.data ?? [], [query.data]);
  const categories = ["Tất cả", ...new Set(organizations.flatMap((item) => item.categories))];

  /* =======================================================
     SEARCH + FILTER
  ======================================================= */

  const filteredOrganizations = useMemo(
    () => searchOrganizations(organizations, search, selectedCategory === "Tất cả" ? "" : selectedCategory),
    [organizations, search, selectedCategory],
  );


  return (
    <>
      {/* Tắt header mặc định Expo Router */}
      <Stack.Screen
        options={{
          headerShown: false,
        }}
      />
      <LinearGradient
  colors={theme.gradients.pale}
  style={styles.screen}
>
<SafeAreaView
  style={styles.screen}
  edges={["top", "left", "right"]}
>
        <ScreenHeader title="Tổ chức" fallback="/about" />
          <ScrollView
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.content}
        >
          {/* =================================================
              HEADER
          ================================================= */}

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

            <Image source={require('../../../assets/about/organizations.webp')} style={{ position: 'absolute', right: 0, top: 6, width: '30%', height: 112, borderRadius: 24 }} resizeMode="cover" accessibilityLabel="Các tổ chức chung tay cùng cộng đồng" />
          </View>

          {/* =================================================
              SEARCH
          ================================================= */}

          <View style={styles.searchBox}>
            <Ionicons
              name="search-outline"
              size={24}
              color={theme.colors.violet}
            />

            <TextInput
              value={search}
              onChangeText={setSearch}
              placeholder="Tìm tên tổ chức..."
              placeholderTextColor={theme.colors.subtle}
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
                  color={theme.colors.subtle}
                />
              </Pressable>
            ) : (
              <View style={styles.searchAction}>
                <Ionicons
                  name="options-outline"
                  size={22}
                  color={theme.colors.blue}
                />
              </View>
            )}
          </View>

          {/* =================================================
              CATEGORY FILTER
          ================================================= */}

          <FilterBar bleed={16} role="button" value={selectedCategory} onChange={setSelectedCategory}
            options={categories.map((item) => ({ value: item, label: item, icon: item === "Tất cả" ? undefined : categoryStyle(item).icon, color: item === "Tất cả" ? undefined : categoryStyle(item).color }))} />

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
              <ShortList items={filteredOrganizations} key={selectedCategory}>{(item) => (
                <OrganizationCard
                  key={item.id}
                  item={item}
                />
              )}</ShortList>
            </View>
          ) : (
            <View style={styles.emptyState}>
              <View style={styles.emptyIcon}>
                <Ionicons
                  name="search-outline"
                  size={30}
                  color={theme.colors.violet}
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
              >
                <View style={styles.resetButton}>
                  <ActionBackground />
                  <Text style={[styles.resetButtonText, { color: theme.buttons.primaryText }]}>
                    Xem tất cả
                  </Text>
                </View>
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
  relatedHeading: { fontSize: 15, lineHeight: 21, fontWeight: '700', color: theme.colors.text },
  relatedRow: { minHeight: 52, paddingVertical: 10, flexDirection: 'row', alignItems: 'center', gap: 8, borderBottomWidth: 1, borderBottomColor: theme.colors.border },
  relatedTitle: { flex: 1, fontSize: 14, lineHeight: 20, color: theme.colors.text },
  /* =======================================================
     SCREEN
  ======================================================= */

  screen: {
    flex: 1,
    backgroundColor: theme.soft.neutral,
  },

  content: {
    paddingHorizontal: 16,
    paddingTop: 2,
    paddingBottom: 28,
  },
  hero: {
    position: "relative",
  
    minHeight: 100,
  
    marginTop: 6,
    marginBottom: 20,
  },
  
  heroContent: {
    width: "68%",
    zIndex: 2,
  },
  
  heroTitle: {
    fontSize: 28,
    lineHeight: 33,
  
    fontWeight: "800",
  
    letterSpacing: -0.6,
  
    color: theme.colors.text,
  },
  
  heroHighlight: {
    color: theme.colors.primary,
  },

  /* =======================================================
     SEARCH
  ======================================================= */

  searchBox: {
    height: 52,
  
    borderRadius: 20,
  
    backgroundColor: "#FFFFFF",
  
    flexDirection: "row",
    alignItems: "center",
  
    paddingLeft: 16,
    paddingRight: 7,
  
    borderWidth: 1,
    borderColor: theme.colors.border,
  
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
  
    color: theme.colors.text,
  },
  
  searchAction: {
    width: 38,
    height: 38,
  
    borderRadius: 12,
  
    alignItems: "center",
    justifyContent: "center",
  
    backgroundColor: "transparent",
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
  
    color: theme.colors.text,
  },
  
  sectionDescription: {
    marginTop: 4,
  
    fontSize: 12,
    lineHeight: 17,
  
    color: theme.colors.muted,
  },
  
  resultCount: {
    marginTop: 3,
  
    fontSize: 12,
  
    color: theme.colors.subtle,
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
    borderColor: theme.colors.border,
  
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
  
    borderRadius: 12,
  
    alignSelf: "center",
  
    backgroundColor: theme.soft.neutral,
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
  
    fontSize: 15,
    lineHeight: 20,
  
    fontWeight: "700",
  
    color: theme.colors.text,
  },
  
  organizationDescription: {
    marginTop: 5,
  
    fontSize: 13,
    lineHeight: 18,
  
    fontWeight: "400",
  
    color: theme.colors.muted,
  },
  
  organizationBottom: {
    flexWrap: "wrap",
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
  
    borderRadius: 12,
  
    flexDirection: "row",
    alignItems: "center",
  
    gap: 4,
  },
  
  categoryBadgeText: {
    fontSize: 12,
    fontWeight: "600",
  },
  
  campaignCount: {
    flexDirection: "row",
    alignItems: "center",
  
    gap: 5,
  },
  
  campaignCountText: {
    fontSize: 12,
  
    color: theme.colors.muted,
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

    backgroundColor: theme.soft.neutral,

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

    color: theme.colors.muted,
  },

  detailButtonWrap: {
    alignSelf: "flex-start",
  },

  detailButton: {
    minHeight: 40,

    borderRadius: 12,

    paddingHorizontal: 16,

    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",

    gap: 7,
  },

  detailButtonText: { ...theme.buttons.labelSmall, color: theme.colors.muted },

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

    backgroundColor: theme.soft.violet,

    alignItems: "center",
    justifyContent: "center",

    marginBottom: 15,
  },

  emptyTitle: {
    fontSize: 18,

    fontWeight: "800",

    color: theme.colors.text,
  },

  emptyDescription: {
    marginTop: 7,

    textAlign: "center",

    fontSize: 14,
    lineHeight: 21,

    color: theme.colors.muted,
  },

  resetButton: {
    minHeight: 42,

    marginTop: 18,

    paddingHorizontal: 22,

    borderRadius: 12,

    alignItems: "center",
    justifyContent: "center",
  },

  resetButtonText: { ...theme.buttons.labelSmall, color: theme.colors.muted },
});
