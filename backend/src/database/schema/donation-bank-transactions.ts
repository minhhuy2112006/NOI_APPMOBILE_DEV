import { bigint } from 'drizzle-orm/pg-core';
import {
    index,
    jsonb,
    pgEnum,
    pgTable,
    text,
    timestamp,
    uniqueIndex,
    uuid,
    varchar,
  } from 'drizzle-orm/pg-core';
  
  import {
    donations,
  } from './donations';
  
  import {
    organizationBankConnections,
  } from './organization-bank-connections';
  
  export const donationBankTransactionMatchStatusEnum =
    pgEnum(
      'donation_bank_transaction_match_status',
      [
        'MATCHED',
        'MANUALLY_MATCHED',
        'UNMATCHED',
        'ACCOUNT_MISMATCH',
        'IGNORED_DEBIT',
      ],
    );
  
  export const donationBankTransactions =
    pgTable(
      'donation_bank_transactions',
      {
        id:
          uuid('id')
            .primaryKey()
            .defaultRandom(),
  
        provider:
          varchar(
            'provider',
            {
              length: 40,
            },
          )
            .notNull()
            .default(
              'SEPAY_BANK_HUB',
            ),
  
        /*
         * transaction_id của SePay.
         * Đây là khóa idempotency.
         */
        providerTransactionId:
          varchar(
            'provider_transaction_id',
            {
              length: 150,
            },
          )
            .notNull(),
  
        /*
         * Nếu account đã sync với NOI
         * thì liên kết về connection.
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
         * 8G chưa match donation.
         * 8H mới điền field này.
         */
        donationId:
          uuid(
            'donation_id',
          )
            .references(
              () => donations.id,
              {
                onDelete: 'set null',
              },
            ),
  
        gateway:
          varchar(
            'gateway',
            {
              length: 100,
            },
          )
            .notNull(),
  
        bankAccountXid:
          varchar(
            'bank_account_xid',
            {
              length: 100,
            },
          )
            .notNull(),
  
        accountNumber:
          varchar(
            'account_number',
            {
              length: 100,
            },
          )
            .notNull(),
  
        virtualAccount:
          varchar(
            'virtual_account',
            {
              length: 100,
            },
          ),
  
        paymentCode:
          varchar(
            'payment_code',
            {
              length: 150,
            },
          ),
  
        content:
          text('content')
            .notNull(),
  
        transferType:
          varchar(
            'transfer_type',
            {
              length: 20,
            },
          )
            .notNull(),
  
        amountVnd:
          bigint('amount_vnd', { mode: 'number' })
            .notNull(),
  
        referenceCode:
          varchar(
            'reference_code',
            {
              length: 255,
            },
          ),
  
        accumulatedVnd:
          bigint('accumulated_vnd', { mode: 'number' })
            .notNull()
            .default(0),
  
        transactionAt:
          timestamp(
            'transaction_at',
            {
              withTimezone: true,
            },
          )
            .notNull(),
  
        matchStatus:
          donationBankTransactionMatchStatusEnum(
            'match_status',
          )
            .notNull()
            .default(
              'UNMATCHED',
            ),
  
        /*
         * Lưu payload nguyên gốc để
         * audit và đối soát sau này.
         */
        rawPayload:
          jsonb(
            'raw_payload',
          )
            .notNull(),
  
        matchedAt:
          timestamp(
            'matched_at',
            {
              withTimezone: true,
            },
          ),
  
        receivedAt:
          timestamp(
            'received_at',
            {
              withTimezone: true,
            },
          )
            .notNull()
            .defaultNow(),
  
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
          'donation_bank_transactions_provider_transaction_unique',
        ).on(
          table.provider,
          table.providerTransactionId,
        ),
  
        index(
          'donation_bank_transactions_bank_account_idx',
        ).on(
          table.bankAccountXid,
        ),
  
        index(
          'donation_bank_transactions_match_status_idx',
        ).on(
          table.matchStatus,
        ),
  
        index(
          'donation_bank_transactions_donation_idx',
        ).on(
          table.donationId,
        ),
      ],
    );