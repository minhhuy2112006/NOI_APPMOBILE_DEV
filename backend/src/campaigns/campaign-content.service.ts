import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { and, asc, eq, inArray, sql } from 'drizzle-orm';

import { DatabaseService } from '../database/database.service';
import {
  campaignApplications,
  campaignMilestones,
  campaignPosts,
  campaigns,
} from '../database/schema';
import { NotificationsService } from '../notifications/notifications.service';
import { OrganizationAuthorizationService } from '../organizations/organization-authorization.service';
import { ORGANIZATION_PERMISSIONS } from '../organizations/organization-permissions';
import type { CreatePostDto, SaveMilestoneDto } from './dto/campaign-content.dto';

const MAX_MILESTONES = 50;

type ApplicationStatus = (typeof campaignApplications.$inferSelect)['status'];

export const PARTICIPANTS: readonly ApplicationStatus[] = [
  'CONFIRMED',
  'WITHDRAW_REQUESTED',
  'PARTICIPATION_COMPLETED',
];
const INVOLVED: readonly ApplicationStatus[] = [
  ...PARTICIPANTS,
  'PENDING_REVIEW',
  'SELECTED_PENDING_CONFIRMATION',
  'WAITLISTED',
  'WAITLIST_INVITED',
];

@Injectable()
export class CampaignContentService {
  constructor(
    private readonly database: DatabaseService,
    private readonly authorization: OrganizationAuthorizationService,
    private readonly notifications: NotificationsService,
  ) {}

  async listMilestones(userId: string, campaignId: string) {
    await this.requireManager(userId, campaignId);

    return this.database.db
      .select()
      .from(campaignMilestones)
      .where(eq(campaignMilestones.campaignId, campaignId))
      .orderBy(asc(campaignMilestones.startAt));
  }

  async createMilestone(
    userId: string,
    campaignId: string,
    dto: SaveMilestoneDto,
  ) {
    await this.requireOpenCampaign(userId, campaignId);
    const values = this.milestoneValues(dto);

    const [current] = await this.database.db
      .select({ total: sql<number>`count(*)::int` })
      .from(campaignMilestones)
      .where(eq(campaignMilestones.campaignId, campaignId));

    if ((current?.total ?? 0) >= MAX_MILESTONES) {
      throw new ConflictException({
        code: 'MILESTONE_LIMIT_REACHED',
        message: `Mỗi chiến dịch có tối đa ${MAX_MILESTONES} mốc lịch trình.`,
      });
    }

    const [milestone] = await this.database.db
      .insert(campaignMilestones)
      .values({ campaignId, ...values })
      .returning();

    return milestone;
  }

  async updateMilestone(
    userId: string,
    campaignId: string,
    milestoneId: string,
    dto: SaveMilestoneDto,
  ) {
    await this.requireOpenCampaign(userId, campaignId);
    const [milestone] = await this.database.db
      .update(campaignMilestones)
      .set(this.milestoneValues(dto))
      .where(
        and(
          eq(campaignMilestones.id, milestoneId),
          eq(campaignMilestones.campaignId, campaignId),
        ),
      )
      .returning();

    if (!milestone) {
      throw this.milestoneNotFound();
    }

    return milestone;
  }

  async deleteMilestone(
    userId: string,
    campaignId: string,
    milestoneId: string,
  ): Promise<void> {
    await this.requireOpenCampaign(userId, campaignId);
    const [removed] = await this.database.db
      .delete(campaignMilestones)
      .where(
        and(
          eq(campaignMilestones.id, milestoneId),
          eq(campaignMilestones.campaignId, campaignId),
        ),
      )
      .returning({ id: campaignMilestones.id });

    if (!removed) {
      throw this.milestoneNotFound();
    }
  }

  async createPost(userId: string, campaignId: string, dto: CreatePostDto) {
    const campaign = await this.requireManager(userId, campaignId);

    if (!['PUBLISHED', 'ONGOING', 'COMPLETED'].includes(campaign.status)) {
      throw new ConflictException({
        code: 'CAMPAIGN_NOT_PUBLIC',
        message: 'Chỉ đăng cập nhật khi chiến dịch đã được công khai.',
      });
    }

    const isExpense = dto.type === 'EXPENSE_REPORT';

    // Báo cáo chi phải có số tiền và chứng từ để nhà hảo tâm đối chiếu.
    if (isExpense && (!dto.amountVnd || !dto.receiptUrls?.length)) {
      throw new BadRequestException({
        code: 'EXPENSE_REPORT_INCOMPLETE',
        message: 'Báo cáo chi cần có số tiền và ít nhất một ảnh chứng từ.',
      });
    }

    const [post] = await this.database.db
      .insert(campaignPosts)
      .values({
        campaignId,
        authorUserId: userId,
        type: dto.type,
        title: dto.title,
        body: dto.body ?? '',
        amountVnd: isExpense ? dto.amountVnd : null,
        imageUrls: dto.imageUrls ?? [],
        receiptUrls: isExpense ? dto.receiptUrls : [],
      })
      .returning();

    await this.notifyVolunteers(campaignId, {
      title: `Cập nhật từ ${campaign.title}`,
      body: post.title,
    });

    return post;
  }

  async deletePost(
    userId: string,
    campaignId: string,
    postId: string,
  ): Promise<void> {
    await this.requireManager(userId, campaignId);
    const [post] = await this.database.db
      .select({ type: campaignPosts.type })
      .from(campaignPosts)
      .where(
        and(
          eq(campaignPosts.id, postId),
          eq(campaignPosts.campaignId, campaignId),
        ),
      );

    if (!post) {
      throw new NotFoundException({
        code: 'CAMPAIGN_POST_NOT_FOUND',
        message: 'Không tìm thấy bài cập nhật.',
      });
    }

    // Báo cáo chi đã công bố là chứng từ minh bạch, không được gỡ âm thầm.
    if (post.type === 'EXPENSE_REPORT') {
      throw new ConflictException({
        code: 'EXPENSE_REPORT_IMMUTABLE',
        message:
          'Không thể xóa báo cáo chi đã công bố. Hãy đăng báo cáo điều chỉnh.',
      });
    }

    await this.database.db
      .delete(campaignPosts)
      .where(eq(campaignPosts.id, postId));
  }

  /** Báo cho mọi người còn liên quan tới chiến dịch, hoặc chỉ các nhóm được chọn. */
  async notifyVolunteers(
    campaignId: string,
    message: { title: string; body: string },
    audience: readonly ApplicationStatus[] = INVOLVED,
    screen?: 'attendance' | 'registrations',
  ): Promise<void> {
    const rows = await this.database.db
      .select({ userId: campaignApplications.applicantUserId })
      .from(campaignApplications)
      .where(
        and(
          eq(campaignApplications.campaignId, campaignId),
          inArray(campaignApplications.status, [...audience]),
        ),
      );

    await this.notifications.notify(
      rows.map((row) => row.userId),
      {
        type: screen === 'attendance' ? 'ATTENDANCE' : 'CAMPAIGN',
        ...message,
        data: { campaignId, ...(screen ? { screen } : {}) },
      },
    );
  }

  private async requireManager(userId: string, campaignId: string) {
    const [campaign] = await this.database.db
      .select({
        organizationId: campaigns.organizationId,
        title: campaigns.title,
        status: campaigns.status,
      })
      .from(campaigns)
      .where(eq(campaigns.id, campaignId))
      .limit(1);

    if (!campaign) {
      throw new NotFoundException({
        code: 'CAMPAIGN_NOT_FOUND',
        message: 'Không tìm thấy chiến dịch.',
      });
    }

    await this.authorization.requirePermission(
      userId,
      campaign.organizationId,
      ORGANIZATION_PERMISSIONS.MANAGE_CAMPAIGN,
    );

    return campaign;
  }

  private async requireOpenCampaign(userId: string, campaignId: string) {
    const campaign = await this.requireManager(userId, campaignId);

    if (campaign.status === 'COMPLETED' || campaign.status === 'CANCELLED') {
      throw new ConflictException({
        code: 'CAMPAIGN_CLOSED',
        message: 'Chiến dịch đã đóng, không thể thay đổi lịch trình.',
      });
    }
  }

  private milestoneValues(dto: SaveMilestoneDto) {
    const startAt = new Date(dto.startAt);
    const endAt = dto.endAt ? new Date(dto.endAt) : null;

    if (endAt && endAt.getTime() <= startAt.getTime()) {
      throw new BadRequestException({
        code: 'INVALID_MILESTONE_TIME_RANGE',
        message: 'Thời gian kết thúc phải sau thời gian bắt đầu.',
      });
    }

    return {
      title: dto.title,
      description: dto.description ?? null,
      locationName: dto.locationName ?? null,
      startAt,
      endAt,
    };
  }

  private milestoneNotFound() {
    return new NotFoundException({
      code: 'MILESTONE_NOT_FOUND',
      message: 'Không tìm thấy mốc lịch trình.',
    });
  }
}
