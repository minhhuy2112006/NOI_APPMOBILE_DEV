import { sql } from 'drizzle-orm';
import {
  boolean,
  check,
  index,
  integer,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core';

import { users } from './users';

export const gifts = pgTable(
  'gifts',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    title: varchar('title', { length: 180 }).notNull(),
    description: text('description').notNull().default(''),
    points: integer('points').notNull(),
    // NULL: không giới hạn số lượng.
    stock: integer('stock'),
    isPartner: boolean('is_partner').notNull().default(false),
    imageUrl: text('image_url'),
    // Khóa ảnh có sẵn trong ứng dụng: tote, bottle, pin, notebook.
    imageKey: varchar('image_key', { length: 40 }),
    active: boolean('active').notNull().default(true),
    sortOrder: integer('sort_order').notNull().default(0),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    check('gifts_points_positive', sql`${table.points} > 0`),
    check('gifts_stock_valid', sql`${table.stock} IS NULL OR ${table.stock} >= 0`),
  ],
);

export const giftRedemptionStatusEnum = pgEnum('gift_redemption_status', [
  'REQUESTED',
  'PREPARING',
  'SHIPPED',
  'DELIVERED',
  'CANCELLED',
]);

export const giftRedemptions = pgTable(
  'gift_redemptions',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    code: varchar('code', { length: 20 }).notNull().unique(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    giftId: uuid('gift_id')
      .notNull()
      .references(() => gifts.id, { onDelete: 'restrict' }),
    giftTitle: varchar('gift_title', { length: 180 }).notNull(),
    points: integer('points').notNull(),
    recipientName: varchar('recipient_name', { length: 120 }).notNull(),
    recipientPhone: varchar('recipient_phone', { length: 32 }).notNull(),
    recipientAddress: varchar('recipient_address', { length: 500 }).notNull(),
    status: giftRedemptionStatusEnum('status').notNull().default('REQUESTED'),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index('gift_redemptions_user_idx').on(table.userId, table.createdAt),
    index('gift_redemptions_status_idx').on(table.status),
  ],
);
