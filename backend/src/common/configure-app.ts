import helmet from '@fastify/helmet';
import multipart from '@fastify/multipart';
import { BadRequestException, ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  FastifyAdapter,
  type NestFastifyApplication,
} from '@nestjs/platform-fastify';

import { AllExceptionsFilter } from './all-exceptions.filter';
import { validationMessages } from './validation-messages';

export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;

export function createFastifyAdapter(): FastifyAdapter {
  return new FastifyAdapter({
    // Body JSON tối đa 1 MB; file có giới hạn riêng ở multipart.
    bodyLimit: 1_048_576,
    // Bật khi chạy sau reverse proxy để giới hạn tần suất theo IP thật.
    trustProxy: process.env.TRUST_PROXY === 'true',
  });
}

/** Cấu hình dùng chung cho server thật và test e2e. */
export async function configureApp(app: NestFastifyApplication): Promise<void> {
  const config = app.get(ConfigService);
  const origins = (config.get<string>('CORS_ORIGINS') ?? '')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

  await app.register(helmet, {
    // API chỉ trả JSON và ảnh, không phục vụ trang HTML.
    contentSecurityPolicy: false,
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  });

  await app.register(multipart, {
    limits: { files: 1, fileSize: MAX_UPLOAD_BYTES, fields: 10 },
  });

  // Ứng dụng di động không cần CORS; chỉ mở cho các website được khai báo.
  app.enableCors({
    origin: origins.length > 0 ? origins : false,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
  });

  app.useGlobalFilters(new AllExceptionsFilter());

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      transformOptions: { enableImplicitConversion: false },
      exceptionFactory: (errors) =>
        new BadRequestException(validationMessages(errors)),
    }),
  );
}
