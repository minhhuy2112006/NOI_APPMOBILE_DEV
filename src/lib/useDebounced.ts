import { useEffect, useState } from 'react';

/** Đợi người dùng ngừng gõ rồi mới gọi máy chủ. */
export function useDebounced<T>(value: T, delayMs = 350) {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(value), delayMs);
    return () => clearTimeout(timer);
  }, [value, delayMs]);
  return settled;
}
