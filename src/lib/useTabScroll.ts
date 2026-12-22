import { useRef, type ComponentRef } from 'react';
import type { LayoutChangeEvent, ScrollView } from 'react-native';

/** Dải mục cuộn ngang: kéo mục vừa chọn vào để luôn thấy mục liền trước và liền sau. */
export function useTabScroll() {
  const bar = useRef<ComponentRef<typeof ScrollView>>(null);
  const offsets = useRef<Record<string, number>>({});
  return {
    bar,
    measure: (key: string) => (event: LayoutChangeEvent) => { offsets.current[key] = event.nativeEvent.layout.x; },
    reveal: (key: string) => bar.current?.scrollTo({ x: Math.max(0, (offsets.current[key] ?? 0) - 90), animated: true }),
  };
}
