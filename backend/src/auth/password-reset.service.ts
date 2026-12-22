import { createHmac, randomInt, timingSafeEqual } from 'node:crypto';

import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as argon2 from 'argon2';
import { and, eq, isNull, lt, sql } from 'drizzle-orm';

import { DatabaseService } from '../database/database.service';
import { authSessions, passwordResetCodes, users } from '../database/schema';
import { MailService } from '../mail/mail.service';

const CODE_TTL_MS = 15 * 60_000;
const RESEND_COOLDOWN_MS = 60_000;
const MAX_ATTEMPTS = 5;

@Injectable()
export class PasswordResetService {
  private readonly logger = new Logger(PasswordResetService.name);

  constructor(
    private readonly database: DatabaseService,
    private readonly mail: MailService,
    private readonly config: ConfigService,
  ) {}

  /**
   * Luôn kết thúc như nhau dù email có tồn tại hay không,
   * để người lạ không dò được ai đã đăng ký.
   */
  requestCode(email: string): void {
    void this.issueCode(email.toLowerCase()).catch((error: unknown) => {
      this.logger.error({ err: error }, 'Password reset email failed');
    });
  }

  async reset(
    email: string,
    code: string,
    newPassword: string,
  ): Promise<void> {
    const [user] = await this.database.db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.email, email.toLowerCase()))
      .limit(1);

    if (!user) {
      throw this.invalidCode();
    }

    // Tính lượt thử trước khi so mã, để nhiều yêu cầu song song không vượt giới hạn.
    const [record] = await this.database.db
      .update(passwordResetCodes)
      .set({ attempts: sql`${passwordResetCodes.attempts} + 1` })
      .where(
        and(
          eq(passwordResetCodes.userId, user.id),
          lt(passwordResetCodes.attempts, MAX_ATTEMPTS),
        ),
      )
      .returning();

    if (
      !record ||
      record.expiresAt.getTime() <= Date.now() ||
      !timingSafeEqual(
        Buffer.from(record.codeHash, 'hex'),
        Buffer.from(this.hash(user.id, code), 'hex'),
      )
    ) {
      throw this.invalidCode();
    }

    const passwordHash = await argon2.hash(newPassword, {
      type: argon2.argon2id,
    });

    await this.database.db.transaction(async (tx) => {
      const [consumed] = await tx
        .delete(passwordResetCodes)
        .where(
          and(
            eq(passwordResetCodes.userId, user.id),
            eq(passwordResetCodes.codeHash, record.codeHash),
          ),
        )
        .returning({ userId: passwordResetCodes.userId });

      if (!consumed) {
        throw this.invalidCode();
      }

      const now = new Date();
      await tx
        .update(users)
        .set({ passwordHash, updatedAt: now })
        .where(eq(users.id, user.id));
      // Đăng xuất mọi thiết bị vì mật khẩu cũ có thể đã bị lộ.
      await tx
        .update(authSessions)
        .set({ revokedAt: now })
        .where(
          and(eq(authSessions.userId, user.id), isNull(authSessions.revokedAt)),
        );
    });
  }

  private async issueCode(email: string): Promise<void> {
    const [user] = await this.database.db
      .select({ id: users.id, name: users.name })
      .from(users)
      .where(eq(users.email, email))
      .limit(1);

    if (!user) {
      return;
    }

    const now = Date.now();
    const code = randomInt(0, 1_000_000).toString().padStart(6, '0');
    const values = {
      codeHash: this.hash(user.id, code),
      attempts: 0,
      expiresAt: new Date(now + CODE_TTL_MS),
    };
    const [issued] = await this.database.db
      .insert(passwordResetCodes)
      .values({ userId: user.id, ...values })
      .onConflictDoUpdate({
        target: passwordResetCodes.userId,
        set: values,
        // Không gửi lại email liên tục cho cùng một người.
        setWhere: lt(
          passwordResetCodes.expiresAt,
          new Date(now + CODE_TTL_MS - RESEND_COOLDOWN_MS),
        ),
      })
      .returning({ userId: passwordResetCodes.userId });

    if (!issued) {
      return;
    }

    await this.mail.send(
      email,
      'Mã đặt lại mật khẩu NOI',
      [
        `Xin chào ${user.name},`,
        '',
        `Mã đặt lại mật khẩu của bạn là: ${code}`,
        'Mã có hiệu lực trong 15 phút. Không chia sẻ mã này với bất kỳ ai.',
        '',
        'Nếu bạn không yêu cầu, hãy bỏ qua email này.',
      ].join('\n'),
    );
  }

  private hash(userId: string, code: string): string {
    return createHmac(
      'sha256',
      this.config.getOrThrow<string>('JWT_ACCESS_SECRET'),
    )
      .update(`${userId}:${code}`)
      .digest('hex');
  }

  private invalidCode() {
    return new BadRequestException({
      code: 'RESET_CODE_INVALID',
      message: 'Mã xác nhận không đúng hoặc đã hết hạn.',
    });
  }
}
