import { randomBytes } from 'node:crypto';

import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { and, asc, count, desc, eq, gt, isNull, or, sql } from 'drizzle-orm';

import type { PaginationDto } from '../common/pagination.dto';
import { DatabaseService } from '../database/database.service';
import {
  giftRedemptions,
  gifts,
  pointEntries,
  users,
} from '../database/schema';
import { NotificationsService } from '../notifications/notifications.service';
import type {
  RedeemGiftDto,
  SaveGiftDto,
  UpdateRedemptionDto,
} from './rewards.dto';

type RedemptionStatus = (typeof giftRedemptions.$inferSelect)['status'];

const NEXT_STATUSES: Record<RedemptionStatus, RedemptionStatus[]> = {
  REQUESTED: ['PREPARING', 'CANCELLED'],
  PREPARING: ['SHIPPED', 'CANCELLED'],
  SHIPPED: ['DELIVERED'],
  DELIVERED: [],
  CANCELLED: [],
};

const STATUS_MESSAGES: Record<RedemptionStatus, string> = {
  REQUESTED: 'đã được ghi nhận',
  PREPARING: 'đang được chuẩn bị',
  SHIPPED: 'đang trên đường giao tới bạn',
  DELIVERED: 'đã giao thành công',
  CANCELLED: 'đã hủy, điểm đã được hoàn lại',
};

@Injectable()
export class GiftsService {
  constructor(
    private readonly database: DatabaseService,
    private readonly notifications: NotificationsService,
  ) {}

  listActive() {
    return this.database.db
      .select()
      .from(gifts)
      .where(eq(gifts.active, true))
      .orderBy(asc(gifts.sortOrder), asc(gifts.points));
  }

  listAll() {
    return this.database.db.select().from(gifts).orderBy(asc(gifts.sortOrder));
  }

  async redeem(userId: string, giftId: string, dto: RedeemGiftDto) {
    const redemption = await this.database.db.transaction(async (tx) => {
      // Khóa dòng người dùng: các lần đổi quà của một người chạy tuần tự.
      const [user] = await tx
        .select({ id: users.id })
        .from(users)
        .where(eq(users.id, userId))
        .for('update');

      if (!user) {
        throw new NotFoundException({
          code: 'USER_NOT_FOUND',
          message: 'Không tìm thấy người dùng.',
        });
      }

      const [existing] = await tx
        .select()
        .from(giftRedemptions)
        .where(eq(giftRedemptions.id, dto.requestId));

      if (existing) {
        if (existing.userId !== userId || existing.giftId !== giftId) {
          throw new ConflictException({
            code: 'REDEMPTION_REQUEST_CONFLICT',
            message: 'Mã yêu cầu đổi quà không hợp lệ.',
          });
        }
        return existing;
      }

      const [gift] = await tx
        .update(gifts)
        .set({ stock: sql`${gifts.stock} - 1`, updatedAt: new Date() })
        .where(
          and(
            eq(gifts.id, giftId),
            eq(gifts.active, true),
            or(isNull(gifts.stock), gt(gifts.stock, 0)),
          ),
        )
        .returning();

      if (!gift) {
        throw new ConflictException({
          code: 'GIFT_UNAVAILABLE',
          message: 'Quà đã hết hoặc không còn được đổi.',
        });
      }

      const [wallet] = await tx
        .select({
          balance: sql<number>`coalesce(sum(${pointEntries.delta}), 0)::int`,
        })
        .from(pointEntries)
        .where(eq(pointEntries.userId, userId));

      if ((wallet?.balance ?? 0) < gift.points) {
        // Ném lỗi trong transaction nên số lượng quà cũng được hoàn lại.
        throw new ConflictException({
          code: 'INSUFFICIENT_POINTS',
          message: 'Bạn chưa đủ Điểm Phước để đổi quà này.',
        });
      }

      const [created] = await tx
        .insert(giftRedemptions)
        .values({
          id: dto.requestId,
          code: `Q${randomBytes(5).toString('hex').toUpperCase()}`,
          userId,
          giftId,
          giftTitle: gift.title,
          points: gift.points,
          recipientName: dto.recipientName,
          recipientPhone: dto.recipientPhone,
          recipientAddress: dto.recipientAddress,
        })
        .returning();

      await tx.insert(pointEntries).values({
        userId,
        delta: -gift.points,
        source: 'REDEMPTION',
        sourceId: created.id,
        description: `Đổi quà: ${gift.title}`,
      });

      return created;
    });

    return redemption;
  }

  listMine(userId: string) {
    return this.database.db
      .select()
      .from(giftRedemptions)
      .where(eq(giftRedemptions.userId, userId))
      .orderBy(desc(giftRedemptions.createdAt))
      .limit(100);
  }

  async listRedemptions(page: PaginationDto) {
    const [data, [total]] = await Promise.all([
      this.database.db
        .select({ redemption: giftRedemptions, userEmail: users.email })
        .from(giftRedemptions)
        .innerJoin(users, eq(giftRedemptions.userId, users.id))
        .orderBy(desc(giftRedemptions.createdAt))
        .limit(page.limit)
        .offset(page.offset),
      this.database.db.select({ value: count() }).from(giftRedemptions),
    ]);

    return {
      data: data.map(({ redemption, userEmail }) => ({
        ...redemption,
        userEmail,
      })),
      meta: { page: page.page, limit: page.limit, total: total?.value ?? 0 },
    };
  }

  async updateRedemption(redemptionId: string, dto: UpdateRedemptionDto) {
    const updated = await this.database.db.transaction(async (tx) => {
      const [current] = await tx
        .select()
        .from(giftRedemptions)
        .where(eq(giftRedemptions.id, redemptionId))
        .for('update');

      if (!current) {
        throw new NotFoundException({
          code: 'REDEMPTION_NOT_FOUND',
          message: 'Không tìm thấy yêu cầu đổi quà.',
        });
      }

      if (!NEXT_STATUSES[current.status].includes(dto.status)) {
        throw new ConflictException({
          code: 'REDEMPTION_TRANSITION_INVALID',
          message: 'Không thể chuyển yêu cầu sang trạng thái này.',
        });
      }

      if (dto.status === 'CANCELLED') {
        await tx
          .update(gifts)
          .set({ stock: sql`${gifts.stock} + 1` })
          .where(eq(gifts.id, current.giftId));
        await tx.insert(pointEntries).values({
          userId: current.userId,
          delta: current.points,
          source: 'REDEMPTION_REFUND',
          sourceId: current.id,
          description: `Hoàn điểm: ${current.giftTitle}`,
        });
      }

      const [row] = await tx
        .update(giftRedemptions)
        .set({ status: dto.status, updatedAt: new Date() })
        .where(eq(giftRedemptions.id, redemptionId))
        .returning();

      return row;
    });

    await this.notifications.notify(updated.userId, {
      type: 'SYSTEM',
      title: 'Cập nhật đổi quà',
      body: `Quà "${updated.giftTitle}" ${STATUS_MESSAGES[updated.status]}.`,
      data: { redemptionId: updated.id },
    });

    return updated;
  }

  async create(dto: SaveGiftDto) {
    const [gift] = await this.database.db.insert(gifts).values(dto).returning();
    return gift;
  }

  async update(giftId: string, dto: SaveGiftDto) {
    const [gift] = await this.database.db
      .update(gifts)
      .set({ ...dto, stock: dto.stock ?? null, updatedAt: new Date() })
      .where(eq(gifts.id, giftId))
      .returning();

    if (!gift) {
      throw new NotFoundException({
        code: 'GIFT_NOT_FOUND',
        message: 'Không tìm thấy quà.',
      });
    }

    return gift;
  }
}
