import {
    boolean,
    index,
    pgTable,
    timestamp,
    uniqueIndex,
    uuid,
    varchar,
  } from 'drizzle-orm/pg-core';
  
  import {
    organizations,
  } from './organizations';
  
  /*
   * Tài khoản ngân hàng mà organization
   * đã liên kết thông qua provider.
   */
  export const organizationBankConnections =
    pgTable(
      'organization_bank_connections',
      {
        id:
          uuid('id')
            .primaryKey()
            .defaultRandom(),
  
        organizationId:
          uuid(
            'organization_id',
          )
            .notNull()
            .references(
              () => organizations.id,
              {
                onDelete: 'cascade',
              },
            ),
  
        /*
         * Hiện tại dùng SePay Bank Hub.
         * Giữ provider để sau này có thể
         * thêm provider khác mà không đổi schema.
         */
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
         * ID tài khoản do SePay trả về.
         */
        providerBankAccountXid:
          varchar(
            'provider_bank_account_xid',
            {
              length: 100,
            },
          )
            .notNull(),
  
        /*
         * Ví dụ:
         * MBBank, ACB, BIDV...
         */
        brandName:
          varchar(
            'brand_name',
            {
              length: 100,
            },
          )
            .notNull(),
  
        /*
         * BIN ngân hàng dùng khi tạo VietQR.
         */
        bankBin:
          varchar(
            'bank_bin',
            {
              length: 20,
            },
          )
            .notNull(),
  
        bankCode:
          varchar(
            'bank_code',
            {
              length: 50,
            },
          )
            .notNull(),
  
        accountType:
          varchar(
            'account_type',
            {
              length: 50,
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
  
        accountHolderName:
          varchar(
            'account_holder_name',
            {
              length: 255,
            },
          )
            .notNull(),
  
        /*
         * Một số ngân hàng có thể cần
         * tài khoản/VA riêng để tạo QR.
         */
        qrReady:
          boolean(
            'qr_ready',
          )
            .notNull()
            .default(
              false,
            ),
  
        qrAccountNumber:
          varchar(
            'qr_account_number',
            {
              length: 100,
            },
          ),
  
        qrAccountHolderName:
          varchar(
            'qr_account_holder_name',
            {
              length: 255,
            },
          ),
  
        /*
         * Ví dụ VietinBank có thể cần
         * prefix đặc biệt trong nội dung.
         */
        qrMemoPrefix:
          varchar(
            'qr_memo_prefix',
            {
              length: 100,
            },
          )
            .notNull()
            .default(
              '',
            ),
  
        /*
         * Nếu provider dùng Virtual Account.
         */
        providerVaXid:
          varchar(
            'provider_va_xid',
            {
              length: 100,
            },
          ),
  
        active:
          boolean(
            'active',
          )
            .notNull()
            .default(
              true,
            ),
  
        linkedAt:
          timestamp(
            'linked_at',
            {
              withTimezone: true,
            },
          )
            .notNull()
            .defaultNow(),
  
        lastSyncedAt:
          timestamp(
            'last_synced_at',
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
        /*
         * Một tài khoản Bank Hub
         * không được gắn hai lần trong NOI.
         */
        uniqueIndex(
          'organization_bank_connections_provider_account_unique',
        ).on(
          table.providerBankAccountXid,
        ),
  
        index(
          'organization_bank_connections_organization_idx',
        ).on(
          table.organizationId,
        ),
      ],
    );