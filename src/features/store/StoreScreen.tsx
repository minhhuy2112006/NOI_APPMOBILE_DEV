import { ShortList } from '../../components/ShortList';
import { router } from 'expo-router';
import { ActionBackground as BrandActionBackground, Button, FilterBar } from '../../components/ui';
import { theme } from '../../theme/tokens';
import { EmptyState, QueryView } from '../../components/AsyncStates';
import type { Gift } from '../../lib/api/types';
import { useRequireSignIn, useSession } from '../../lib/auth/session';
import { formatDate, formatNumber as format, percent } from '../../lib/format';
import { mediaUrl } from '../../lib/images';
import { useGifts, usePointHistory, usePoints, useRedemptions } from '../../lib/queries';
import { openAccount } from '../account/navigation';
import { PageHeader } from '../../components/PageHeader';
import { useState } from "react";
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
import { PhuocGlow } from "./PhuocGlow";


import { giftArtwork } from "./artwork";
import { giftBlock, giftImage, redemptionLabels } from "./model";

export function ProductImage({ gift }: { gift: Pick<Gift, "imageKey" | "imageUrl"> }) {
  const [failed, setFailed] = useState(false);
  const source = gift.imageUrl && !failed ? { uri: mediaUrl(gift.imageUrl) } : giftArtwork[giftImage(gift)];
  return <View style={s.photo}><Image accessible={false} source={source} onError={() => setFailed(true)} resizeMode="cover" style={{ width: "100%", height: "100%" }} /></View>;
}
export default function StoreScreen() {
  const { signedIn } = useSession();
  const requireSignIn = useRequireSignIn();
  const query = useGifts();
  const points = usePoints();
  const history = usePointHistory();
  const redemptions = useRedemptions();
  const [refreshing, setRefreshing] = useState(false);
  const refresh = async () => {
    setRefreshing(true);
    await Promise.all([query.refetch(), ...(signedIn ? [points.refetch(), history.refetch(), redemptions.refetch()] : [])]);
    setRefreshing(false);
  };
  const balance = points.data?.balance;
  const earned = points.data?.earned ?? 0;
  const level = points.data?.level;
  const progress = level?.next ? percent(earned, level.next.minPoints) : level ? 100 : 0;
  const [category, setCategory] = useState("Tất cả");
  const gifts = (query.data ?? []).filter((gift) => category === "Tất cả" || gift.isPartner === (category === "Quà đối tác"));
  const [panel, setPanel] = useState<"badges" | "history" | "gift" | null>(
    null,
  );
  const [selected, setSelected] = useState<Gift | null>(null);
  const { width } = useWindowDimensions();
  const compact = width < 300;
  const close = () => {
    setPanel(null);
    setSelected(null);
  };
  const blocked = selected ? giftBlock(selected, balance) : null;
  return (
    <LinearGradient colors={theme.gradients.page} style={s.fill}>
      <SafeAreaView edges={["top", "left", "right"]} style={s.fill}>
        <ScrollView
          contentContainerStyle={s.content}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void refresh()} tintColor={theme.colors.primary} />}
          showsVerticalScrollIndicator={false}
        >
          <PageHeader title="CỬA HÀNG NOI" subtitle="Việc tốt mỗi ngày, niềm vui trao tay" />
          <LinearGradient
            colors={theme.gradients.panel}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={s.wallet}
          >
            <View style={s.balanceRow}>
              <PhuocGlow />
              <View style={{ flex: 1 }}>
                <Text style={s.walletLabel}>Điểm Phước của bạn</Text>
                <Text accessibilityLiveRegion="polite" style={s.balance}>
                  {balance === undefined ? "—" : format(balance)}
                </Text>
                <View style={s.rank}>
                  <Ionicons name="leaf" size={14} color={theme.colors.success} />
                  <Text style={s.rankText}>{level?.current.name ?? (signedIn ? "…" : "Đăng nhập để tích điểm")}</Text>
                </View>
              </View>
            </View>
            <View style={s.levelCard}>
              <View
                accessibilityRole="progressbar"
                accessibilityLabel="Điểm tích lũy lên hạng"
                accessibilityValue={{
                  min: 0,
                  max: level?.next?.minPoints ?? Math.max(earned, 1),
                  now: Math.min(earned, level?.next?.minPoints ?? earned),
                  text: `${format(earned)} điểm tích lũy`,
                }}
                style={s.levelTrack}
              >
                <LinearGradient
                  colors={theme.buttons.gradient}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 0 }}
                  style={[s.levelFill, { width: `${progress}%` }]}
                >
                  <View style={s.trackShine} />
                </LinearGradient>
                <View style={[s.levelMarker, { left: `${Math.min(92, Math.max(0, progress - 4))}%` }]}>
                  <Ionicons name="flower" size={19} color={theme.colors.primary} />
                </View>
              </View>
              <View style={s.levelTop}>
                <Text style={s.levelNumbers}>{format(earned)}{level?.next ? ` / ${format(level.next.minPoints)}` : ""} Phước</Text>
                <Text style={s.levelNumbers}>{level?.next ? `Còn ${format(level.next.minPoints - earned)} là lên hạng` : level ? "Hạng cao nhất" : ""}</Text>
              </View>
            </View>
            <View style={s.links}>
              <Pressable
                accessibilityRole="button"
                onPress={() => requireSignIn(() => setPanel("badges"))}
                style={s.link}
              >
                <Ionicons name="ribbon-outline" size={22} color={theme.colors.violet} />
                <Text style={s.linkText}>Huy hiệu</Text>
                <Ionicons name="chevron-forward" size={15} color={theme.colors.violet} />
              </Pressable>
              <Pressable
                accessibilityRole="button"
                onPress={() => requireSignIn(() => setPanel("history"))}
                style={s.link}
              >
                <Ionicons name="time-outline" size={22} color={theme.colors.violet} />
                <Text style={s.linkText}>Quà & lịch sử</Text>
                <Ionicons name="chevron-forward" size={15} color={theme.colors.violet} />
              </Pressable>
            </View>
            <Text style={s.caption}>
              Điểm Phước không có giá trị tiền tệ.
            </Text>
          </LinearGradient>
          <FilterBar bleed={16} value={category} onChange={setCategory} options={["Tất cả", "Quà NOI", "Quà đối tác"].map((label) => ({ value: label, label }))} />
          <QueryView query={query} loading="Đang tải quà…">{() => gifts.length === 0 ? (
            <EmptyState icon="gift-outline" title={category === "Quà đối tác" ? "Quà đối tác đang được chuẩn bị" : "Chưa có quà nào"} copy="Bạn vẫn có thể tích điểm và quay lại sau." />
          ) : (
            <ShortList items={gifts} key={category} initial={6} style={s.grid}>{(gift) => {
                const unavailable = giftBlock(gift, balance);
                return (
                  <View
                    key={gift.id}
                    style={{ width: compact ? "100%" : "50%", padding: 5 }}
                  >
                    <View style={s.product}>
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={`Xem ${gift.title}`}
                        onPress={() => {
                          setSelected(gift);
                          setPanel("gift");
                        }}
                      >
                        <ProductImage gift={gift} />
                      </Pressable>
                      <View style={s.productBody}>
                        <Text style={s.productTitle}>{gift.title}</Text>
                        <Text style={s.price}>
                          {format(gift.points)}{" "}
                          <Text style={{ fontSize: 13 }}>điểm</Text>
                        </Text>
                        <Pressable
                          accessibilityRole="button"
                          onPress={() => {
                            setSelected(gift);
                            setPanel("gift");
                          }}
                          style={(state) => [(({ pressed }) => [
                            s.redeem,
                            pressed && { opacity: 1 },
                          ])(state), { overflow: 'hidden', borderColor: 'transparent' }]}
                        >
{({ pressed }) => <><BrandActionBackground radius={0} disabled={false} /><>
<LinearGradient
                            colors={(pressed ? theme.buttons.pressedGradient : theme.buttons.gradient)}
                            start={{ x: 0, y: 0 }}
                            end={{ x: 1, y: 0 }}
                            style={s.redeemInner}
                          >
                            <Text style={[s.redeemText, { color: theme.buttons.primaryText }]}>
                              {unavailable === "Tạm hết quà" ? unavailable : unavailable ? "Xem quà" : "Đổi quà"}
                            </Text>
                          </LinearGradient>
</></>}
</Pressable>
                      </View>
                    </View>
                  </View>
                );
              }}</ShortList>
          )}</QueryView>
        </ScrollView>
        <Modal
          visible={panel !== null}
          transparent
          animationType="slide"
          onRequestClose={close}
        >
          <View style={s.overlay}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Đóng"
              onPress={close}
              style={StyleSheet.absoluteFill}
            />
            <SafeAreaView
              edges={["bottom"]}
              style={s.sheet}
              accessibilityViewIsModal
            >
              <View style={s.sheetHeader}>
                <Text style={[s.heading, { color: theme.colors.text }]}>
                  {panel === "badges"
                    ? "Huy hiệu của bạn"
                    : panel === "history"
                      ? "Quà & lịch sử điểm"
                      : "Đổi quà"}
                </Text>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Đóng"
                  onPress={close}
                  style={s.close}
                >
                  <Ionicons name="close" size={24} color={theme.colors.text} />
                </Pressable>
              </View>
              <ScrollView contentContainerStyle={s.sheetBody}>
                {panel === "badges" && (
                  <>
                    {points.data?.levels.map((item) => {
                        const reached = earned >= item.minPoints;
                        return (
                          <View key={item.key} style={[s.historyRow, { opacity: reached ? 1 : 0.45 }]}>
                            <Ionicons name={reached ? "leaf" : "lock-closed-outline"} size={24} color={theme.colors.success} />
                            <Text style={[s.productTitle, { flex: 1 }]}>{item.name}</Text>
                            <Text style={s.caption}>{format(item.minPoints)} điểm</Text>
                          </View>
                        );
                      })}
                      <Text style={s.caption}>Hạng tính theo tổng điểm đã nhận. Đổi quà chỉ trừ điểm khả dụng, không làm giảm hạng.</Text>
                  </>
                )}
                {panel === "history" && (
                  <>
                    <ShortList items={redemptions.data ?? []} initial={3}>{(item) => (
                        <View key={item.id} style={s.historyRow}>
                          <View style={{ flex: 1 }}><Text style={s.productTitle}>{item.giftTitle}</Text><Text style={s.caption}>{item.code} · {redemptionLabels[item.status]} · {formatDate(item.createdAt)}</Text></View>
                        </View>
                      )}</ShortList>
                      <QueryView query={history}>{(entries) => entries.length ? <ShortList items={entries} initial={5}>{(item) => (
                        <View key={item.id} style={s.historyRow}>
                          <Text style={[s.caption, { flex: 1 }]}>{item.description}</Text>
                          <Text style={s.price}>{item.delta > 0 ? "+" : "−"}{format(Math.abs(item.delta))}</Text>
                        </View>
                      )}</ShortList> : <Text style={s.caption}>Bạn chưa có điểm nào. Tham gia chiến dịch để bắt đầu tích điểm.</Text>}</QueryView>
                      <Button title="Xem đầy đủ lịch sử điểm" onPress={() => { close(); openAccount("points"); }} />
                  </>
                )}
                {panel === "gift" && selected && (
                  <>
                    <View style={{ width: 170, alignSelf: "center" }}>
                      <ProductImage gift={selected} />
                    </View>
                    <Text style={s.productTitle}>{selected.title}</Text>
                    <Text style={s.caption}>{selected.description}</Text>
                    <Text style={s.price}>{format(selected.points)} điểm</Text>
                    <Text style={s.caption}>
                      {balance === undefined ? "" : `Điểm hiện có: ${format(balance)}. `}{selected.stock === null ? "" : `Còn ${selected.stock} phần. `}NOI sẽ liên hệ và giao quà đến địa chỉ bạn cung cấp.
                    </Text>
                    <Button
                      disabled={!!blocked}
                        title={blocked ?? "Tiếp tục"}
                      onPress={() => {
                        const id = selected.id;
                        close();
                        requireSignIn(() => router.push({ pathname: '/redeem-verification', params: { id } }));
                      }}
                    />
                  </>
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
  levelCard: {
    padding: 7,
    backgroundColor: "#FFFFFFB8",
    borderRadius: 20,
    borderWidth: 1,
    borderColor: "#FFFFFF",
    gap: 3,
  },
  levelTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
    flexWrap: "wrap",
  },
  levelTrack: {
    height: 14,
    borderRadius: 14,
    backgroundColor: theme.soft.violet,
    borderWidth: 3,
    borderColor: "#FFFFFF",
    marginVertical: 4,
  },
  levelFill: { width: "83.333%", height: "100%", borderRadius: 12 },
  trackShine: {
    height: 4,
    backgroundColor: "#FFFFFF70",
    borderRadius: 5,
    marginHorizontal: 6,
    marginTop: 3,
  },
  levelMarker: {
    position: "absolute",
    left: "83.333%",
    marginLeft: -12,
    top: -7,
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: theme.soft.warning,
    borderWidth: 2,
    borderColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
    transform: [{ rotate: "12deg" }],
  },
  levelNumbers: { color: theme.colors.muted, fontSize: 12, fontWeight: "700" },

  fill: { flex: 1 },
  content: {
    paddingHorizontal: 16,
    paddingBottom: 20,
    width: "100%",
    maxWidth: 680,
    alignSelf: "center",
  },
  wallet: {
    padding: 10,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: "#FFFFFFC9",
    gap: 4,
  },
  balanceRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  walletLabel: { fontSize: 13, fontWeight: "600", color: theme.colors.text },
  balance: { fontSize: 28, fontWeight: "800", color: theme.colors.primary },
  rank: {
    alignSelf: "flex-start",
    flexDirection: "row",
    gap: 5,
    backgroundColor: theme.soft.success,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 20,
  },
  rankText: { color: theme.colors.success, fontSize: 12, fontWeight: "600" },
  caption: { fontSize: 12, lineHeight: 19, color: theme.colors.muted },
  links: {
    flexDirection: "row",
    flexWrap: "wrap",
    borderTopWidth: 1,
    borderTopColor: "#FFFFFF8C",
    paddingTop: 4,
  },
  link: {
    flexDirection: "row",
    gap: 6,
    alignItems: "center",
    minHeight: 44,
    flexGrow: 1,
  },
  linkText: { color: theme.colors.violet, fontSize: 13, fontWeight: "500" },
  heading: {
    fontSize: 18,
    lineHeight: 24,
    fontWeight: "700",
    color: theme.colors.primaryInk,
    flexShrink: 1,
  },
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    marginHorizontal: -5,
  },
  product: {
    backgroundColor: theme.colors.surface,
    borderRadius: 20,
    padding: 6,
    overflow: "hidden",
  },
  photo: {
    aspectRatio: 1,
    width: "100%",
    overflow: "hidden",
    borderRadius: 12,
    backgroundColor: theme.soft.violet,
  },
  productBody: { padding: 7, gap: 9 },
  productTitle: {
    fontSize: 15,
    lineHeight: 21,
    fontWeight: "600",
    color: theme.colors.text,
  },
  price: { fontSize: 20, fontWeight: "700", color: theme.colors.primary },
  redeem: { borderRadius: 12, overflow: "hidden" },
  redeemInner: {
    minHeight: 44,
    alignItems: "center",
    justifyContent: "center",
    padding: 10,
  },
  redeemText: { fontSize: 14, fontWeight: "600", color: theme.buttons.primaryText },
  overlay: {
    flex: 1,
    justifyContent: "flex-end",
    backgroundColor: "#211A365E",
  },
  sheet: {
    padding: 20,
    maxHeight: "90%",
    backgroundColor: theme.soft.neutral,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
  },
  sheetHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  close: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
  },
  sheetBody: { gap: 16, paddingVertical: 16 },
  historyRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border,
  },
});


