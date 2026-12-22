import { Injectable } from '@nestjs/common';
import { count, desc, eq, sql } from 'drizzle-orm';

import type { PaginationDto } from '../common/pagination.dto';
import { DatabaseService } from '../database/database.service';
import { pointEntries } from '../database/schema';
import { levelFor, POINT_LEVELS, POINT_RULES } from './point-rules';

@Injectable()
export class PointsService {
  constructor(private readonly database: DatabaseService) {}

  async getWallet(userId: string) {
    const [row] = await this.database.db
      .select({
        balance: sql<number>`coalesce(sum(${pointEntries.delta}), 0)::int`,
        earned: sql<number>`coalesce(sum(${pointEntries.delta}) filter (
          where ${pointEntries.source} in ('PARTICIPATION', 'TASK', 'ADJUSTMENT')
        ), 0)::int`,
      })
      .from(pointEntries)
      .where(eq(pointEntries.userId, userId));

    const balance = row?.balance ?? 0;
    const earned = Math.max(row?.earned ?? 0, 0);

    return {
      balance,
      earned,
      level: levelFor(earned),
      levels: POINT_LEVELS,
      rules: POINT_RULES,
    };
  }

  async getHistory(userId: string, page: PaginationDto) {
    const mine = eq(pointEntries.userId, userId);
    const [items, [total]] = await Promise.all([
      this.database.db
        .select({
          id: pointEntries.id,
          delta: pointEntries.delta,
          source: pointEntries.source,
          description: pointEntries.description,
          createdAt: pointEntries.createdAt,
        })
        .from(pointEntries)
        .where(mine)
        .orderBy(desc(pointEntries.createdAt), desc(pointEntries.id))
        .limit(page.limit)
        .offset(page.offset),
      this.database.db.select({ value: count() }).from(pointEntries).where(mine),
    ]);

    return {
      data: items,
      meta: { page: page.page, limit: page.limit, total: total?.value ?? 0 },
    };
  }

  /**
   * Ghi điểm còn thiếu cho hoạt động và công việc đã hoàn thành.
   *
   * Tính lại từ dữ liệu nghiệp vụ và chống trùng bằng unique index, nên có thể
   * gọi ngay sau khi hoàn thành lẫn định kỳ mà không cộng điểm hai lần.
   */
  async awardPending(userId?: string): Promise<number> {
    const scope = userId
      ? sql`and application.applicant_user_id = ${userId}`
      : sql``;

    const participation = await this.database.db.execute(sql`
      insert into point_entries (user_id, delta, source, source_id, description)
      select
        application.applicant_user_id,
        ${POINT_RULES.participationBase}::int + ${POINT_RULES.perServiceHour}::int * least(
          ${POINT_RULES.maxServiceHours}::int,
          greatest(0, coalesce(floor(extract(
            epoch from attendance.check_out_at - attendance.check_in_at
          ) / 3600), 0))::int
        ),
        'PARTICIPATION',
        application.id,
        left('Hoàn thành chiến dịch: ' || campaign.title, 255)
      from campaign_applications application
      join campaigns campaign on campaign.id = application.campaign_id
      left join campaign_attendances attendance
        on attendance.campaign_application_id = application.id
      where application.status = 'PARTICIPATION_COMPLETED' ${scope}
      on conflict do nothing
    `);

    const tasks = await this.database.db.execute(sql`
      insert into point_entries (user_id, delta, source, source_id, description)
      select
        application.applicant_user_id,
        ${POINT_RULES.completedTask}::int,
        'TASK',
        assignment.id,
        left('Hoàn thành công việc: ' || task.title, 255)
      from task_assignments assignment
      join campaign_applications application
        on application.id = assignment.campaign_application_id
      join campaign_tasks task on task.id = assignment.task_id
      where assignment.status = 'COMPLETED' ${scope}
      on conflict do nothing
    `);

    return (participation.rowCount ?? 0) + (tasks.rowCount ?? 0);
  }
}
