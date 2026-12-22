import { useSyncExternalStore } from 'react';
import { AccessibilityInfo } from 'react-native';

let reduced = false;
const listeners = new Set<() => void>();
const update = (value: boolean) => {
  if (value === reduced) return;
  reduced = value;
  listeners.forEach((listener) => listener());
};

// Hỏi hệ điều hành một lần khi mở app, sau đó chỉ nghe thay đổi.
AccessibilityInfo.isReduceMotionEnabled().then(update, () => {});
AccessibilityInfo.addEventListener('reduceMotionChanged', update);

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
};
const current = () => reduced;

/** true khi người dùng bật "Giảm chuyển động" trong cài đặt máy. */
export const useReducedMotion = () => useSyncExternalStore(subscribe, current, current);
