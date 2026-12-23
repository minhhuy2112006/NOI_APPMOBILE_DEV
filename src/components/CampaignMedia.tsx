import { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { Text } from './Text';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import { EmptyState, QueryView } from './AsyncStates';
import { CampaignImage } from './CampaignImage';
import { formatDateTime } from '../lib/format';
import { usePosts } from '../lib/queries';
import { theme } from '../theme/tokens';

const PINK = theme.colors.primary;
const NAVY = theme.colors.text;
const MUTED = theme.colors.muted;

/** Tối đa ba ảnh xem trước; phần còn lại mở trong thư viện toàn màn hình. */
export function Thumbnails({ title, images }: { title: string; images: string[] }) {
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

export function Gallery({ title, images, category, visible, close }: { title: string; images: string[]; category?: string | null; visible: boolean; close: () => void }) {
  const [picked, setIndex] = useState<number | null>(null);
  // Chỉ có một ảnh thì mở thẳng ảnh đó, không qua lưới.
  const single = images.length === 1;
  const index = single ? 0 : picked;
  const leave = () => (single ? close() : setIndex(null));
  const step = (by: number) => setIndex(current => current === null ? null : (current + by + images.length) % images.length);
  return <Modal visible={visible} animationType="slide" presentationStyle="fullScreen" onRequestClose={() => index === null ? close() : leave()}>
    <SafeAreaProvider>{index === null ? <SafeAreaView style={s.updateGalleryScreen}>
      <View style={s.updateGalleryHeader}>
        <Pressable accessibilityRole="button" accessibilityLabel="Quay lại" style={s.updateGalleryBack} onPress={close}><Ionicons name="chevron-back" size={26} color={NAVY} /></Pressable>
        <View style={s.updateGalleryHeaderCenter}><Text numberOfLines={1} style={s.updateGalleryTitle}>{title}</Text><Text style={s.updateGalleryCount}>{images.length} ảnh</Text></View>
        <View style={s.updateGalleryBack} />
      </View>
      <ScrollView contentContainerStyle={s.updateGalleryContent}><View style={s.updateGalleryGrid}>{images.map((image, position) => <Pressable key={image + position} accessibilityRole="button" accessibilityLabel={`Xem ảnh ${position + 1}`} style={s.updateGalleryGridItem} onPress={() => setIndex(position)}><CampaignImage value={image} category={category} style={s.updateGalleryGridImage} /></Pressable>)}</View></ScrollView>
    </SafeAreaView> : <SafeAreaView style={s.viewer}>
      <View style={s.viewerHeader}><Pressable accessibilityRole="button" accessibilityLabel="Đóng ảnh" onPress={leave} hitSlop={12} style={s.viewerButton}><Ionicons name="close" size={28} color="#FFFFFF" /></Pressable><Text style={s.viewerCounter}>{index + 1}/{images.length}</Text><View style={s.viewerButton} /></View>
      <View style={s.viewerBody}>
        <CampaignImage value={images[index]} category={category} fit="contain" label={`${title} ${index + 1}`} style={s.viewerImage} />
        {images.length > 1 && <><Pressable accessibilityRole="button" accessibilityLabel="Ảnh trước" onPress={() => step(-1)} style={[s.viewerArrow, s.viewerArrowLeft]}><Ionicons name="chevron-back" size={28} color="#FFFFFF" /></Pressable><Pressable accessibilityRole="button" accessibilityLabel="Ảnh sau" onPress={() => step(1)} style={[s.viewerArrow, s.viewerArrowRight]}><Ionicons name="chevron-forward" size={28} color="#FFFFFF" /></Pressable></>}
      </View>
    </SafeAreaView>}</SafeAreaProvider>
  </Modal>;
}

/** Tin tiến độ do ban tổ chức đăng, dùng cho cả chiến dịch tình nguyện và gây quỹ. */
export function CampaignUpdates({ campaignId }: { campaignId: string }) {
  const query = usePosts(campaignId);
  return <View><QueryView query={query}>{posts => {
    const updates = posts.filter(post => post.type === 'UPDATE');
    if (!updates.length) return <EmptyState icon="newspaper-outline" title="Chưa có cập nhật" copy="Tổ chức sẽ đăng tiến độ tại đây." />;
    return updates.map((post, index) => <View key={post.id} style={s.timelineRow}>
      <View style={s.timelineRail}><View style={s.timelineDot}><View style={s.timelineDotInner} /></View>{index < updates.length - 1 && <View style={s.timelineLine} />}</View>
      <View style={s.timelineContent}><Text style={s.timelineDate}>{formatDateTime(post.createdAt)}</Text><Text style={s.timelineTitle}>{post.title}</Text>{post.body ? <Text style={s.paragraph}>{post.body}</Text> : null}{post.imageUrls.length > 0 && <View style={s.updateGallery}><Thumbnails title="Hình ảnh cập nhật" images={post.imageUrls} /></View>}</View>
    </View>);
  }}</QueryView></View>;
}

const s = StyleSheet.create({
  gallery: {
    flexDirection: "row",
    gap: 6,
    width: "100%",
  },
  galleryItem: {
    borderRadius: 8,
    overflow: "hidden",
    backgroundColor: theme.soft.neutral,
    position: "relative",
  },
  absoluteImage: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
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
    borderBottomColor: theme.colors.border,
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
    fontSize: 12,
    lineHeight: 17,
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
    borderRadius: 12,
    overflow: "hidden",
    backgroundColor: theme.soft.neutral,
  },
  updateGalleryGridImage: {
    width: "100%",
    height: "100%",
    borderRadius: 12,
    backgroundColor: theme.soft.neutral,
  },
  viewer: {
    flex: 1,
    backgroundColor: theme.colors.text,
  },
  viewerHeader: {
    height: 54,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 8,
    zIndex: 100,
    elevation: 10,
    backgroundColor: theme.colors.text,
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
    borderTopRightRadius: 20,
    borderBottomRightRadius: 20,
  },
  viewerArrowRight: {
    right: 0,
    borderTopLeftRadius: 20,
    borderBottomLeftRadius: 20,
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
    backgroundColor: theme.soft.neutral,
  },
  timelineContent: {
    flex: 1,
    paddingLeft: 7,
    paddingBottom: 22,
  },
  timelineDate: {
    fontSize: 12,
    lineHeight: 17,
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
  paragraph: {
    fontSize: 14,
    lineHeight: 21,
    color: MUTED,
    textAlign: "left",
    justifyContent: "flex-start",
  },
  updateGallery: {
    marginTop: 10,
    flexDirection: "row",
    gap: 6,
  },
});
