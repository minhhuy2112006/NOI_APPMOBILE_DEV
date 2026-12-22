import { bigint } from 'drizzle-orm/pg-core';
import {
  boolean,
  integer,
  pgTable,
  timestamp,
  uuid,
} from 'drizzle-orm/pg-core';

import {
  campaigns,
} from './campaigns';

import {
  organizationBankConnections,
} from './organization-bank-connections';

export const campaignDonationSettings =
  pgTable(
    'campaign_donation_settings',
    {
      /*
       * Mỗi campaign chỉ có
       * một cấu hình donation.
       */
      campaignId:
        uuid('campaign_id')
          .primaryKey()
          .references(
            () => campaigns.id,
            {
              onDelete: 'cascade',
            },
          ),

      /*
       * Tài khoản ngân hàng mà
       * campaign này sẽ nhận tiền.
       *
       * Nullable để migration an toàn
       * với dữ liệu VNPAY cũ.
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

      enabled:
        boolean('enabled')
          .notNull()
          .default(false),

      goalAmountVnd:
        bigint('goal_amount_vnd', { mode: 'number' }),

      minAmountVnd:
        integer(
          'min_amount_vnd',
        )
          .notNull()
          .default(10000),

      maxAmountVnd:
        integer(
          'max_amount_vnd',
        )
          .notNull()
          .default(100000000),

      allowAnonymous:
        boolean(
          'allow_anonymous',
        )
          .notNull()
          .default(true),

      /*
       * Một donation/reference
       * có hiệu lực bao nhiêu phút.
       */
      donationExpiresMinutes:
        integer(
          'donation_expires_minutes',
        )
          .notNull()
          .default(30),

      opensAt:
        timestamp(
          'opens_at',
          {
            withTimezone: true,
          },
        ),

      closesAt:
        timestamp(
          'closes_at',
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
  );