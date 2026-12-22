import { useRef, useState, type ComponentProps, type ReactNode } from 'react';
import { Modal, Pressable, RefreshControl, ScrollView, Share, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';
import Ionicons from '@expo/vector-icons/Ionicons';
import { EmptyState, ErrorState, LoadingState, QueryView } from '../../components/AsyncStates';
import { CampaignImage } from '../../components/CampaignImage';
import { RecoveryScreen } from '../../components/RecoveryScreen';
import { ActionBackground, Button } from '../../components/ui';
import { ApiError } from '../../lib/api/client';
import type { CampaignDetail, Post } from '../../lib/api/types';
import { useRequireSignIn } from '../../lib/auth/session';
import { formatDate, formatDateTime, formatMoney, formatNumber, percent, timeLeft } from '../../lib/format';
import { useCampaign, useDonors, useFavorite, usePosts } from '../../lib/queries';
import { theme } from '../../theme/tokens';
import { useAssistant, useAssistantContext } from '../assistant/Assistant';
import { donationBlock } from './model';
import { showMessage } from '../../lib/confirm';

type IconName = ComponentProps<typeof Ionicons>['name'];
type TabKey = 'intro' | 'updates' | 'transparent' | 'donors';

const PINK = '#E957AE';
const NAVY = '#122453';
const MUTED = '#66718D';
const BORDER = '#E8EAF0';

export default function ContributionDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const query = useCampaign(id);
  if (query.data) return <Detail campaign={query.data} refreshing={query.isRefetching} refresh={() => void query.refetch()} />;
  if (query.error instanceof ApiError && [400, 404].includes(query.error.status)) return <RecoveryScreen />;
  return <SafeAreaView style={s.safe}>{query.error ? <ErrorState error={query.error} retry={() => void query.refetch()} /> : <LoadingState label="Đang tải chiến dịch…" />}</SafeAreaView>;
}

function Detail({ campaign, refreshing, refresh }: { campaign: CampaignDetail; refreshing: boolean; refresh: () => void }) {
  const [tab, setTab] = useState<TabKey>('intro');
  const assistant = useAssistant();
  const { raisedAmountVnd: raised, goalAmountVnd: goal, donorCount } = campaign.donation;
  useAssistantContext('Chi tiết đóng góp', {
    section: tab,
    campaign: { title: campaign.title, organization: campaign.organizationName, summary: campaign.summary, beneficiary: campaign.beneficiary, raisedAmountVnd: raised, goalAmountVnd: goal, donorCount },
  });
  const requireSignIn = useRequireSignIn();
  const favorite = useFavorite(campaign.id);
  const scrollRef = useRef<import('react').ComponentRef<typeof ScrollView>>(null);
  const blocked = donationBlock(campaign);
  const share = () => { void Share.share({ message: `${campaign.title}\n${campaign.summary ?? ''}`.trim() }).catch(() => showMessage('Chưa thể chia sẻ', 'Vui lòng thử lại.')); };
  return <SafeAreaView style={s.safe} edges={['top', 'left', 'right']}>
    <View style={s.header}>
      <Pressable accessibilityRole="button" accessibilityLabel="Quay lại" onPress={() => router.canGoBack() ? router.back() : router.replace('/contributions')} style={s.headerButton}><Ionicons name="chevron-back" size={25} color={NAVY} /></Pressable>
      <Text numberOfLines={1} style={s.headerTitle}>{campaign.title}</Text>
      <View style={s.headerActions}>
        <Pressable accessibilityRole="button" accessibilityLabel={favorite.saved ? 'Bỏ yêu thích' : 'Yêu thích'} accessibilityState={{ selected: favorite.saved }} onPress={() => requireSignIn(favorite.toggle)} style={s.headerButton}><Ionicons name={favorite.saved ? 'heart' : 'heart-outline'} size={23} color={PINK} /></Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel="Chia sẻ chiến dịch" onPress={share} style={s.headerButton}><Ionicons name="share-outline" size={23} color={NAVY} /></Pressable>
      </View>
    </View>
    <ScrollView ref={scrollRef} showsVerticalScrollIndicator={false} contentContainerStyle={s.scrollContent} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={theme.colors.primary} />}>
      <CampaignSummary campaign={campaign} />
      <Tabs active={tab} donors={donorCount} onChange={next => { setTab(next); requestAnimationFrame(() => scrollRef.current?.scrollTo({ y: 0, animated: false })); }} />
      {tab === 'intro' && <Introduction campaign={campaign} />}
      {tab === 'updates' && <Updates campaignId={campaign.id} />}
      {tab === 'transparent' && <Transparency campaign={campaign} />}
      {tab === 'donors' && <Donors campaign={campaign} />}
    </ScrollView>
    <View style={s.bottomBar} onLayout={event => assistant.setBottomInset(event.nativeEvent.layout.height)}>
      <Pressable accessibilityRole="button" accessibilityState={{ disabled: !!blocked }} disabled={!!blocked} onPress={() => router.push({ pathname: '/contributions/donate/[id]', params: { id: campaign.id } })} style={[s.donateButton, s.clip]}>
        {({ pressed }) => <><ActionBackground pressed={pressed} disabled={!!blocked} radius={8} /><Text style={[s.donateButtonText, { color: blocked ? theme.buttons.disabledText : theme.buttons.primaryText }]}>{blocked ?? 'Đóng góp ngay'}</Text></>}
      </Pressable>
    </View>
  </SafeAreaView>;
}

function CampaignSummary({ campaign }: { campaign: CampaignDetail }) {
  const { raisedAmountVnd: raised, goalAmountVnd: goal, donorCount, closesAt } = campaign.donation;
  const progress = percent(raised, goal);
  return <>
    <View style={s.hero}>
      <CampaignImage value={campaign.coverImageUrl} category={campaign.category} label={`Ảnh ${campaign.title}`} style={s.heroImage} />
      {campaign.galleryUrls.length > 0 && <View style={s.photoCount}><Text style={s.photoCountText}>{campaign.galleryUrls.length} ảnh</Text></View>}
    </View>
    <View style={s.summary}>
      <Text accessibilityRole="header" style={s.title}>{campaign.title}</Text>
      {campaign.summary ? <Text style={s.subtitle}>{campaign.summary}</Text> : null}
      <View style={s.organization}>
        <View style={s.organizationLogo}><Ionicons name="people" size={18} color={PINK} /></View>
        <View style={s.organizationCopy}>
          <View style={s.organizationNameRow}><Text numberOfLines={1} style={s.organizationName}>{campaign.organizationName}</Text>{campaign.organizationVerified && <Ionicons accessibilityLabel="Tổ chức đã xác minh" name="checkmark-circle" size={15} color="#347CD5" />}</View>
          <Text style={s.organizationType}>{campaign.organizationVerified ? 'Đơn vị tổ chức đã xác minh' : 'Đơn vị tổ chức'}</Text>
        </View>
      </View>
      <View style={s.moneyRow}>
        <View style={s.moneyCopy}><Text style={s.raised}>{formatMoney(raised)}</Text>{goal ? <Text style={s.target}> / {formatMoney(goal)}</Text> : null}</View>
        {goal ? <Text style={s.percent}>{progress}%</Text> : null}
      </View>
      {goal ? <View accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: 100, now: progress }} style={s.progressTrack}><View style={[s.progressFill, { width: `${progress}%` }]} /></View> : null}
      <View style={s.stats}>
        <Stat icon="people-outline" value={formatNumber(donorCount)} label="người đóng góp" />
        <View style={s.statDivider} />
        <Stat icon="time-outline" value={timeLeft(closesAt ?? campaign.endAt) ?? 'Không giới hạn'} label="thời gian gây quỹ" />
        <View style={s.statDivider} />
        <Stat icon="location-outline" value={campaign.city ?? 'Toàn quốc'} label="khu vực" />
      </View>
    </View>
  </>;
}

function Tabs({ active, donors, onChange }: { active: TabKey; donors: number; onChange: (value: TabKey) => void }) {
  const tabs: { key: TabKey; label: string }[] = [
    { key: 'intro', label: 'Giới thiệu' }, { key: 'updates', label: 'Cập nhật' }, { key: 'transparent', label: 'Minh bạch' },
    { key: 'donors', label: donors ? `Nhà hảo tâm (${formatNumber(donors)})` : 'Nhà hảo tâm' },
  ];
  return <View accessibilityRole="tablist" style={s.tabs}>{tabs.map(item => {
    const selected = item.key === active;
    return <Pressable key={item.key} accessibilityRole="tab" accessibilityState={{ selected }} onPress={() => onChange(item.key)} style={s.tab}><Text numberOfLines={1} style={[s.tabText, selected && s.tabTextActive]}>{item.label}</Text>{selected && <View style={s.tabIndicator} />}</Pressable>;
  })}</View>;
}

function Introduction({ campaign }: { campaign: CampaignDetail }) {
  const [expanded, setExpanded] = useState(false);
  const { goalAmountVnd: goal } = campaign.donation;
  const story = campaign.story;
  return <View style={s.tabContent}>
    <SectionTitle>Về chiến dịch</SectionTitle>
    <Text style={s.paragraph}>{campaign.description ?? campaign.summary ?? 'Tổ chức chưa bổ sung phần giới thiệu.'}</Text>
    <View style={s.infoGrid}>
      <InfoItem icon="people-outline" title="Đối tượng hỗ trợ" value={campaign.beneficiary ?? 'Chưa cập nhật'} />
      <InfoItem icon="location-outline" title="Khu vực hỗ trợ" value={campaign.locationName ?? campaign.city ?? 'Chưa cập nhật'} />
      <InfoItem icon="calendar-outline" title="Thời gian" value={campaign.startAt ? `${formatDate(campaign.startAt)}${campaign.endAt ? ` – ${formatDate(campaign.endAt)}` : ''}` : 'Chưa cập nhật'} />
      <InfoItem icon="flag-outline" title="Mục tiêu" value={goal ? formatMoney(goal) : 'Không giới hạn'} />
    </View>
    {story ? <>
      <View style={s.separator} />
      <SectionTitle>Câu chuyện chiến dịch</SectionTitle>
      <Text style={s.paragraph} numberOfLines={expanded ? undefined : 4}>{story}</Text>
      {story.length > 160 && <Pressable accessibilityRole="button" accessibilityState={{ expanded }} onPress={() => setExpanded(!expanded)} style={s.readMoreButton}><Text style={[s.readMore, { color: '#E54698' }]}>{expanded ? 'Thu gọn' : 'Xem thêm'}</Text><Ionicons name={expanded ? 'chevron-up' : 'chevron-forward'} size={14} color="#E54698" /></Pressable>}
    </> : null}
    <View style={s.sectionDivider} />
    <SectionTitle>Hình ảnh thực tế</SectionTitle>
    {campaign.galleryUrls.length ? <Thumbnails title="Hình ảnh thực tế" images={campaign.galleryUrls} /> : <EmptyState icon="images-outline" title="Chưa có hình ảnh" />}
  </View>;
}

/** Tối đa ba ảnh xem trước; phần còn lại mở trong thư viện toàn màn hình. */
function Thumbnails({ title, images }: { title: string; images: string[] }) {
  const [open, setOpen] = useState(false);
  const { width } = useWindowDimensions();
  const preview = images.slice(0, 3);
  const size = (Math.min(width, 680) - 44) / Math.max(1, preview.length);
  return <>
    <View style={s.gallery}>{preview.map((image, index) => <Pressable key={image + index} accessibilityRole="button" accessibilityLabel={`${title}: xem ảnh ${index + 1} trên ${images.length}`} onPress={() => setOpen(true)} style={[s.galleryItem, { flex: 1, height: Math.min(180, size * 0.78) }]}>
      <CampaignImage value={image} style={s.absoluteImage} />
      {index === 2 && images.length > 3 && <View style={s.galleryCount}><Text style={s.galleryCountText}>+{images.length - 3}</Text></View>}
    </Pressable>)}</View>
    <Gallery title={title} images={images} visible={open} close={() => setOpen(false)} />
  </>;
}

function Gallery({ title, images, visible, close }: { title: string; images: string[]; visible: boolean; close: () => void }) {
  const [index, setIndex] = useState<number | null>(null);
  const step = (by: number) => setIndex(current => current === null ? null : (current + by + images.length) % images.length);
  return <Modal visible={visible} animationType="slide" presentationStyle="fullScreen" onRequestClose={() => index === null ? close() : setIndex(null)}>
    <SafeAreaProvider>{index === null ? <SafeAreaView style={s.updateGalleryScreen}>
      <View style={s.updateGalleryHeader}>
        <Pressable accessibilityRole="button" accessibilityLabel="Quay lại" style={s.updateGalleryBack} onPress={close}><Ionicons name="chevron-back" size={26} color={NAVY} /></Pressable>
        <View style={s.updateGalleryHeaderCenter}><Text numberOfLines={1} style={s.updateGalleryTitle}>{title}</Text><Text style={s.updateGalleryCount}>{images.length} ảnh</Text></View>
        <View style={s.updateGalleryBack} />
      </View>
      <ScrollView contentContainerStyle={s.updateGalleryContent}><View style={s.updateGalleryGrid}>{images.map((image, position) => <Pressable key={image + position} accessibilityRole="button" accessibilityLabel={`Xem ảnh ${position + 1}`} style={s.updateGalleryGridItem} onPress={() => setIndex(position)}><CampaignImage value={image} style={s.updateGalleryGridImage} /></Pressable>)}</View></ScrollView>
    </SafeAreaView> : <SafeAreaView style={s.viewer}>
      <View style={s.viewerHeader}><Pressable accessibilityRole="button" accessibilityLabel="Đóng ảnh" onPress={() => setIndex(null)} hitSlop={12} style={s.viewerButton}><Ionicons name="close" size={28} color="#FFFFFF" /></Pressable><Text style={s.viewerCounter}>{index + 1}/{images.length}</Text><View style={s.viewerButton} /></View>
      <View style={s.viewerBody}>
        <CampaignImage value={images[index]} fit="contain" label={`${title} ${index + 1}`} style={s.viewerImage} />
        {images.length > 1 && <><Pressable accessibilityRole="button" accessibilityLabel="Ảnh trước" onPress={() => step(-1)} style={[s.viewerArrow, s.viewerArrowLeft]}><Ionicons name="chevron-back" size={28} color="#FFFFFF" /></Pressable><Pressable accessibilityRole="button" accessibilityLabel="Ảnh sau" onPress={() => step(1)} style={[s.viewerArrow, s.viewerArrowRight]}><Ionicons name="chevron-forward" size={28} color="#FFFFFF" /></Pressable></>}
      </View>
    </SafeAreaView>}</SafeAreaProvider>
  </Modal>;
}

function Updates({ campaignId }: { campaignId: string }) {
  const query = usePosts(campaignId);
  return <View style={s.tabContent}><QueryView query={query}>{posts => {
    const updates = posts.filter(post => post.type === 'UPDATE');
    if (!updates.length) return <EmptyState icon="newspaper-outline" title="Chưa có cập nhật" copy="Tổ chức sẽ đăng tiến độ tại đây." />;
    return updates.map((post, index) => <View key={post.id} style={s.timelineRow}>
      <View style={s.timelineRail}><View style={s.timelineDot}><View style={s.timelineDotInner} /></View>{index < updates.length - 1 && <View style={s.timelineLine} />}</View>
      <View style={s.timelineContent}><Text style={s.timelineDate}>{formatDateTime(post.createdAt)}</Text><Text style={s.timelineTitle}>{post.title}</Text>{post.body ? <Text style={s.paragraph}>{post.body}</Text> : null}{post.imageUrls.length > 0 && <View style={s.updateGallery}><Thumbnails title="Hình ảnh cập nhật" images={post.imageUrls} /></View>}</View>
    </View>);
  }}</QueryView></View>;
}

function Transparency({ campaign }: { campaign: CampaignDetail }) {
  const query = usePosts(campaign.id);
  const received = campaign.donation.raisedAmountVnd;
  return <View style={s.tabContent}><QueryView query={query}>{posts => {
    const reports = posts.filter(post => post.type === 'EXPENSE_REPORT');
    const used = reports.reduce((total, post) => total + (post.amountVnd ?? 0), 0);
    const share = percent(used, received);
    return <>
      <SectionTitle>Tổng quan sử dụng quỹ</SectionTitle>
      <View style={s.fundCards}>
        <View style={s.fundCard}><Text style={s.fundLabel}>Đã nhận</Text><Text style={s.fundReceived}>{formatMoney(received)}</Text></View>
        <View style={s.fundCard}><Text style={s.fundLabel}>Đã báo cáo chi</Text><Text style={s.fundUsed}>{formatMoney(used)}</Text></View>
      </View>
      <View style={s.fundProgressRow}><View style={s.fundProgress}><View style={[s.fundProgressFill, { width: `${share}%` }]} /></View><Text style={s.fundPercent}>{share}%</Text></View>
      <View style={s.separator} />
      <SectionTitle>Báo cáo sử dụng quỹ</SectionTitle>
      {reports.length ? reports.map((post, index) => <FundReport key={post.id} post={post} last={index === reports.length - 1} />) : <EmptyState icon="document-text-outline" title="Chưa có báo cáo sử dụng quỹ" copy="Báo cáo chi và chứng từ sẽ được tổ chức công khai tại đây." />}
    </>;
  }}</QueryView></View>;
}

function FundReport({ post, last }: { post: Post; last: boolean }) {
  const [open, setOpen] = useState<'receipts' | 'images' | null>(null);
  const evidence = (kind: 'receipts' | 'images', title: string, icon: IconName, color: string, count: string, disabled: boolean) => <Pressable accessibilityRole="button" accessibilityState={{ disabled }} disabled={disabled} style={[s.evidenceCard, disabled && { opacity: 0.55 }]} onPress={() => setOpen(kind)}>
    <View style={kind === 'receipts' ? s.evidenceIconBlue : s.evidenceIconPink}><Ionicons name={icon} size={20} color={color} /></View><Text style={s.evidenceTitle}>{title}</Text>
    <View style={s.evidenceBottom}><Text style={s.evidenceCount}>{count}</Text><Ionicons name="chevron-forward" size={15} color={MUTED} /></View>
  </Pressable>;
  return <View style={[s.report, last && s.reportLast]}>
    <View style={s.reportTitleRow}><View style={s.fill}><Text style={s.reportTitle}>{post.title}</Text><Text style={s.reportDate}>{formatDate(post.createdAt)}</Text></View>{post.amountVnd ? <Text style={s.reportAmount}>{formatMoney(post.amountVnd)}</Text> : null}</View>
    {post.body ? <Text style={s.paragraph}>{post.body}</Text> : null}
    <View style={s.evidenceRow}>
      {evidence('receipts', 'Hóa đơn, chứng từ', 'receipt-outline', '#347CD5', `${post.receiptUrls.length} tài liệu`, !post.receiptUrls.length)}
      {evidence('images', 'Hình ảnh thực tế', 'images-outline', PINK, `${post.imageUrls.length} hình ảnh`, !post.imageUrls.length)}
    </View>
    <Gallery title={open === 'receipts' ? 'Hóa đơn, chứng từ' : 'Hình ảnh thực tế'} images={open === 'receipts' ? post.receiptUrls : post.imageUrls} visible={open !== null} close={() => setOpen(null)} />
  </View>;
}

function Donors({ campaign }: { campaign: CampaignDetail }) {
  const query = useDonors(campaign.id);
  return <View style={s.tabContent}><QueryView query={query}>{({ items, total }) => <>
    <View style={s.donorHeading}><SectionTitle>Nhà hảo tâm</SectionTitle>{total > 0 && <Text style={s.donorSubtitle}>{formatNumber(total)} lượt đóng góp đã được xác nhận</Text>}</View>
    {items.length ? items.map(item => <View key={item.id} style={s.donor}>
      <View style={s.avatar}><Ionicons name="person" size={20} color="#77829A" /></View>
      <View style={s.donorCopy}><View style={s.donorTop}><Text numberOfLines={1} style={s.donorName}>{item.name}</Text><Text style={s.donorAmount}>{formatMoney(item.amountVnd)}</Text></View><Text style={s.donorTime}>{formatDateTime(item.paidAt ?? item.createdAt)}</Text>{item.message ? <Text style={s.donorMessage}>{item.message}</Text> : null}</View>
    </View>) : <EmptyState icon="people-outline" title="Hãy là người đóng góp đầu tiên" />}
    {query.hasNextPage && <Button title="Xem thêm" loading={query.isFetchingNextPage} loadingTitle="Đang tải…" onPress={() => void query.fetchNextPage()} />}
  </>}</QueryView></View>;
}

function SectionTitle({ children }: { children: ReactNode }) {
  return <Text accessibilityRole="header" style={s.sectionTitle}>{children}</Text>;
}
function Stat({ icon, value, label }: { icon: IconName; value: string; label: string }) {
  return <View style={s.stat}><Ionicons name={icon} size={19} color={NAVY} /><View style={s.statCopy}><Text numberOfLines={1} style={s.statValue}>{value}</Text><Text numberOfLines={2} style={s.statLabel}>{label}</Text></View></View>;
}
function InfoItem({ icon, title, value }: { icon: IconName; title: string; value: string }) {
  return <View style={s.infoItem}><Ionicons name={icon} size={19} color="#526583" /><View style={s.infoCopy}><Text style={s.infoTitle}>{title}</Text><Text style={s.infoValue}>{value}</Text></View></View>;
}

const s = StyleSheet.create({
  fill: { flex: 1 },
  clip: { overflow: "hidden", borderColor: "transparent" },
  safe: {
    flex: 1,
    backgroundColor: "#FFFFFF",
  },
  header: {
    minHeight: 52,
    flexDirection: "row",
    alignItems: "center",
    borderBottomWidth: 1,
    borderBottomColor: BORDER,
    paddingHorizontal: 6,
    backgroundColor: "#FFFFFF",
  },
  headerButton: {
    width: 42,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
  },
  headerTitle: {
    flex: 1,
    textAlign: "center",
    fontSize: 16,
    lineHeight: 22,
    fontWeight: "800",
    color: NAVY,
  },
  headerActions: {
    width: 84,
    flexDirection: "row",
    justifyContent: "flex-end",
  },
  scrollContent: {
    paddingBottom: 75,
  },
  hero: {
    width: "100%",
    aspectRatio: 1.72,
    backgroundColor: "#ECEFF3",
    position: "relative",
    overflow: "hidden",
  },
  heroImage: {
    width: "100%",
    height: "100%",
  },
  photoCount: {
    position: "absolute",
    right: 10,
    bottom: 10,
    backgroundColor: "#111827CC",
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  photoCountText: {
    color: "#FFFFFF",
    fontSize: 11,
    fontWeight: "700",
  },
  summary: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 10,
  },
  title: {
    fontSize: 23,
    lineHeight: 29,
    fontWeight: "900",
    color: NAVY,
  },
  subtitle: {
    marginTop: 3,
    fontSize: 13,
    lineHeight: 19,
    color: MUTED,
  },
  organization: {
    marginTop: 15,
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
  },
  organizationLogo: {
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: 1,
    borderColor: "#DDE3ED",
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
    backgroundColor: "#FFFFFF",
  },
  organizationCopy: {
    flex: 1,
    minWidth: 0,
  },
  organizationNameRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  organizationName: {
    maxWidth: "88%",
    fontSize: 12,
    lineHeight: 17,
    fontWeight: "700",
    color: NAVY,
  },
  organizationType: {
    marginTop: 1,
    fontSize: 10,
    lineHeight: 15,
    color: MUTED,
  },
  moneyRow: {
    marginTop: 17,
    flexDirection: "row",
    alignItems: "baseline",
  },
  moneyCopy: {
    flex: 1,
    flexDirection: "row",
    alignItems: "baseline",
  },
  raised: {
    fontSize: 22,
    lineHeight: 27,
    fontWeight: "900",
    color: PINK,
  },
  target: {
    fontSize: 12,
    color: MUTED,
  },
  percent: {
    fontSize: 18,
    fontWeight: "900",
    color: PINK,
  },
  progressTrack: {
    marginTop: 8,
    height: 7,
    backgroundColor: "#E9EBF1",
    borderRadius: 10,
    overflow: "hidden",
  },
  progressFill: {
    height: "100%",
    backgroundColor: PINK,
    borderRadius: 10,
  },
  stats: {
    marginTop: 17,
    flexDirection: "row",
    alignItems: "stretch",
  },
  stat: {
    flex: 1,
    flexDirection: "row",
    gap: 7,
    minWidth: 0,
  },
  statCopy: {
    flex: 1,
    minWidth: 0,
  },
  statValue: {
    fontSize: 11,
    lineHeight: 15,
    fontWeight: "800",
    color: NAVY,
  },
  statLabel: {
    marginTop: 1,
    fontSize: 9,
    lineHeight: 13,
    color: MUTED,
  },
  statDivider: {
    width: 1,
    marginHorizontal: 8,
    backgroundColor: BORDER,
  },
  tabs: {
    minHeight: 49,
    flexDirection: "row",
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: BORDER,
    backgroundColor: "#FFFFFF",
  },
  tab: {
    flex: 1,
    minWidth: 0,
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
    paddingHorizontal: 2,
  },
  tabText: {
    fontSize: 10,
    lineHeight: 14,
    color: "#59657B",
    textAlign: "center",
  },
  tabTextActive: {
    color: PINK,
    fontWeight: "800",
  },
  tabIndicator: {
    position: "absolute",
    height: 2,
    left: 8,
    right: 8,
    bottom: 0,
    borderRadius: 2,
    backgroundColor: PINK,
  },
  tabContent: {
    paddingHorizontal: 16,
    paddingTop: 16,
  },
  sectionTitle: {
    fontSize: 17,
    lineHeight: 23,
    fontWeight: "800",
    color: NAVY,
    marginBottom: 6,
  },
  paragraph: {
    fontSize: 14,
    lineHeight: 21,
    color: MUTED,
    textAlign: "justify",
    justifyContent: "flex-start",
  },
  readMoreButton: {
    marginTop: 3,
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 2,
  },
  readMore: {
    fontSize: 11,
    lineHeight: 16,
    fontWeight: "700",
    color: "#347CD5",
  },
  infoGrid: {
    marginTop: 14,
    flexDirection: "row",
    flexWrap: "wrap",
    borderTopWidth: 1,
    borderLeftWidth: 1,
    borderColor: BORDER,
  },
  infoItem: {
    width: "50%",
    minHeight: 67,
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
    padding: 10,
    borderRightWidth: 1,
    borderBottomWidth: 1,
    borderColor: BORDER,
  },
  infoCopy: {
    flex: 1,
  },
  infoTitle: {
    fontSize: 12,
    lineHeight: 16,
    fontWeight: "700",
    color: NAVY,
  },
  infoValue: {
    marginTop: 2,
    fontSize: 11,
    lineHeight: 15,
    color: MUTED,
  },
  separator: {
    height: 1,
    backgroundColor: BORDER,
    marginVertical: 18,
  },
  gallery: {
    flexDirection: "row",
    gap: 6,
    width: "100%",
  },
  galleryItem: {
    borderRadius: 8,
    overflow: "hidden",
    backgroundColor: "#F2F3F5",
    position: "relative",
  },
  galleryCount: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#00000055",
  },
  galleryCountText: {
    fontSize: 20,
    fontWeight: "800",
    color: "#FFFFFF",
  },
  timelineRow: {
    flexDirection: "row",
  },
  timelineRail: {
    width: 24,
    alignItems: "center",
  },
  timelineDot: {
    marginTop: 4,
    width: 14,
    height: 14,
    borderRadius: 7,
    backgroundColor: PINK,
    alignItems: "center",
    justifyContent: "center",
  },
  timelineDotInner: {
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: "#FFFFFF",
  },
  timelineLine: {
    flex: 1,
    width: 1,
    backgroundColor: "#E3E5EB",
  },
  timelineContent: {
    flex: 1,
    paddingLeft: 7,
    paddingBottom: 22,
  },
  timelineDate: {
    fontSize: 10,
    lineHeight: 14,
    color: MUTED,
  },
  timelineTitle: {
    marginTop: 2,
    marginBottom: 3,
    fontSize: 13,
    lineHeight: 18,
    fontWeight: "800",
    color: NAVY,
  },
  updateGallery: {
    marginTop: 10,
    flexDirection: "row",
    gap: 6,
  },
  updateGalleryScreen: {
    flex: 1,
    backgroundColor: "#FFFFFF",
  },
  updateGalleryHeader: {
    height: 52,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 8,
    backgroundColor: "#FFFFFF",
    borderBottomWidth: 1,
    borderBottomColor: "#EEF0F4",
    position: "relative",
    zIndex: 20,
    elevation: 4,
  },
  updateGalleryBack: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
    zIndex: 30,
    elevation: 5,
  },
  updateGalleryHeaderCenter: {
    flex: 1,
    minWidth: 0,
    height: 52,
    alignItems: "center",
    justifyContent: "center",
  },
  updateGalleryTitle: {
    fontSize: 16,
    lineHeight: 20,
    fontWeight: "800",
    color: NAVY,
    textAlign: "center",
  },
  updateGalleryCount: {
    marginTop: 1,
    fontSize: 10,
    lineHeight: 13,
    color: MUTED,
    textAlign: "center",
  },
  updateGalleryContent: {
    paddingHorizontal: 10,
    paddingTop: 10,
    paddingBottom: 30,
  },
  updateGalleryGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
  },
  updateGalleryGridItem: {
    width: "49%",
    aspectRatio: 1,
    borderRadius: 10,
    overflow: "hidden",
    backgroundColor: "#F2F3F5",
  },
  updateGalleryGridImage: {
    width: "100%",
    height: "100%",
    borderRadius: 10,
    backgroundColor: "#F2F3F5",
  },
  fundCards: {
    flexDirection: "row",
    gap: 10,
  },
  fundCard: {
    flex: 1,
    padding: 13,
    borderWidth: 1,
    borderColor: BORDER,
    borderRadius: 8,
  },
  fundLabel: {
    fontSize: 12,
    lineHeight: 17,
    color: MUTED,
  },
  fundReceived: {
    marginTop: 5,
    fontSize: 18,
    lineHeight: 24,
    fontWeight: "900",
    color: NAVY,
  },
  fundUsed: {
    marginTop: 5,
    fontSize: 18,
    lineHeight: 24,
    fontWeight: "900",
    color: PINK,
  },
  fundProgressRow: {
    marginTop: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  fundProgress: {
    flex: 1,
    height: 7,
    borderRadius: 10,
    backgroundColor: "#E9EBF1",
    overflow: "hidden",
  },
  fundProgressFill: {
    height: "100%",
    backgroundColor: PINK,
    borderRadius: 10,
  },
  fundPercent: {
    fontSize: 14,
    fontWeight: "900",
    color: PINK,
  },
  report: {
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: BORDER,
  },
  reportLast: {
    borderBottomWidth: 0,
  },
  reportTitleRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
  },
  reportTitle: {
    flex: 1,
    fontSize: 15,
    lineHeight: 21,
    fontWeight: "800",
    color: NAVY,
  },
  reportAmount: {
    fontSize: 15,
    lineHeight: 21,
    fontWeight: "900",
    color: PINK,
  },
  reportDate: {
    marginTop: 4,
    fontSize: 12,
    lineHeight: 17,
    color: MUTED,
  },
  donorHeading: {
    marginBottom: 4,
  },
  donorSubtitle: {
    marginTop: -3,
    fontSize: 10,
    color: MUTED,
  },
  donor: {
    flexDirection: "row",
    gap: 10,
    paddingVertical: 13,
    borderBottomWidth: 1,
    borderBottomColor: BORDER,
  },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "#F0F2F6",
    alignItems: "center",
    justifyContent: "center",
  },
  donorCopy: {
    flex: 1,
  },
  donorTop: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  donorName: {
    flex: 1,
    fontSize: 12,
    fontWeight: "700",
    color: NAVY,
  },
  donorAmount: {
    fontSize: 12,
    fontWeight: "800",
    color: PINK,
  },
  donorTime: {
    marginTop: 2,
    fontSize: 9,
    color: "#9098A7",
  },
  donorMessage: {
    marginTop: 5,
    fontSize: 11,
    lineHeight: 16,
    color: "#5C6678",
  },
  bottomBar: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: 16,
    paddingTop: 7,
    paddingBottom: 14,
    backgroundColor: "#FFFFFFFA",
    borderTopWidth: 1,
    borderTopColor: BORDER,
  },
  donateButton: {
    height: 44,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: theme.buttons.secondaryBackground,
  },
  donateButtonText: {
    fontSize: 13,
    fontWeight: "800",
    color: theme.buttons.primaryText,
  },
  viewer: {
    flex: 1,
    backgroundColor: "#000000",
  },
  viewerHeader: {
    height: 54,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 8,
    zIndex: 100,
    elevation: 10,
    backgroundColor: "#000000",
  },
  viewerButton: {
    width: 48,
    height: 48,
    alignItems: "center",
    justifyContent: "center",
    zIndex: 101,
    elevation: 11,
  },
  viewerCounter: {
    color: "#FFFFFF",
    fontSize: 13,
    fontWeight: "700",
  },
  viewerBody: {
    flex: 1,
    justifyContent: "center",
    position: "relative",
    zIndex: 1,
  },
  viewerImage: {
    width: "100%",
    height: "100%",
  },
  viewerArrow: {
    position: "absolute",
    top: "50%",
    width: 44,
    height: 52,
    marginTop: -26,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#00000055",
  },
  viewerArrowLeft: {
    left: 0,
    borderTopRightRadius: 22,
    borderBottomRightRadius: 22,
  },
  viewerArrowRight: {
    right: 0,
    borderTopLeftRadius: 22,
    borderBottomLeftRadius: 22,
  },
  absoluteImage: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  sectionDivider: {
    height: 1,
    backgroundColor: "#E6E8EC",
    marginTop: 14,
    marginBottom: 14,
  },
  evidenceRow: {
    flexDirection: "row",
    gap: 8,
    marginTop: 12,
  },
  evidenceCard: {
    flex: 1,
    minHeight: 105,
    padding: 11,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#E7EAF0",
    backgroundColor: "#FFFFFF",
  },
  evidenceIconBlue: {
    width: 34,
    height: 34,
    borderRadius: 9,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#EAF4FF",
  },
  evidenceIconPink: {
    width: 34,
    height: 34,
    borderRadius: 9,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#FCEAF6",
  },
  evidenceTitle: {
    marginTop: 8,
    fontSize: 12,
    lineHeight: 17,
    fontWeight: "700",
    color: NAVY,
  },
  evidenceBottom: {
    marginTop: 5,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  evidenceCount: {
    fontSize: 10,
    lineHeight: 14,
    color: MUTED,
  },
});
