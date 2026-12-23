import { ShortList } from '../../components/ShortList';
import { Pressable, View } from 'react-native';
import { Text } from '../../components/Text';
import { router } from 'expo-router';
import { CampaignImage } from '../../components/CampaignImage';
import { EmptyState, QueryView } from '../../components/AsyncStates';
import type { CampaignCard } from '../../lib/api/types';
import { formatWeekday } from '../../lib/format';
import { useFavorite, useFavorites } from '../../lib/queries';
import { Action, Icon, Layout, s } from './AccountScreenShared';
import { theme } from '../../theme/tokens';

function Row({ item }: { item: CampaignCard }) {
  const favorite = useFavorite(item.id);
  return <View style={s.registration}>
    <Pressable accessibilityRole="button" onPress={() => router.push({ pathname: '/campaigns/[id]', params: { id: item.id } })} style={s.registrationTop}>
      <CampaignImage value={item.coverImageUrl} category={item.category} style={s.campaignImage} />
      <View style={s.registrationCopy}>
        <Text style={s.campaignTitle}>{item.title}</Text>
        <View style={s.meta}><Icon name="calendar-outline" size={17} color={theme.colors.primary} /><Text style={s.metaText}>{formatWeekday(item.startAt)}</Text></View>
        <View style={s.meta}><Icon name="business-outline" size={17} color={theme.colors.primary} /><Text style={s.metaText}>{item.organizationName}</Text></View>
      </View>
    </Pressable>
    <View style={s.registrationActions}><Action muted title="Bỏ lưu" icon="heart-dislike-outline" onPress={favorite.toggle} /></View>
  </View>;
}

export default function FavoritesScreen() {
  const query = useFavorites();
  return <Layout title="Chiến dịch đã lưu" refresh={() => query.refetch()}>
    <QueryView query={query}>{(items) => items.length ? <ShortList items={items} initial={5}>{(item) => <Row key={item.id} item={item} />}</ShortList> : <EmptyState icon="heart-outline" title="Chưa lưu chiến dịch nào" copy="Bấm biểu tượng trái tim ở trang chiến dịch để lưu lại." action={<Action title="Khám phá chiến dịch" onPress={() => router.navigate('/')} />} />}</QueryView>
  </Layout>;
}
