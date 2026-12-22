import { Injectable, NotFoundException } from '@nestjs/common';
import {
  and,
  asc,
  count,
  desc,
  eq,
  inArray,
  sql,
  type SQL,
} from 'drizzle-orm';

import type { PaginationDto } from '../common/pagination.dto';
import { DatabaseService } from '../database/database.service';
import {
  campaignApplications,
  campaignDonationSettings,
  campaignFavorites,
  campaignMilestones,
  campaignPositions,
  campaignPosts,
  campaigns,
  donations,
  organizations,
} from '../database/schema';
import { creditedAmount } from '../donations/credited-amount';
import type { CampaignQueryDto } from './dto/campaign-content.dto';

/** Trạng thái đơn đang giữ một suất tham gia. */
export const SEAT_HOLDING_STATUSES = [
  'CONFIRMED',
  'WITHDRAW_REQUESTED',
  'PARTICIPATION_COMPLETED',
] as const;

const seatStatuses = sql.join(
  SEAT_HOLDING_STATUSES.map((status) => sql`${status}`),
  sql`, `,
);

const registeredCount = sql<number>`(
  select count(*)::int from ${campaignApplications}
  where ${campaignApplications.campaignId} = ${campaigns.id}
    and ${campaignApplications.status} in (${seatStatuses})
)`;

const donationOpen = sql<boolean>`(
  coalesce(${campaignDonationSettings.enabled}, false)
  and ${campaigns.status} in ('PUBLISHED', 'ONGOING')
  and (${campaignDonationSettings.opensAt} is null
    or now() >= ${campaignDonationSettings.opensAt})
  and (${campaignDonationSettings.closesAt} is null
    or now() <= ${campaignDonationSettings.closesAt})
)`;

const CARD = {
  id: campaigns.id,
  organizationId: campaigns.organizationId,
  organizationName: organizations.name,
  organizationVerified: sql<boolean>`${organizations.verificationStatus} = 'VERIFIED'`,
  title: campaigns.title,
  summary: campaigns.summary,
  description: campaigns.description,
  category: campaigns.category,
  city: campaigns.city,
  format: campaigns.format,
  skills: campaigns.skills,
  coverImageUrl: campaigns.coverImageUrl,
  locationName: campaigns.locationName,
  beneficiary: campaigns.beneficiary,
  startAt: campaigns.startAt,
  endAt: campaigns.endAt,
  applicationDeadline: campaigns.applicationDeadline,
  capacity: campaigns.capacity,
  registeredCount,
  featured: campaigns.featured,
  status: campaigns.status,
  recruitmentStatus: campaigns.recruitmentStatus,
  publishedAt: campaigns.publishedAt,
  donation: {
    configured: sql<boolean>`${campaignDonationSettings.campaignId} is not null`,
    open: donationOpen,
    // Bọc bằng sql để Drizzle không gộp cả nhóm thành null khi chưa cấu hình.
    goalAmountVnd: sql<
      number | null
    >`${campaignDonationSettings.goalAmountVnd}`.mapWith(
      campaignDonationSettings.goalAmountVnd,
    ),
    closesAt: sql<
      Date | null
    >`${campaignDonationSettings.closesAt}`.mapWith(
      campaignDonationSettings.closesAt,
    ),
    raisedAmountVnd: sql<number>`(
      select coalesce(sum(${creditedAmount}), 0)::float8 from ${donations}
      where ${donations.campaignId} = ${campaigns.id}
    )`,
    donorCount: sql<number>`(
      select count(distinct ${donations.donorUserId})::int from ${donations}
      where ${donations.campaignId} = ${campaigns.id} and ${creditedAmount} > 0
    )`,
  },
};

const PUBLIC_STATUSES = ['PUBLISHED', 'ONGOING', 'COMPLETED'] as const;

@Injectable()
export class CampaignCatalogService {
  constructor(private readonly database: DatabaseService) {}

  async list(query: CampaignQueryDto) {
    const conditions: SQL[] = [
      eq(organizations.status, 'ACTIVE'),
      inArray(
        campaigns.status,
        query.donation === 'any'
          ? [...PUBLIC_STATUSES]
          : ['PUBLISHED', 'ONGOING'],
      ),
    ];

    if (query.q) {
      const pattern = `%${query.q.replace(/[\\%_]/g, '\\$&')}%`;

      // `unaccent` cho phép tìm "moi truong" ra "Môi trường".
      conditions.push(sql`unaccent(concat_ws(' ',
        ${campaigns.title}, ${campaigns.summary}, ${organizations.name},
        ${campaigns.city}, ${campaigns.category}, ${campaigns.locationName}
      )) ilike unaccent(${pattern})`);
    }
    if (query.city) conditions.push(eq(campaigns.city, query.city));
    if (query.category) conditions.push(eq(campaigns.category, query.category));
    if (query.format) conditions.push(eq(campaigns.format, query.format));
    if (query.skill) {
      conditions.push(sql`${query.skill} = any(${campaigns.skills})`);
    }
    if (query.featured) {
      conditions.push(eq(campaigns.featured, query.featured === 'true'));
    }
    if (query.organizationId) {
      conditions.push(eq(campaigns.organizationId, query.organizationId));
    }
    if (query.donation === 'true') conditions.push(donationOpen);
    if (query.donation === 'any') {
      conditions.push(sql`${campaignDonationSettings.campaignId} is not null`);
    }
    if (query.volunteer === 'true') {
      conditions.push(sql`exists (select 1 from ${campaignPositions}
        where ${campaignPositions.campaignId} = ${campaigns.id}
          and ${campaignPositions.isActive})`);
    }

    const hasSeats = sql`(${campaigns.recruitmentStatus} <> 'CLOSED'
      and (${campaigns.applicationDeadline} is null or ${campaigns.applicationDeadline} > now())
      and ${registeredCount} < coalesce(${campaigns.capacity}, 2147483647))`;

    if (query.recruiting === 'OPEN') conditions.push(hasSeats);
    if (query.recruiting === 'FULL') {
      conditions.push(sql`${registeredCount} >= ${campaigns.capacity}`);
    }

    const where = and(...conditions);
    const [data, [total]] = await Promise.all([
      this.cards()
        .where(where)
        .orderBy(
          ...(query.sort === 'starting'
            ? [asc(campaigns.startAt), asc(campaigns.id)]
            : [
                desc(campaigns.featured),
                desc(campaigns.publishedAt),
                asc(campaigns.id),
              ]),
        )
        .limit(query.limit)
        .offset(query.offset),
      this.database.db
        .select({ value: count() })
        .from(campaigns)
        .innerJoin(
          organizations,
          eq(campaigns.organizationId, organizations.id),
        )
        .leftJoin(
          campaignDonationSettings,
          eq(campaignDonationSettings.campaignId, campaigns.id),
        )
        .where(where),
    ]);

    return {
      data,
      meta: { page: query.page, limit: query.limit, total: total?.value ?? 0 },
    };
  }

  async getById(campaignId: string) {
    const [campaign] = await this.database.db
      .select({
        ...CARD,
        audience: campaigns.audience,
        preparation: campaigns.preparation,
        benefits: campaigns.benefits,
        story: campaigns.story,
        galleryUrls: campaigns.galleryUrls,
        contactName: campaigns.contactName,
        contactPhone: campaigns.contactPhone,
        completedAt: campaigns.completedAt,
      })
      .from(campaigns)
      .innerJoin(organizations, eq(campaigns.organizationId, organizations.id))
      .leftJoin(
        campaignDonationSettings,
        eq(campaignDonationSettings.campaignId, campaigns.id),
      )
      .where(
        and(
          eq(campaigns.id, campaignId),
          eq(organizations.status, 'ACTIVE'),
          inArray(campaigns.status, [...PUBLIC_STATUSES]),
        ),
      )
      .limit(1);

    if (!campaign) {
      throw this.notFound();
    }

    return campaign;
  }

  async getMilestones(campaignId: string) {
    await this.ensurePublic(campaignId);

    return this.database.db
      .select()
      .from(campaignMilestones)
      .where(eq(campaignMilestones.campaignId, campaignId))
      .orderBy(asc(campaignMilestones.startAt));
  }

  async getPosts(campaignId: string, page: PaginationDto) {
    await this.ensurePublic(campaignId);

    return this.database.db
      .select({
        id: campaignPosts.id,
        type: campaignPosts.type,
        title: campaignPosts.title,
        body: campaignPosts.body,
        amountVnd: campaignPosts.amountVnd,
        imageUrls: campaignPosts.imageUrls,
        receiptUrls: campaignPosts.receiptUrls,
        createdAt: campaignPosts.createdAt,
      })
      .from(campaignPosts)
      .where(eq(campaignPosts.campaignId, campaignId))
      .orderBy(desc(campaignPosts.createdAt))
      .limit(page.limit)
      .offset(page.offset);
  }

  listFavorites(userId: string) {
    return this.cards()
      .innerJoin(
        campaignFavorites,
        and(
          eq(campaignFavorites.campaignId, campaigns.id),
          eq(campaignFavorites.userId, userId),
        ),
      )
      .where(inArray(campaigns.status, [...PUBLIC_STATUSES]))
      .orderBy(desc(campaignFavorites.createdAt))
      .limit(200);
  }

  async addFavorite(userId: string, campaignId: string): Promise<void> {
    await this.ensurePublic(campaignId);
    await this.database.db
      .insert(campaignFavorites)
      .values({ userId, campaignId })
      .onConflictDoNothing();
  }

  async removeFavorite(userId: string, campaignId: string): Promise<void> {
    await this.database.db
      .delete(campaignFavorites)
      .where(
        and(
          eq(campaignFavorites.userId, userId),
          eq(campaignFavorites.campaignId, campaignId),
        ),
      );
  }

  /** Số liệu minh bạch hiển thị ở trang Về NOI, tính từ dữ liệu thật. */
  async getStats() {
    const result = await this.database.db.execute<{
      campaigns: number;
      completedCampaigns: number;
      volunteers: number;
      serviceHours: number;
      organizations: number;
      raisedAmountVnd: number;
      reportedSpendingVnd: number;
    }>(sql`select
      (select count(*)::int from campaigns where status in ('PUBLISHED', 'ONGOING', 'COMPLETED')) as "campaigns",
      (select count(*)::int from campaigns where status = 'COMPLETED') as "completedCampaigns",
      (select count(distinct applicant_user_id)::int from campaign_applications
        where status in ('CONFIRMED', 'PARTICIPATION_COMPLETED')) as "volunteers",
      (select coalesce(floor(sum(extract(epoch from check_out_at - check_in_at)) / 3600), 0)::int
        from campaign_attendances where check_out_at is not null) as "serviceHours",
      (select count(*)::int from organizations
        where status = 'ACTIVE' and verification_status = 'VERIFIED') as "organizations",
      (select coalesce(sum(${creditedAmount}), 0)::float8 from ${donations}) as "raisedAmountVnd",
      (select coalesce(sum(amount_vnd), 0)::float8 from campaign_posts
        where type = 'EXPENSE_REPORT') as "reportedSpendingVnd"
    `);

    return result.rows[0];
  }

  listOrganizations() {
    return this.database.db
      .select({
        id: organizations.id,
        name: organizations.name,
        description: organizations.description,
        logoUrl: organizations.logoUrl,
        campaignCount: sql<number>`(
          select count(*)::int from ${campaigns}
          where ${campaigns.organizationId} = ${organizations}.id
            and ${campaigns.status} in ('PUBLISHED', 'ONGOING', 'COMPLETED')
        )`,
        categories: sql<string[]>`(
          select coalesce(array_agg(distinct ${campaigns.category}::text), '{}')
          from ${campaigns}
          where ${campaigns.organizationId} = ${organizations}.id
            and ${campaigns.category} is not null
            and ${campaigns.status} in ('PUBLISHED', 'ONGOING', 'COMPLETED')
        )`,
      })
      .from(organizations)
      .where(
        and(
          eq(organizations.status, 'ACTIVE'),
          eq(organizations.verificationStatus, 'VERIFIED'),
        ),
      )
      .orderBy(asc(organizations.name))
      .limit(200);
  }

  private cards() {
    return this.database.db
      .select(CARD)
      .from(campaigns)
      .innerJoin(organizations, eq(campaigns.organizationId, organizations.id))
      .leftJoin(
        campaignDonationSettings,
        eq(campaignDonationSettings.campaignId, campaigns.id),
      )
      .$dynamic();
  }

  private async ensurePublic(campaignId: string): Promise<void> {
    const [campaign] = await this.database.db
      .select({ id: campaigns.id })
      .from(campaigns)
      .where(
        and(
          eq(campaigns.id, campaignId),
          inArray(campaigns.status, [...PUBLIC_STATUSES]),
        ),
      )
      .limit(1);

    if (!campaign) {
      throw this.notFound();
    }
  }

  private notFound() {
    return new NotFoundException({
      code: 'CAMPAIGN_NOT_FOUND',
      message: 'Không tìm thấy chiến dịch.',
    });
  }
}
