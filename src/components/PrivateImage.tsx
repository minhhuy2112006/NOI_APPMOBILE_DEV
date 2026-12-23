import { Image, StyleSheet, View } from 'react-native';
import { Text } from './Text';
import { useQuery } from '@tanstack/react-query';
import { client } from '../lib/api';
import { errorMessage } from '../lib/api/client';
import { theme } from '../theme/tokens';

function toBase64(bytes: Uint8Array) {
  let binary = '';
  // Ghép theo khối để không vượt giới hạn số tham số của hàm.
  for (let start = 0; start < bytes.length; start += 8192) binary += String.fromCharCode(...bytes.subarray(start, start + 8192));
  return btoa(binary);
}

/** Ảnh cần quyền xem: tải kèm phiên đăng nhập, không có đường dẫn công khai. */
export function PrivateImage({ path, label }: { path: string; label: string }) {
  const query = useQuery({
    queryKey: ['private-image', path],
    queryFn: async ({ signal }) => { const { type, bytes } = await client.requestFile(path, signal); return `data:${type};base64,${toBase64(bytes)}`; },
    staleTime: Infinity,
    gcTime: 60_000,
  });
  return <View style={s.frame}>
    {query.data ? <Image accessibilityLabel={label} source={{ uri: query.data }} resizeMode="contain" style={s.image} /> : <Text style={s.text}>{query.error ? errorMessage(query.error) : 'Đang tải ảnh…'}</Text>}
  </View>;
}
const s = StyleSheet.create({ frame: { height: 240, borderRadius: 12, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', backgroundColor: theme.soft.violet }, image: { width: '100%', height: '100%' }, text: { fontSize: 13, color: theme.colors.muted, padding: 14, textAlign: 'center' } });
