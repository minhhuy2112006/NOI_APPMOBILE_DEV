import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { and, count, desc, eq, inArray, isNull } from 'drizzle-orm';

import type { PaginationDto } from '../common/pagination.dto';
import { DatabaseService } from '../database/database.service';
import {
  notifications,
  notificationTypeEnum,
  userSettings,
} from '../database/schema';

export type NotificationType = (typeof notificationTypeEnum.enumValues)[number];

export type NotificationInput = {
  type: NotificationType;
  title: string;
  body: string;
  data?: Record<string, string>;
};

const SETTING_BY_TYPE = {
  CAMPAIGN: userSettings.campaignNotificationEnabled,
  ATTENDANCE: userSettings.attendanceNotificationEnabled,
  DONATION: userSettings.donationNotificationEnabled,
} as const;

@Injectable()
export class NotificationsService {
  private readonly logger = new Logger(NotificationsService.name);

  constructor(private readonly database: DatabaseService) {}

  /**
   * Gửi thông báo trong ứng dụng, tôn trọng cài đặt của người nhận.
   * Lỗi gửi không được làm hỏng nghiệp vụ chính nên chỉ ghi log.
   */
  async notify(
    userIds: string | string[],
    input: NotificationInput,
  ): Promise<void> {
    const ids = [...new Set(Array.isArray(userIds) ? userIds : [userIds])];

    if (ids.length === 0) {
      return;
    }

    try {
      const conditions = [
        inArray(userSettings.userId, ids),
        eq(userSettings.notificationEnabled, true),
      ];

      if (input.type !== 'SYSTEM') {
        conditions.push(eq(SETTING_BY_TYPE[input.type], true));
      }

      // Thông báo hệ thống (bảo mật, xác minh) luôn được gửi.
      const recipients =
        input.type === 'SYSTEM'
          ? ids
          : (
              await this.database.db
                .select({ userId: userSettings.userId })
                .from(userSettings)
                .where(and(...conditions))
            ).map((row) => row.userId);

      if (recipients.length > 0) {
        await this.database.db.insert(notifications).values(
          recipients.map((userId) => ({
            userId,
            type: input.type,
            title: input.title.slice(0, 180),
            body: input.body.slice(0, 1000),
            data: input.data ?? {},
          })),
        );
      }
    } catch (error) {
      this.logger.error({ err: error, type: input.type }, 'Notify failed');
    }
  }

  async list(userId: string, page: PaginationDto) {
    const mine = eq(notifications.userId, userId);
    const [items, [total], [unread]] = await Promise.all([
      this.database.db
        .select({
          id: notifications.id,
          type: notifications.type,
          title: notifications.title,
          body: notifications.body,
          data: notifications.data,
          readAt: notifications.readAt,
          createdAt: notifications.createdAt,
        })
        .from(notifications)
        .where(mine)
        .orderBy(desc(notifications.createdAt))
        .limit(page.limit)
        .offset(page.offset),
      this.database.db
        .select({ value: count() })
        .from(notifications)
        .where(mine),
      this.database.db
        .select({ value: count() })
        .from(notifications)
        .where(and(mine, isNull(notifications.readAt))),
    ]);

    return {
      data: items,
      meta: {
        page: page.page,
        limit: page.limit,
        total: total?.value ?? 0,
        unread: unread?.value ?? 0,
      },
    };
  }

  async markRead(userId: string, notificationId: string): Promise<void> {
    const [found] = await this.database.db
      .update(notifications)
      .set({ readAt: new Date() })
      .where(
        and(
          eq(notifications.id, notificationId),
          eq(notifications.userId, userId),
        ),
      )
      .returning({ id: notifications.id });

    if (!found) {
      throw new NotFoundException({
        code: 'NOTIFICATION_NOT_FOUND',
        message: 'Không tìm thấy thông báo.',
      });
    }
  }

  async markAllRead(userId: string): Promise<void> {
    await this.database.db
      .update(notifications)
      .set({ readAt: new Date() })
      .where(
        and(eq(notifications.userId, userId), isNull(notifications.readAt)),
      );
  }
}
