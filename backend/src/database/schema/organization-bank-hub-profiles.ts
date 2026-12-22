import {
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
   * Mỗi organization trong NOI
   * tương ứng một company trên SePay Bank Hub.
   */
  export const organizationBankHubProfiles =
    pgTable(
      'organization_bank_hub_profiles',
      {
        organizationId:
          uuid('organization_id')
            .primaryKey()
            .references(
              () => organizations.id,
              {
                onDelete: 'cascade',
              },
            ),
  
        /*
         * ID company do SePay Bank Hub cấp.
         */
        companyXid:
          varchar(
            'company_xid',
            {
              length: 100,
            },
          )
            .notNull(),
  
        status:
          varchar(
            'status',
            {
              length: 30,
            },
          )
            .notNull()
            .default(
              'ACTIVE',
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
          'organization_bank_hub_profiles_company_xid_unique',
        ).on(
          table.companyXid,
        ),
      ],
    );