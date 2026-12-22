import { useQuery } from '@tanstack/react-query';
import { request, requestRaw } from '../../lib/api';
import type * as T from '../../lib/api/types';
import { useSession } from '../../lib/auth/session';

export type ManagedCampaign = Omit<T.CampaignDetail, 'organizationName' | 'organizationVerified' | 'registeredCount' | 'donation'> & { reviewNote: string | null; submittedAt: string | null };
export type Organization = T.MyOrganization;
export type Member = { userId: string; name: string; email: string; role: string; identityVerificationStatus: T.VerificationStatus; joinedAt: string };
export type Invitation = { id: string; organizationId: string; organizationName: string; role: string; status: string; expiresAt: string };
export type Transfer = { id: string; organizationId: string; organizationName: string; fromUserId: string; fromName: string; toUserId: string; toName: string; status: string; expiresAt: string };
export type ImportResult = { totalRows: number; readyCount: number; successCount: number; failedCount: number; results: { row: number; status: 'READY' | 'SUCCESS' | 'FAILED'; taskCode?: string; volunteerEmail?: string; message?: string }[] };
export type BankConnection = { id: string; brandName: string; accountNumber: string; accountHolderName: string; qrReady: boolean };
export type BankTransaction = { id: string; amountVnd: number; content: string | null; gateway: string | null; referenceCode: string | null; matchStatus: string; transactionAt: string };
export type ManagedPosition = { id: string; name: string; description: string | null; capacity: number; isActive?: boolean };
export type Application = {
  id: string; positionId: string; positionName: string; applicantUserId: string; applicantName: string; applicantEmail: string; applicantCity: string | null; contactPhone: string | null;
  skills: string[] | null; motivation: string | null; reviewNote: string | null; status: T.ApplicationStatus; confirmationExpiresAt: string | null; createdAt: string;
};
export type Task = { id: string; code: string; title: string; description: string | null; instructions: string | null; positionId: string | null; positionName: string | null; priority: string; dueAt: string | null; requiresEvidence: boolean; isActive: boolean };
export type Assignment = {
  id: string; campaignApplicationId: string; applicantName: string; status: T.AssignmentStatus; assignmentNote: string | null; submissionNote: string | null; reviewNote: string | null;
  scheduledStartAt: string | null; scheduledEndAt: string | null; workLocation: string | null; submittedAt: string | null;
};
export type Evidence = { id: string; originalFilename: string; createdAt: string };
export type AttendanceRow = {
  applicationId: string; applicantName: string; positionName: string; applicationStatus: T.ApplicationStatus; attendanceId: string | null;
  attendanceStatus: 'NOT_CHECKED_IN' | 'CHECKED_IN' | 'CHECKED_OUT' | 'ABSENT'; checkInAt: string | null; checkOutAt: string | null; checkInDistanceMeters: number | null; hasCheckInPhoto: boolean; hasCheckOutPhoto: boolean;
};
export type DonationSettings = {
  bankConnectionId: string; enabled: boolean; goalAmountVnd: number | null; minAmountVnd: number; maxAmountVnd: number; allowAnonymous: boolean; donationExpiresMinutes: number; opensAt: string | null; closesAt: string | null;
};
export type DonationRow = { donationId: string; donorName: string; amountVnd: number; receivedAmountVnd: number; reference: string; message: string | null; donationStatus: T.DonationStatus; paidAt: string | null; createdAt: string };

export const manageKey = (...parts: string[]) => ['manage', ...parts] as const;

/** Dữ liệu quản lý chỉ tải khi đã đăng nhập; `raw` dành cho endpoint không bọc { data }. */
export function useManaged<D>(key: readonly unknown[], path: string, options: { raw?: boolean; enabled?: boolean } = {}) {
  const { signedIn } = useSession();
  return useQuery({
    queryKey: key,
    queryFn: ({ signal }) => (options.raw ? requestRaw<D>(path, { signal }) : request<D>(path, { signal })),
    enabled: signedIn && options.enabled !== false,
  });
}
