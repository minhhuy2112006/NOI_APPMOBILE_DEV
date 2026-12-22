import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { lt, or, sql } from 'drizzle-orm';

import { ApplicationsService } from '../applications/applications.service';
import { DatabaseService } from '../database/database.service';
import { authSessions, passwordResetCodes } from '../database/schema';
import { DonationPaymentsService } from '../donations/donation-payments.service';
import { PointsService } from '../rewards/points.service';

const SESSION_RETENTION_MS = 30 * 86_400_000;

/**
 * Việc định kỳ. Mọi thao tác đều an toàn khi chạy lặp lại
 * hoặc khi nhiều máy chủ cùng chạy một lúc.
 */
@Injectable()
export class MaintenanceService {
  private readonly logger = new Logger(MaintenanceService.name);

  constructor(
    private readonly database: DatabaseService,
    private readonly applications: ApplicationsService,
    private readonly payments: DonationPaymentsService,
    private readonly points: PointsService,
  ) {}

  @Cron(CronExpression.EVERY_MINUTE)
  async expireDeadlines(): Promise<void> {
    await this.run('expire-confirmations', async () => {
      const expired = await this.applications.expireDueConfirmations();
      return expired.length;
    });
    await this.run('expire-donations', () => this.payments.expireDue());
  }

  @Cron(CronExpression.EVERY_HOUR)
  async reconcilePoints(): Promise<void> {
    await this.run('award-points', () => this.points.awardPending());
  }

  @Cron(CronExpression.EVERY_DAY_AT_3AM)
  async cleanUp(): Promise<void> {
    await this.run('clean-up', async () => {
      const cutoff = new Date(Date.now() - SESSION_RETENTION_MS);
      const sessions = await this.database.db
        .delete(authSessions)
        .where(
          or(
            lt(authSessions.expiresAt, cutoff),
            lt(authSessions.revokedAt, cutoff),
          ),
        );
      await this.database.db
        .delete(passwordResetCodes)
        .where(lt(passwordResetCodes.expiresAt, sql`now()`));
      return sessions.rowCount ?? 0;
    });
  }

  private async run(name: string, job: () => Promise<number>): Promise<void> {
    try {
      const affected = await job();
      if (affected > 0) {
        this.logger.log({ job: name, affected }, 'Maintenance job finished');
      }
    } catch (error) {
      this.logger.error({ err: error, job: name }, 'Maintenance job failed');
    }
  }
}
