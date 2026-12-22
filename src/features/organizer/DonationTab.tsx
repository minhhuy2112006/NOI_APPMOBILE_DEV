import { ShortList } from '../../components/ShortList';
import { useState } from 'react';
import { EmptyState, LoadingState, QueryView } from '../../components/AsyncStates';
import { requestRaw } from '../../lib/api';
import { ApiError } from '../../lib/api/client';
import type { DonationStatus } from '../../lib/api/types';
import { formatDateTime, formatMoney, formatNumber, parseLocalDateTime, toLocalInput } from '../../lib/format';
import { keys, useAction } from '../../lib/queries';
import { Action, Copy, Heading } from '../account/AccountScreenShared';
import { parseAmount } from './model';
import { manageKey, useManaged, type BankConnection, type DonationRow, type DonationSettings, type ManagedCampaign } from './queries';
import { Check, Chips, Expand, Failure, Field, Row, Success } from './ui';

const statuses: Record<DonationStatus, { label: string; tone: 'info' | 'success' | 'warning' | 'error' }> = {
  PENDING_PAYMENT: { label: 'Chờ chuyển khoản', tone: 'info' }, PARTIALLY_PAID: { label: 'Nhận một phần', tone: 'warning' },
  SUCCESS: { label: 'Đã nhận', tone: 'success' }, OVERPAID: { label: 'Nhận nhiều hơn đăng ký', tone: 'success' }, EXPIRED: { label: 'Hết hạn', tone: 'error' },
};

export function DonationTab({ campaign }: { campaign: ManagedCampaign }) {
  const key = manageKey('campaign', campaign.id, 'donations');
  const accounts = useManaged<BankConnection[]>(manageKey('organization', campaign.organizationId, 'bank'), `/organizations/${campaign.organizationId}/bank-connections`);
  const settings = useManaged<DonationSettings>([...key, 'settings'], `/campaigns/${campaign.id}/donations/settings`, { raw: true });
  const rows = useManaged<DonationRow[]>(key, `/campaigns/${campaign.id}/donations`, { raw: true });
  const missing = settings.error instanceof ApiError && settings.error.code === 'DONATION_SETTINGS_NOT_CONFIGURED';
  const received = rows.data?.reduce((sum, item) => sum + item.receivedAmountVnd, 0) ?? 0;
  return <>
    {accounts.error ? <Copy>Chỉ người đại diện hoặc quản lý của tổ chức mới thiết lập được quyên góp.</Copy>
      : !accounts.data || !(settings.data || missing || settings.error) ? <LoadingState />
        : !accounts.data.length ? <EmptyState icon="card-outline" title="Chưa có tài khoản nhận tiền" copy="Vào trang tổ chức, mục Tài khoản nhận tiền để liên kết trước." />
          : settings.data || missing ? <SettingsForm campaign={campaign} accounts={accounts.data} current={settings.data ?? null} refresh={key} /> : <Failure error={settings.error} />}
    <Heading>Các khoản đóng góp</Heading>
    {received > 0 && <Copy>Tổng đã nhận: {formatMoney(received)}</Copy>}
    <QueryView query={rows}>{(items) => items.length ? <><ShortList items={items} initial={5}>{(item) => <Row key={item.donationId} title={`${item.donorName} · ${formatMoney(item.receivedAmountVnd || item.amountVnd)}`} status={statuses[item.donationStatus]} lines={[item.reference, item.message ? `“${item.message}”` : null, formatDateTime(item.paidAt ?? item.createdAt)]} />}</ShortList></> : <EmptyState icon="heart-outline" title="Chưa có khoản đóng góp" />}</QueryView>
  </>;
}

function SettingsForm({ campaign, accounts, current, refresh }: { campaign: ManagedCampaign; accounts: BankConnection[]; current: DonationSettings | null; refresh: readonly unknown[] }) {
  const [form, setForm] = useState({
    bankConnectionId: current?.bankConnectionId ?? (accounts.find((item) => item.qrReady) ?? accounts[0]).id, enabled: current?.enabled ?? true, allowAnonymous: current?.allowAnonymous ?? true,
    goal: current?.goalAmountVnd ? formatNumber(current.goalAmountVnd) : '', min: formatNumber(current?.minAmountVnd ?? 10_000), max: formatNumber(current?.maxAmountVnd ?? 100_000_000), closesAt: toLocalInput(current?.closesAt),
  });
  const [goal, min, max] = [form.goal, form.min, form.max].map(parseAmount);
  const closesAt = parseLocalDateTime(form.closesAt);
  const problem = form.goal.trim() && !(goal >= 1 && goal <= 1_000_000_000_000) ? 'Mục tiêu chưa hợp lệ.' : !(min >= 1000) || !(max >= min) || max > 2_000_000_000 ? 'Mức tối thiểu từ 1.000đ, mức tối đa không quá 2 tỷ đồng và không nhỏ hơn mức tối thiểu.' : form.closesAt.trim() && !closesAt ? 'Ngày đóng cần theo dạng 31/12/2026 23:59.' : null;
  const save = useAction(() => requestRaw<unknown>(`/campaigns/${campaign.id}/donations/settings`, { method: 'PUT', body: {
    bankConnectionId: form.bankConnectionId, enabled: form.enabled, allowAnonymous: form.allowAnonymous, minAmountVnd: min, maxAmountVnd: max, donationExpiresMinutes: current?.donationExpiresMinutes ?? 30,
    ...(form.goal.trim() ? { goalAmountVnd: goal } : {}), ...(current?.opensAt ? { opensAt: current.opensAt } : {}), ...(closesAt ? { closesAt } : {}),
  } }), [refresh, keys.campaign(campaign.id), keys.campaigns]);
  return <Expand title={current ? 'Cài đặt quyên góp' : 'Mở quyên góp'} icon="card-outline" initial={!current}>
    <Check label="Đang nhận quyên góp" value={form.enabled} onChange={(enabled) => setForm({ ...form, enabled })} />
    <Chips label="Tài khoản nhận tiền" options={accounts.map((item) => [item.id, `${item.brandName} · ${item.accountNumber}${item.qrReady ? '' : ' (chưa sẵn sàng)'}`] as const)} value={form.bankConnectionId} onChange={(bankConnectionId) => setForm({ ...form, bankConnectionId })} />
    <Field label="Mục tiêu (đồng, không bắt buộc)" hint="50.000.000" keyboardType="number-pad" value={form.goal} onChangeText={(value) => setForm({ ...form, goal: value })} />
    <Field label="Tối thiểu mỗi lần (đồng)" keyboardType="number-pad" value={form.min} onChangeText={(value) => setForm({ ...form, min: value })} />
    <Field label="Tối đa mỗi lần (đồng)" keyboardType="number-pad" value={form.max} onChangeText={(value) => setForm({ ...form, max: value })} />
    <Field label="Ngày đóng (không bắt buộc)" hint="31/12/2026 23:59" value={form.closesAt} onChangeText={(value) => setForm({ ...form, closesAt: value })} />
    <Check label="Cho phép ẩn danh" value={form.allowAnonymous} onChange={(allowAnonymous) => setForm({ ...form, allowAnonymous })} />
    <Failure error={problem ?? save.error} />{save.isSuccess && <Success>Đã lưu cài đặt quyên góp.</Success>}
    <Action title={save.isPending ? 'Đang lưu…' : 'Lưu cài đặt'} icon="save-outline" disabled={!!problem || save.isPending} onPress={() => save.mutate(undefined)} />
  </Expand>;
}
