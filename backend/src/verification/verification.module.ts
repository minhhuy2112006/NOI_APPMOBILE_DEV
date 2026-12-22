import {
  Body,
  ConflictException,
  Controller,
  Get,
  Injectable,
  Module,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  IsIn,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';
import { and, asc, desc, eq } from 'drizzle-orm';

import { AuthModule } from '../auth/auth.module';
import type { AuthenticatedRequest } from '../auth/auth.types';
import { AccessTokenGuard } from '../auth/guards/access-token.guard';
import { AdminGuard } from '../auth/guards/admin.guard';
import { Trim } from '../common/transforms';
import { isUniqueViolation } from '../database/database-error';
import { DatabaseService } from '../database/database.service';
import {
  organizations,
  users,
  verificationRequests,
} from '../database/schema';
import { NotificationsService } from '../notifications/notifications.service';
import { OrganizationAuthorizationService } from '../organizations/organization-authorization.service';
import { ORGANIZATION_PERMISSIONS } from '../organizations/organization-permissions';
import { OrganizationsModule } from '../organizations/organizations.module';

class VerificationDto {
  @Trim()
  @IsString()
  @MinLength(2)
  @MaxLength(180)
  legalName!: string;

  @IsIn(['CCCD', 'PASSPORT', 'BUSINESS_LICENSE', 'ESTABLISHMENT_DECISION'])
  documentType!: string;

  /** Chỉ nhận 4 ký tự cuối, không thu thập số giấy tờ đầy đủ. */
  @Trim()
  @Matches(/^[0-9A-Za-z]{4}$/, {
    message: 'Nhập đúng 4 ký tự cuối của giấy tờ.',
  })
  documentLast4!: string;

  @IsOptional()
  @Trim()
  @IsString()
  @MaxLength(1000)
  note?: string;
}

class ReviewVerificationDto {
  @IsIn(['APPROVE', 'REJECT'])
  action!: 'APPROVE' | 'REJECT';

  @IsOptional()
  @Trim()
  @IsString()
  @MaxLength(1000)
  note?: string;
}

@Injectable()
export class VerificationService {
  constructor(
    private readonly database: DatabaseService,
    private readonly authorization: OrganizationAuthorizationService,
    private readonly notifications: NotificationsService,
  ) {}

  async getIdentity(userId: string) {
    const [[user], [latest]] = await Promise.all([
      this.database.db
        .select({ status: users.identityVerificationStatus })
        .from(users)
        .where(eq(users.id, userId)),
      this.database.db
        .select({
          reviewNote: verificationRequests.reviewNote,
          createdAt: verificationRequests.createdAt,
        })
        .from(verificationRequests)
        .where(
          and(
            eq(verificationRequests.requesterUserId, userId),
            eq(verificationRequests.type, 'IDENTITY'),
          ),
        )
        .orderBy(desc(verificationRequests.createdAt))
        .limit(1),
    ]);

    return {
      status: user?.status ?? 'UNVERIFIED',
      reviewNote: latest?.reviewNote ?? null,
      submittedAt: latest?.createdAt ?? null,
    };
  }

  async submitIdentity(userId: string, dto: VerificationDto) {
    return this.submit(() =>
      this.database.db.transaction(async (tx) => {
        const [user] = await tx
          .select({ status: users.identityVerificationStatus })
          .from(users)
          .where(eq(users.id, userId))
          .for('update');

        this.ensureSubmittable(user?.status);
        await tx
          .update(users)
          .set({
            identityVerificationStatus: 'PENDING',
            updatedAt: new Date(),
          })
          .where(eq(users.id, userId));

        const [created] = await tx
          .insert(verificationRequests)
          .values({ type: 'IDENTITY', requesterUserId: userId, ...dto })
          .returning();

        return created;
      }),
    );
  }

  async submitOrganization(
    userId: string,
    organizationId: string,
    dto: VerificationDto,
  ) {
    await this.authorization.requirePermission(
      userId,
      organizationId,
      ORGANIZATION_PERMISSIONS.UPDATE_ORGANIZATION,
    );

    return this.submit(() =>
      this.database.db.transaction(async (tx) => {
        const [organization] = await tx
          .select({ status: organizations.verificationStatus })
          .from(organizations)
          .where(eq(organizations.id, organizationId))
          .for('update');

        this.ensureSubmittable(organization?.status);
        await tx
          .update(organizations)
          .set({ verificationStatus: 'PENDING', updatedAt: new Date() })
          .where(eq(organizations.id, organizationId));

        const [created] = await tx
          .insert(verificationRequests)
          .values({
            type: 'ORGANIZATION',
            requesterUserId: userId,
            organizationId,
            ...dto,
          })
          .returning();

        return created;
      }),
    );
  }

  listPending() {
    return this.database.db
      .select({
        id: verificationRequests.id,
        type: verificationRequests.type,
        legalName: verificationRequests.legalName,
        documentType: verificationRequests.documentType,
        documentLast4: verificationRequests.documentLast4,
        note: verificationRequests.note,
        createdAt: verificationRequests.createdAt,
        requesterName: users.name,
        requesterEmail: users.email,
        requesterPhone: users.phone,
        organizationId: verificationRequests.organizationId,
        organizationName: organizations.name,
      })
      .from(verificationRequests)
      .innerJoin(users, eq(verificationRequests.requesterUserId, users.id))
      .leftJoin(
        organizations,
        eq(verificationRequests.organizationId, organizations.id),
      )
      .where(eq(verificationRequests.status, 'PENDING'))
      .orderBy(asc(verificationRequests.createdAt))
      .limit(200);
  }

  async review(adminId: string, requestId: string, dto: ReviewVerificationDto) {
    const approved = dto.action === 'APPROVE';
    const now = new Date();

    const reviewed = await this.database.db.transaction(async (tx) => {
      const [request] = await tx
        .update(verificationRequests)
        .set({
          status: approved ? 'APPROVED' : 'REJECTED',
          reviewNote: dto.note ?? null,
          reviewedByUserId: adminId,
          reviewedAt: now,
        })
        .where(
          and(
            eq(verificationRequests.id, requestId),
            eq(verificationRequests.status, 'PENDING'),
          ),
        )
        .returning();

      if (!request) {
        throw new NotFoundException({
          code: 'VERIFICATION_REQUEST_NOT_FOUND',
          message: 'Hồ sơ không tồn tại hoặc đã được xử lý.',
        });
      }

      if (request.requesterUserId === adminId) {
        throw new ConflictException({
          code: 'VERIFICATION_SELF_REVIEW',
          message: 'Bạn không thể tự duyệt hồ sơ của mình.',
        });
      }

      const status = approved ? 'VERIFIED' : 'REJECTED';

      if (request.type === 'IDENTITY') {
        await tx
          .update(users)
          .set({ identityVerificationStatus: status, updatedAt: now })
          .where(eq(users.id, request.requesterUserId));
      } else if (request.organizationId) {
        await tx
          .update(organizations)
          .set({ verificationStatus: status, updatedAt: now })
          .where(eq(organizations.id, request.organizationId));
      }

      return request;
    });

    const subject =
      reviewed.type === 'IDENTITY' ? 'Xác minh danh tính' : 'Xác minh tổ chức';

    await this.notifications.notify(reviewed.requesterUserId, {
      type: 'SYSTEM',
      title: approved ? `${subject} thành công` : `${subject} chưa đạt`,
      body: approved
        ? 'Hồ sơ của bạn đã được NOI xác minh.'
        : (dto.note ?? 'Vui lòng kiểm tra và gửi lại hồ sơ.'),
      data: reviewed.organizationId
        ? { organizationId: reviewed.organizationId }
        : { screen: 'verification' },
    });

    return reviewed;
  }

  private ensureSubmittable(status: string | undefined): void {
    if (!status) {
      throw new NotFoundException({
        code: 'VERIFICATION_SUBJECT_NOT_FOUND',
        message: 'Không tìm thấy đối tượng cần xác minh.',
      });
    }

    if (status === 'PENDING' || status === 'VERIFIED') {
      throw new ConflictException({
        code:
          status === 'PENDING'
            ? 'VERIFICATION_ALREADY_PENDING'
            : 'ALREADY_VERIFIED',
        message:
          status === 'PENDING'
            ? 'Hồ sơ đang được NOI xem xét.'
            : 'Hồ sơ đã được xác minh trước đó.',
      });
    }
  }

  private async submit<T>(action: () => Promise<T>): Promise<T> {
    try {
      return await action();
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new ConflictException({
          code: 'VERIFICATION_ALREADY_PENDING',
          message: 'Hồ sơ đang được NOI xem xét.',
        });
      }
      throw error;
    }
  }
}

@Controller()
@UseGuards(AccessTokenGuard)
export class VerificationController {
  constructor(private readonly verification: VerificationService) {}

  @Get('me/identity-verification')
  async getIdentity(@Req() request: AuthenticatedRequest) {
    return { data: await this.verification.getIdentity(request.auth.sub) };
  }

  @Post('me/identity-verification')
  async submitIdentity(
    @Req() request: AuthenticatedRequest,
    @Body() dto: VerificationDto,
  ) {
    return {
      data: await this.verification.submitIdentity(request.auth.sub, dto),
    };
  }

  @Post('organizations/:organizationId/verification')
  async submitOrganization(
    @Req() request: AuthenticatedRequest,
    @Param('organizationId', ParseUUIDPipe) organizationId: string,
    @Body() dto: VerificationDto,
  ) {
    return {
      data: await this.verification.submitOrganization(
        request.auth.sub,
        organizationId,
        dto,
      ),
    };
  }
}

@Controller('admin/verifications')
@UseGuards(AccessTokenGuard, AdminGuard)
export class AdminVerificationController {
  constructor(private readonly verification: VerificationService) {}

  @Get()
  async list() {
    return { data: await this.verification.listPending() };
  }

  @Post(':requestId/review')
  async review(
    @Req() request: AuthenticatedRequest,
    @Param('requestId', ParseUUIDPipe) requestId: string,
    @Body() dto: ReviewVerificationDto,
  ) {
    return {
      data: await this.verification.review(request.auth.sub, requestId, dto),
    };
  }
}

@Module({
  imports: [AuthModule, OrganizationsModule],
  controllers: [VerificationController, AdminVerificationController],
  providers: [VerificationService],
})
export class VerificationModule {}
