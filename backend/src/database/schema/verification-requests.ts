import { sql } from 'drizzle-orm';
import {
  index,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core';

import { organizations } from './organizations';
import { users } from './users';

export const verificationTypeEnum = pgEnum('verification_type', [
  'IDENTITY',
  'ORGANIZATION',
]);

export const verificationRequestStatusEnum = pgEnum(
  'verification_request_status',
  ['PENDING', 'APPROVED', 'REJECTED'],
);

/**
 * Hồ sơ xác minh do NOI duyệt thủ công.
 * Không lưu số giấy tờ đầy đủ, chỉ 4 ký tự cuối để đối chiếu.
 */
export const verificationRequests = pgTable(
  'verification_requests',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    type: verificationTypeEnum('type').notNull(),
    requesterUserId: uuid('requester_user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    organizationId: uuid('organization_id').references(() => organizations.id, {
      onDelete: 'cascade',
    }),
    legalName: varchar('legal_name', { length: 180 }).notNull(),
    documentType: varchar('document_type', { length: 40 }).notNull(),
    documentLast4: varchar('document_last4', { length: 4 }).notNull(),
    note: text('note'),
    status: verificationRequestStatusEnum('status').notNull().default('PENDING'),
    reviewNote: text('review_note'),
    reviewedByUserId: uuid('reviewed_by_user_id').references(() => users.id, {
      onDelete: 'set null',
    }),
    reviewedAt: timestamp('reviewed_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index('verification_requests_status_idx').on(table.status, table.createdAt),
    uniqueIndex('verification_requests_identity_pending_unique')
      .on(table.requesterUserId)
      .where(sql`${table.type} = 'IDENTITY' AND ${table.status} = 'PENDING'`),
    uniqueIndex('verification_requests_organization_pending_unique')
      .on(table.organizationId)
      .where(
        sql`${table.type} = 'ORGANIZATION' AND ${table.status} = 'PENDING'`,
      ),
  ],
);
