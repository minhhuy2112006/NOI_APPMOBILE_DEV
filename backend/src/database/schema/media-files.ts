import {
  index,
  integer,
  pgEnum,
  pgTable,
  timestamp,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core';

import { users } from './users';

export const mediaVisibilityEnum = pgEnum('media_visibility', [
  'PUBLIC',
  // Ảnh điểm danh, giấy tờ: chỉ trả qua endpoint có kiểm tra quyền.
  'PRIVATE',
]);

export const mediaFiles = pgTable(
  'media_files',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    ownerUserId: uuid('owner_user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    visibility: mediaVisibilityEnum('visibility').notNull().default('PUBLIC'),
    storageKey: varchar('storage_key', { length: 500 }).notNull(),
    mimeType: varchar('mime_type', { length: 100 }).notNull(),
    sizeBytes: integer('size_bytes').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [index('media_files_owner_idx').on(table.ownerUserId)],
);
