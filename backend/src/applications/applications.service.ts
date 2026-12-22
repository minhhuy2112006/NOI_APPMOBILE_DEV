import { PointsService } from '../rewards/points.service';
import { NotificationsService } from '../notifications/notifications.service';
import {
  isSerializationFailure,
} from '../database/database-error';
import {
    ConflictException,
    Injectable,
    NotFoundException,
  } from '@nestjs/common';
  
  import {
    and,
    desc,
    eq,
    sql,
    inArray,
    lte,
  } from 'drizzle-orm';
  
  import {
    DatabaseService,
  } from '../database/database.service';
  
  import {
    campaignApplications,
    campaignPositions,
    campaigns,
    organizations,
    users,
  } from '../database/schema';
  import {
    OrganizationAuthorizationService,
  } from '../organizations/organization-authorization.service';
  
  import {
    ORGANIZATION_PERMISSIONS,
  } from '../organizations/organization-permissions';

  import type {
    ReviewCampaignApplicationDto,
  } from './dto/review-campaign-application.dto';
  import type {
    CreateCampaignApplicationDto,
  } from './dto/create-campaign-application.dto';
  
  const APPLICATION_MESSAGES: Partial<
  Record<
    (typeof campaignApplications.$inferSelect)['status'],
    { title: string; body: string }
  >
> = {
  SELECTED_PENDING_CONFIRMATION: {
    title: 'Bạn đã được chọn',
    body: 'hãy xác nhận tham gia trong 48 giờ để giữ suất.',
  },
  WAITLISTED: {
    title: 'Bạn đang ở danh sách chờ',
    body: 'ban tổ chức sẽ mời bạn khi có suất trống.',
  },
  WAITLIST_INVITED: {
    title: 'Có suất dành cho bạn',
    body: 'hãy phản hồi lời mời trong 24 giờ.',
  },
  REJECTED: {
    title: 'Đơn đăng ký chưa phù hợp',
    body: 'cảm ơn bạn đã quan tâm. Hãy thử các chiến dịch khác nhé.',
  },
  WITHDRAWN: {
    title: 'Đã duyệt yêu cầu rút',
    body: 'bạn không còn trong danh sách tham gia.',
  },
  PARTICIPATION_COMPLETED: {
    title: 'Hoàn thành chiến dịch',
    body: 'cảm ơn bạn! Điểm Phước đã được cộng vào ví.',
  },
};

@Injectable()
  export class ApplicationsService {
    constructor(
      private readonly database:
        DatabaseService,
      private readonly authorization: OrganizationAuthorizationService,
    private readonly notifications: NotificationsService,
    private readonly points: PointsService,
    ) {}
  
  async apply(
    applicantUserId: string,
    campaignId: string,
    dto: CreateCampaignApplicationDto,
  ) {
    const [campaign] = await this.database.db
      .select({
        id: campaigns.id,
        title: campaigns.title,
        createdByUserId: campaigns.createdByUserId,
        status: campaigns.status,
        recruitmentStatus: campaigns.recruitmentStatus,
        applicationDeadline: campaigns.applicationDeadline,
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

    if (campaign.status !== 'PUBLISHED') {
      throw new ConflictException({
        code: 'CAMPAIGN_NOT_ACCEPTING_APPLICATIONS',
        message: 'Chiến dịch hiện không nhận đơn ứng tuyển.',
      });
    }

    if (
      campaign.recruitmentStatus === 'CLOSED' ||
      (campaign.applicationDeadline &&
        campaign.applicationDeadline.getTime() <= Date.now())
    ) {
      throw new ConflictException({
        code: 'CAMPAIGN_RECRUITMENT_CLOSED',
        message: 'Chiến dịch đã đóng tuyển.',
      });
    }

    const [position] = await this.database.db
      .select({ id: campaignPositions.id })
      .from(campaignPositions)
      .where(
        and(
          eq(campaignPositions.id, dto.positionId),
          eq(campaignPositions.campaignId, campaignId),
          eq(campaignPositions.isActive, true),
        ),
      )
      .limit(1);

    if (!position) {
      throw new NotFoundException({
        code: 'CAMPAIGN_POSITION_NOT_AVAILABLE',
        message: 'Vị trí ứng tuyển không tồn tại hoặc không còn hoạt động.',
      });
    }

    const now = new Date();
    const waitlisted = campaign.recruitmentStatus === 'WAITLIST_ONLY';
    const values = {
      positionId: dto.positionId,
      motivation: dto.motivation ?? null,
      contactPhone: dto.contactPhone ?? null,
      skills: dto.skills ?? [],
      status: waitlisted ? ('WAITLISTED' as const) : ('PENDING_REVIEW' as const),
      waitlistedAt: waitlisted ? now : null,
    };

    /*
     * Mỗi người có một đơn cho mỗi chiến dịch. Đơn đã tự rút, từ chối lời mời
     * hoặc quá hạn xác nhận được mở lại; đơn đang xử lý hoặc bị loại thì không.
     */
    const [application] = await this.database.db
      .insert(campaignApplications)
      .values({ campaignId, applicantUserId, ...values })
      .onConflictDoUpdate({
        target: [
          campaignApplications.campaignId,
          campaignApplications.applicantUserId,
        ],
        set: {
          ...values,
          reviewNote: null,
          confirmationExpiresAt: null,
          selectedAt: null,
          confirmedAt: null,
          waitlistInvitedAt: null,
          declinedAt: null,
          confirmationExpiredAt: null,
          withdrawRequestedAt: null,
          withdrawnAt: null,
          createdAt: now,
          updatedAt: now,
        },
        setWhere: inArray(campaignApplications.status, [
          'WITHDRAWN',
          'DECLINED',
          'CONFIRMATION_EXPIRED',
        ]),
      })
      .returning();

    if (!application) {
      throw new ConflictException({
        code: 'CAMPAIGN_APPLICATION_ALREADY_EXISTS',
        message: 'Bạn đã có đơn ứng tuyển cho chiến dịch này.',
      });
    }

    await this.notifications.notify(campaign.createdByUserId, {
      type: 'SYSTEM',
      title: 'Có đơn đăng ký mới',
      body: `"${campaign.title}" vừa nhận thêm một đơn đăng ký tình nguyện.`,
      data: { managedCampaignId: campaignId },
    });

    return application;
  }
  
    async getMine(
      applicantUserId: string,
    ) {
      return this.database.db
        .select({
          id:
            campaignApplications.id,
  
          campaignId:
            campaignApplications.campaignId,
  
          campaignTitle: campaigns.title,
        campaignCategory: campaigns.category,
        campaignCoverImageUrl: campaigns.coverImageUrl,
        campaignCity: campaigns.city,
        campaignLocationName: campaigns.locationName,
        campaignStartAt: campaigns.startAt,
        campaignEndAt: campaigns.endAt,
        campaignStatus: campaigns.status,
        organizationName: organizations.name,
        contactName: campaigns.contactName,
        contactPhone: campaigns.contactPhone,
        reviewNote: campaignApplications.reviewNote,
        rejectedAt: campaignApplications.rejectedAt,
        withdrawnAt: campaignApplications.withdrawnAt,
        participationCompletedAt: campaignApplications.participationCompletedAt,
  
          positionId:
            campaignApplications.positionId,
  
          positionName:
            campaignPositions.name,
  
          motivation:
            campaignApplications.motivation,
  
          status:
            campaignApplications.status,
  
          confirmationExpiresAt:
            campaignApplications
              .confirmationExpiresAt,
  
          selectedAt:
            campaignApplications.selectedAt,
  
          confirmedAt:
            campaignApplications.confirmedAt,
  
          waitlistedAt:
            campaignApplications.waitlistedAt,
  
          createdAt:
            campaignApplications.createdAt,
  
          updatedAt:
            campaignApplications.updatedAt,
        })
        .from(
          campaignApplications,
        )
        .innerJoin(
          campaigns,
          eq(
            campaignApplications.campaignId,
            campaigns.id,
          ),
        )
        .innerJoin(
          campaignPositions,
          eq(
            campaignApplications.positionId,
            campaignPositions.id,
          ),
        )
        .innerJoin(organizations, eq(campaigns.organizationId, organizations.id))
      .where(
          eq(
            campaignApplications.applicantUserId,
            applicantUserId,
          ),
        )
        .orderBy(
          desc(
            campaignApplications.createdAt,
          ),
        );
    }

    async getCampaignApplications(
        requestingUserId: string,
        campaignId: string,
      ) {
        const campaign =
          await this.getCampaignForManagement(
            campaignId,
          );
      
        // Chỉ người có quyền quản lý campaign mới được xem đơn ứng tuyển.
        await this.authorization
          .requirePermission(
            requestingUserId,
            campaign.organizationId,
            ORGANIZATION_PERMISSIONS
              .MANAGE_CAMPAIGN,
          );
      
        return this.database.db
          .select({
            id:
              campaignApplications.id,
      
            campaignId:
              campaignApplications.campaignId,
      
            positionId:
              campaignApplications.positionId,
      
            positionName:
              campaignPositions.name,
      
            applicantUserId:
              campaignApplications
                .applicantUserId,
      
            applicantName:
              users.name,
      
            applicantEmail: users.email,
        applicantAvatarUrl: users.avatarUrl,
        applicantCity: users.city,
        contactPhone: campaignApplications.contactPhone,
        skills: campaignApplications.skills,
        reviewNote: campaignApplications.reviewNote,
        withdrawRequestedAt: campaignApplications.withdrawRequestedAt,
      
            motivation:
              campaignApplications.motivation,
      
            status:
              campaignApplications.status,
      
            confirmationExpiresAt:
              campaignApplications
                .confirmationExpiresAt,
      
            selectedAt:
              campaignApplications.selectedAt,
      
            confirmedAt:
              campaignApplications.confirmedAt,
      
            waitlistedAt:
              campaignApplications.waitlistedAt,
      
            rejectedAt:
              campaignApplications.rejectedAt,
      
            createdAt:
              campaignApplications.createdAt,
          })
          .from(
            campaignApplications,
          )
          .innerJoin(
            users,
            eq(
              campaignApplications
                .applicantUserId,
              users.id,
            ),
          )
          .innerJoin(
            campaignPositions,
            eq(
              campaignApplications.positionId,
              campaignPositions.id,
            ),
          )
          .where(
            eq(
              campaignApplications.campaignId,
              campaignId,
            ),
          )
          .orderBy(
            desc(
              campaignApplications.createdAt,
            ),
          );
    }

    async review(
        requestingUserId: string,
        campaignId: string,
        applicationId: string,
        dto: ReviewCampaignApplicationDto,
      ) {
        const campaign =
          await this.getCampaignForManagement(
            campaignId,
          );
      
        // Chỉ BTC có MANAGE_CAMPAIGN mới được xét đơn.
        await this.authorization
          .requirePermission(
            requestingUserId,
            campaign.organizationId,
            ORGANIZATION_PERMISSIONS
              .MANAGE_CAMPAIGN,
          );
      
        /*
         * Khi campaign đã bắt đầu hoặc kết thúc
         * thì không tiếp tục xét đơn mới.
         *
         * Recruitment có thể CLOSED nhưng campaign vẫn PUBLISHED:
         * trường hợp đó BTC vẫn được xử lý các đơn đã nộp trước đó.
         */
        if (
          campaign.status !== 'PUBLISHED'
        ) {
          throw new ConflictException({
            code:
              'CAMPAIGN_APPLICATION_REVIEW_CLOSED',
      
            message:
              'Chỉ chiến dịch đã publish và chưa bắt đầu mới được xét đơn ứng tuyển.',
          });
        }
      
        const [application] =
          await this.database.db
            .select({
              id:
                campaignApplications.id,
      
              campaignId:
                campaignApplications.campaignId,
      
              status:
                campaignApplications.status,
            })
            .from(
              campaignApplications,
            )
            .where(
              and(
                eq(
                  campaignApplications.id,
                  applicationId,
                ),
      
                // Không cho dùng application của campaign khác.
                eq(
                  campaignApplications.campaignId,
                  campaignId,
                ),
              ),
            )
            .limit(1);
      
        if (!application) {
          throw new NotFoundException({
            code:
              'CAMPAIGN_APPLICATION_NOT_FOUND',
      
            message:
              'Không tìm thấy đơn ứng tuyển.',
          });
        }
      
        /*
         * Review thông thường chỉ được áp dụng
         * cho đơn đang chờ BTC xét.
         */
        if (
          application.status !==
          'PENDING_REVIEW'
        ) {
          throw new ConflictException({
            code:
              'CAMPAIGN_APPLICATION_NOT_REVIEWABLE',
      
            message:
              'Đơn ứng tuyển không còn ở trạng thái chờ xét.',
          });
        }
      
        const now =
          new Date();
      
        if (
          dto.action === 'SELECT'
        ) {
          /*
           * Người được chọn có 48 giờ để xác nhận.
           *
           * Đây mới chỉ là "được chọn",
           * chưa phải CONFIRMED và chưa chiếm slot.
           */
          const confirmationExpiresAt =
            new Date(
              now.getTime()
              + 48 * 60 * 60 * 1000,
            );
      
          const [updated] =
            await this.database.db
              .update(
                campaignApplications,
              )
              .set({
                status:
                  'SELECTED_PENDING_CONFIRMATION',
      
                selectedAt:
                  now,
      
                confirmationExpiresAt,
      
                reviewNote: dto.reviewNote ?? null,
            updatedAt: now,
              })
              .where(
                and(
                  eq(
                    campaignApplications.id,
                    applicationId,
                  ),
      
                  /*
                   * Conditional update giúp tránh
                   * hai BTC cùng xét một đơn.
                   */
                  eq(
                    campaignApplications.status,
                    'PENDING_REVIEW',
                  ),
                ),
              )
              .returning();
      
          if (!updated) {
            throw new ConflictException({
              code:
                'CAMPAIGN_APPLICATION_STATE_CONFLICT',
      
              message:
                'Đơn ứng tuyển đã được xử lý bởi thao tác khác.',
            });
          }
      
          return this.announce(updated);
        }
      
        if (
          dto.action === 'WAITLIST'
        ) {
          const [updated] =
            await this.database.db
              .update(
                campaignApplications,
              )
              .set({
                status:
                  'WAITLISTED',
      
                waitlistedAt:
                  now,
      
                reviewNote: dto.reviewNote ?? null,
            updatedAt: now,
              })
              .where(
                and(
                  eq(
                    campaignApplications.id,
                    applicationId,
                  ),
      
                  eq(
                    campaignApplications.status,
                    'PENDING_REVIEW',
                  ),
                ),
              )
              .returning();
      
          if (!updated) {
            throw new ConflictException({
              code:
                'CAMPAIGN_APPLICATION_STATE_CONFLICT',
      
              message:
                'Đơn ứng tuyển đã được xử lý bởi thao tác khác.',
            });
          }
      
          return this.announce(updated);
        }
      
        /*
         * Trường hợp còn lại sau validation DTO là REJECT.
         */
        const [updated] =
          await this.database.db
            .update(
              campaignApplications,
            )
            .set({
              status:
                'REJECTED',
      
              rejectedAt:
                now,
      
              reviewNote: dto.reviewNote ?? null,
            updatedAt: now,
            })
            .where(
              and(
                eq(
                  campaignApplications.id,
                  applicationId,
                ),
      
                eq(
                  campaignApplications.status,
                  'PENDING_REVIEW',
                ),
              ),
            )
            .returning();
      
        if (!updated) {
          throw new ConflictException({
            code:
              'CAMPAIGN_APPLICATION_STATE_CONFLICT',
      
            message:
              'Đơn ứng tuyển đã được xử lý bởi thao tác khác.',
          });
        }
      
        return this.announce(updated);
    
    }

    private async getCampaignForManagement(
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
      
        return campaign;
    }

    async confirm(
        applicantUserId: string,
        applicationId: string,
      ) {
        try {
          /*
           * SERIALIZABLE rất quan trọng ở đây.
           *
           * Nếu chỉ còn 1 slot mà 2 TNV bấm xác nhận cùng lúc,
           * PostgreSQL sẽ không cho cả hai transaction cùng thành công.
           */
          const result =
            await this.database.db.transaction(
              async (tx) => {
                const [application] =
                  await tx
                    .select({
                      id:
                        campaignApplications.id,
      
                      campaignId:
                        campaignApplications
                          .campaignId,
      
                      positionId:
                        campaignApplications
                          .positionId,
      
                      applicantUserId:
                        campaignApplications
                          .applicantUserId,
      
                      status:
                        campaignApplications.status,
      
                      confirmationExpiresAt:
                        campaignApplications
                          .confirmationExpiresAt,
      
                      campaignStatus:
                        campaigns.status,
      
                      campaignCapacity:
                        campaigns.capacity,
      
                      positionCapacity:
                        campaignPositions.capacity,
      
                      positionCampaignId:
                        campaignPositions
                          .campaignId,
                    })
                    .from(
                      campaignApplications,
                    )
                    .innerJoin(
                      campaigns,
                      eq(
                        campaignApplications
                          .campaignId,
                        campaigns.id,
                      ),
                    )
                    .innerJoin(
                      campaignPositions,
                      eq(
                        campaignApplications
                          .positionId,
                        campaignPositions.id,
                      ),
                    )
                    .where(
                      and(
                        eq(
                          campaignApplications.id,
                          applicationId,
                        ),
      
                        /*
                         * Chỉ chủ sở hữu application
                         * mới được xác nhận đơn của mình.
                         */
                        eq(
                          campaignApplications
                            .applicantUserId,
                          applicantUserId,
                        ),
                      ),
                    )
                    .limit(1);
      
                if (!application) {
                  throw new NotFoundException({
                    code:
                      'CAMPAIGN_APPLICATION_NOT_FOUND',
      
                    message:
                      'Không tìm thấy đơn ứng tuyển.',
                  });
                }
      
                /*
                 * Bảo vệ dữ liệu:
                 * position phải thật sự thuộc campaign
                 * của application.
                 */
                if (
                  application.positionCampaignId
                  !== application.campaignId
                ) {
                  throw new ConflictException({
                    code:
                      'CAMPAIGN_APPLICATION_POSITION_MISMATCH',
      
                    message:
                      'Dữ liệu vị trí ứng tuyển không hợp lệ.',
                  });
                }
      
                if (
                  application.status !==
                  'SELECTED_PENDING_CONFIRMATION'
                ) {
                  throw new ConflictException({
                    code:
                      'CAMPAIGN_APPLICATION_NOT_CONFIRMABLE',
      
                    message:
                      'Đơn ứng tuyển hiện không thể xác nhận.',
                  });
                }
      
                /*
                 * Không cho xác nhận sau khi campaign
                 * đã bắt đầu hoặc kết thúc.
                 */
                if (
                  application.campaignStatus
                  !== 'PUBLISHED'
                ) {
                  throw new ConflictException({
                    code:
                      'CAMPAIGN_NOT_CONFIRMABLE',
      
                    message:
                      'Chiến dịch hiện không còn nhận xác nhận tham gia.',
                  });
                }
      
                const now =
                  new Date();
      
                /*
                 * Application được SELECT phải có hạn xác nhận.
                 */
                if (
                  !application
                    .confirmationExpiresAt
                ) {
                  throw new ConflictException({
                    code:
                      'CONFIRMATION_DEADLINE_MISSING',
      
                    message:
                      'Đơn ứng tuyển không có thời hạn xác nhận hợp lệ.',
                  });
                }
      
                /*
                 * Nếu đã quá hạn:
                 * chuyển luôn sang CONFIRMATION_EXPIRED.
                 *
                 * Không throw ngay trong transaction,
                 * vì throw sẽ rollback cả việc cập nhật EXPIRED.
                 */
                if (
                  application
                    .confirmationExpiresAt
                    .getTime()
                  <= now.getTime()
                ) {
                  const [expired] =
                    await tx
                      .update(
                        campaignApplications,
                      )
                      .set({
                        status:
                          'CONFIRMATION_EXPIRED',
      
                        confirmationExpiredAt:
                          now,
      
                        updatedAt:
                          now,
                      })
                      .where(
                        and(
                          eq(
                            campaignApplications.id,
                            applicationId,
                          ),
      
                          eq(
                            campaignApplications.status,
                            'SELECTED_PENDING_CONFIRMATION',
                          ),
                        ),
                      )
                      .returning();
      
                  if (!expired) {
                    throw new ConflictException({
                      code:
                        'CAMPAIGN_APPLICATION_STATE_CONFLICT',
      
                      message:
                        'Trạng thái đơn ứng tuyển đã thay đổi.',
                    });
                  }
      
                  return {
                    type:
                      'EXPIRED' as const,
                  };
                }
      
                if (
                  application.campaignCapacity
                  === null
                ) {
                  throw new ConflictException({
                    code:
                      'CAMPAIGN_CAPACITY_NOT_CONFIGURED',
      
                    message:
                      'Chiến dịch chưa được cấu hình số lượng TNV.',
                  });
                }
      
                /*
                 * Chỉ CONFIRMED mới được tính là đã chiếm slot.
                 */
                const [campaignCount] =
                  await tx
                    .select({
                      count:
                        sql<number>`
                          count(*)::int
                        `,
                    })
                    .from(
                      campaignApplications,
                    )
                    .where(
                      and(
                        eq(
                          campaignApplications
                            .campaignId,
                          application.campaignId,
                        ),
      
                        inArray(
                          campaignApplications.status,
                          [
                            'CONFIRMED',
                            'WITHDRAW_REQUESTED',
                          ],
                        ),
                      ),
                    );
      
                if (
                  campaignCount.count
                  >= application
                    .campaignCapacity
                ) {
                  return {
                    type:
                      'CAMPAIGN_FULL' as const,
                  };
                }
      
                /*
                 * Ngoài trần toàn campaign,
                 * còn phải kiểm tra capacity riêng của position.
                 */
                const [positionCount] =
                  await tx
                    .select({
                      count:
                        sql<number>`
                          count(*)::int
                        `,
                    })
                    .from(
                      campaignApplications,
                    )
                    .where(
                      and(
                        eq(
                          campaignApplications
                            .positionId,
                          application.positionId,
                        ),
      
                        inArray(
                          campaignApplications.status,
                          [
                            'CONFIRMED',
                            'WITHDRAW_REQUESTED',
                          ],
                        ),
                      ),
                    );
      
                if (
                  positionCount.count
                  >= application
                    .positionCapacity
                ) {
                  return {
                    type:
                      'POSITION_FULL' as const,
                  };
                }
      
                /*
                 * Chỉ sau khi cả hai capacity đều còn chỗ
                 * mới chuyển application thành CONFIRMED.
                 */
                const [confirmed] =
                  await tx
                    .update(
                      campaignApplications,
                    )
                    .set({
                      status:
                        'CONFIRMED',
      
                      confirmedAt:
                        now,
                      
                    // Đã xác nhận xong thì deadline cũ không còn ý nghĩa.
                      confirmationExpiresAt:
                        null,

                      updatedAt:
                        now,
                    })
                    .where(
                      and(
                        eq(
                          campaignApplications.id,
                          applicationId,
                        ),
      
                        /*
                         * Conditional update:
                         * tránh cùng một application
                         * được xác nhận hai lần.
                         */
                        eq(
                          campaignApplications.status,
                          'SELECTED_PENDING_CONFIRMATION',
                        ),
                      ),
                    )
                    .returning();
      
                if (!confirmed) {
                  throw new ConflictException({
                    code:
                      'CAMPAIGN_APPLICATION_STATE_CONFLICT',
      
                    message:
                      'Đơn ứng tuyển đã được xử lý bởi thao tác khác.',
                  });
                }
      
                return {
                  type:
                    'CONFIRMED' as const,
      
                  application:
                    confirmed,
                };
              },
              {
                /*
                 * Mức cô lập cao để bảo vệ
                 * capacity khi có request đồng thời.
                 */
                isolationLevel:
                  'serializable',
      
                accessMode:
                  'read write',
              },
            );
      
          /*
           * Các lỗi business này được throw SAU transaction
           * để những thay đổi cần commit như EXPIRED không bị rollback.
           */
          if (
            result.type === 'EXPIRED'
          ) {
            throw new ConflictException({
              code:
                'APPLICATION_CONFIRMATION_EXPIRED',
      
              message:
                'Thời hạn xác nhận tham gia đã hết.',
            });
          }
      
          if (
            result.type ===
            'CAMPAIGN_FULL'
          ) {
            throw new ConflictException({
              code:
                'CAMPAIGN_CAPACITY_FULL',
      
              message:
                'Chiến dịch đã đủ số lượng tình nguyện viên.',
            });
          }
      
          if (
            result.type ===
            'POSITION_FULL'
          ) {
            throw new ConflictException({
              code:
                'CAMPAIGN_POSITION_CAPACITY_FULL',
      
              message:
                'Vị trí này đã đủ số lượng tình nguyện viên.',
            });
          }
      
          return result.application;
        } catch (error: unknown) {
          /*
           * PostgreSQL có thể hủy một transaction
           * khi phát hiện xung đột SERIALIZABLE.
           *
           * 40001 = serialization_failure.
           */
          if (
            isSerializationFailure(error)
          ) {
            throw new ConflictException({
              code:
                'CAMPAIGN_CONFIRMATION_CONFLICT',
      
              message:
                'Có người khác vừa xác nhận suất cùng lúc. Vui lòng thử lại.',
            });
          }
      
          throw error;
        }
    }

    async decline(
        applicantUserId: string,
        applicationId: string,
      ) {
        const [application] =
          await this.database.db
            .select({
              id:
                campaignApplications.id,
      
              status:
                campaignApplications.status,
            })
            .from(campaignApplications)
            .where(
              and(
                eq(
                  campaignApplications.id,
                  applicationId,
                ),
      
                // Chỉ chủ application mới được từ chối.
                eq(
                  campaignApplications.applicantUserId,
                  applicantUserId,
                ),
              ),
            )
            .limit(1);
      
        if (!application) {
          throw new NotFoundException({
            code:
              'CAMPAIGN_APPLICATION_NOT_FOUND',
      
            message:
              'Không tìm thấy đơn ứng tuyển.',
          });
        }
      
        /*
         * User chỉ được decline khi đã được chọn
         * hoặc vừa được mời từ waitlist.
         */
        if (
          application.status !==
            'SELECTED_PENDING_CONFIRMATION'
          &&
          application.status !==
            'WAITLIST_INVITED'
        ) {
          throw new ConflictException({
            code:
              'CAMPAIGN_APPLICATION_NOT_DECLINABLE',
      
            message:
              'Đơn ứng tuyển hiện không thể từ chối.',
          });
        }
      
        const currentStatus =
          application.status;
      
        const now =
          new Date();
      
        const [updated] =
          await this.database.db
            .update(
              campaignApplications,
            )
            .set({
              status:
                'DECLINED',
      
              declinedAt:
                now,
      
              confirmationExpiresAt:
                null,
      
              updatedAt:
                now,
            })
            .where(
              and(
                eq(
                  campaignApplications.id,
                  applicationId,
                ),
      
                // Tránh 2 request cùng xử lý application.
                eq(
                  campaignApplications.status,
                  currentStatus,
                ),
              ),
            )
            .returning();
      
        if (!updated) {
          throw new ConflictException({
            code:
              'CAMPAIGN_APPLICATION_STATE_CONFLICT',
      
            message:
              'Trạng thái đơn ứng tuyển đã thay đổi.',
          });
        }
      
        return updated;
    }

    async inviteFromWaitlist(
        requestingUserId: string,
        campaignId: string,
        applicationId: string,
      ) {
        const campaign =
          await this.getCampaignForManagement(
            campaignId,
          );
      
        // Chỉ BTC có quyền quản lý campaign mới được mời waitlist.
        await this.authorization
          .requirePermission(
            requestingUserId,
            campaign.organizationId,
            ORGANIZATION_PERMISSIONS
              .MANAGE_CAMPAIGN,
          );
      
        if (
          campaign.status !== 'PUBLISHED'
        ) {
          throw new ConflictException({
            code:
              'CAMPAIGN_WAITLIST_INVITATION_CLOSED',
      
            message:
              'Chỉ chiến dịch đã publish và chưa bắt đầu mới được mời từ danh sách chờ.',
          });
        }
      
        const [application] =
          await this.database.db
            .select({
              id:
                campaignApplications.id,
      
              status:
                campaignApplications.status,
            })
            .from(campaignApplications)
            .where(
              and(
                eq(
                  campaignApplications.id,
                  applicationId,
                ),
      
                // Không cho dùng application của campaign khác.
                eq(
                  campaignApplications.campaignId,
                  campaignId,
                ),
              ),
            )
            .limit(1);
      
        if (!application) {
          throw new NotFoundException({
            code:
              'CAMPAIGN_APPLICATION_NOT_FOUND',
      
            message:
              'Không tìm thấy đơn ứng tuyển.',
          });
        }
      
        if (
          application.status !==
          'WAITLISTED'
        ) {
          throw new ConflictException({
            code:
              'CAMPAIGN_APPLICATION_NOT_WAITLISTED',
      
            message:
              'Chỉ application đang trong danh sách chờ mới được mời.',
          });
        }
      
        const now =
          new Date();
      
        /*
         * Cho user 24 giờ để phản hồi lời mời từ waitlist.
         *
         * Đây chưa phải thời hạn confirm cuối cùng.
         */
        const waitlistInviteExpiresAt =
          new Date(
            now.getTime()
            + 24 * 60 * 60 * 1000,
          );
      
        const [updated] =
          await this.database.db
            .update(
              campaignApplications,
            )
            .set({
              status:
                'WAITLIST_INVITED',
      
              waitlistInvitedAt:
                now,
      
              confirmationExpiresAt:
                waitlistInviteExpiresAt,
      
              updatedAt:
                now,
            })
            .where(
              and(
                eq(
                  campaignApplications.id,
                  applicationId,
                ),
      
                eq(
                  campaignApplications.status,
                  'WAITLISTED',
                ),
              ),
            )
            .returning();
      
        if (!updated) {
          throw new ConflictException({
            code:
              'CAMPAIGN_APPLICATION_STATE_CONFLICT',
      
            message:
              'Application đã được xử lý bởi thao tác khác.',
          });
        }
      
        return this.announce(updated);
    }

    async acceptWaitlistInvite(
        applicantUserId: string,
        applicationId: string,
      ) {
        const [application] =
          await this.database.db
            .select({
              id:
                campaignApplications.id,
      
              status:
                campaignApplications.status,
      
              confirmationExpiresAt:
                campaignApplications
                  .confirmationExpiresAt,
            })
            .from(campaignApplications)
            .where(
              and(
                eq(
                  campaignApplications.id,
                  applicationId,
                ),
      
                // Chỉ đúng applicant mới được accept.
                eq(
                  campaignApplications.applicantUserId,
                  applicantUserId,
                ),
              ),
            )
            .limit(1);
      
        if (!application) {
          throw new NotFoundException({
            code:
              'CAMPAIGN_APPLICATION_NOT_FOUND',
      
            message:
              'Không tìm thấy đơn ứng tuyển.',
          });
        }
      
        if (
          application.status !==
          'WAITLIST_INVITED'
        ) {
          throw new ConflictException({
            code:
              'WAITLIST_INVITATION_NOT_ACCEPTABLE',
      
            message:
              'Lời mời từ danh sách chờ hiện không thể chấp nhận.',
          });
        }
      
        const now =
          new Date();
      
        /*
         * Nếu user phản hồi quá trễ,
         * đánh dấu lời mời đã hết hiệu lực.
         */
        if (
          !application.confirmationExpiresAt
          ||
          application.confirmationExpiresAt
            .getTime() <= now.getTime()
        ) {
          await this.database.db
            .update(
              campaignApplications,
            )
            .set({
              status:
                'CONFIRMATION_EXPIRED',
      
              confirmationExpiredAt:
                now,
      
              updatedAt:
                now,
            })
            .where(
              and(
                eq(
                  campaignApplications.id,
                  applicationId,
                ),
      
                eq(
                  campaignApplications.status,
                  'WAITLIST_INVITED',
                ),
              ),
            );
      
          throw new ConflictException({
            code:
              'WAITLIST_INVITATION_EXPIRED',
      
            message:
              'Lời mời từ danh sách chờ đã hết hạn.',
          });
        }
      
        /*
         * Sau khi accept waitlist invite,
         * user trở thành người đã được SELECT
         * và có thêm 48 giờ để xác nhận tham gia chính thức.
         *
         * Vẫn chưa chiếm slot ở bước này.
         */
        const finalConfirmationExpiresAt =
          new Date(
            now.getTime()
            + 48 * 60 * 60 * 1000,
          );
      
        const [updated] =
          await this.database.db
            .update(
              campaignApplications,
            )
            .set({
              status:
                'SELECTED_PENDING_CONFIRMATION',
      
              selectedAt:
                now,
      
              confirmationExpiresAt:
                finalConfirmationExpiresAt,
      
              updatedAt:
                now,
            })
            .where(
              and(
                eq(
                  campaignApplications.id,
                  applicationId,
                ),
      
                eq(
                  campaignApplications.status,
                  'WAITLIST_INVITED',
                ),
              ),
            )
            .returning();
      
        if (!updated) {
          throw new ConflictException({
            code:
              'CAMPAIGN_APPLICATION_STATE_CONFLICT',
      
            message:
              'Application đã được xử lý bởi thao tác khác.',
          });
        }
      
        return updated;
    }

    async expireDueConfirmations() {
        const now =
          new Date();
      
        /*
         * Sau này BullMQ / scheduled job chỉ cần gọi method này.
         *
         * Hiện tại chưa tự động hóa background.
         */
        return this.database.db
          .update(
            campaignApplications,
          )
          .set({
            status:
              'CONFIRMATION_EXPIRED',
      
            confirmationExpiredAt:
              now,
      
            updatedAt:
              now,
          })
          .where(
            and(
              inArray(
                campaignApplications.status,
                [
                  'SELECTED_PENDING_CONFIRMATION',
                  'WAITLIST_INVITED',
                ],
              ),
      
              lte(
                campaignApplications
                  .confirmationExpiresAt,
                now,
              ),
            ),
          )
          .returning({
            id:
              campaignApplications.id,
      
            status:
              campaignApplications.status,
          });
    }

  /**
   * Chưa giữ suất thì rút được ngay; đã xác nhận tham gia thì cần
   * ban tổ chức đồng ý để kịp sắp xếp người thay.
   */
  async requestWithdrawal(applicantUserId: string, applicationId: string) {
    const [application] = await this.database.db
      .select({
        status: campaignApplications.status,
        campaignId: campaigns.id,
        campaignTitle: campaigns.title,
        campaignStatus: campaigns.status,
        campaignOwnerId: campaigns.createdByUserId,
      })
      .from(campaignApplications)
      .innerJoin(campaigns, eq(campaignApplications.campaignId, campaigns.id))
      .where(
        and(
          eq(campaignApplications.id, applicationId),
          eq(campaignApplications.applicantUserId, applicantUserId),
        ),
      )
      .limit(1);

    if (!application) {
      throw new NotFoundException({
        code: 'CAMPAIGN_APPLICATION_NOT_FOUND',
        message: 'Không tìm thấy đơn tham gia.',
      });
    }

    const immediate = [
      'PENDING_REVIEW',
      'WAITLISTED',
      'WAITLIST_INVITED',
      'SELECTED_PENDING_CONFIRMATION',
    ].includes(application.status);

    if (!immediate && application.status !== 'CONFIRMED') {
      throw new ConflictException({
        code: 'CAMPAIGN_APPLICATION_NOT_WITHDRAWABLE',
        message: 'Đơn tham gia hiện không thể rút.',
      });
    }

    if (
      !immediate &&
      application.campaignStatus !== 'PUBLISHED' &&
      application.campaignStatus !== 'ONGOING'
    ) {
      throw new ConflictException({
        code: 'CAMPAIGN_WITHDRAWAL_CLOSED',
        message: 'Chiến dịch hiện không còn nhận yêu cầu rút.',
      });
    }

    const now = new Date();
    const [updated] = await this.database.db
      .update(campaignApplications)
      .set(
        immediate
          ? {
              status: 'WITHDRAWN',
              withdrawnAt: now,
              confirmationExpiresAt: null,
              updatedAt: now,
            }
          : {
              status: 'WITHDRAW_REQUESTED',
              withdrawRequestedAt: now,
              updatedAt: now,
            },
      )
      .where(
        and(
          eq(campaignApplications.id, applicationId),
          eq(campaignApplications.status, application.status),
        ),
      )
      .returning();

    if (!updated) {
      throw new ConflictException({
        code: 'CAMPAIGN_APPLICATION_STATE_CONFLICT',
        message: 'Trạng thái đơn tham gia đã thay đổi.',
      });
    }

    if (!immediate) {
      await this.notifications.notify(application.campaignOwnerId, {
        type: 'SYSTEM',
        title: 'Yêu cầu rút tham gia',
        body: `Có tình nguyện viên xin rút khỏi "${application.campaignTitle}".`,
        data: { managedCampaignId: application.campaignId },
      });
    }

    return updated;
  }

    async approveWithdrawal(
        requestingUserId: string,
        campaignId: string,
        applicationId: string,
      ) {
        const campaign =
          await this.getCampaignForManagement(
            campaignId,
          );
      
        // Chỉ BTC có MANAGE_CAMPAIGN mới được duyệt yêu cầu rút.
        await this.authorization
          .requirePermission(
            requestingUserId,
            campaign.organizationId,
            ORGANIZATION_PERMISSIONS
              .MANAGE_CAMPAIGN,
          );
      
        /*
         * Chỉ xử lý withdrawal khi campaign
         * chưa kết thúc nghiệp vụ.
         */
        if (
          campaign.status !== 'PUBLISHED'
          &&
          campaign.status !== 'ONGOING'
        ) {
          throw new ConflictException({
            code:
              'CAMPAIGN_WITHDRAWAL_REVIEW_CLOSED',
      
            message:
              'Chiến dịch hiện không còn xử lý yêu cầu rút.',
          });
        }
      
        const [application] =
          await this.database.db
            .select({
              id:
                campaignApplications.id,
      
              status:
                campaignApplications.status,
            })
            .from(
              campaignApplications,
            )
            .where(
              and(
                eq(
                  campaignApplications.id,
                  applicationId,
                ),
      
                // Application phải thuộc đúng campaign đang quản lý.
                eq(
                  campaignApplications.campaignId,
                  campaignId,
                ),
              ),
            )
            .limit(1);
      
        if (!application) {
          throw new NotFoundException({
            code:
              'CAMPAIGN_APPLICATION_NOT_FOUND',
      
            message:
              'Không tìm thấy đơn tham gia.',
          });
        }
      
        if (
          application.status !==
          'WITHDRAW_REQUESTED'
        ) {
          throw new ConflictException({
            code:
              'WITHDRAWAL_REQUEST_NOT_REVIEWABLE',
      
            message:
              'Đơn này không có yêu cầu rút đang chờ xử lý.',
          });
        }
      
        const now =
          new Date();
      
        const [updated] =
          await this.database.db
            .update(
              campaignApplications,
            )
            .set({
              status:
                'WITHDRAWN',
      
              withdrawnAt:
                now,
      
              updatedAt:
                now,
            })
            .where(
              and(
                eq(
                  campaignApplications.id,
                  applicationId,
                ),
      
                eq(
                  campaignApplications.status,
                  'WITHDRAW_REQUESTED',
                ),
              ),
            )
            .returning();
      
        if (!updated) {
          throw new ConflictException({
            code:
              'CAMPAIGN_APPLICATION_STATE_CONFLICT',
      
            message:
              'Yêu cầu rút đã được xử lý bởi thao tác khác.',
          });
        }
      
        return this.announce(updated);
    }

    async completeParticipation(
        requestingUserId: string,
        campaignId: string,
        applicationId: string,
      ) {
        const campaign =
          await this.getCampaignForManagement(
            campaignId,
          );
      
        /*
         * Chỉ BTC có quyền quản lý campaign
         * mới được xác nhận TNV hoàn thành tham gia.
         */
        await this.authorization
          .requirePermission(
            requestingUserId,
            campaign.organizationId,
            ORGANIZATION_PERMISSIONS
              .MANAGE_CAMPAIGN,
          );
      
        /*
         * Chỉ xử lý completion sau khi
         * toàn campaign đã được đánh dấu COMPLETED.
         */
        if (
          campaign.status !==
          'COMPLETED'
        ) {
          throw new ConflictException({
            code:
              'CAMPAIGN_NOT_COMPLETED',
      
            message:
              'Chỉ được xác nhận hoàn thành tham gia sau khi chiến dịch đã kết thúc.',
          });
        }
      
        const [application] =
          await this.database.db
            .select({
              id:
                campaignApplications.id,
      
              campaignId:
                campaignApplications
                  .campaignId,
      
              status:
                campaignApplications.status,
            })
            .from(
              campaignApplications,
            )
            .where(
              and(
                eq(
                  campaignApplications.id,
                  applicationId,
                ),
      
                /*
                 * Application phải thuộc đúng campaign
                 * mà BTC đang quản lý.
                 */
                eq(
                  campaignApplications.campaignId,
                  campaignId,
                ),
              ),
            )
            .limit(1);
      
        if (!application) {
          throw new NotFoundException({
            code:
              'CAMPAIGN_APPLICATION_NOT_FOUND',
      
            message:
              'Không tìm thấy đơn tham gia.',
          });
        }
      
        /*
         * Chỉ TNV đã CONFIRMED mới có thể
         * được xác nhận hoàn thành tham gia.
         *
         * WAITLISTED / REJECTED / WITHDRAWN...
         * tuyệt đối không đi vào trạng thái này.
         */
        if (
          application.status !==
          'CONFIRMED'
        ) {
          throw new ConflictException({
            code:
              'PARTICIPATION_NOT_COMPLETABLE',
      
            message:
              'Chỉ tình nguyện viên đã xác nhận tham gia mới được đánh dấu hoàn thành.',
          });
        }
      
        const now =
          new Date();
      
        const [updated] =
          await this.database.db
            .update(
              campaignApplications,
            )
            .set({
              status:
                'PARTICIPATION_COMPLETED',
      
              participationCompletedAt:
                now,
      
              updatedAt:
                now,
            })
            .where(
              and(
                eq(
                  campaignApplications.id,
                  applicationId,
                ),
      
                /*
                 * Conditional update giúp tránh
                 * hai BTC cùng hoàn thành một application.
                 */
                eq(
                  campaignApplications.status,
                  'CONFIRMED',
                ),
              ),
            )
            .returning();
      
        if (!updated) {
          throw new ConflictException({
            code:
              'CAMPAIGN_APPLICATION_STATE_CONFLICT',
      
            message:
              'Trạng thái đơn tham gia đã thay đổi.',
          });
        }
      
        /*
         * Không cộng điểm tại đây.
         * Points sẽ được xử lý bằng ledger ở Phase 9.
         */
        await this.points.awardPending(updated.applicantUserId);

    return this.announce(updated);
    }

  /** Báo cho tình nguyện viên khi ban tổ chức thay đổi trạng thái đơn. */
  private async announce(
    application: typeof campaignApplications.$inferSelect,
  ) {
    const message = APPLICATION_MESSAGES[application.status];

    if (message) {
      const [campaign] = await this.database.db
        .select({ title: campaigns.title })
        .from(campaigns)
        .where(eq(campaigns.id, application.campaignId))
        .limit(1);

      await this.notifications.notify(application.applicantUserId, {
        type: 'CAMPAIGN',
        title: message.title,
        body: [`${campaign?.title}: ${message.body}`, application.reviewNote]
          .filter(Boolean)
          .join(' '),
        data: {
          applicationId: application.id,
          campaignId: application.campaignId,
        },
      });
    }

    return application;
  }
}
