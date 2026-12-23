import { ShortList } from '../../components/ShortList';
import { ActionBackground as BrandActionBackground, ActionBackground, Button, Chip, FilterBar, SectionHeader } from '../../components/ui';
import { theme } from '../../theme/tokens';
import { PageHeader } from "../../components/PageHeader";
import { useRef, useState, type ComponentProps } from "react";
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
  useWindowDimensions,
} from "react-native";
import { Text, TextInput } from "../../components/Text";
import { LinearGradient } from "expo-linear-gradient";
import { SafeAreaView } from "react-native-safe-area-context";
import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { useReducedMotion } from "../../lib/useReducedMotion";


import { CampaignImage } from "../../components/CampaignImage";
import { ErrorState, LoadingState } from "../../components/AsyncStates";
import type { CampaignCard as Campaign } from "../../lib/api/types";
import { formatTime, formatDays } from "../../lib/format";
import { useCampaigns, useMyApplication, useProfile } from "../../lib/queries";
import { useDebounced } from "../../lib/useDebounced";
import { isActiveApplication, isFull, seatsLabel } from "./model";
import { emptyFilters, options, toCampaignQuery, type Filters } from "./filters";


type IconName = ComponentProps<typeof Ionicons>["name"];
const categoryStyles: Record<
  string,
  { icon: IconName; color: string; background: string }
> = {
  "Môi trường": {
    icon: "leaf-outline",
    color: theme.colors.success,
    background: theme.soft.successStrong,
  },
  "Giáo dục": {
    icon: "school-outline",
    color: theme.colors.blue,
    background: theme.soft.blue,
  },
  "Cộng đồng": { icon: "people", color: theme.colors.primary, background: theme.soft.pink },
  "Y tế": { icon: "medkit-outline", color: theme.colors.blue, background: theme.soft.blue },
  "Khẩn cấp": {
    icon: "heart-outline",
    color: theme.colors.danger,
    background: theme.soft.danger,
  },
};
const fields: { key: keyof typeof options; label: string; all: string }[] = [
  { key: "city", label: "Tỉnh / thành", all: "Tất cả địa phương" },
  { key: "category", label: "Lĩnh vực", all: "Tất cả lĩnh vực" },
  { key: "skill", label: "Kỹ năng", all: "Mọi kỹ năng" },
  { key: "format", label: "Hình thức", all: "Mọi hình thức" },
  { key: "status", label: "Trạng thái", all: "Mọi trạng thái" },
];
const placeOf = (item: Campaign) => [item.locationName, item.city].filter(Boolean).join(", ") || (item.format === "ONLINE" ? "Trực tuyến" : "Địa điểm sẽ cập nhật");
const openCampaign = (item: Campaign) => router.push({ pathname: "/campaigns/[id]", params: { id: item.id } });

/** Trạng thái chỉ hiện khi có điều cần nói, nên thẻ không phải chừa chỗ trống. */
function StateTag({ joined, full }: { joined: boolean; full: boolean }) {
  if (!joined && !full) return null;
  return <View style={[s.stateTag, { backgroundColor: joined ? theme.colors.success : theme.colors.subtle }]}><Text style={s.stateText}>{joined ? "Đã đăng ký" : "Đã đủ người"}</Text></View>;
}

/** Dòng gọn cho danh sách đầy đủ: ảnh bên trái, thông tin bên phải, kín bề ngang mọi máy. */
function CampaignRow({ item }: { item: Campaign }) {
  const badge = categoryStyles[item.category ?? ""] ?? categoryStyles["Cộng đồng"];
  const full = isFull(item);
  const joined = isActiveApplication(useMyApplication(item.id)?.status);
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={"Xem " + item.title + (joined ? ", đã đăng ký" : full ? ", đã đủ số lượng" : "")} onPress={() => openCampaign(item)} style={({ pressed }) => [s.row, pressed && { opacity: 0.85 }]}>
      <View style={s.rowPhoto}><CampaignImage value={item.coverImageUrl} category={item.category} style={StyleSheet.absoluteFill} /></View>
      <View style={s.rowBody}>
        <Text numberOfLines={2} style={s.rowTitle}>{item.title}</Text>
        <View style={s.metaRow}><Ionicons name="calendar-outline" size={14} color={theme.colors.muted} /><Text numberOfLines={1} style={s.meta}>{formatDays(item.startAt, item.endAt)}</Text></View>
        <View style={s.metaRow}><Ionicons name="location" size={14} color={theme.colors.muted} /><Text numberOfLines={1} style={s.meta}>{placeOf(item)}</Text></View>
        <View style={s.metaRow}><Ionicons name="people" size={14} color={theme.colors.muted} /><Text numberOfLines={1} style={s.meta}>{seatsLabel(item)} tình nguyện viên</Text></View>
        <View style={s.rowTags}>
          <View style={[s.categoryBadge, { backgroundColor: badge.background }]}><Ionicons name={badge.icon} size={12} color={badge.color} /><Text style={[s.categoryLabel, { color: badge.color }]}>{item.category ?? "Cộng đồng"}</Text></View>
          <StateTag joined={joined} full={full} />
        </View>
      </View>
    </Pressable>
  );
}
function CampaignCard({ item }: { item: Campaign }) {
  const badge = categoryStyles[item.category ?? ""] ?? categoryStyles["Cộng đồng"];
  const full = isFull(item);
  const joined = isActiveApplication(useMyApplication(item.id)?.status);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={
        "Xem " + item.title + (joined ? ", đã đăng ký" : full ? ", đã đủ số lượng" : "")
      }
      onPress={() => openCampaign(item)}
      style={({ pressed }) => [s.card, pressed && { opacity: 1 }]}
    >
{({ pressed }) => <>
<View style={s.photoFrame}>
        <CampaignImage value={item.coverImageUrl} category={item.category} style={StyleSheet.absoluteFill} />
        <View style={s.photoTag}><StateTag joined={joined} full={full} /></View>
      </View>
      <View style={s.cardBody}>
        {/* TÊN CHIẾN DỊCH */}
        <Text
          numberOfLines={2}
          style={s.cardTitle}
        >
          {item.title}
        </Text>

        {/* DANH MỤC / HASHTAG */}
        <View style={[s.categoryBadge, { backgroundColor: badge.background }]}>
          <Ionicons name={badge.icon} size={12} color={badge.color} />

          <Text style={[s.categoryLabel, { color: badge.color }]}>
            {item.category ?? "Cộng đồng"}
          </Text>
        </View>
        <Text
          numberOfLines={2}
          style={s.description}
        >
          {item.summary ?? item.description}
        </Text>
        <View style={s.metaRow}>
          <Ionicons name="calendar-outline" size={14} color={theme.colors.muted} />
          <Text style={s.meta}>
            {formatDays(item.startAt, item.endAt)}
          </Text>
        </View>
        <View style={s.metaRow}>
          <Ionicons name="time-outline" size={14} color={theme.colors.muted} />
          <Text style={s.meta}>
            {formatTime(item.startAt)}{item.endAt ? `–${formatTime(item.endAt)}` : ""}
          </Text>
        </View>
        <View style={s.metaRow}>
          <Ionicons name="location" size={14} color={theme.colors.muted} />
          <Text
            numberOfLines={2}
            style={s.meta}
          >
            {placeOf(item)}
          </Text>
        </View>
        <View style={s.metaRow}>
          <Ionicons name="people" size={16} color={theme.colors.muted} />
          <Text style={s.capacity}>
            {seatsLabel(item)}
            <Text style={s.meta}>{" tình nguyện viên"}</Text>
          </Text>
        </View>
          <View style={s.detailButton}>
            <ActionBackground pressed={pressed} radius={12} /><Text style={s.detailText}>Xem chi tiết</Text>
            <Ionicons name="arrow-forward" size={14} color={theme.buttons.primaryText} />
          </View>
      </View>
</>}
</Pressable>
  );
}
const CAROUSEL_LIMIT = 6;
export default function CampaignsScreen() {
  const [filters, setFilters] = useState<Filters>({ ...emptyFilters });
  const [draft, setDraft] = useState<Filters>({ ...emptyFilters });
  const [open, setOpen] = useState(false);
  const [expanded, setExpanded] = useState<keyof typeof options | null>(null);
  const [showAll, setShowAll] = useState(false);
  const [pickedCity, setLocalCity] = useState<string | null>(null);
  const profileCity = useProfile().data?.city;
  const localCity = pickedCity ?? (profileCity && options.city.includes(profileCity) ? profileCity : "TP. Hồ Chí Minh");
  const [cityPicker, setCityPicker] = useState(false);
  const [slide, setSlide] = useState(0);
  const reducedMotion = useReducedMotion();
  const carouselRef = useRef<import('react').ComponentRef<typeof ScrollView>>(null);
  const { width, fontScale } = useWindowDimensions();
  const singleColumn = width < 350 || fontScale > 1.3;
  
  const viewportWidth = Math.min(width, 680) - 32;

  const cardWidth = Math.min(240, viewportWidth * (singleColumn ? 0.82 : 0.59));

  const query = useDebounced(filters.query);
  const search = useCampaigns(toCampaignQuery({ ...filters, query }));
  const around = useCampaigns(toCampaignQuery({ ...filters, query, city: filters.city || localCity }));
  const results = search.data?.items ?? [];
  const nearby = (around.data?.items ?? []).slice(0, CAROUSEL_LIMIT);
  const [refreshing, setRefreshing] = useState(false);
  const refresh = async () => {
    setRefreshing(true);
    await Promise.all([search.refetch(), around.refetch()]);
    setRefreshing(false);
  };
  // Keep featured records first, then show other discovery cards as in the reference.
  const highlights = [...results].sort(
    (a, b) => Number(b.featured) - Number(a.featured),
  ).slice(0, CAROUSEL_LIMIT);
  const activeCount = Object.values(filters).filter(Boolean).length;
  const currentSlide = Math.min(slide, Math.max(0, highlights.length - 1));
  const carouselKey = JSON.stringify(filters) + ":" + cardWidth;
  const highlightCount = highlights.length;
  const maxOffset = Math.max(
    0,
    highlightCount * (cardWidth + 10) - 10 - viewportWidth,
  );
  const startFilter = () => {
    setDraft({ ...filters });
    setExpanded(null);
    setOpen(true);
  };
  const clearFilters = () => {
    setFilters({ ...emptyFilters });
    setSlide(0);
  };
  return (
    <LinearGradient colors={theme.gradients.page} style={s.fill}>
      <SafeAreaView edges={["top", "left", "right"]} style={s.fill}>
        <ScrollView
          contentContainerStyle={s.content}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void refresh()} tintColor={theme.colors.primary} />}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <PageHeader
            title="CHIẾN DỊCH NOI"
            subtitle="Góp một chút sức, lan tỏa yêu thương"
          />
          <View style={s.searchRow}>
            <View style={s.search}>
              <Ionicons name="search-outline" size={23} color={theme.colors.text} />
              <TextInput
                accessibilityLabel="Tìm chiến dịch"
                placeholder="Tìm chiến dịch…"
                placeholderTextColor={theme.colors.muted}
                value={filters.query}
                onChangeText={(query) => {
                  setFilters({ ...filters, query });
                  setSlide(0);
                }}
                style={s.searchInput}
              />
              {filters.query ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Xóa từ khóa"
                  onPress={() => {
                    setFilters({ ...filters, query: "" });
                    setSlide(0);
                  }}
                  style={s.clear}
                >
                  <Ionicons name="close-circle" size={18} color={theme.colors.muted} />
                </Pressable>
              ) : null}
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Mở bộ lọc, ${activeCount} tiêu chí đang chọn`}
              onPress={startFilter}
              style={[s.filterButton, { overflow: 'hidden', borderColor: 'transparent' }]}
            ><BrandActionBackground radius={0} disabled={false} />
              <Ionicons name="options-outline" size={25} color={theme.buttons.primaryText} />
              {activeCount > 0 && <Text style={[s.count, { color: theme.buttons.primaryText }]}>{activeCount}</Text>}
            </Pressable>
          </View>
          <FilterBar bleed={16} role="button" value={filters.category} onChange={(category) => { setFilters({ ...filters, category }); setSlide(0); }}
            options={["", ...options.category].map((category) => ({ value: category, label: category || "Tất cả", icon: categoryStyles[category]?.icon, color: categoryStyles[category]?.color }))} />
          <SectionHeader title={showAll ? "Tất cả chiến dịch" : "Chiến dịch nổi bật"} action={showAll ? "Thu gọn" : "Xem tất cả"} icon={showAll ? "chevron-up" : "chevron-forward"} onAction={() => { setShowAll(!showAll); setSlide(0); }} />
          {activeCount > 0 && (
            <Pressable
              accessibilityRole="button"
              onPress={clearFilters}
              style={[s.reset, { overflow: 'hidden', borderColor: 'transparent' }]}
            ><BrandActionBackground radius={0} disabled={false} />
              <Text style={[s.moreText, { color: theme.buttons.primaryText }]}>
                {search.data?.total ?? 0} kết quả · Xóa bộ lọc
              </Text>
            </Pressable>
          )}
          {search.isPending ? (
            <LoadingState label="Đang tải chiến dịch…" />
          ) : search.error && !search.data ? (
            <ErrorState error={search.error} retry={() => void search.refetch()} />
          ) : results.length === 0 ? (
            <View style={s.empty}>
              <Ionicons name="search-outline" size={28} color={theme.colors.violet} />
              <Text style={s.note}>
                Chưa có chiến dịch phù hợp. Thử tiêu chí khác nhé.
              </Text>
              <Button title="Xóa bộ lọc" onPress={clearFilters} />
            </View>
          ) : showAll ? (
            <>
              <ShortList key={carouselKey} items={results} initial={6} total={search.data?.total} pages={search} style={s.list}>{(item) => <CampaignRow key={item.id} item={item} />}</ShortList>
            </>
          ) : (
            <>
              <ScrollView
                key={carouselKey}
                onLayout={() => {
                  setSlide(0);
                  carouselRef.current?.scrollTo({ x: 0, animated: false });
                }}
                ref={carouselRef}
                horizontal
                snapToInterval={cardWidth + 10}
                style={[s.carouselViewport, s.bleed]}
                decelerationRate="fast"
                showsHorizontalScrollIndicator={false}
                onScroll={(event) => {
                  const x = event.nativeEvent.contentOffset.x;
                  setSlide(
                    Math.min(
                      highlights.length - 1,
                      Math.round(x / (cardWidth + 10)),
                    ),
                  );
                }}
                scrollEventThrottle={16}
                contentContainerStyle={s.carousel}
              >
                {highlights.map((item) => (
                  <View key={item.id} style={{ width: cardWidth }}>
                    <CampaignCard item={item} />
                  </View>
                ))}
              </ScrollView>
              <View style={s.dots}>
                {highlights
                  .slice(0, Math.ceil(maxOffset / (cardWidth + 10)) + 1)
                  .map((item, index) => (
                    <Pressable
                      key={item.id}
                      accessibilityRole="button"
                      accessibilityLabel={`Đến chiến dịch ${index + 1}`}
                      accessibilityState={{ selected: index === currentSlide }}
                      onPress={() => {
                        carouselRef.current?.scrollTo({
                          x: Math.min(maxOffset, index * (cardWidth + 10)),
                          animated: !reducedMotion,
                        });
                        setSlide(index);
                      }}
                      style={s.dotHit}
                    >
                      <View
                        style={[s.dot, index === currentSlide && s.dotActive]}
                      />
                    </Pressable>
                  ))}
              </View>
            </>
          )}
          <View style={[s.section, { flexWrap: "wrap" }]}>
            <Text accessibilityRole="header" style={s.sectionTitle}>
              Gần bạn
            </Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Chọn địa phương"
              onPress={() => setCityPicker(true)}
              style={[s.cityButton]}
            >
              <Ionicons name="location" size={16} color={theme.colors.primary} />
              <Text style={s.cityText}>{filters.city || localCity}</Text>
              <Ionicons name="chevron-down" size={15} color={theme.colors.muted} />
            </Pressable>
          </View>
          {around.isPending ? (
            <LoadingState />
          ) : nearby.length ? (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              snapToInterval={cardWidth + 10}
              decelerationRate="fast"
              style={s.bleed}
              contentContainerStyle={s.carousel}
            >
              {nearby.map((item) => (
                <View key={item.id} style={{ width: cardWidth }}>
                  <CampaignCard item={item} />
                </View>
              ))}
            </ScrollView>
          ) : (
            <View style={s.empty}>
              <Text style={s.note}>
                Chưa có hoạt động phù hợp tại địa phương này.
              </Text>
              <Button
                title="Chọn địa phương khác"
                onPress={() => setCityPicker(true)}
              />
            </View>
          )}
          <LinearGradient
            colors={theme.gradients.panel}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={s.banner}
          >
            <View style={s.bannerArt}>
              <Ionicons name="heart" size={38} color={theme.colors.primary} />
              <Ionicons
                name="hand-left-outline"
                size={25}
                color={theme.colors.primary}
                style={{ marginTop: -9, transform: [{ rotate: "-25deg" }] }}
              />
            </View>
            <Text style={s.bannerText}>
              Những điều tốt đẹp{"\n"}cùng nhau lan lên
            </Text>
            <Ionicons
              accessible={false}
              name="heart-outline"
              size={20}
              color={theme.colors.primary}
            />
          </LinearGradient>
        </ScrollView>
        <Modal
          visible={cityPicker}
          transparent
          animationType="slide"
          onRequestClose={() => setCityPicker(false)}
        >
          <View style={s.overlay}>
            <Pressable
              style={StyleSheet.absoluteFill}
              accessibilityRole="button"
              accessibilityLabel="Đóng chọn địa phương"
              onPress={() => setCityPicker(false)}
            />
            <SafeAreaView edges={["bottom"]} style={s.sheet}>
              <View style={s.section}>
                <Text style={s.sheetTitle}>Chọn địa phương</Text>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Đóng"
                  style={s.more}
                  onPress={() => setCityPicker(false)}
                >
                  <Ionicons name="close" size={23} color={theme.colors.text} />
                </Pressable>
              </View>
              <ScrollView
                showsVerticalScrollIndicator={false}
                contentContainerStyle={{ paddingBottom: 20 }}
              >
                {options.city.map((city) => (
                  <Pressable
                    key={city}
                    accessibilityRole="button"
                    accessibilityState={{
                      selected: city === (filters.city || localCity),
                    }}
                    onPress={() => {
                      setLocalCity(city);
                      setFilters({ ...filters, city: "" });
                      setSlide(0);
                      setCityPicker(false);
                    }}
                    style={s.cityOption}
                  >
                    <Text style={s.cityText}>{city}</Text>
                    {city === (filters.city || localCity) && (
                      <Ionicons name="checkmark" size={20} color={theme.colors.primary} />
                    )}
                  </Pressable>
                ))}
              </ScrollView>
            </SafeAreaView>
          </View>
        </Modal>
        <Modal
          visible={open}
          transparent
          animationType="slide"
          onRequestClose={() => setOpen(false)}
        >
          <KeyboardAvoidingView
            behavior={Platform.OS === "ios" ? "padding" : "height"}
            style={s.overlay}
          >
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Đóng bộ lọc, bỏ thay đổi chưa áp dụng"
              onPress={() => setOpen(false)}
              style={StyleSheet.absoluteFill}
            />
            <SafeAreaView
              edges={["bottom"]}
              style={s.sheet}
              accessibilityViewIsModal
            >
              <View style={s.handle} />
              <View style={s.section}>
                <Text accessibilityRole="header" style={s.sheetTitle}>
                  Bộ lọc
                </Text>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => {
                    setDraft({ ...emptyFilters });
                    setExpanded(null);
                  }}
                  style={s.more}
                >
                  <Text style={s.moreText}>Đặt lại</Text>
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Đóng bộ lọc"
                  onPress={() => setOpen(false)}
                  style={s.more}
                >
                  <Ionicons name="close" size={22} color={theme.colors.text} />
                </Pressable>
              </View>
              <Text style={s.note}>
                Tùy chỉnh tiêu chí để tìm chiến dịch phù hợp với bạn
              </Text>
              <ScrollView
                keyboardShouldPersistTaps="handled"
                contentContainerStyle={s.form}
              >
                <Text style={s.fieldLabel}>Từ khóa</Text>
                <TextInput
                  accessibilityLabel="Từ khóa bộ lọc"
                  placeholder="Tên chiến dịch, tổ chức, địa điểm"
                  value={draft.query}
                  onChangeText={(query) => setDraft({ ...draft, query })}
                  style={s.input}
                />
                {fields.map((field) => (
                  <View key={field.key}>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityState={{ expanded: expanded === field.key }}
                      onPress={() =>
                        setExpanded(expanded === field.key ? null : field.key)
                      }
                      style={s.field}
                    >
                      <Text style={[s.fieldLabel, { width: 90 }]}>{field.label}</Text>
                      <View style={s.select}>
                        <Text style={s.selectText}>
                          {draft[field.key] || field.all}
                        </Text>
                        <Ionicons
                          name="chevron-down"
                          size={17}
                          color={theme.colors.violet}
                        />
                      </View>
                    </Pressable>
                    {expanded === field.key && (
                      <View style={s.choices}>
                        {["", ...options[field.key]].map((value) => (
                          <Chip
                            key={value}
                            label={value || field.all}
                            selected={draft[field.key] === value}
                            onPress={() => {
                              setDraft({ ...draft, [field.key]: value });
                              setExpanded(null);
                            }}
                          />
                        ))}
                      </View>
                    )}
                  </View>
                ))}
              </ScrollView>
              <Button
                title="Áp dụng bộ lọc"
                onPress={() => {
                  setFilters({ ...draft });
                  setOpen(false);
                  setShowAll(true);
                }}
              />
            </SafeAreaView>
          </KeyboardAvoidingView>
        </Modal>
      </SafeAreaView>
    </LinearGradient>
  );
}
const s = StyleSheet.create({
  fill: { flex: 1 },
  content: {
    paddingHorizontal: 16,
    paddingBottom: 20,
    width: "100%",
    maxWidth: 680,
    alignSelf: "center",
  },
  searchRow: { flexDirection: "row", gap: 8 },
  search: {
    flex: 1,
    minWidth: 0,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: theme.colors.surface,
    borderRadius: 24,
    paddingHorizontal: 13,
  },
  searchInput: { flex: 1, minWidth: 0, minHeight: 46, fontSize: 14, color: theme.colors.text },
  clear: {
    minHeight: 44,
    minWidth: 28,
    alignItems: "center",
    justifyContent: "center",
  },
  filterButton: {
    width: 48,
    minHeight: 46,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: theme.buttons.secondaryBackground,
    borderRadius: 22,
  },
  count: {
    position: "absolute",
    top: 0,
    right: 0,
    backgroundColor: theme.colors.primary,
    color: "white",
    fontSize: 12,
    paddingHorizontal: 4,
    borderRadius: 8,
  },
  bleed: { marginHorizontal: -16, flexGrow: 0 },
  section: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
    marginBottom: 6,
  },
  sectionTitle: {
    fontSize: 18,
    lineHeight: 26,
    fontWeight: "800",
    color: theme.colors.primaryInk,
    flexShrink: 1,
  },
  more: {
    minHeight: 44,
    paddingHorizontal: 3,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 3,
  },
  moreText: { fontSize: 12, fontWeight: "600", color: theme.buttons.text },
  reset: { alignSelf: "flex-start", minHeight: 40, justifyContent: "center", paddingHorizontal: 14, borderRadius: 20, marginBottom: 10 },
  carouselViewport: { flexGrow: 0, flexShrink: 0 },
  carousel: { gap: 10, alignItems: "stretch", paddingHorizontal: 16 },
  card: {
    flexGrow: 1,
    backgroundColor: theme.colors.surface,
    borderRadius: 12,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "#FFFFFF",
  },
  photoFrame: {
    backgroundColor: theme.soft.violet,
    width: "100%",
    aspectRatio: 1.5,
    overflow: "hidden",
    flexShrink: 0,
  },
  photoTag: { position: "absolute", top: 8, left: 8 },
  stateTag: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 12 },
  stateText: { fontSize: 12, lineHeight: 17, fontWeight: "700", color: "#FFFFFF" },
  list: { gap: 10 },
  row: { flexDirection: "row", gap: 12, padding: 10, backgroundColor: theme.colors.surface, borderRadius: 16 },
  rowPhoto: { width: 104, minHeight: 116, borderRadius: 12, overflow: "hidden", backgroundColor: theme.soft.violet },
  rowBody: { flex: 1, gap: 4 },
  rowTitle: { fontWeight: "700", fontSize: 15, lineHeight: 20, color: theme.colors.text },
  rowTags: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 6, marginTop: 2 },
  cardBody: {
    flexGrow: 1,
    padding: 10,
    gap: 5,
  },
  categoryBadge: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 3,

    paddingHorizontal: 6,
    paddingVertical: 3,

    borderRadius: 12,

    borderWidth: 0,
    borderColor: "#FFFFFF",
  },

  categoryLabel: {
    fontSize: 12,
    fontWeight: "700",
    flexShrink: 1,
  },

  cardTitle: {
    fontWeight: "700",
    fontSize: 16,
    lineHeight: 21,
    color: theme.colors.text,

    width: "100%",
  },

  description: {
    fontSize: 12,
    lineHeight: 17,
    color: theme.colors.muted,
  },

  metaRow: { flexDirection: "row", alignItems: "flex-start", gap: 5 },

  meta: {
    fontSize: 12,
    lineHeight: 17,
    color: theme.colors.muted,
    flexShrink: 1,
  },

  capacity: {
    fontSize: 12,
    lineHeight: 17,
    fontWeight: "700",
    color: theme.colors.text,
    flexShrink: 1,
  },
  detailButton: {
    marginTop: "auto",
    overflow: "hidden",
    backgroundColor: theme.buttons.secondaryBackground,
    borderRadius: 12,

    height: 40,
    paddingHorizontal: 10,

    gap: 6,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
  },

  detailText: {
    fontSize: 13,
    lineHeight: 18,
    fontWeight: "700",
    color: theme.buttons.primaryText,
  },
  dots: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
  },
  dotHit: {
    minWidth: 30,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
  },
  dot: { width: 7, height: 7, borderRadius: 3.5, backgroundColor: theme.soft.violetStrong },
  dotActive: { backgroundColor: theme.colors.primary, width: 9, height: 9 },
  cityButton: {
    minHeight: 44,
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: 22,
    paddingHorizontal: 10,
  },
  cityText: { fontSize: 13, lineHeight: 18, fontWeight: "600", color: theme.colors.text, flexShrink: 1 },
  cityOption: {
    minHeight: 52,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border,
  },
  banner: {
    marginTop: 12,
    borderRadius: 16,
    padding: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  bannerArt: { alignItems: "center", width: 46 },
  bannerText: {
    flex: 1,
    fontSize: 16,
    lineHeight: 25,
    fontStyle: "italic",
    fontWeight: "600",
    color: theme.colors.primaryInk,
    textAlign: "center",
  },
  note: { fontSize: 12, lineHeight: 18, color: theme.colors.muted },
  empty: {
    padding: 18,
    backgroundColor: theme.colors.surface,
    gap: 12,
    borderRadius: 16,
    marginBottom: 10,
  },
  overlay: {
    flex: 1,
    justifyContent: "flex-end",
    backgroundColor: "#211A365E",
  },
  sheet: {
    backgroundColor: theme.soft.neutral,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    maxHeight: "88%",
    paddingHorizontal: 16,
    paddingBottom: 16,
  },
  handle: {
    height: 4,
    width: 38,
    borderRadius: 4,
    backgroundColor: theme.soft.track,
    alignSelf: "center",
    marginTop: 10,
  },
  sheetTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: theme.colors.text,
    flex: 1,
  },
  form: { paddingVertical: 14, gap: 12 },
  field: { flexDirection: "row", alignItems: "center", gap: 10 },
  fieldLabel: {
    fontSize: 13,
    fontWeight: "600",
    color: theme.colors.text,
    flexShrink: 1,
  },
  select: {
    flex: 1,
    minHeight: 44,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: 12,
    flexDirection: "row",
    alignItems: "center",
    padding: 10,
    gap: 5,
  },
  selectText: { flex: 1, fontSize: 13, color: theme.colors.text },
  input: {
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: 12,
    padding: 12,
    minHeight: 44,
    color: theme.colors.text,
    fontSize: 13,
  },
  choices: { flexDirection: "row", flexWrap: "wrap", gap: 6, paddingTop: 8 },
});


