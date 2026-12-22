import {
  boolean,
  index,
  integer,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core';

import {
  campaigns,
} from './campaigns';

import {
  organizationBankConnections,
} from './organization-bank-connections';

import {
  users,
} from './users';

/*
 * Giữ trạng thái VNPAY cũ
 * trong lúc chuyển đổi sang Bank QR.
 */
export const donationStatusEnum =
  pgEnum(
    'donation_status',
    [
      'PENDING',
      'SUCCESS',
      'FAILED',
      'CANCELLED',

      /*
       * Trạng thái Bank QR mới.
       */
      'PENDING_PAYMENT',
      'PARTIALLY_PAID',
      'OVERPAID',
      'EXPIRED',
    ],
  );

export const donations =
  pgTable(
    'donations',
    {
      id:
        uuid('id')
          .primaryKey()
          .defaultRandom(),

      campaignId:
        uuid('campaign_id')
          .notNull()
          .references(
            () => campaigns.id,
            {
              onDelete: 'cascade',
            },
          ),

      donorUserId:
        uuid('donor_user_id')
          .notNull()
          .references(
            () => users.id,
            {
              onDelete: 'restrict',
            },
          ),

      /*
       * Nullable vì donation VNPAY cũ
       * chưa có bank connection.
       */
      bankConnectionId:
        uuid(
          'bank_connection_id',
        )
          .references(
            () =>
              organizationBankConnections.id,
            {
              onDelete: 'restrict',
            },
          ),

      /*
       * Mã dùng để đối soát chuyển khoản.
       *
       * Ví dụ:
       * NOI7A91F02B6C3D
       *
       * Donation cũ được phép null.
       */
      reference:
        varchar(
          'reference',
          {
            length: 40,
          },
        ),

      amountVnd:
        integer('amount_vnd')
          .notNull(),

      /*
       * Tổng tiền thực tế đã nhận.
       * Webhook ở bước sau sẽ cộng vào đây.
       */
      receivedAmountVnd:
        integer(
          'received_amount_vnd',
        )
          .notNull()
          .default(0),

      anonymous:
        boolean('anonymous')
          .notNull()
          .default(false),

      message:
        text('message'),

      status:
        donationStatusEnum(
          'status',
        )
          .notNull()
          .default(
            'PENDING',
          ),

      /*
       * Snapshot tài khoản nhận.
       *
       * Sau này organization đổi STK
       * thì donation cũ vẫn biết tiền
       * ban đầu phải chuyển vào đâu.
       */
      providerBankAccountXid:
        varchar(
          'provider_bank_account_xid',
          {
            length: 100,
          },
        ),

      recipientBankBin:
        varchar(
          'recipient_bank_bin',
          {
            length: 20,
          },
        ),

      recipientBankCode:
        varchar(
          'recipient_bank_code',
          {
            length: 50,
          },
        ),

      recipientBrandName:
        varchar(
          'recipient_brand_name',
          {
            length: 100,
          },
        ),

      recipientAccountNumber:
        varchar(
          'recipient_account_number',
          {
            length: 100,
          },
        ),

      recipientAccountHolderName:
        varchar(
          'recipient_account_holder_name',
          {
            length: 255,
          },
        ),

      transferDescription:
        varchar(
          'transfer_description',
          {
            length: 255,
          },
        ),

      qrUrl:
        text('qr_url'),

      expiresAt:
        timestamp(
          'expires_at',
          {
            withTimezone: true,
          },
        ),

      /*
       * Sau này webhook nhận tiền
       * sau expiresAt thì vẫn ghi nhận,
       * nhưng đánh dấu late payment.
       */
      hasLatePayment:
        boolean(
          'has_late_payment',
        )
          .notNull()
          .default(false),

      lastPaymentAt:
        timestamp(
          'last_payment_at',
          {
            withTimezone: true,
          },
        ),

      paidAt:
        timestamp(
          'paid_at',
          {
            withTimezone: true,
          },
        ),

      createdAt:
        timestamp(
          'created_at',
          {
            withTimezone: true,
          },
        )
          .notNull()
          .defaultNow(),

      updatedAt:
        timestamp(
          'updated_at',
          {
            withTimezone: true,
          },
        )
          .notNull()
          .defaultNow(),
    },
    (
      table,
    ) => [
      uniqueIndex(
        'donations_reference_unique',
      ).on(
        table.reference,
      ),

      index(
        'donations_campaign_idx',
      ).on(
        table.campaignId,
      ),

      index(
        'donations_donor_idx',
      ).on(
        table.donorUserId,
      ),
    ],
  );