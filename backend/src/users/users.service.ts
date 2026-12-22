import { randomBytes } from 'node:crypto';

import {
  ConflictException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import * as argon2 from 'argon2';
import { and, eq, inArray, isNull, sql } from 'drizzle-orm';

import { DatabaseService } from '../database/database.service';
import {
  authSessions,
  campaignApplications,
  campaignFavorites,
  donations,
  notifications,
  organizationMembers,
  passwordResetCodes,
  users,
  userSettings,
} from '../database/schema';
import { creditedAmount } from '../donations/credited-amount';
import type { UpdateProfileDto } from './dto/update-profile.dto';
import type { UpdateSettingsDto } from './dto/update-settings.dto';

@Injectable()
export class UsersService {
  constructor(private readonly database: DatabaseService) {}

  async getProfile(userId: string) {
    const [user] = await this.database.db
      .select({
        id: users.id,
        name: users.name,
        role: users.role,
        avatarUrl: users.avatarUrl,
        birthday: users.birthday,
        gender: users.gender,
        phone: users.phone,
        email: users.email,
        city: users.city,
        bio: users.bio,
        volunteerPurpose: users.volunteerPurpose,
        goalHours: users.goalHours,
        goalYear: users.goalYear,
        emergencyName: users.emergencyName,
        emergencyRelationship: users.emergencyRelationship,
        emergencyPhone: users.emergencyPhone,
        skills: users.skills,
        interests: users.interests,
        identityVerificationStatus: users.identityVerificationStatus,
        memberSince: users.memberSince,
        createdAt: users.createdAt,
        updatedAt: users.updatedAt,
      })
      .from(users)
      .where(eq(users.id, userId))
      .limit(1);

    if (!user) {
      throw this.userNotFound();
    }

    return user;
  }

  async updateProfile(userId: string, dto: UpdateProfileDto) {
    const { name, skills, interests, ...optional } = dto;
    const clean = (items?: string[]) =>
      items && [...new Set(items.map((item) => item.trim()).filter(Boolean))];

    const [updated] = await this.database.db
      .update(users)
      .set({
        ...Object.fromEntries(
          Object.entries(optional).map(([key, value]) => [
            key,
            value === '' ? null : value,
          ]),
        ),
        name,
        skills: clean(skills),
        interests: clean(interests),
        updatedAt: new Date(),
      })
      .where(eq(users.id, userId))
      .returning({ id: users.id });

    if (!updated) {
      throw this.userNotFound();
    }

    return this.getProfile(userId);
  }

  async getSettings(userId: string) {
    const [settings] = await this.database.db
      .select()
      .from(userSettings)
      .where(eq(userSettings.userId, userId))
      .limit(1);

    if (!settings) {
      throw this.settingsNotFound();
    }

    return settings;
  }

  async updateSettings(userId: string, dto: UpdateSettingsDto) {
    const [updated] = await this.database.db
      .update(userSettings)
      .set({ ...dto, updatedAt: new Date() })
      .where(eq(userSettings.userId, userId))
      .returning();

    if (!updated) {
      throw this.settingsNotFound();
    }

    return updated;
  }

  /** Số liệu cá nhân trên trang Tài khoản. */
  async getStats(userId: string) {
    const currentYear = sql`date_trunc('year', now() at time zone 'Asia/Ho_Chi_Minh') at time zone 'Asia/Ho_Chi_Minh'`;
    const [service, [giving]] = await Promise.all([
      this.database.db.execute<{
        completedActivities: number;
        upcomingActivities: number;
        serviceMinutes: number;
        serviceMinutesThisYear: number;
      }>(sql`
        select
          count(*) filter (where application.status = 'PARTICIPATION_COMPLETED')::int as "completedActivities",
          count(*) filter (where application.status = 'CONFIRMED'
            and campaign.status in ('PUBLISHED', 'ONGOING'))::int as "upcomingActivities",
          coalesce(sum(extract(epoch from attendance.check_out_at - attendance.check_in_at) / 60), 0)::int as "serviceMinutes",
          coalesce(sum(extract(epoch from attendance.check_out_at - attendance.check_in_at) / 60)
            filter (where attendance.check_in_at >= ${currentYear}), 0)::int as "serviceMinutesThisYear"
        from campaign_applications application
        join campaigns campaign on campaign.id = application.campaign_id
        left join campaign_attendances attendance
          on attendance.campaign_application_id = application.id
        where application.applicant_user_id = ${userId}
      `),
      this.database.db
        .select({
          donatedAmountVnd: sql<number>`coalesce(sum(${creditedAmount}), 0)::float8`,
          donationCount: sql<number>`count(*) filter (where ${creditedAmount} > 0)::int`,
        })
        .from(donations)
        .where(eq(donations.donorUserId, userId)),
    ]);

    return { ...service.rows[0], ...giving };
  }

  /**
   * Xóa tài khoản bằng cách ẩn danh hóa: thông tin cá nhân bị xóa hẳn,
   * còn chứng từ quyên góp và lịch sử chiến dịch được giữ để đối soát.
   */
  async deleteAccount(userId: string, password: string): Promise<void> {
    const [user] = await this.database.db
      .select({ passwordHash: users.passwordHash })
      .from(users)
      .where(eq(users.id, userId))
      .limit(1);

    if (!user) {
      throw this.userNotFound();
    }

    if (!(await argon2.verify(user.passwordHash, password))) {
      throw new UnauthorizedException({
        code: 'INVALID_CURRENT_PASSWORD',
        message: 'Mật khẩu hiện tại không đúng.',
      });
    }

    const unusablePassword = await argon2.hash(randomBytes(32).toString('hex'));

    await this.database.db.transaction(async (tx) => {
      const [representative] = await tx
        .select({ id: organizationMembers.organizationId })
        .from(organizationMembers)
        .where(
          and(
            eq(organizationMembers.userId, userId),
            eq(organizationMembers.role, 'PRIMARY_REPRESENTATIVE'),
          ),
        )
        .limit(1);

      if (representative) {
        throw new ConflictException({
          code: 'REPRESENTATIVE_TRANSFER_REQUIRED',
          message:
            'Bạn đang là đại diện của một tổ chức. Hãy chuyển quyền đại diện trước khi xóa tài khoản.',
        });
      }

      const now = new Date();
      await tx
        .update(users)
        .set({
          email: `deleted-${userId}@deleted.invalid`,
          passwordHash: unusablePassword,
          name: 'Người dùng đã xóa',
          role: 'USER',
          avatarUrl: null,
          birthday: null,
          gender: null,
          phone: null,
          city: null,
          bio: null,
          volunteerPurpose: null,
          goalHours: null,
          goalYear: null,
          emergencyName: null,
          emergencyRelationship: null,
          emergencyPhone: null,
          skills: [],
          interests: [],
          deletedAt: now,
          updatedAt: now,
        })
        .where(eq(users.id, userId));
      await tx
        .update(campaignApplications)
        .set({ contactPhone: null, motivation: null })
        .where(eq(campaignApplications.applicantUserId, userId));
      await tx
        .update(campaignApplications)
        .set({ status: 'WITHDRAWN', withdrawnAt: now, updatedAt: now })
        .where(
          and(
            eq(campaignApplications.applicantUserId, userId),
            inArray(campaignApplications.status, [
              'PENDING_REVIEW',
              'SELECTED_PENDING_CONFIRMATION',
              'CONFIRMED',
              'WAITLISTED',
              'WAITLIST_INVITED',
              'WITHDRAW_REQUESTED',
            ]),
          ),
        );
      await tx
        .update(authSessions)
        .set({ revokedAt: now })
        .where(
          and(eq(authSessions.userId, userId), isNull(authSessions.revokedAt)),
        );
      await tx
        .delete(organizationMembers)
        .where(eq(organizationMembers.userId, userId));
      await tx
        .delete(campaignFavorites)
        .where(eq(campaignFavorites.userId, userId));
      await tx.delete(notifications).where(eq(notifications.userId, userId));
      await tx
        .delete(passwordResetCodes)
        .where(eq(passwordResetCodes.userId, userId));
    });
  }

  private userNotFound() {
    return new NotFoundException({
      code: 'USER_NOT_FOUND',
      message: 'Không tìm thấy người dùng.',
    });
  }

  private settingsNotFound() {
    return new NotFoundException({
      code: 'USER_SETTINGS_NOT_FOUND',
      message: 'Không tìm thấy cài đặt người dùng.',
    });
  }
}
