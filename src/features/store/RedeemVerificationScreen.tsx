import { useState, type PropsWithChildren } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Text, TextInput } from '../../components/Text';
import { Stack, router, useLocalSearchParams } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { SafeAreaView } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Button } from '../../components/ui';
import { QueryView, SignedIn } from '../../components/AsyncStates';
import { request } from '../../lib/api';
import { errorMessage } from '../../lib/api/client';
import type { Gift, Points, Profile, Redemption } from '../../lib/api/types';
import { formatNumber as fmt } from '../../lib/format';
import { keys, useAction, useGifts, usePoints, useProfile } from '../../lib/queries';
import { newId } from '../../lib/newId';
import { cleanPhone, giftBlock, validateRecipient } from './model';
import { ProductImage } from './StoreScreen';

export default function RedeemVerificationScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const gifts = useGifts();
  const points = usePoints();
  const profile = useProfile();
  const gift = gifts.data?.find(item => item.id === id);
  return <Shell><SignedIn copy="Đăng nhập để dùng điểm Phước đổi quà.">
    <QueryView query={gifts}>{() => <QueryView query={points}>{wallet => <QueryView query={profile}>{person => gift
      ? <RedeemForm key={gift.id} gift={gift} wallet={wallet} profile={person} />
      : <View style={s.card}><Text style={s.heading}>Không tìm thấy quà</Text><Text style={s.copy}>Quà có thể đã ngừng phát hành. Vui lòng chọn quà khác.</Text><Button title="Về cửa hàng" onPress={() => router.replace('/store')}/></View>}</QueryView>}</QueryView>}</QueryView>
  </SignedIn></Shell>;
}

function Shell({ children }: PropsWithChildren) {
  const back = () => router.canGoBack() ? router.back() : router.replace('/store');
  return <LinearGradient colors={['#FFF0F8', '#F0EDFC', '#E5F3FF']} style={s.fill}>
    <Stack.Screen options={{ headerShown: false }}/>
    <SafeAreaView style={s.fill}>
      <View style={s.header}><Pressable accessibilityRole="button" accessibilityLabel="Quay lại cửa hàng" onPress={back} style={s.back}><Ionicons name="chevron-back" size={25} color="#E83591"/></Pressable><Text style={s.title}>Xác thực đổi quà</Text><View style={s.back}/></View>
      <KeyboardAvoidingView style={s.fill} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={s.content}>
          {children}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  </LinearGradient>;
}
function RedeemForm({ gift, wallet, profile }: { gift: Gift; wallet: Points; profile: Profile }) {
  const [recipient, setRecipient] = useState({ name: profile.name, phone: profile.phone ?? '', address: '' });
  const [accepted, setAccepted] = useState(false);
  // Giữ nguyên mã yêu cầu khi thử lại để mất mạng giữa chừng không bị trừ điểm hai lần.
  const [requestId] = useState(newId);
  const redeem = useAction(() => request<Redemption>(`/gifts/${gift.id}/redeem`, { method: 'POST', body: { requestId, recipientName: recipient.name.trim(), recipientPhone: cleanPhone(recipient.phone), recipientAddress: recipient.address.trim() } }), [keys.points, keys.gifts, keys.redemptions]);
  const done = redeem.data;
  const problem = validateRecipient(recipient);
  const blocked = done ? null : giftBlock(gift, wallet.balance);
  const field = (key: keyof typeof recipient) => ({ value: recipient[key], editable: !done && !redeem.isPending, onChangeText: (value: string) => setRecipient(current => ({ ...current, [key]: value })) });
  return <>
            <View style={s.intro}><View style={s.icon}><Ionicons name={done ? 'gift-outline' : 'shield-checkmark-outline'} size={30} color="#DF3E93"/></View><Text style={s.heading}>{done ? 'Đã gửi yêu cầu đổi quà' : 'Một món quà từ những điều tử tế'}</Text><Text style={s.center}>{done ? `Mã đổi quà ${done.code}. NOI sẽ liên hệ để giao quà cho bạn.` : 'Kiểm tra thông tin trước khi sử dụng điểm Phước.'}</Text></View>
            <View style={[s.card, s.product]}><View style={s.photo}><ProductImage gift={gift}/></View><View style={s.flex}><Text style={s.heading}>{gift.title}</Text><Text style={s.copy}>Số lượng: 1</Text><Text style={s.points}>{fmt(gift.points)} điểm Phước</Text></View></View>
            <View style={s.card}><Text style={s.heading}>Thông tin người nhận</Text><Text style={s.label}>Họ và tên</Text><TextInput accessibilityLabel="Họ và tên người nhận" {...field('name')} autoComplete="name" maxLength={80} style={s.input}/><Text style={s.label}>Số điện thoại</Text><TextInput accessibilityLabel="Số điện thoại người nhận" {...field('phone')} keyboardType="phone-pad" autoComplete="tel" maxLength={18} style={s.input}/><Text style={s.label}>Địa chỉ nhận quà</Text><TextInput accessibilityLabel="Địa chỉ nhận quà" {...field('address')} multiline autoComplete="street-address" placeholder="Số nhà, đường, phường/xã, tỉnh/thành" placeholderTextColor="#8792A8" maxLength={300} style={[s.input, { minHeight: 76, textAlignVertical: 'top' }]}/>{problem && !done ? <Text style={s.error}>{problem}</Text> : null}</View>
            <View style={s.card}><Text style={s.heading}>Thông tin điểm</Text><View style={s.row}><Text style={s.copy}>{done ? 'Điểm hiện có' : 'Điểm trước khi đổi'}</Text><Text style={s.value}>{fmt(wallet.balance)}</Text></View><View style={s.row}><Text style={s.copy}>Điểm sử dụng</Text><Text style={s.points}>−{fmt(gift.points)}</Text></View>{!done && <View style={[s.row, s.total]}><Text style={s.value}>Điểm còn lại</Text><Text style={s.points}>{fmt(Math.max(0, wallet.balance - gift.points))}</Text></View>}</View>
            <View style={s.notice}><Ionicons name="information-circle-outline" size={20} color="#66779C"/><Text style={[s.copy, s.flex]}>Thông tin này chỉ dùng để giao quà. Nếu yêu cầu bị hủy, điểm sẽ được hoàn lại đầy đủ.</Text></View>
            {!done && <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: accepted }} onPress={() => setAccepted(value => !value)} style={s.check}><Ionicons name={accepted ? 'checkbox' : 'square-outline'} size={25} color="#E83B91"/><Text style={[s.copy, s.flex]}>Tôi xác nhận thông tin trên và đồng ý sử dụng {fmt(gift.points)} điểm để đổi quà.</Text></Pressable>}
            {redeem.error ? <Text accessibilityRole="alert" style={s.error}>{errorMessage(redeem.error)}</Text> : null}
            <Button title={done ? 'Về cửa hàng' : blocked ?? 'Xác nhận đổi quà'} loading={redeem.isPending} loadingTitle="Đang gửi…" disabled={!done && (!!problem || !accepted || !!blocked)} onPress={() => done ? router.replace('/store') : redeem.mutate(undefined)}/>
            {done && <Pressable accessibilityRole="button" onPress={() => router.replace('/account/points')} style={s.check}><Text style={s.link}>Xem lịch sử điểm Phước</Text><Ionicons name="arrow-forward" size={17} color="#E83B91"/></Pressable>}
          </>;
}

const s = StyleSheet.create({
  fill:{flex:1},header:{flexDirection:'row',alignItems:'center',paddingHorizontal:12,minHeight:58},back:{width:44,height:44,alignItems:'center',justifyContent:'center'},title:{flex:1,textAlign:'center',fontSize:21,fontWeight:'700',color:'#101C48'},content:{width:'100%',maxWidth:600,alignSelf:'center',paddingHorizontal:16,paddingBottom:18,gap:12},intro:{alignItems:'center',gap:8,paddingVertical:8},icon:{width:62,height:62,borderRadius:31,backgroundColor:'#FCE0EF',alignItems:'center',justifyContent:'center'},card:{padding:16,borderRadius:22,backgroundColor:'#FFFFFFE8',gap:10,borderWidth:1,borderColor:'#FFFFFF'},heading:{fontSize:17,fontWeight:'700',color:'#14204C',lineHeight:24},copy:{fontSize:14,lineHeight:21,color:'#647597'},center:{fontSize:14,lineHeight:21,color:'#647597',textAlign:'center'},product:{flexDirection:'row',alignItems:'center',gap:14},photo:{width:88},flex:{flex:1},points:{fontSize:17,fontWeight:'700',color:'#E43A8C'},label:{fontSize:13,color:'#526283',fontWeight:'600'},input:{borderWidth:1,borderColor:'#E4E5F2',borderRadius:13,paddingHorizontal:12,paddingVertical:11,fontSize:15,color:'#15234D',backgroundColor:'#FCFAFF',minHeight:46},row:{flexDirection:'row',justifyContent:'space-between',alignItems:'center',gap:12},value:{fontSize:15,fontWeight:'600',color:'#14204C'},total:{borderTopWidth:1,borderTopColor:'#ECECF5',paddingTop:12},notice:{flexDirection:'row',gap:9,padding:12,borderRadius:15,backgroundColor:'#EAF1FC'},check:{flexDirection:'row',alignItems:'center',justifyContent:'center',gap:10,minHeight:44,paddingVertical:6},error:{color:'#B32C65',fontSize:13,lineHeight:19},link:{color:'#E83B91',fontSize:14,fontWeight:'600'}
});
