import { keepPreviousData, partialMatchKey, useInfiniteQuery, useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { request, requestPage, requestRaw } from './api';
import type * as T from './api/types';
import { useSession } from './auth/session';

/** Khóa cache tập trung một chỗ để làm mới đúng phần dữ liệu bị ảnh hưởng. */
export const keys = {
  campaigns: ['campaigns'] as const,
  campaign: (id: string) => ['campaign', id] as const,
  applications: ['me', 'applications'] as const,
  profile: ['me', 'profile'] as const,
  stats: ['me', 'stats'] as const,
  settings: ['me', 'settings'] as const,
  favorites: ['me', 'favorites'] as const,
  donations: ['me', 'donations'] as const,
  points: ['me', 'points'] as const,
  redemptions: ['me', 'redemptions'] as const,
  attendance: ['me', 'attendance'] as const,
  assignments: ['me', 'assignments'] as const,
  notifications: ['me', 'notifications'] as const,
  sessions: ['me', 'sessions'] as const,
  tickets: ['me', 'tickets'] as const,
  organizations: ['me', 'organizations'] as const,
  gifts: ['gifts'] as const,
};

export type CampaignFilters = {
  q?: string; city?: string; category?: string; skill?: string;
  format?: T.CampaignFormat; recruiting?: 'OPEN' | 'FULL';
  organizationId?: string; donation?: 'true' | 'any'; volunteer?: 'true'; featured?: 'true';
  sort?: 'newest' | 'starting';
};
/** Đánh dấu mọi dữ liệu khác là đã cũ; màn hình nào cần sẽ tự tải lại khi được mở hoặc quay về. */
const markOutdated = (cache: QueryClient, except: readonly (readonly unknown[])[]) =>
  cache.invalidateQueries({ refetchType: 'none', predicate: ({ queryKey }) => !except.some((key) => partialMatchKey(queryKey, key)) });

const PAGE_SIZE = 20;
const nextPage = ({ meta }: { meta: T.PageMeta }) => (meta.page * meta.limit < meta.total ? meta.page + 1 : undefined);

// ── Dữ liệu công khai ─────────────────────────────────────────────
export const useCampaigns = (filters: CampaignFilters, enabled = true) => useInfiniteQuery({
  queryKey: [...keys.campaigns, filters],
  queryFn: ({ pageParam, signal }) => requestPage<T.CampaignCard[], T.PageMeta>('/public/campaigns', { query: { ...filters, page: pageParam, limit: PAGE_SIZE }, signal }),
  initialPageParam: 1,
  getNextPageParam: nextPage,
  placeholderData: keepPreviousData,
  select: (data) => ({ items: data.pages.flatMap((page) => page.data), total: data.pages[0]?.meta.total ?? 0 }),
  enabled,
});
export const useCampaign = (id: string) => useQuery({ queryKey: keys.campaign(id), queryFn: ({ signal }) => request<T.CampaignDetail>(`/public/campaigns/${id}`, { signal }), enabled: !!id });
export const usePositions = (id: string) => useQuery({ queryKey: [...keys.campaign(id), 'positions'], queryFn: ({ signal }) => request<T.Position[]>(`/public/campaigns/${id}/positions`, { signal }), enabled: !!id });
export const useMilestones = (id: string) => useQuery({ queryKey: [...keys.campaign(id), 'milestones'], queryFn: ({ signal }) => request<T.Milestone[]>(`/public/campaigns/${id}/milestones`, { signal }), enabled: !!id });
export const usePosts = (id: string) => useQuery({ queryKey: [...keys.campaign(id), 'posts'], queryFn: ({ signal }) => request<T.Post[]>(`/public/campaigns/${id}/posts`, { query: { limit: 50 }, signal }), enabled: !!id });
export const useDonors = (id: string) => useInfiniteQuery({
  queryKey: [...keys.campaign(id), 'donors'],
  queryFn: ({ pageParam, signal }) => requestPage<T.Donor[], T.PageMeta>(`/public/campaigns/${id}/donors`, { query: { page: pageParam, limit: PAGE_SIZE }, signal }),
  initialPageParam: 1,
  getNextPageParam: nextPage,
  select: (data) => ({ items: data.pages.flatMap((page) => page.data), total: data.pages[0]?.meta.total ?? 0 }),
  enabled: !!id,
});
export const useDonationSummary = (id: string) => useQuery({ queryKey: [...keys.campaign(id), 'donation'], queryFn: ({ signal }) => requestRaw<T.DonationSummary>(`/campaigns/${id}/donations/summary`, { signal }), enabled: !!id });
export const useGifts = () => useQuery({ queryKey: keys.gifts, queryFn: ({ signal }) => request<T.Gift[]>('/gifts', { signal }) });
export const usePublicStats = () => useQuery({ queryKey: ['public', 'stats'], queryFn: ({ signal }) => request<T.PublicStats>('/public/stats', { signal }), staleTime: 5 * 60_000 });
export const usePublicOrganizations = () => useQuery({ queryKey: ['public', 'organizations'], queryFn: ({ signal }) => request<T.PublicOrganization[]>('/public/organizations', { signal }), staleTime: 5 * 60_000 });

// ── Dữ liệu của người đang đăng nhập ──────────────────────────────
function useMine<D>(key: readonly unknown[], path: string, options: { raw?: boolean; poll?: number } = {}) {
  const { signedIn } = useSession();
  return useQuery({
    queryKey: key,
    queryFn: ({ signal }) => (options.raw ? requestRaw<D>(path, { signal }) : request<D>(path, { signal })),
    enabled: signedIn,
    refetchInterval: options.poll,
  });
}
export const useProfile = () => useMine<T.Profile>(keys.profile, '/me/profile');
export const useStats = () => useMine<T.Stats>(keys.stats, '/me/stats');
export const useSettings = () => useMine<T.Settings>(keys.settings, '/me/settings');
export const useFavorites = () => useMine<T.CampaignCard[]>(keys.favorites, '/me/favorites');
export const useMyApplications = () => useMine<T.MyApplication[]>(keys.applications, '/applications/mine');
export const useMyDonations = () => useMine<T.MyDonation[]>(keys.donations, '/donations/mine', { raw: true });
/** Khoản quyên góp đang mở: hỏi lại ngân hàng mỗi 5 giây cho tới khi có kết quả. */
export function useDonation(id: string | undefined) {
  const { signedIn } = useSession();
  return useQuery({
    queryKey: [...keys.donations, id],
    queryFn: async ({ signal, client, queryKey }) => {
      const before = client.getQueryData<T.DonationPayment>(queryKey);
      const donation = await requestRaw<T.DonationPayment>(`/donations/${id}`, { signal });
      // Tiền vừa về: số tiền của chiến dịch, điểm Phước và thống kê đều đã đổi.
      if (before && before.receivedAmountVnd !== donation.receivedAmountVnd) {
        void client.invalidateQueries({ predicate: (query) => !partialMatchKey(query.queryKey, keys.donations) });
      }
      return donation;
    },
    enabled: signedIn && !!id,
    refetchInterval: ({ state }) => (state.data && !['PENDING_PAYMENT', 'PARTIALLY_PAID'].includes(state.data.donationStatus) ? false : 5000),
  });
}
export const usePoints = () => useMine<T.Points>(keys.points, '/me/points');
export const usePointHistory = () => useMine<T.PointEntry[]>([...keys.points, 'history'], '/me/points/history?limit=50');
export const useRedemptions = () => useMine<T.Redemption[]>(keys.redemptions, '/me/redemptions');
export const useMyAttendance = () => useMine<T.MyAttendance[]>(keys.attendance, '/me/attendance');
export const useMyAssignments = () => useMine<T.MyAssignment[]>(keys.assignments, '/tasks/mine');
export const useDeviceSessions = () => useMine<T.DeviceSession[]>(keys.sessions, '/auth/sessions');
export const useTickets = () => useMine<T.Ticket[]>(keys.tickets, '/support/tickets');
export const useMyOrganizations = () => useMine<T.MyOrganization[]>(keys.organizations, '/organizations/mine');

/** Vai trò hiển thị cho người dùng, dùng chung để các trang không ghi khác nhau. */
export function useRoleLabel() {
  const profile = useProfile();
  const organizations = useMyOrganizations();
  if (profile.data?.role === 'ADMIN') return 'Quản trị viên';
  return organizations.data?.length ? 'Ban tổ chức' : 'Tình nguyện viên';
}

export const useAssistantStatus = () => useMine<{ enabled: boolean }>(['me', 'assistant'], '/assistant/status');

export function useNotifications() {
  const { signedIn } = useSession();
  return useQuery({
    queryKey: keys.notifications,
    queryFn: async ({ signal, client }) => {
      const before = client.getQueryData<{ data: T.AppNotification[] }>(keys.notifications);
      const page = await requestPage<T.AppNotification[], T.PageMeta & { unread: number }>('/me/notifications', { query: { limit: 50 }, signal });
      // Có thông báo mới nghĩa là đơn, nhiệm vụ, điểm… của tôi vừa được người khác cập nhật.
      if (before && page.data[0] && page.data[0].id !== before.data[0]?.id) {
        void client.invalidateQueries({ queryKey: ['me'], predicate: (query) => !partialMatchKey(query.queryKey, keys.notifications) });
      }
      return page;
    },
    enabled: signedIn,
    refetchInterval: 60_000,
  });
}

/** Đơn đăng ký hiện hành của tôi cho một chiến dịch (đơn mới nhất). */
export const useMyApplication = (campaignId: string) => useMyApplications().data?.find((item) => item.campaignId === campaignId);

export function useFavorite(campaignId: string) {
  const cache = useQueryClient();
  const { data } = useFavorites();
  const saved = !!data?.some((item) => item.id === campaignId);
  const mutation = useMutation({
    mutationFn: (next: boolean) => request<unknown>(`/me/favorites/${campaignId}`, { method: next ? 'PUT' : 'DELETE' }),
    onSettled: () => cache.invalidateQueries({ queryKey: keys.favorites }),
  });
  // Hiện ngay lựa chọn mới trong lúc chờ máy chủ.
  return { saved: mutation.isPending ? mutation.variables : saved, toggle: () => mutation.mutate(!saved), error: mutation.error };
}

/** Thao tác ghi: làm mới ngay các phần đang xem, phần còn lại tải lại khi mở tới. */
export function useAction<V, R>(run: (input: V) => Promise<R>, refresh: readonly (readonly unknown[])[]) {
  const cache = useQueryClient();
  return useMutation({
    mutationFn: run,
    onSuccess: async () => {
      void markOutdated(cache, refresh);
      await Promise.all(refresh.map((queryKey) => cache.invalidateQueries({ queryKey })));
    },
  });
}
