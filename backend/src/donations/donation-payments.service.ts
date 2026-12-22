import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { and, desc, eq, inArray, lt } from 'drizzle-orm';

import { DatabaseService } from '../database/database.service';
import {
  campaigns,
  donationBankTransactions,
  donations,
  organizationBankConnections,
} from '../database/schema';
import { NotificationsService } from '../notifications/notifications.service';
import { OrganizationAuthorizationService } from '../organizations/organization-authorization.service';
import { ORGANIZATION_PERMISSIONS } from '../organizations/organization-permissions';
import { extractDonationReferences, settleDonation } from './donation-matching';

type Transaction = Parameters<
  Parameters<DatabaseService['db']['transaction']>[0]
>[0];

type SettledDonation = typeof donations.$inferSelect;

/** Ghi nhận tiền thật từ giao dịch ngân hàng vào khoản quyên góp. */
@Injectable()
export class DonationPaymentsService {
  constructor(
    private readonly database: DatabaseService,
    private readonly authorization: OrganizationAuthorizationService,
    private readonly notifications: NotificationsService,
  ) {}

  /**
   * Lưu giao dịch ngân hàng và tự khớp theo mã NOI... trong nội dung.
   *
   * Toàn bộ chạy trong một transaction: SePay gửi lại cùng giao dịch
   * không bao giờ cộng tiền lần hai.
   */
  async recordBankTransaction(
    values: typeof donationBankTransactions.$inferInsert,
  ): Promise<void> {
    const settled = await this.database.db.transaction(async (tx) => {
      const [transaction] = await tx
        .insert(donationBankTransactions)
        .values(values)
        .onConflictDoNothing()
        .returning();

      if (
        !transaction ||
        transaction.matchStatus !== 'UNMATCHED' ||
        !transaction.bankConnectionId ||
        transaction.amountVnd <= 0
      ) {
        return null;
      }

      const references = extractDonationReferences(
        transaction.paymentCode,
        transaction.content,
      );

      if (references.length === 0) {
        return null;
      }

      // Có nhiều hơn một mã hợp lệ thì để người vận hành đối soát thủ công.
      const candidates = await tx
        .select({
          id: donations.id,
          bankConnectionId: donations.bankConnectionId,
        })
        .from(donations)
        .where(inArray(donations.reference, references));

      if (candidates.length !== 1) {
        return null;
      }

      const [candidate] = candidates;

      if (candidate.bankConnectionId !== transaction.bankConnectionId) {
        await tx
          .update(donationBankTransactions)
          .set({ matchStatus: 'ACCOUNT_MISMATCH', updatedAt: new Date() })
          .where(eq(donationBankTransactions.id, transaction.id));
        return null;
      }

      return this.settle(tx, transaction, candidate.id, 'MATCHED');
    });

    if (settled) {
      await this.notifyDonor(settled);
    }
  }

  async listUnmatched(userId: string, organizationId: string) {
    await this.authorization.requirePermission(
      userId,
      organizationId,
      ORGANIZATION_PERMISSIONS.UPDATE_ORGANIZATION,
    );

    // Lấy tài khoản của tổ chức qua các kết nối ngân hàng còn liên kết.
    const connections = await this.connectionIds(organizationId);

    if (connections.length === 0) {
      return [];
    }

    return this.database.db
      .select({
        id: donationBankTransactions.id,
        amountVnd: donationBankTransactions.amountVnd,
        content: donationBankTransactions.content,
        gateway: donationBankTransactions.gateway,
        referenceCode: donationBankTransactions.referenceCode,
        matchStatus: donationBankTransactions.matchStatus,
        transactionAt: donationBankTransactions.transactionAt,
      })
      .from(donationBankTransactions)
      .where(
        and(
          inArray(donationBankTransactions.bankConnectionId, connections),
          inArray(donationBankTransactions.matchStatus, [
            'UNMATCHED',
            'ACCOUNT_MISMATCH',
          ]),
        ),
      )
      .orderBy(desc(donationBankTransactions.transactionAt))
      .limit(200);
  }

  async matchManually(
    userId: string,
    organizationId: string,
    transactionId: string,
    donationReference: string,
  ) {
    await this.authorization.requirePermission(
      userId,
      organizationId,
      ORGANIZATION_PERMISSIONS.UPDATE_ORGANIZATION,
    );

    const connections = await this.connectionIds(organizationId);

    const settled = await this.database.db.transaction(async (tx) => {
      const [transaction] = await tx
        .select()
        .from(donationBankTransactions)
        .where(eq(donationBankTransactions.id, transactionId))
        .for('update');

      if (
        !transaction?.bankConnectionId ||
        !connections.includes(transaction.bankConnectionId)
      ) {
        throw new NotFoundException({
          code: 'BANK_TRANSACTION_NOT_FOUND',
          message: 'Không tìm thấy giao dịch ngân hàng.',
        });
      }

      if (
        transaction.donationId ||
        !['UNMATCHED', 'ACCOUNT_MISMATCH'].includes(transaction.matchStatus)
      ) {
        throw new ConflictException({
          code: 'BANK_TRANSACTION_ALREADY_MATCHED',
          message: 'Giao dịch này đã được đối soát.',
        });
      }

      const [donation] = await tx
        .select({ id: donations.id })
        .from(donations)
        .innerJoin(campaigns, eq(donations.campaignId, campaigns.id))
        .where(
          and(
            eq(donations.reference, donationReference.toUpperCase()),
            eq(campaigns.organizationId, organizationId),
          ),
        );

      if (!donation) {
        throw new NotFoundException({
          code: 'DONATION_NOT_FOUND',
          message: 'Không tìm thấy khoản quyên góp với mã này.',
        });
      }

      return this.settle(tx, transaction, donation.id, 'MANUALLY_MATCHED');
    });

    await this.notifyDonor(settled);

    return { donationId: settled.id, status: settled.status };
  }

  /** Đóng các mã QR quá hạn mà chưa nhận được đồng nào. */
  async expireDue(now = new Date()): Promise<number> {
    const expired = await this.database.db
      .update(donations)
      .set({ status: 'EXPIRED', updatedAt: now })
      .where(
        and(
          eq(donations.status, 'PENDING_PAYMENT'),
          lt(donations.expiresAt, now),
        ),
      )
      .returning({ id: donations.id });

    return expired.length;
  }

  private async connectionIds(organizationId: string): Promise<string[]> {
    const rows = await this.database.db
      .select({ id: organizationBankConnections.id })
      .from(organizationBankConnections)
      .where(eq(organizationBankConnections.organizationId, organizationId));

    return rows.map((row) => row.id);
  }

  private async settle(
    tx: Transaction,
    transaction: typeof donationBankTransactions.$inferSelect,
    donationId: string,
    matchStatus: 'MATCHED' | 'MANUALLY_MATCHED',
  ): Promise<SettledDonation> {
    // Khóa khoản quyên góp để hai giao dịch đến cùng lúc cộng dồn đúng.
    const [donation] = await tx
      .select()
      .from(donations)
      .where(eq(donations.id, donationId))
      .for('update');

    const now = new Date();
    const [updated] = await tx
      .update(donations)
      .set({
        ...settleDonation(donation, transaction),
        updatedAt: now,
      })
      .where(eq(donations.id, donationId))
      .returning();

    await tx
      .update(donationBankTransactions)
      .set({ donationId, matchStatus, matchedAt: now, updatedAt: now })
      .where(eq(donationBankTransactions.id, transaction.id));

    return updated;
  }

  private async notifyDonor(donation: SettledDonation): Promise<void> {
    const received = donation.receivedAmountVnd.toLocaleString('vi-VN');
    const partial = donation.status === 'PARTIALLY_PAID';

    await this.notifications.notify(donation.donorUserId, {
      type: 'DONATION',
      title: partial ? 'Đã nhận một phần đóng góp' : 'Đã nhận đóng góp của bạn',
      body: partial
        ? `NOI đã nhận ${received}đ trên tổng ${donation.amountVnd.toLocaleString('vi-VN')}đ cho mã ${donation.reference}.`
        : `Cảm ơn bạn! NOI đã nhận ${received}đ cho mã ${donation.reference}.`,
      data: { donationId: donation.id, campaignId: donation.campaignId },
    });
  }
}
