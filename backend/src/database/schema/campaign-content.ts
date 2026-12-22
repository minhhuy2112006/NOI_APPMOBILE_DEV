import { sql } from 'drizzle-orm';
import {
  bigint,
  index,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core';

import { campaigns } from './campaigns';
import { users } from './users';

/** Lịch trình trong chiến dịch. */
export const campaignMilestones = pgTable(
  'campaign_milestones',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    campaignId: uuid('campaign_id')
      .notNull()
      .references(() => campaigns.id, { onDelete: 'cascade' }),
    title: varchar('title', { length: 180 }).notNull(),
    description: text('description'),
    locationName: varchar('location_name', { length: 255 }),
    startAt: timestamp('start_at', { withTimezone: true }).notNull(),
    endAt: timestamp('end_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index('campaign_milestones_campaign_idx').on(
      table.campaignId,
      table.startAt,
    ),
  ],
);

export const campaignPostTypeEnum = pgEnum('campaign_post_type', [
  'UPDATE',
  // Báo cáo sử dụng quỹ, bắt buộc có số tiền.
  'EXPENSE_REPORT',
]);

/** Bài cập nhật và báo cáo minh bạch công khai. */
export const campaignPosts = pgTable(
  'campaign_posts',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    campaignId: uuid('campaign_id')
      .notNull()
      .references(() => campaigns.id, { onDelete: 'cascade' }),
    authorUserId: uuid('author_user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    type: campaignPostTypeEnum('type').notNull().default('UPDATE'),
    title: varchar('title', { length: 180 }).notNull(),
    body: text('body').notNull().default(''),
    amountVnd: bigint('amount_vnd', { mode: 'number' }),
    imageUrls: text('image_urls')
      .array()
      .notNull()
      .default(sql`ARRAY[]::text[]`),
    receiptUrls: text('receipt_urls')
      .array()
      .notNull()
      .default(sql`ARRAY[]::text[]`),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index('campaign_posts_campaign_idx').on(table.campaignId, table.createdAt),
  ],
);
