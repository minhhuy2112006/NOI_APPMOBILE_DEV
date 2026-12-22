import {
  check,
  index,
  integer,
  pgEnum,
  pgTable,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';

import { users } from './users';

export const pointSourceEnum = pgEnum('point_source', [
  'PARTICIPATION',
  'TASK',
  'REDEMPTION',
  'REDEMPTION_REFUND',
  'ADJUSTMENT',
]);

/**
 * Sổ cái Điểm Phước: chỉ thêm dòng, không sửa hay xóa.
 * Số dư là tổng `delta`, điểm xét hạng là tổng điểm được thưởng.
 */
export const pointEntries = pgTable(
  'point_entries',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    delta: integer('delta').notNull(),
    source: pointSourceEnum('source').notNull(),
    sourceId: uuid('source_id').notNull(),
    description: varchar('description', { length: 255 }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    // Mỗi sự kiện chỉ được ghi điểm một lần.
    uniqueIndex('point_entries_source_unique').on(
      table.userId,
      table.source,
      table.sourceId,
    ),
    index('point_entries_user_idx').on(table.userId, table.createdAt),
    check('point_entries_delta_nonzero', sql`${table.delta} <> 0`),
  ],
);
