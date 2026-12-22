import type { donations } from '../database/schema';

type Donation = Pick<
  typeof donations.$inferSelect,
  | 'amountVnd'
  | 'receivedAmountVnd'
  | 'expiresAt'
  | 'hasLatePayment'
  | 'paidAt'
  | 'status'
>;

/**
 * Tìm mã `NOI` + 12 ký tự hex trong nội dung chuyển khoản.
 * Ngân hàng có thể đổi chữ hoa/thường hoặc chèn khoảng trắng, dấu gạch.
 */
export function extractDonationReferences(
  ...sources: (string | null | undefined)[]
): string[] {
  const found = new Set<string>();

  for (const source of sources) {
    const compact = (source ?? '').replace(/[\s\-_.]/g, '').toUpperCase();

    for (const match of compact.matchAll(/NOI[0-9A-F]{12}/g)) {
      found.add(match[0]);
    }
  }

  return [...found];
}

/** Trạng thái mới của khoản quyên góp sau khi nhận thêm một giao dịch. */
export function settleDonation(
  donation: Donation,
  transaction: { amountVnd: number; transactionAt: Date },
) {
  const receivedAmountVnd = donation.receivedAmountVnd + transaction.amountVnd;
  const status =
    receivedAmountVnd < donation.amountVnd
      ? ('PARTIALLY_PAID' as const)
      : receivedAmountVnd === donation.amountVnd
        ? ('SUCCESS' as const)
        : ('OVERPAID' as const);
  const late =
    donation.status === 'EXPIRED' ||
    (donation.expiresAt !== null &&
      transaction.transactionAt.getTime() > donation.expiresAt.getTime());

  return {
    receivedAmountVnd,
    status,
    hasLatePayment: donation.hasLatePayment || late,
    lastPaymentAt: transaction.transactionAt,
    paidAt:
      status === 'PARTIALLY_PAID'
        ? donation.paidAt
        : (donation.paidAt ?? transaction.transactionAt),
  };
}
