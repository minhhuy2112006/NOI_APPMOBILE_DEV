import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { ScheduleModule } from '@nestjs/schedule';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { LoggerModule } from 'nestjs-pino';

import { ApplicationsModule } from './applications/applications.module';
import { AssistantModule } from './assistant/assistant.module';
import { AuthModule } from './auth/auth.module';
import { CampaignsModule } from './campaigns/campaigns.module';
import { envValidationSchema } from './config/env.validation';
import { DatabaseModule } from './database/database.module';
import { DonationsModule } from './donations/donations.module';
import { HealthModule } from './health/health.module';
import { MailModule } from './mail/mail.module';
import { MediaModule } from './media/media.module';
import { NotificationsModule } from './notifications/notifications.module';
import { OrganizationsModule } from './organizations/organizations.module';
import { RewardsModule } from './rewards/rewards.module';
import { MaintenanceService } from './scheduler/maintenance.service';
import { SupportModule } from './support/support.module';
import { TasksModule } from './tasks/tasks.module';
import { UsersModule } from './users/users.module';
import { VerificationModule } from './verification/verification.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      cache: true,
      validationSchema: envValidationSchema,
      validationOptions: {
        libraryOptions: { abortEarly: false, allowUnknown: true },
      },
    }),
    LoggerModule.forRoot({
      pinoHttp: {
        level: process.env.LOG_LEVEL ?? 'info',
        redact: ['req.headers.authorization', 'req.headers.cookie'],
        autoLogging: {
          ignore: (request) => request.url?.startsWith('/health') ?? false,
        },
      },
    }),
    ThrottlerModule.forRoot([{ name: 'default', limit: 300, ttl: 60_000 }]),
    // Test tự gọi các việc định kỳ khi cần nên không chạy nền.
    ...(process.env.NODE_ENV === 'test' ? [] : [ScheduleModule.forRoot()]),
    DatabaseModule,
    MailModule,
    HealthModule,
    AuthModule,
    MediaModule,
    NotificationsModule,
    RewardsModule,
    UsersModule,
    OrganizationsModule,
    VerificationModule,
    CampaignsModule,
    ApplicationsModule,
    TasksModule,
    DonationsModule,
    SupportModule,
    AssistantModule,
  ],
  providers: [
    MaintenanceService,
    { provide: APP_GUARD, useClass: ThrottlerGuard },
  ],
})
export class AppModule {}
