import { mediaFiles } from './media-files';
import {
    doublePrecision,
    index,
    pgEnum,
    pgTable,
    timestamp,
    uniqueIndex,
    uuid,
  } from 'drizzle-orm/pg-core';
  
  import {
    campaignApplications,
  } from './campaign-applications';
  
  import {
    campaigns,
  } from './campaigns';
  
  import {
    users,
  } from './users';
  
  export const campaignAttendanceStatusEnum =
    pgEnum(
      'campaign_attendance_status',
      [
        'CHECKED_IN',
        'CHECKED_OUT',
        'ABSENT',
      ],
    );
  
  export const campaignAttendances =
    pgTable(
      'campaign_attendances',
      {
        id:
          uuid('id')
            .primaryKey()
            .defaultRandom(),
  
        campaignId:
          uuid('campaign_id')
            .notNull()
            .references(
              () => campaigns.id,
              {
                onDelete:
                  'cascade',
              },
            ),
  
        campaignApplicationId:
          uuid(
            'campaign_application_id',
          )
            .notNull()
            .references(
              () =>
                campaignApplications.id,
              {
                onDelete:
                  'cascade',
              },
            ),
  
        status:
          campaignAttendanceStatusEnum(
            'status',
          ).notNull(),
  
        checkInAt:
          timestamp(
            'check_in_at',
            {
              withTimezone: true,
            },
          ),
  
        checkInLatitude:
          doublePrecision(
            'check_in_latitude',
          ),
  
        checkInLongitude:
          doublePrecision(
            'check_in_longitude',
          ),
  
        checkInDistanceMeters:
          doublePrecision(
            'check_in_distance_meters',
          ),
  
        checkInAccuracyMeters: doublePrecision('check_in_accuracy_meters'),

      checkInPhotoId: uuid('check_in_photo_id').references(() => mediaFiles.id, {
        onDelete: 'set null',
      }),

      checkOutAccuracyMeters: doublePrecision('check_out_accuracy_meters'),

      checkOutPhotoId: uuid('check_out_photo_id').references(() => mediaFiles.id, {
        onDelete: 'set null',
      }),

      checkOutAt:
          timestamp(
            'check_out_at',
            {
              withTimezone: true,
            },
          ),
  
        checkOutLatitude:
          doublePrecision(
            'check_out_latitude',
          ),
  
        checkOutLongitude:
          doublePrecision(
            'check_out_longitude',
          ),
  
        checkOutDistanceMeters:
          doublePrecision(
            'check_out_distance_meters',
          ),
  
        markedAbsentAt:
          timestamp(
            'marked_absent_at',
            {
              withTimezone: true,
            },
          ),
  
        markedAbsentByUserId:
          uuid(
            'marked_absent_by_user_id',
          ).references(
            () => users.id,
            {
              onDelete:
                'set null',
            },
          ),
  
        createdAt:
          timestamp(
            'created_at',
            {
              withTimezone: true,
            },
          )
            .notNull()
            .defaultNow(),
  
        updatedAt:
          timestamp(
            'updated_at',
            {
              withTimezone: true,
            },
          )
            .notNull()
            .defaultNow(),
      },
      (
        table,
      ) => [
        uniqueIndex(
          'campaign_attendances_application_unique',
        ).on(
          table.campaignApplicationId,
        ),
  
        index(
          'campaign_attendances_campaign_idx',
        ).on(
          table.campaignId,
        ),
      ],
    );