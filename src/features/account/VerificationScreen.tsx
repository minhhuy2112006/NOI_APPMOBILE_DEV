import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { Text, TextInput } from '../../components/Text';
import { useQuery } from '@tanstack/react-query';
import { QueryView } from '../../components/AsyncStates';
import { request } from '../../lib/api';
import { errorMessage } from '../../lib/api/client';
import type { VerificationStatus } from '../../lib/api/types';
import { formatDateTime } from '../../lib/format';
import { keys, useAction } from '../../lib/queries';
import { Action, Copy, Heading, Icon, Layout, Panel, pink, s } from './AccountScreenShared';
import { theme } from '../../theme/tokens';

type Identity = { status: VerificationStatus; reviewNote?: string | null; submittedAt?: string | null; createdAt?: string | null };
const identityKey = ['me', 'identity'] as const;
const labels: Record<VerificationStatus, string> = { UNVERIFIED: 'Chưa xác minh', PENDING: 'Đang chờ duyệt', VERIFIED: 'Đã xác minh', REJECTED: 'Chưa được chấp nhận' };

export const documentTypes = {
  person: [['CCCD', 'Căn cước công dân'], ['PASSPORT', 'Hộ chiếu']],
  organization: [['BUSINESS_LICENSE', 'Giấy phép hoạt động'], ['ESTABLISHMENT_DECISION', 'Quyết định thành lập']],
} as const;

/** Dùng chung cho xác minh cá nhân và tổ chức. */
export function VerificationForm({ kind, path, refresh }: { kind: keyof typeof documentTypes; path: string; refresh: readonly (readonly unknown[])[] }) {
  const [form, setForm] = useState<{ legalName: string; documentType: string; documentLast4: string; note: string }>({ legalName: '', documentType: documentTypes[kind][0][0], documentLast4: '', note: '' });
  const send = useAction(() => request<unknown>(path, { method: 'POST', body: { legalName: form.legalName.trim(), documentType: form.documentType, documentLast4: form.documentLast4, ...(form.note.trim() ? { note: form.note.trim() } : {}) } }), refresh);
  const ready = form.legalName.trim().length >= 2 && /^[0-9A-Za-z]{4}$/.test(form.documentLast4);
  return <>
    <TextInput accessibilityLabel="Tên trên giấy tờ" placeholder={kind === 'person' ? 'Họ tên trên giấy tờ' : 'Tên pháp lý của tổ chức'} placeholderTextColor={theme.colors.muted} maxLength={180} value={form.legalName} onChangeText={(legalName) => setForm((value) => ({ ...value, legalName }))} style={s.input} />
    {documentTypes[kind].map(([value, label]) => <Pressable key={value} accessibilityRole="radio" accessibilityState={{ checked: form.documentType === value }} onPress={() => setForm((current) => ({ ...current, documentType: value }))} style={[s.meta, { minHeight: 44 }]}><Icon name={form.documentType === value ? 'radio-button-on' : 'radio-button-off'} color={pink} /><Text style={s.metaText}>{label}</Text></Pressable>)}
    <TextInput accessibilityLabel="4 ký tự cuối của giấy tờ" placeholder="4 ký tự cuối của giấy tờ" placeholderTextColor={theme.colors.muted} maxLength={4} autoCapitalize="characters" value={form.documentLast4} onChangeText={(documentLast4) => setForm((value) => ({ ...value, documentLast4 }))} style={s.input} />
    <TextInput accessibilityLabel="Ghi chú cho người duyệt" placeholder="Ghi chú cho người duyệt (không bắt buộc)" placeholderTextColor={theme.colors.muted} maxLength={1000} multiline value={form.note} onChangeText={(note) => setForm((value) => ({ ...value, note }))} style={[s.input, { minHeight: 80, textAlignVertical: 'top' }]} />
    {send.error ? <Text accessibilityRole="alert" style={s.formError}>{errorMessage(send.error)}</Text> : null}
    <Action title={send.isPending ? 'Đang gửi…' : 'Gửi yêu cầu xác minh'} icon="shield-checkmark-outline" disabled={!ready || send.isPending} onPress={() => send.mutate(undefined)} />
  </>;
}

export default function VerificationScreen() {
  const query = useQuery({ queryKey: identityKey, queryFn: ({ signal }) => request<Identity>('/me/identity-verification', { signal }) });
  return <Layout title="Xác minh danh tính" refresh={() => query.refetch()}>
    <QueryView query={query}>{(identity) => {
      const sentAt = identity.submittedAt ?? identity.createdAt;
      return <>
        <Panel>
          <View style={s.meta}><Icon name={identity.status === 'VERIFIED' ? 'checkmark-circle' : identity.status === 'REJECTED' ? 'close-circle-outline' : 'time-outline'} color={identity.status === 'VERIFIED' ? theme.colors.success : pink} /><Heading>{labels[identity.status]}</Heading></View>
          <Copy>{identity.status === 'VERIFIED' ? 'Bạn có thể tạo tổ chức và mở chiến dịch trên NOI.' : identity.status === 'PENDING' ? `NOI đang xem xét yêu cầu${sentAt ? ` gửi lúc ${formatDateTime(sentAt)}` : ''}. Bạn sẽ nhận thông báo khi có kết quả.` : 'Việc xác minh cần thiết khi bạn muốn tạo tổ chức. Tham gia và đóng góp cho chiến dịch thì không cần.'}</Copy>
          {identity.status === 'REJECTED' && identity.reviewNote ? <Copy>Lý do: {identity.reviewNote}</Copy> : null}
        </Panel>
        {(identity.status === 'UNVERIFIED' || identity.status === 'REJECTED') && <Panel><Heading>Gửi yêu cầu</Heading><Copy>NOI chỉ lưu 4 ký tự cuối, không thu thập số giấy tờ đầy đủ.</Copy><VerificationForm kind="person" path="/me/identity-verification" refresh={[identityKey, keys.profile]} /></Panel>}
      </>;
    }}</QueryView>
  </Layout>;
}
