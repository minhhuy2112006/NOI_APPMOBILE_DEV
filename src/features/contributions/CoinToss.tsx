import { useCallback, useState } from 'react';
import { Animated, Easing, Image, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useReducedMotion } from '../../lib/useReducedMotion';
import { theme } from '../../theme/tokens';
import { armTrack, coinTrack, LAND, pig, shoulder, slot, STAGE } from './coinToss.model';

const LOOP_MS = 3600;
const COIN = 24;
const ARM = { width: 85, height: 34, pivotX: 23.4 };
const coin = coinTrack();
const arm = armTrack();
// Heo nhún xuống khi xu rơi vào rồi nảy lại.
const beat = [LAND, LAND + 0.05, LAND + 0.11, LAND + 0.17, LAND + 0.22];
const squash = [1, 0.92, 1.04, 0.985, 1];
const hearts = [
  { left: slot.x - 26, size: 15, rise: -40, start: LAND + 0.01, color: theme.colors.primary },
  { left: slot.x - 8, size: 21, rise: -56, start: LAND + 0.04, color: '#F0709F' },
  { left: slot.x + 18, size: 13, rise: -36, start: LAND + 0.08, color: '#A56BD6' },
];

/**
 * Bạn tình nguyện ném đồng xu vào heo đất.
 * Cả cảnh chạy theo một mốc thời gian 0 → 1 bằng native driver nên không làm chậm việc nhập số tiền.
 */
export function CoinToss() {
  const { width } = useWindowDimensions();
  const [time] = useState(() => new Animated.Value(0));
  const reduced = useReducedMotion();
  useFocusEffect(useCallback(() => {
    if (reduced) return;
    // Bọc trong sequence vì trên web, loop của riêng một timing chỉ chạy đúng một vòng.
    const loop = Animated.loop(Animated.sequence([Animated.timing(time, {
      toValue: 1, duration: LOOP_MS, easing: Easing.linear, useNativeDriver: true, isInteraction: false,
    })]));
    loop.start();
    return () => { loop.stop(); time.setValue(0); };
  }, [reduced, time]));

  // Vừa khít thẻ trên máy nhỏ, lớn hơn một chút trên máy rộng.
  const scale = Math.min(1.25, (width - 64) / STAGE.width);
  const at = (inputRange: number[], outputRange: number[]) => time.interpolate({ inputRange, outputRange, extrapolate: 'clamp' });
  const happy = at([LAND, LAND + 0.005, LAND + 0.3, LAND + 0.305], [0, 1, 1, 0]);
  const awake = at([LAND, LAND + 0.005, LAND + 0.3, LAND + 0.305], [1, 0, 0, 1]);

  return <View accessible accessibilityRole="image" accessibilityLabel="Bạn tình nguyện ném đồng xu vào heo đất tiết kiệm" style={[s.frame, { height: STAGE.height * scale }]}>
    <View style={[s.stage, { transform: [{ scale }] }]}>
      <Animated.View style={[s.pig, { transform: [
        { translateY: at(beat, squash.map((value) => pig.pivot * (1 - value))) },
        { scaleX: at(beat, [1, 1.04, 0.98, 1.007, 1]) },
        { scaleY: at(beat, squash) },
      ] }]}>
        <Animated.Image fadeDuration={0} source={require('../../../assets/contributions/coin-toss/pig.webp')} style={[s.pigImage, { opacity: awake }]} />
        <Animated.Image fadeDuration={0} source={require('../../../assets/contributions/coin-toss/pig-happy.webp')} style={[s.pigImage, { opacity: happy }]} />
      </Animated.View>

      <Animated.View style={[StyleSheet.absoluteFill, { transform: [{ translateY: at(beat, [0, -6, 0, -3, 0]) }] }]}>
        <Image fadeDuration={0} source={require('../../../assets/contributions/coin-toss/friend.webp')} style={s.friend} />
      </Animated.View>

      <Animated.View style={[s.coin, {
        opacity: at([0, LAND, LAND + 0.005, 0.91, 0.97, 1], [1, 1, 0, 0, 1, 1]),
        transform: [
          { translateX: at(coin.time, coin.x) },
          { translateY: at(coin.time, coin.y) },
          { scaleX: at(coin.time, coin.spin) },
        ],
      }]}><Image fadeDuration={0} source={require('../../../assets/contributions/coin-toss/coin.webp')} style={s.coinImage} /></Animated.View>

      {/* Mép trước của khe che đồng xu, nên xu trông như lọt hẳn vào trong. */}
      <Animated.Image fadeDuration={0} source={require('../../../assets/contributions/coin-toss/pig-lip.webp')} style={[s.lip, { opacity: awake }]} />

      <Animated.View style={[s.armPivot, { transform: [
        { translateY: at(beat, [0, -6, 0, -3, 0]) },
        { rotate: time.interpolate({ inputRange: arm.time, outputRange: arm.angle.map((angle) => `${angle}deg`) }) },
      ] }]}>
        <Image fadeDuration={0} source={require('../../../assets/contributions/coin-toss/arm.webp')} style={s.arm} />
      </Animated.View>

      {hearts.map(({ left, size, rise, start, color }) => <Animated.View key={left} style={[s.heart, {
        left,
        opacity: at([start, start + 0.03, start + 0.18, start + 0.3], [0, 1, 1, 0]),
        transform: [{ translateY: at([start, start + 0.3], [0, rise]) }, { scale: at([start, start + 0.1], [0.4, 1]) }],
      }]}><Ionicons name="heart" size={size} color={color} /></Animated.View>)}
    </View>
  </View>;
}

const s = StyleSheet.create({
  frame: { alignItems: 'center', justifyContent: 'center' },
  stage: { width: STAGE.width, height: STAGE.height },
  pig: { position: 'absolute', left: pig.left, top: pig.top, width: pig.width, height: pig.height },
  pigImage: { position: 'absolute', left: 0, top: 0, width: pig.width, height: pig.height },
  lip: { position: 'absolute', left: pig.left + 321 * pig.scale, top: pig.top + 108 * pig.scale, width: 141 * pig.scale, height: 192 * pig.scale },
  friend: { position: 'absolute', left: -15, top: 39, width: 95, height: 156.75 },
  // Khung rộng gấp đôi cánh tay để vai nằm đúng tâm xoay.
  armPivot: { position: 'absolute', left: shoulder.x - ARM.width, top: shoulder.y - ARM.height / 2, width: ARM.width * 2, height: ARM.height },
  arm: { position: 'absolute', left: ARM.width - ARM.pivotX, top: 0, width: ARM.width, height: ARM.height },
  coin: { position: 'absolute', left: -COIN / 2, top: -COIN / 2, width: COIN, height: COIN },
  coinImage: { width: COIN, height: COIN },
  heart: { position: 'absolute', top: slot.y - 40 },
});
