import { MediaService } from '../media/media.service';
import {
    ConflictException,
    Injectable,
    NotFoundException,
  } from '@nestjs/common';
  
  import {
    and,
    asc,
    inArray,
    sql,
    eq,
  } from 'drizzle-orm';
  
  import {
    DatabaseService,
  } from '../database/database.service';
  
  import {
    campaignApplications,
    campaignAttendances,
    campaignAttendanceSettings,
    campaignPositions,
    campaigns,
    users,
  } from '../database/schema';
  
  import {
    OrganizationAuthorizationService,
  } from '../organizations/organization-authorization.service';
  
  import {
    ORGANIZATION_PERMISSIONS,
  } from '../organizations/organization-permissions';
  
  import {
    AttendanceLocationDto,
  } from './dto/attendance-location.dto';
  
  import {
    ConfigureAttendanceDto,
  } from './dto/configure-attendance.dto';
  
  const MAX_GPS_ACCURACY_METERS = 100;

@Injectable()
  export class AttendanceService {
    constructor(
      private readonly database:
        DatabaseService,
  
      private readonly authorization: OrganizationAuthorizationService,
    private readonly media: MediaService,
    ) {}
  
    async configure(
      requestingUserId: string,
      campaignId: string,
      dto: ConfigureAttendanceDto,
    ) {
      const campaign =
        await this.getCampaign(
          campaignId,
        );
  
      await this.authorization
        .requirePermission(
          requestingUserId,
          campaign.organizationId,
          ORGANIZATION_PERMISSIONS
            .MANAGE_CAMPAIGN,
        );
  
      if (
        campaign.status ===
          'COMPLETED'
        || campaign.status ===
          'CANCELLED'
      ) {
        throw new ConflictException({
          code:
            'ATTENDANCE_CONFIGURATION_CLOSED',
  
          message:
            'Chiến dịch đã đóng, không thể cấu hình điểm danh.',
        });
      }
  
      const checkInOpensAt =
        new Date(
          dto.checkInOpensAt,
        );
  
      const checkInClosesAt =
        new Date(
          dto.checkInClosesAt,
        );
  
      const checkOutClosesAt =
        new Date(
          dto.checkOutClosesAt,
        );
  
      if (
        checkInClosesAt.getTime()
        <= checkInOpensAt.getTime()
      ) {
        throw new ConflictException({
          code:
            'ATTENDANCE_CHECKIN_WINDOW_INVALID',
  
          message:
            'Thời gian đóng check-in phải sau thời gian mở check-in.',
        });
      }
  
      if (
        checkOutClosesAt.getTime()
        <= checkInClosesAt.getTime()
      ) {
        throw new ConflictException({
          code:
            'ATTENDANCE_CHECKOUT_WINDOW_INVALID',
  
          message:
            'Thời gian đóng check-out phải sau thời gian đóng check-in.',
        });
      }
  
      const [settings] =
        await this.database.db
          .insert(
            campaignAttendanceSettings,
          )
          .values({
            campaignId,
  
            latitude:
              dto.latitude,
  
            longitude:
              dto.longitude,
  
            radiusMeters:
              dto.radiusMeters,
  
            requiresLocation: dto.requiresLocation,
        requiresPhoto: dto.requiresPhoto,
  
            checkInOpensAt,
  
            checkInClosesAt,
  
            checkOutClosesAt,
  
            updatedAt:
              new Date(),
          })
          .onConflictDoUpdate({
            target:
              campaignAttendanceSettings
                .campaignId,
  
            set: {
              latitude:
                dto.latitude,
  
              longitude:
                dto.longitude,
  
              radiusMeters:
                dto.radiusMeters,
  
              requiresLocation: dto.requiresLocation,
        requiresPhoto: dto.requiresPhoto,
  
              checkInOpensAt,
  
              checkInClosesAt,
  
              checkOutClosesAt,
  
              updatedAt:
                new Date(),
            },
          })
          .returning();
  
      return settings;
    }
  
    async getSettings(
      requestingUserId: string,
      campaignId: string,
    ) {
      const campaign =
        await this.getCampaign(
          campaignId,
        );
  
      await this.authorization
        .requirePermission(
          requestingUserId,
          campaign.organizationId,
          ORGANIZATION_PERMISSIONS
            .MANAGE_CAMPAIGN,
        );
  
      return this.getAttendanceSettings(
        campaignId,
      );
    }
  
    async checkIn(
      applicantUserId: string,
      campaignId: string,
      dto: AttendanceLocationDto,
    photo: Buffer | null,
    ) {
      const campaign =
        await this.getCampaign(
          campaignId,
        );
  
      this.ensureCampaignActive(
        campaign.status,
      );
  
      const application =
        await this.getConfirmedApplication(
          applicantUserId,
          campaignId,
        );
  
      const settings =
        await this.getAttendanceSettings(
          campaignId,
        );
  
      const now =
        new Date();
  
      if (
        now.getTime()
        < settings
            .checkInOpensAt
            .getTime()
      ) {
        throw new ConflictException({
          code:
            'CHECK_IN_NOT_OPEN',
  
          message:
            'Chưa đến thời gian check-in.',
        });
      }
  
      if (
        now.getTime()
        > settings
            .checkInClosesAt
            .getTime()
      ) {
        throw new ConflictException({
          code:
            'CHECK_IN_CLOSED',
  
          message:
            'Đã hết thời gian check-in.',
        });
      }
  
      const location = this.validateLocation(settings, dto);
    this.ensurePhoto(settings.requiresPhoto, photo);
  
      const [existing] =
        await this.database.db
          .select({
            id:
              campaignAttendances.id,
  
            status:
              campaignAttendances.status,
          })
          .from(
            campaignAttendances,
          )
          .where(
            eq(
              campaignAttendances
                .campaignApplicationId,
              application.id,
            ),
          )
          .limit(1);
  
      if (existing) {
        throw new ConflictException({
          code:
            existing.status ===
            'ABSENT'
              ? 'ATTENDANCE_ALREADY_MARKED_ABSENT'
              : 'ALREADY_CHECKED_IN',
  
          message:
            existing.status ===
            'ABSENT'
              ? 'Bạn đã được ghi nhận vắng mặt.'
              : 'Bạn đã check-in trước đó.',
        });
      }
  
    const photoId = await this.savePhoto(applicantUserId, photo);
      const [created] =
        await this.database.db
          .insert(
            campaignAttendances,
          )
          .values({
            campaignId,
  
            campaignApplicationId:
              application.id,
  
            status:
              'CHECKED_IN',
  
            checkInAt:
              now,
  
            checkInLatitude:
              location.latitude,
  
            checkInLongitude:
              location.longitude,
  
            checkInDistanceMeters: location.distanceMeters,
          checkInAccuracyMeters: dto.accuracy ?? null,
          checkInPhotoId: photoId,
          })
          .onConflictDoNothing({
            target:
              campaignAttendances
                .campaignApplicationId,
          })
          .returning();
  
      if (!created) {
      await this.discardPhoto(photoId);
        throw new ConflictException({
          code:
            'ATTENDANCE_STATE_CONFLICT',
  
          message:
            'Trạng thái điểm danh đã thay đổi.',
        });
      }
  
      return created;
    }
  
    async checkOut(
      applicantUserId: string,
      campaignId: string,
      dto: AttendanceLocationDto,
    photo: Buffer | null,
    ) {
      const campaign =
        await this.getCampaign(
          campaignId,
        );
  
      this.ensureCampaignActive(
        campaign.status,
      );
  
      const application =
        await this.getConfirmedApplication(
          applicantUserId,
          campaignId,
        );
  
      const settings =
        await this.getAttendanceSettings(
          campaignId,
        );
  
      const [attendance] =
        await this.database.db
          .select({
            id:
              campaignAttendances.id,
  
            status:
              campaignAttendances.status,
  
            checkInAt:
              campaignAttendances
                .checkInAt,
          })
          .from(
            campaignAttendances,
          )
          .where(
            eq(
              campaignAttendances
                .campaignApplicationId,
              application.id,
            ),
          )
          .limit(1);
  
      if (!attendance) {
        throw new ConflictException({
          code:
            'CHECK_IN_REQUIRED',
  
          message:
            'Bạn phải check-in trước khi check-out.',
        });
      }
  
      if (
        attendance.status !==
        'CHECKED_IN'
      ) {
        throw new ConflictException({
          code:
            'ATTENDANCE_NOT_CHECKOUTABLE',
  
          message:
            'Trạng thái điểm danh hiện không thể check-out.',
        });
      }
  
      const now =
        new Date();
  
      if (
        now.getTime()
        > settings
            .checkOutClosesAt
            .getTime()
      ) {
        throw new ConflictException({
          code:
            'CHECK_OUT_CLOSED',
  
          message:
            'Đã hết thời gian check-out.',
        });
      }
  
      const location = this.validateLocation(settings, dto);
    this.ensurePhoto(settings.requiresPhoto, photo);
  
    const photoId = await this.savePhoto(applicantUserId, photo);
      const [updated] =
        await this.database.db
          .update(
            campaignAttendances,
          )
          .set({
            status:
              'CHECKED_OUT',
  
            checkOutAt:
              now,
  
            checkOutLatitude:
              location.latitude,
  
            checkOutLongitude:
              location.longitude,
  
            checkOutDistanceMeters: location.distanceMeters,
          checkOutAccuracyMeters: dto.accuracy ?? null,
          checkOutPhotoId: photoId,
  
            updatedAt:
              now,
          })
          .where(
            and(
              eq(
                campaignAttendances.id,
                attendance.id,
              ),
  
              eq(
                campaignAttendances.status,
                'CHECKED_IN',
              ),
            ),
          )
          .returning();
  
      if (!updated) {
      await this.discardPhoto(photoId);
        throw new ConflictException({
          code:
            'ATTENDANCE_STATE_CONFLICT',
  
          message:
            'Trạng thái điểm danh đã thay đổi.',
        });
      }
  
      return updated;
    }
  
  /** Lịch điểm danh cá nhân: mọi chiến dịch đã giữ suất, kèm cấu hình và kết quả. */
  async listMine(applicantUserId: string, campaignId?: string) {
    return this.database.db
      .select({
        applicationId: campaignApplications.id,
        applicationStatus: campaignApplications.status,
        campaignId: campaigns.id,
        campaignTitle: campaigns.title,
        campaignStatus: campaigns.status,
        locationName: campaigns.locationName,
        startAt: campaigns.startAt,
        endAt: campaigns.endAt,
        positionName: campaignPositions.name,
        settings: {
          latitude: campaignAttendanceSettings.latitude,
          longitude: campaignAttendanceSettings.longitude,
          radiusMeters: campaignAttendanceSettings.radiusMeters,
          requiresLocation: campaignAttendanceSettings.requiresLocation,
          requiresPhoto: campaignAttendanceSettings.requiresPhoto,
          checkInOpensAt: campaignAttendanceSettings.checkInOpensAt,
          checkInClosesAt: campaignAttendanceSettings.checkInClosesAt,
          checkOutClosesAt: campaignAttendanceSettings.checkOutClosesAt,
        },
        attendance: {
          id: campaignAttendances.id,
          status: campaignAttendances.status,
          checkInAt: campaignAttendances.checkInAt,
          checkInDistanceMeters: campaignAttendances.checkInDistanceMeters,
          checkInAccuracyMeters: campaignAttendances.checkInAccuracyMeters,
          checkOutAt: campaignAttendances.checkOutAt,
          checkOutDistanceMeters: campaignAttendances.checkOutDistanceMeters,
          checkOutAccuracyMeters: campaignAttendances.checkOutAccuracyMeters,
        },
      })
      .from(campaignApplications)
      .innerJoin(campaigns, eq(campaignApplications.campaignId, campaigns.id))
      .innerJoin(
        campaignPositions,
        eq(campaignApplications.positionId, campaignPositions.id),
      )
      .leftJoin(
        campaignAttendanceSettings,
        eq(campaignAttendanceSettings.campaignId, campaigns.id),
      )
      .leftJoin(
        campaignAttendances,
        eq(campaignAttendances.campaignApplicationId, campaignApplications.id),
      )
      .where(
        and(
          eq(campaignApplications.applicantUserId, applicantUserId),
          campaignId ? eq(campaigns.id, campaignId) : undefined,
          inArray(campaignApplications.status, [
            'CONFIRMED',
            'WITHDRAW_REQUESTED',
            'PARTICIPATION_COMPLETED',
          ]),
        ),
      )
      .orderBy(asc(campaigns.startAt));
  }

  async getMine(applicantUserId: string, campaignId: string) {
    const [record] = await this.listMine(applicantUserId, campaignId);

    if (!record) {
      throw new NotFoundException({
        code: 'ATTENDANCE_NOT_CONFIRMED',
        message: 'Bạn chưa được xác nhận tham gia chiến dịch này.',
      });
    }

    return record;
  }

  /** Ảnh điểm danh chỉ người trong ảnh và ban quản lý chiến dịch được xem. */
  async getPhoto(
    requestingUserId: string,
    campaignId: string,
    attendanceId: string,
    kind: 'check-in' | 'check-out',
  ) {
    const [record] = await this.database.db
      .select({
        ownerId: campaignApplications.applicantUserId,
        checkInPhotoId: campaignAttendances.checkInPhotoId,
        checkOutPhotoId: campaignAttendances.checkOutPhotoId,
      })
      .from(campaignAttendances)
      .innerJoin(
        campaignApplications,
        eq(campaignAttendances.campaignApplicationId, campaignApplications.id),
      )
      .where(
        and(
          eq(campaignAttendances.id, attendanceId),
          eq(campaignAttendances.campaignId, campaignId),
        ),
      )
      .limit(1);

    if (record && record.ownerId !== requestingUserId) {
      const campaign = await this.getCampaign(campaignId);
      await this.authorization.requirePermission(
        requestingUserId,
        campaign.organizationId,
        ORGANIZATION_PERMISSIONS.MANAGE_CAMPAIGN,
      );
    }

    const photoId =
      kind === 'check-in' ? record?.checkInPhotoId : record?.checkOutPhotoId;

    if (!photoId) {
      throw new NotFoundException({
        code: 'ATTENDANCE_PHOTO_NOT_FOUND',
        message: 'Không có ảnh điểm danh.',
      });
    }

    return this.media.getFile(photoId, 'PRIVATE');
  }
  
    async list(
      requestingUserId: string,
      campaignId: string,
    ) {
      const campaign =
        await this.getCampaign(
          campaignId,
        );
  
      await this.authorization
        .requirePermission(
          requestingUserId,
          campaign.organizationId,
          ORGANIZATION_PERMISSIONS
            .MANAGE_CAMPAIGN,
        );
  
      const rows =
        await this.database.db
          .select({
            applicationId:
              campaignApplications.id,
  
            applicantUserId:
              campaignApplications
                .applicantUserId,
  
            applicantName:
              users.name,
  
            applicantEmail:
              users.email,
  
            positionName:
              campaignPositions.name,
  
            applicationStatus:
              campaignApplications.status,
  
            attendanceId:
              campaignAttendances.id,
  
            attendanceStatus:
              campaignAttendances.status,
  
            checkInAt:
              campaignAttendances
                .checkInAt,
  
            checkOutAt:
              campaignAttendances
                .checkOutAt,
  
            checkInDistanceMeters: campaignAttendances.checkInDistanceMeters,
        hasCheckInPhoto: sql<boolean>`${campaignAttendances.checkInPhotoId} is not null`,
        hasCheckOutPhoto: sql<boolean>`${campaignAttendances.checkOutPhotoId} is not null`,
  
            checkOutDistanceMeters:
              campaignAttendances
                .checkOutDistanceMeters,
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
              campaignApplications
                .positionId,
              campaignPositions.id,
            ),
          )
          .leftJoin(
            campaignAttendances,
            eq(
              campaignAttendances
                .campaignApplicationId,
              campaignApplications.id,
            ),
          )
          .where(
            and(
              eq(
                campaignApplications
                  .campaignId,
                campaignId,
              ),
  
              inArray(campaignApplications.status, [
            'CONFIRMED',
            'WITHDRAW_REQUESTED',
            'PARTICIPATION_COMPLETED',
          ]),
            ),
          );
  
      return rows.map(
        (
          row,
        ) => ({
          ...row,
  
          attendanceStatus:
            row.attendanceStatus
            ?? 'NOT_CHECKED_IN',
        }),
      );
    }
  
    async markAbsent(
      requestingUserId: string,
      campaignId: string,
      applicationId: string,
    ) {
      const campaign =
        await this.getCampaign(
          campaignId,
        );
  
      await this.authorization
        .requirePermission(
          requestingUserId,
          campaign.organizationId,
          ORGANIZATION_PERMISSIONS
            .MANAGE_CAMPAIGN,
        );
  
      const settings =
        await this.getAttendanceSettings(
          campaignId,
        );
  
      if (
        new Date().getTime()
        <= settings
            .checkInClosesAt
            .getTime()
      ) {
        throw new ConflictException({
          code:
            'ATTENDANCE_ABSENT_TOO_EARLY',
  
          message:
            'Chưa hết thời gian check-in nên chưa thể đánh dấu vắng.',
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
  
              eq(
                campaignApplications
                  .campaignId,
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
            'Không tìm thấy hồ sơ tham gia.',
        });
      }
  
      if (
        application.status !==
        'CONFIRMED'
      ) {
        throw new ConflictException({
          code:
            'ATTENDANCE_APPLICATION_NOT_ACTIVE',
  
          message:
            'Tình nguyện viên không còn ở trạng thái CONFIRMED.',
        });
      }
  
      const now =
        new Date();
  
      const [created] =
        await this.database.db
          .insert(
            campaignAttendances,
          )
          .values({
            campaignId,
  
            campaignApplicationId:
              application.id,
  
            status:
              'ABSENT',
  
            markedAbsentAt:
              now,
  
            markedAbsentByUserId:
              requestingUserId,
          })
          .onConflictDoNothing({
            target:
              campaignAttendances
                .campaignApplicationId,
          })
          .returning();
  
      if (!created) {
        throw new ConflictException({
          code:
            'ATTENDANCE_ALREADY_RECORDED',
  
          message:
            'Tình nguyện viên đã có dữ liệu điểm danh.',
        });
      }
  
      return created;
    }
  
    private async getCampaign(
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
          .from(
            campaigns,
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
  
      return campaign;
    }
  
    private async getApplication(
      userId: string,
      campaignId: string,
    ) {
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
                campaignApplications
                  .applicantUserId,
                userId,
              ),
  
              eq(
                campaignApplications
                  .campaignId,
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
            'Bạn chưa có hồ sơ tham gia chiến dịch.',
        });
      }
  
      return application;
    }
  
    private async getConfirmedApplication(
      userId: string,
      campaignId: string,
    ) {
      const application =
        await this.getApplication(
          userId,
          campaignId,
        );
  
      if (
        application.status !==
        'CONFIRMED'
      ) {
        throw new ConflictException({
          code:
            'ATTENDANCE_NOT_CONFIRMED',
  
          message:
            'Chỉ tình nguyện viên đã xác nhận tham gia mới được điểm danh.',
        });
      }
  
      return application;
    }
  
    private async getAttendanceSettings(
      campaignId: string,
    ) {
      const [settings] =
        await this.database.db
          .select()
          .from(
            campaignAttendanceSettings,
          )
          .where(
            eq(
              campaignAttendanceSettings
                .campaignId,
              campaignId,
            ),
          )
          .limit(1);
  
      if (!settings) {
        throw new ConflictException({
          code:
            'ATTENDANCE_SETTINGS_NOT_CONFIGURED',
  
          message:
            'Chiến dịch chưa cấu hình điểm danh.',
        });
      }
  
      return settings;
    }
  
    private ensureCampaignActive(
      status: string,
    ) {
      if (
        status !== 'PUBLISHED'
        && status !== 'ONGOING'
      ) {
        throw new ConflictException({
          code:
            'CAMPAIGN_ATTENDANCE_CLOSED',
  
          message:
            'Chiến dịch hiện không nhận điểm danh.',
        });
      }
    }
  
    private validateLocation(
      settings: {
        latitude: number;
        longitude: number;
        radiusMeters: number;
        requiresLocation: boolean;
      },
      dto: AttendanceLocationDto,
    ) {
      if (
        !settings.requiresLocation
      ) {
        return {
          latitude:
            dto.latitude,
  
          longitude:
            dto.longitude,
  
          distanceMeters:
            this.calculateDistanceMeters(
              settings.latitude,
              settings.longitude,
              dto.latitude,
              dto.longitude,
            ),
        };
      }
  
      if (dto.accuracy !== undefined && dto.accuracy > MAX_GPS_ACCURACY_METERS) {
      throw new ConflictException({
        code: 'ATTENDANCE_GPS_INACCURATE',
        message: 'GPS chưa đủ chính xác. Hãy ra nơi thoáng và thử lại.',
      });
    }

    const distanceMeters =
        this.calculateDistanceMeters(
          settings.latitude,
          settings.longitude,
          dto.latitude,
          dto.longitude,
        );
  
      if (
        distanceMeters
        > settings.radiusMeters
      ) {
        throw new ConflictException({
          code:
            'ATTENDANCE_OUTSIDE_ALLOWED_RADIUS',
  
          message:
            `Bạn đang cách điểm hoạt động khoảng ${Math.round(
              distanceMeters,
            )} mét, vượt bán kính cho phép ${settings.radiusMeters} mét.`,
        });
      }
  
      return {
        latitude:
          dto.latitude,
  
        longitude:
          dto.longitude,
  
        distanceMeters,
      };
    }
  
    /*
     * Công thức Haversine.
     */
    private calculateDistanceMeters(
      lat1: number,
      lon1: number,
      lat2: number,
      lon2: number,
    ): number {
      const earthRadius =
        6_371_000;
  
      const toRadians =
        (
          value: number,
        ) =>
          (
            value * Math.PI
          ) / 180;
  
      const latDelta =
        toRadians(
          lat2 - lat1,
        );
  
      const lonDelta =
        toRadians(
          lon2 - lon1,
        );
  
      const firstLatitude =
        toRadians(
          lat1,
        );
  
      const secondLatitude =
        toRadians(
          lat2,
        );
  
      const a =
        Math.sin(
          latDelta / 2,
        ) ** 2
        + Math.cos(
          firstLatitude,
        )
          * Math.cos(
            secondLatitude,
          )
          * Math.sin(
            lonDelta / 2,
          ) ** 2;
  
      const c =
        2
        * Math.atan2(
          Math.sqrt(a),
          Math.sqrt(
            1 - a,
          ),
        );
  
      return earthRadius * c;
    }

  private ensurePhoto(required: boolean, photo: Buffer | null): void {
    if (required && !photo) {
      throw new ConflictException({
        code: 'ATTENDANCE_PHOTO_REQUIRED',
        message: 'Vui lòng chụp ảnh tại nơi hoạt động để điểm danh.',
      });
    }
  }

  private async savePhoto(
    userId: string,
    photo: Buffer | null,
  ): Promise<string | null> {
    return photo
      ? (await this.media.saveImage(userId, photo, 'PRIVATE')).id
      : null;
  }

  private async discardPhoto(photoId: string | null): Promise<void> {
    if (photoId) {
      await this.media.remove(photoId);
    }
  }
}
