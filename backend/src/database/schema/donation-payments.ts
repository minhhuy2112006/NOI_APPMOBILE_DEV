import {
    index,
    integer,
    jsonb,
    pgEnum,
    pgTable,
    timestamp,
    uniqueIndex,
    uuid,
    varchar,
  } from 'drizzle-orm/pg-core';
  
  import {
    donations,
  } from './donations';
  
  export const donationPaymentProviderEnum =
    pgEnum(
      'donation_payment_provider',
      [
        'VNPAY',
      ],
    );
  
  export const donationPaymentStatusEnum =
    pgEnum(
      'donation_payment_status',
      [
        'PENDING',
        'SUCCESS',
        'FAILED',
        'CANCELLED',
        'REFUNDED',
      ],
    );
  
  export const donationPayments =
    pgTable(
      'donation_payments',
      {
        id:
          uuid('id')
            .primaryKey()
            .defaultRandom(),
  
        donationId:
          uuid('donation_id')
            .notNull()
            .references(
              () => donations.id,
              {
                onDelete:
                  'restrict',
              },
            ),
  
        provider:
          donationPaymentProviderEnum(
            'provider',
          )
            .notNull()
            .default(
              'VNPAY',
            ),
  
        status:
          donationPaymentStatusEnum(
            'status',
          )
            .notNull()
            .default(
              'PENDING',
            ),
  
        providerTxnRef:
          varchar(
            'provider_txn_ref',
            {
              length: 100,
            },
          ).notNull(),
  
        amountVnd:
          integer(
            'amount_vnd',
          ).notNull(),
  
        ipAddress:
          varchar(
            'ip_address',
            {
              length: 64,
            },
          ),
  
        providerTransactionNo:
          varchar(
            'provider_transaction_no',
            {
              length: 100,
            },
          ),
  
        bankCode:
          varchar(
            'bank_code',
            {
              length: 50,
            },
          ),
  
        responseCode:
          varchar(
            'response_code',
            {
              length: 20,
            },
          ),
  
        transactionStatus:
          varchar(
            'transaction_status',
            {
              length: 20,
            },
          ),
  
        paidAt:
          timestamp(
            'paid_at',
            {
              withTimezone: true,
            },
          ),
  
        rawResponse:
          jsonb(
            'raw_response',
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
          'donation_payments_donation_unique',
        ).on(
          table.donationId,
        ),
  
        uniqueIndex(
          'donation_payments_txn_ref_unique',
        ).on(
          table.providerTxnRef,
        ),
  
        index(
          'donation_payments_status_idx',
        ).on(
          table.status,
        ),
      ],
    );