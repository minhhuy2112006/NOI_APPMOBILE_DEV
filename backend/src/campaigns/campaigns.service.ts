import { PointsService } from '../rewards/points.service';
import { NotificationsService } from '../notifications/notifications.service';
import {
  CampaignContentService,
  PARTICIPANTS,
} from './campaign-content.service';
import type { CampaignPresentationDto } from './dto/campaign-content.dto';
import {
    BadRequestException,
    ConflictException,
    Injectable,
    NotFoundException,
  } from '@nestjs/common';
  
  import {
    and,
    desc,
    eq,
    inArray,
  } from 'drizzle-orm';
  
  import {
    DatabaseService,
  } from '../database/database.service';
  
  import {
    campaigns,
    campaignApplications,
    campaignAttendances,
    campaignPositions,
    organizations,
  } from '../database/schema';
  
  import {
    OrganizationAuthorizationService,
  } from '../organizations/organization-authorization.service';
  
  import {
    ORGANIZATION_PERMISSIONS,
  } from '../organizations/organization-permissions';
  
  
  import type {
    CreateCampaignDto,
  } from './dto/create-campaign.dto';
  
  import type {
    UpdateCampaignDto,
  } from './dto/update-campaign.dto';

  import type {
    UpdateCampaignRecruitmentDto,
  } from './dto/update-campaign-recruitment.dto';

  @Injectable()
  export class CampaignsService {

    constructor(
      private readonly database:
        DatabaseService,
  
      private readonly authorization: OrganizationAuthorizationService,
    private readonly content: CampaignContentService,
    private readonly notifications: NotificationsService,
    private readonly points: PointsService,
    ) {}
  
    async create(
      requestingUserId: string,
      organizationId: string,
      dto: CreateCampaignDto,
    ) {
      await this.authorization
        .requirePermission(
          requestingUserId,
          organizationId,
          ORGANIZATION_PERMISSIONS
            .CREATE_CAMPAIGN,
        );
  
      const startAt =
        dto.startAt
          ? new Date(dto.startAt)
          : null;
  
      const endAt =
        dto.endAt
          ? new Date(dto.endAt)
          : null;
  
      const applicationDeadline = dateOf(dto.applicationDeadline, null);
      ensureSchedule(startAt, endAt, applicationDeadline);
  
      const [campaign] =
        await this.database.db
          .insert(campaigns)
          .values({
            organizationId,
  
            createdByUserId:
              requestingUserId,
  
            title:
              dto.title,
  
            summary:
              dto.summary ?? null,
  
            description:
              dto.description ?? null,
  
            ...presentationValues(dto),
            applicationDeadline,
  
            locationName:
              dto.locationName ?? null,
  
            startAt,
            endAt,
  
            capacity:
              dto.capacity ?? null,
  
            /*
             * Client tuyệt đối
             * không được quyết định
             * hai giá trị này.
             */
            status:
              'DRAFT',
  
            recruitmentStatus:
              'CLOSED',
          })
          .returning();
  
      return campaign;
    }

    async update(
        requestingUserId: string,
        campaignId: string,
        dto: UpdateCampaignDto,
      ) {
        const [campaign] =
          await this.database.db
            .select()
            .from(campaigns)
            .where(
              eq(
                campaigns.id,
                campaignId,
              ),
            )
            .limit(1);
      
        if (!campaign) {
          throw new NotFoundException({
            code: 'CAMPAIGN_NOT_FOUND',
            message:
              'Không tìm thấy chiến dịch.',
          });
        }
      
        await this.authorization
          .requirePermission(
            requestingUserId,
            campaign.organizationId,
            ORGANIZATION_PERMISSIONS
              .MANAGE_CAMPAIGN,
          );
      
        if (
          campaign.status !== 'DRAFT'
        ) {
          throw new ConflictException({
            code: 'CAMPAIGN_NOT_EDITABLE',
            message:
              'Chỉ chiến dịch ở trạng thái nháp mới được chỉnh sửa.',
          });
        }
      
        const startAt = dateOf(dto.startAt, campaign.startAt);
      
        const endAt = dateOf(dto.endAt, campaign.endAt);
        const applicationDeadline = dateOf(
          dto.applicationDeadline,
          campaign.applicationDeadline,
        );
      
        ensureSchedule(startAt, endAt, applicationDeadline);
      
        const [updated] =
          await this.database.db
            .update(campaigns)
            .set({
              title:
                dto.title
                ?? campaign.title,
      
              summary: cleared(dto.summary),
      
              description: cleared(dto.description),
      
              ...presentationValues(dto),
              applicationDeadline,
      
              locationName: cleared(dto.locationName),
      
              startAt,
              endAt,
      
              capacity: dto.capacity,
      
              updatedAt:
                new Date(),
            })
            .where(
              and(
                eq(campaigns.id, campaignId),
                eq(campaigns.status, 'DRAFT'),
              ),
            )
            .returning();

        if (!updated) {
          throw new ConflictException({
            code:
              'CAMPAIGN_UPDATE_FAILED',
      
            message:
              'Không thể cập nhật chiến dịch.',
          });
        }
      
        return updated;
    }

    async getOrganizationCampaigns(
      requestingUserId: string,
      organizationId: string,
    ) {
      await this.authorization
        .requirePermission(
          requestingUserId,
          organizationId,
          ORGANIZATION_PERMISSIONS
            .VIEW_ORGANIZATION,
        );
  
      return this.database.db
        .select()
        .from(campaigns)
        .where(
          eq(
            campaigns.organizationId,
            organizationId,
          ),
        )
        .orderBy(
          desc(
            campaigns.createdAt,
          ),
        );
    }
  
    async getById(
      requestingUserId: string,
      campaignId: string,
    ) {
      const [campaign] =
        await this.database.db
          .select()
          .from(campaigns)
          .where(
            eq(
              campaigns.id,
              campaignId,
            ),
          )
          .limit(1);
  
      if (!campaign) {
        throw new NotFoundException({
          code:
            'CAMPAIGN_NOT_FOUND',
  
          message:
            'Không tìm thấy chiến dịch.',
        });
      }
  
      await this.authorization
        .requirePermission(
          requestingUserId,
          campaign.organizationId,
          ORGANIZATION_PERMISSIONS
            .VIEW_ORGANIZATION,
        );
  
      return campaign;
    }

    async submitForReview(
      requestingUserId: string,
      campaignId: string,
    ) {
      const [campaign] =
        await this.database.db
          .select()
          .from(campaigns)
          .where(
            eq(
              campaigns.id,
              campaignId,
            ),
          )
          .limit(1);
    
      if (!campaign) {
        throw new NotFoundException({
          code: 'CAMPAIGN_NOT_FOUND',
          message:
            'Không tìm thấy chiến dịch.',
        });
      }
    
      await this.authorization
        .requirePermission(
          requestingUserId,
          campaign.organizationId,
          ORGANIZATION_PERMISSIONS
            .MANAGE_CAMPAIGN,
        );
    
      if (
        campaign.status !== 'DRAFT'
      ) {
        throw new ConflictException({
          code:
            'CAMPAIGN_NOT_SUBMITTABLE',
    
          message:
            'Chỉ chiến dịch ở trạng thái nháp mới được gửi duyệt.',
        });
      }
    
      const missingFields: string[] = [];
    
      if (
        !campaign.title.trim()
      ) {
        missingFields.push('title');
      }
    
      if (
        !campaign.description
          ?.trim()
      ) {
        missingFields.push(
          'description',
        );
      }
    
      if (
        !campaign.locationName
          ?.trim()
      ) {
        missingFields.push(
          'locationName',
        );
      }
    
      if (!campaign.startAt) {
        missingFields.push(
          'startAt',
        );
      }
    
      if (!campaign.endAt) {
        missingFields.push(
          'endAt',
        );
      }
    
      if (!campaign.capacity) {
        missingFields.push(
          'capacity',
        );
      }
    
      const [position] = await this.database.db
      .select({ id: campaignPositions.id })
      .from(campaignPositions)
      .where(
        and(
          eq(campaignPositions.campaignId, campaignId),
          eq(campaignPositions.isActive, true),
        ),
      )
      .limit(1);

    // Không có vị trí thì tình nguyện viên không thể đăng ký.
    if (!position) {
      missingFields.push('positions');
    }

    if (
        missingFields.length > 0
      ) {
        throw new BadRequestException({
          code:
            'CAMPAIGN_INCOMPLETE',
    
          message: `Chiến dịch còn thiếu: ${missingFields
            .map((field) => FIELD_LABELS[field] ?? field)
            .join(', ')}.`,
    
          missingFields,
        });
      }
    
      if (
        campaign.endAt!.getTime()
          <= campaign.startAt!.getTime()
      ) {
        throw new BadRequestException({
          code:
            'INVALID_CAMPAIGN_TIME_RANGE',
    
          message:
            'Thời gian kết thúc phải sau thời gian bắt đầu.',
        });
      }
    
      const now =
        new Date();
    
      const [submitted] =
        await this.database.db
          .update(campaigns)
          .set({
            status:
              'PENDING_REVIEW',
    
            submittedAt: now,
          reviewNote: null,
    
            recruitmentStatus:
              'CLOSED',
    
            updatedAt:
              now,
          })
          .where(
            and(
              eq(
                campaigns.id,
                campaignId,
              ),
    
              eq(
                campaigns.status,
                'DRAFT',
              ),
            ),
          )
          .returning();
    
      if (!submitted) {
        throw new ConflictException({
          code:
            'CAMPAIGN_STATE_CONFLICT',
    
          message:
            'Trạng thái chiến dịch đã thay đổi. Vui lòng tải lại dữ liệu.',
        });
      }
    
      return submitted;
    }


    async getPendingReviewCampaigns(
      ) {
    
      return this.database.db
        .select({
          id:
            campaigns.id,
    
          organizationId:
            campaigns.organizationId,
    
          organizationName:
            organizations.name,
    
          title:
            campaigns.title,
    
          summary:
            campaigns.summary,
    
          description:
            campaigns.description,
    
          locationName:
            campaigns.locationName,
    
          startAt:
            campaigns.startAt,
    
          endAt:
            campaigns.endAt,
    
          capacity:
            campaigns.capacity,
    
          status:
            campaigns.status,
    
          recruitmentStatus:
            campaigns.recruitmentStatus,
    
          submittedAt:
            campaigns.submittedAt,
    
          createdByUserId:
            campaigns.createdByUserId,
        })
        .from(campaigns)
        .innerJoin(
          organizations,
          eq(
            campaigns.organizationId,
            organizations.id,
          ),
        )
        .where(
          eq(
            campaigns.status,
            'PENDING_REVIEW',
          ),
        )
        .orderBy(
          desc(
            campaigns.submittedAt,
          ),
        );
    }

    async publish(
      campaignId: string,
    ) {
    
      const [campaign] =
        await this.database.db
          .select({
            id:
              campaigns.id,
    
            organizationId:
              campaigns.organizationId,
    
            status:
              campaigns.status,
    
            organizationStatus:
              organizations.status,
          })
          .from(campaigns)
          .innerJoin(
            organizations,
            eq(
              campaigns.organizationId,
              organizations.id,
            ),
          )
          .where(
            eq(
              campaigns.id,
              campaignId,
            ),
          )
          .limit(1);
    
      if (!campaign) {
        throw new NotFoundException({
          code:
            'CAMPAIGN_NOT_FOUND',
    
          message:
            'Không tìm thấy chiến dịch.',
        });
      }
    
      if (
        campaign.organizationStatus
        !== 'ACTIVE'
      ) {
        throw new ConflictException({
          code:
            'ORGANIZATION_NOT_ACTIVE_FOR_PUBLISH',
    
          message:
            'Không thể đăng chiến dịch của tổ chức không hoạt động.',
        });
      }
    
      if (
        campaign.status !==
        'PENDING_REVIEW'
      ) {
        throw new ConflictException({
          code:
            'CAMPAIGN_NOT_PUBLISHABLE',
    
          message:
            'Chỉ chiến dịch đang chờ duyệt mới được đăng.',
        });
      }
    
      const now =
        new Date();
    
      const [published] =
        await this.database.db
          .update(campaigns)
          .set({
            status:
              'PUBLISHED',
    
            recruitmentStatus:
              'CLOSED',
    
            publishedAt:
              now,
    
            updatedAt:
              now,
          })
          .where(
            and(
              eq(
                campaigns.id,
                campaignId,
              ),
    
              eq(
                campaigns.status,
                'PENDING_REVIEW',
              ),
            ),
          )
          .returning();
    
      if (!published) {
        throw new ConflictException({
          code:
            'CAMPAIGN_STATE_CONFLICT',
    
          message:
            'Trạng thái chiến dịch đã thay đổi. Vui lòng tải lại dữ liệu.',
        });
      }
    
      await this.notifyOwner(published, {
      title: 'Chiến dịch đã được duyệt',
      body: `"${published.title}" đã được công khai. Bạn có thể mở tuyển tình nguyện viên.`,
    });

    return published;
    }

    async updateRecruitmentStatus(
      requestingUserId: string,
      campaignId: string,
      dto: UpdateCampaignRecruitmentDto,
    ) {
      const [campaign] =
        await this.database.db
          .select({
            id:
              campaigns.id,
    
            organizationId:
              campaigns.organizationId,
    
            status:
              campaigns.status,
    
            recruitmentStatus:
              campaigns.recruitmentStatus,
          })
          .from(campaigns)
          .where(
            eq(
              campaigns.id,
              campaignId,
            ),
          )
          .limit(1);
    
      if (!campaign) {
        throw new NotFoundException({
          code:
            'CAMPAIGN_NOT_FOUND',
    
          message:
            'Không tìm thấy chiến dịch.',
        });
      }
    
      await this.authorization
        .requirePermission(
          requestingUserId,
          campaign.organizationId,
          ORGANIZATION_PERMISSIONS
            .MANAGE_CAMPAIGN,
        );
    
      if (
        campaign.status !==
        'PUBLISHED'
      ) {
        throw new ConflictException({
          code:
            'CAMPAIGN_RECRUITMENT_NOT_EDITABLE',
    
          message:
            'Chỉ đổi được trạng thái tuyển khi chiến dịch đã đăng và chưa bắt đầu.',
        });
      }
    
      const current =
        campaign.recruitmentStatus;
    
      const next =
        dto.recruitmentStatus;
    
      if (current === next) {
        return campaign;
      }
    
      const [updated] =
        await this.database.db
          .update(campaigns)
          .set({
            recruitmentStatus:
              next,
    
            updatedAt:
              new Date(),
          })
          .where(
            and(
              eq(
                campaigns.id,
                campaignId,
              ),
    
              eq(
                campaigns.status,
                'PUBLISHED',
              ),
    
              eq(
                campaigns.recruitmentStatus,
                current,
              ),
            ),
          )
          .returning();
    
      if (!updated) {
        throw new ConflictException({
          code:
            'CAMPAIGN_STATE_CONFLICT',
    
          message:
            'Trạng thái chiến dịch đã thay đổi. Vui lòng tải lại dữ liệu.',
        });
      }
    
      return updated;
    }

    async startCampaign(
      requestingUserId: string,
      campaignId: string,
    ) {
      const [campaign] =
        await this.database.db
          .select({
            id: campaigns.id,
            organizationId:
              campaigns.organizationId,
            status:
              campaigns.status,
          })
          .from(campaigns)
          .where(
            eq(
              campaigns.id,
              campaignId,
            ),
          )
          .limit(1);
    
      if (!campaign) {
        throw new NotFoundException({
          code: 'CAMPAIGN_NOT_FOUND',
          message:
            'Không tìm thấy chiến dịch.',
        });
      }
    
      await this.authorization
        .requirePermission(
          requestingUserId,
          campaign.organizationId,
          ORGANIZATION_PERMISSIONS
            .MANAGE_CAMPAIGN,
        );
    
      if (
        campaign.status !==
        'PUBLISHED'
      ) {
        throw new ConflictException({
          code:
            'CAMPAIGN_NOT_STARTABLE',
    
          message:
            'Chỉ chiến dịch đã đăng mới được bắt đầu.',
        });
      }
    
      const now =
        new Date();
    
      const [updated] =
        await this.database.db
          .update(campaigns)
          .set({
            status:
              'ONGOING',
    
            recruitmentStatus:
              'CLOSED',
    
            updatedAt:
              now,
          })
          .where(
            and(
              eq(
                campaigns.id,
                campaignId,
              ),
    
              eq(
                campaigns.status,
                'PUBLISHED',
              ),
            ),
          )
          .returning();
    
      if (!updated) {
        throw new ConflictException({
          code:
            'CAMPAIGN_STATE_CONFLICT',
    
          message:
            'Trạng thái chiến dịch đã thay đổi. Vui lòng tải lại dữ liệu.',
        });
      }
    
      await this.content.notifyVolunteers(campaignId, {
      title: 'Chiến dịch bắt đầu',
      body: `"${updated.title}" đã bắt đầu. Đừng quên điểm danh khi đến nơi.`,
    }, PARTICIPANTS, 'attendance');

    return updated;
    }

    async completeCampaign(
      requestingUserId: string,
      campaignId: string,
    ) {
      const [campaign] =
        await this.database.db
          .select({
            id: campaigns.id,
            organizationId:
              campaigns.organizationId,
            status:
              campaigns.status,
          })
          .from(campaigns)
          .where(
            eq(
              campaigns.id,
              campaignId,
            ),
          )
          .limit(1);
    
      if (!campaign) {
        throw new NotFoundException({
          code: 'CAMPAIGN_NOT_FOUND',
          message:
            'Không tìm thấy chiến dịch.',
        });
      }
    
      await this.authorization
        .requirePermission(
          requestingUserId,
          campaign.organizationId,
          ORGANIZATION_PERMISSIONS
            .MANAGE_CAMPAIGN,
        );
    
      if (
        campaign.status !==
        'ONGOING'
      ) {
        throw new ConflictException({
          code:
            'CAMPAIGN_NOT_COMPLETABLE',
    
          message:
            'Chỉ chiến dịch đang diễn ra mới được hoàn thành.',
        });
      }
    
      const now =
        new Date();
    
      const updated = await this.database.db.transaction(async (tx) => {
        const [completed] = await tx
          .update(campaigns)
          .set({
            status: 'COMPLETED',
            recruitmentStatus: 'CLOSED',
            completedAt: now,
            updatedAt: now,
          })
          .where(
            and(eq(campaigns.id, campaignId), eq(campaigns.status, 'ONGOING')),
          )
          .returning();

        if (!completed) {
          throw new ConflictException({
            code: 'CAMPAIGN_STATE_CONFLICT',
            message:
              'Trạng thái chiến dịch đã thay đổi. Vui lòng tải lại dữ liệu.',
          });
        }

        // Người đã check-in và check-out đủ được ghi nhận hoàn thành tự động.
        await tx
          .update(campaignApplications)
          .set({
            status: 'PARTICIPATION_COMPLETED',
            participationCompletedAt: now,
            updatedAt: now,
          })
          .where(
            and(
              eq(campaignApplications.campaignId, campaignId),
              inArray(campaignApplications.status, [
                'CONFIRMED',
                'WITHDRAW_REQUESTED',
              ]),
              inArray(
                campaignApplications.id,
                tx
                  .select({ id: campaignAttendances.campaignApplicationId })
                  .from(campaignAttendances)
                  .where(eq(campaignAttendances.status, 'CHECKED_OUT')),
              ),
            ),
          );

        // Yêu cầu rút còn treo được chấp nhận, không để kẹt mãi ở trạng thái chờ.
        await tx
          .update(campaignApplications)
          .set({ status: 'WITHDRAWN', withdrawnAt: now, updatedAt: now })
          .where(
            and(
              eq(campaignApplications.campaignId, campaignId),
              eq(campaignApplications.status, 'WITHDRAW_REQUESTED'),
            ),
          );

        return completed;
      });

    await this.points.awardPending();
    await this.content.notifyVolunteers(campaignId, {
      title: 'Chiến dịch đã hoàn thành',
      body: `Cảm ơn bạn đã đồng hành cùng "${updated.title}".`,
    }, PARTICIPANTS);

    return updated;
    }

    async cancelCampaign(
      requestingUserId: string,
      campaignId: string,
    ) {
      const [campaign] =
        await this.database.db
          .select({
            id: campaigns.id,
            organizationId:
              campaigns.organizationId,
            status:
              campaigns.status,
          })
          .from(campaigns)
          .where(
            eq(
              campaigns.id,
              campaignId,
            ),
          )
          .limit(1);
    
      if (!campaign) {
        throw new NotFoundException({
          code:
            'CAMPAIGN_NOT_FOUND',
    
          message:
            'Không tìm thấy chiến dịch.',
        });
      }
    
      await this.authorization
        .requirePermission(
          requestingUserId,
          campaign.organizationId,
          ORGANIZATION_PERMISSIONS
            .MANAGE_CAMPAIGN,
        );
    
      if (
        campaign.status === 'COMPLETED' ||
        campaign.status === 'CANCELLED'
      ) {
        throw new ConflictException({
          code: 'CAMPAIGN_NOT_CANCELLABLE',
    
          message:
            'Chiến dịch đã kết thúc hoặc đã hủy trước đó.',
        });
      }
    
      const currentStatus =
        campaign.status;
    
      const now =
        new Date();
    
      const [updated] =
        await this.database.db
          .update(campaigns)
          .set({
            status:
              'CANCELLED',
    
            recruitmentStatus:
              'CLOSED',
    
            cancelledAt:
              now,
    
            updatedAt:
              now,
          })
          .where(
            and(
              eq(
                campaigns.id,
                campaignId,
              ),
    
              eq(
                campaigns.status,
                currentStatus,
              ),
            ),
          )
          .returning();
    
      if (!updated) {
        throw new ConflictException({
          code:
            'CAMPAIGN_STATE_CONFLICT',
    
          message:
            'Trạng thái chiến dịch đã thay đổi. Vui lòng tải lại dữ liệu.',
        });
      }
    
      await this.content.notifyVolunteers(campaignId, {
      title: 'Chiến dịch đã bị hủy',
      body: `"${updated.title}" đã bị ban tổ chức hủy.`,
      // Trang chiến dịch không còn mở được sau khi hủy.
    }, undefined, 'registrations');

    return updated;
    }

  /** Trả hồ sơ về bản nháp kèm lý do để tổ chức chỉnh sửa và gửi lại. */
  async reject(campaignId: string, note: string) {
    const [rejected] = await this.database.db
      .update(campaigns)
      .set({ status: 'DRAFT', reviewNote: note, updatedAt: new Date() })
      .where(
        and(
          eq(campaigns.id, campaignId),
          eq(campaigns.status, 'PENDING_REVIEW'),
        ),
      )
      .returning();

    if (!rejected) {
      throw new ConflictException({
        code: 'CAMPAIGN_NOT_REJECTABLE',
        message: 'Chỉ chiến dịch đang chờ duyệt mới được trả lại.',
      });
    }

    await this.notifyOwner(rejected, {
      title: 'Chiến dịch cần chỉnh sửa',
      body: `"${rejected.title}": ${note}`,
    });

    return rejected;
  }

  async setFeatured(campaignId: string, featured: boolean): Promise<void> {
    const [updated] = await this.database.db
      .update(campaigns)
      .set({ featured, updatedAt: new Date() })
      .where(eq(campaigns.id, campaignId))
      .returning({ id: campaigns.id });

    if (!updated) {
      throw new NotFoundException({
        code: 'CAMPAIGN_NOT_FOUND',
        message: 'Không tìm thấy chiến dịch.',
      });
    }
  }

  private notifyOwner(
    campaign: { id: string; createdByUserId: string },
    message: { title: string; body: string },
  ): Promise<void> {
    return this.notifications.notify(campaign.createdByUserId, {
      type: 'SYSTEM',
      ...message,
      data: { managedCampaignId: campaign.id },
    });
  }
}

/** Bỏ qua khi không gửi, xóa khi gửi null hoặc chuỗi rỗng. */
const cleared = (value: string | null | undefined) =>
  value === '' ? null : value;

const dateOf = (
  value: string | null | undefined,
  current: Date | null,
): Date | null =>
  value === undefined ? current : value ? new Date(value) : null;

function ensureSchedule(
  startAt: Date | null,
  endAt: Date | null,
  applicationDeadline: Date | null,
): void {
  if (startAt && endAt && endAt <= startAt) {
    throw new BadRequestException({
      code: 'INVALID_CAMPAIGN_TIME_RANGE',
      message: 'Thời gian kết thúc phải sau thời gian bắt đầu.',
    });
  }

  if (applicationDeadline && endAt && applicationDeadline > endAt) {
    throw new BadRequestException({
      code: 'INVALID_APPLICATION_DEADLINE',
      message: 'Hạn đăng ký phải trước khi chiến dịch kết thúc.',
    });
  }
}

const FIELD_LABELS: Record<string, string> = {
  description: 'mô tả chi tiết',
  locationName: 'địa điểm',
  startAt: 'thời gian bắt đầu',
  endAt: 'thời gian kết thúc',
  capacity: 'số tình nguyện viên cần',
  positions: 'ít nhất một vị trí tình nguyện',
};

/** Trường không gửi lên giữ nguyên; null xóa các trường được phép trống. */
function presentationValues(dto: CampaignPresentationDto) {
  return {
    coverImageUrl: dto.coverImageUrl,
    category: cleared(dto.category),
    city: cleared(dto.city),
    format: dto.format ?? undefined,
    audience: cleared(dto.audience),
    preparation: cleared(dto.preparation),
    skills: dto.skills ?? undefined,
    benefits: dto.benefits ?? undefined,
    beneficiary: cleared(dto.beneficiary),
    story: cleared(dto.story),
    galleryUrls: dto.galleryUrls ?? undefined,
    contactName: cleared(dto.contactName),
    contactPhone: dto.contactPhone,
  };
}
