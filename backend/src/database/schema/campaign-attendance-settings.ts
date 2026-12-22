import {
    boolean,
    doublePrecision,
    integer,
    pgTable,
    timestamp,
    uuid,
  } from 'drizzle-orm/pg-core';
  
  import {
    campaigns,
  } from './campaigns';
  
  export const campaignAttendanceSettings =
    pgTable(
      'campaign_attendance_settings',
      {
        campaignId:
          uuid('campaign_id')
            .primaryKey()
            .references(
              () => campaigns.id,
              {
                onDelete: 'cascade',
              },
            ),
  
        latitude:
          doublePrecision(
            'latitude',
          ).notNull(),
  
        longitude:
          doublePrecision(
            'longitude',
          ).notNull(),
  
        radiusMeters:
          integer(
            'radius_meters',
          )
            .notNull()
            .default(300),
  
        requiresLocation:
          boolean(
            'requires_location',
          )
            .notNull()
            .default(true),
  
        requiresPhoto: boolean('requires_photo').notNull().default(true),

      checkInOpensAt:
          timestamp(
            'check_in_opens_at',
            {
              withTimezone: true,
            },
          ).notNull(),
  
        checkInClosesAt:
          timestamp(
            'check_in_closes_at',
            {
              withTimezone: true,
            },
          ).notNull(),
  
        checkOutClosesAt:
          timestamp(
            'check_out_closes_at',
            {
              withTimezone: true,
            },
          ).notNull(),
  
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
    );