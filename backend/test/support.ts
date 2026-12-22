import { randomUUID } from 'node:crypto';

import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import { Test } from '@nestjs/testing';
import { eq, sql } from 'drizzle-orm';

import { AppModule } from '../src/app.module';
import {
  configureApp,
  createFastifyAdapter,
} from '../src/common/configure-app';
import { DatabaseService } from '../src/database/database.service';
import {
  organizationBankConnections,
  organizations,
  users,
} from '../src/database/schema';
import { MailService } from '../src/mail/mail.service';

export const PASSWORD = 'MatKhau#2026';
/** Ảnh JPEG nhỏ nhất đủ để qua bước nhận diện nội dung. */
export const JPEG = Buffer.from([
  0xff, 0xd8, 0xff, 0xe0, 0, 16, 74, 70, 73, 70,
]);

type Method = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Json = any;

export class Client {
  userId = '';
  refreshToken = '';
  private token = '';
  private static nextAddress = 1;
  private readonly address = `10.0.0.${Client.nextAddress++}`;

  constructor(
    private readonly app: NestFastifyApplication,
    readonly email = `user-${randomUUID()}@example.com`,
  ) {}

  async register(name = 'Người Dùng Thử'): Promise<this> {
    const body = await this.post('/auth/register', {
      email: this.email,
      password: PASSWORD,
      name,
    });
    this.userId = body.data.user.id;
    this.useTokens(body.data.tokens);
    return this;
  }

  useTokens(tokens: { accessToken: string; refreshToken: string }): void {
    this.token = tokens.accessToken;
    this.refreshToken = tokens.refreshToken;
  }

  async request(
    method: Method,
    url: string,
    payload?: unknown,
    headers: Record<string, string> = {},
  ): Promise<{ status: number; body: Json; raw: Buffer; headers: Json }> {
    const response = await this.app.inject({
      method,
      url,
      remoteAddress: this.address,
      payload: payload as never,
      headers: {
        ...(this.token ? { authorization: `Bearer ${this.token}` } : {}),
        ...headers,
      },
    });
    let body: Json = null;
    try {
      body = response.json();
    } catch {
      // Phản hồi không phải JSON (204, ảnh).
    }
    return {
      status: response.statusCode,
      body,
      raw: response.rawPayload,
      headers: response.headers,
    };
  }

  private async ok(method: Method, url: string, payload?: unknown) {
    const result = await this.request(method, url, payload);
    if (result.status >= 300) {
      throw new Error(
        `${method} ${url} → ${result.status} ${JSON.stringify(result.body)}`,
      );
    }
    return result.body;
  }

  get = (url: string) => this.ok('GET', url);
  post = (url: string, payload?: unknown) => this.ok('POST', url, payload);
  put = (url: string, payload?: unknown) => this.ok('PUT', url, payload);
  patch = (url: string, payload?: unknown) => this.ok('PATCH', url, payload);

  upload(
    url: string,
    fields: Record<string, string>,
    file?: Buffer,
    { filename, type } = { filename: 'a.jpg', type: 'image/jpeg' },
  ) {
    const boundary = 'noi-test-boundary';
    const parts: Uint8Array[] = Object.entries(fields).map(([name, value]) =>
      Buffer.from(
        `--${boundary}\r\nContent-Disposition: form-data; name="${name}"\r\n\r\n${value}\r\n`,
      ),
    );
    if (file) {
      parts.push(
        Buffer.from(
          `--${boundary}\r\nContent-Disposition: form-data; name="file"; filename="${filename}"\r\nContent-Type: ${type}\r\n\r\n`,
        ),
        file,
        Buffer.from('\r\n'),
      );
    }
    parts.push(Buffer.from(`--${boundary}--\r\n`));
    return this.request('POST', url, Buffer.concat(parts), {
      'content-type': `multipart/form-data; boundary=${boundary}`,
    });
  }
}

export async function createTestApp() {
  const sentMails: { to: string; subject: string; text: string }[] = [];
  const module = await Test.createTestingModule({ imports: [AppModule] })
    .overrideProvider(MailService)
    .useValue({
      enabled: true,
      send: async (to: string, subject: string, text: string) => {
        sentMails.push({ to, subject, text });
      },
    })
    .compile();
  const app = module.createNestApplication<NestFastifyApplication>(
    createFastifyAdapter(),
  );
  await configureApp(app);
  await app.init();
  await app.getHttpAdapter().getInstance().ready();

  const db = app.get(DatabaseService).db;
  const tables = await db.execute<{ name: string }>(
    sql`select tablename as name from pg_tables where schemaname = 'public'`,
  );
  await db.execute(
    sql.raw(
      `truncate ${tables.rows.map((row) => `"${row.name}"`).join(', ')} cascade`,
    ),
  );

  const client = () => new Client(app);

  return {
    app,
    db,
    sentMails,
    client,
    async admin() {
      const admin = await client().register('Quản trị NOI');
      await db
        .update(users)
        .set({ role: 'ADMIN' })
        .where(eq(users.id, admin.userId));
      return admin;
    },
  };
}

export type TestApp = Awaited<ReturnType<typeof createTestApp>>;

export const inHours = (hours: number) =>
  new Date(Date.now() + hours * 3_600_000).toISOString();

/** Chỉ người đã xác minh danh tính mới được tạo tổ chức. */
export async function verifyIdentity(test: TestApp, client: Client) {
  await test.db
    .update(users)
    .set({ identityVerificationStatus: 'VERIFIED' })
    .where(eq(users.id, client.userId));
}

/** Tạo tổ chức và một chiến dịch đã được duyệt, đang mở tuyển. */
export async function createCampaign(
  test: TestApp,
  options: { capacity?: number; verified?: boolean } = {},
) {
  const [organizer, admin] = await Promise.all([
    test.client().register('Trưởng ban tổ chức'),
    test.admin(),
  ]);
  await verifyIdentity(test, organizer);
  const organizationId: string = (
    await organizer.post('/organizations', { name: 'CLB Mầm Xanh' })
  ).data.id;

  if (options.verified) {
    await test.db
      .update(organizations)
      .set({ verificationStatus: 'VERIFIED' })
      .where(eq(organizations.id, organizationId));
  }

  const capacity = options.capacity ?? 10;
  const campaignId: string = (
    await organizer.post(`/organizations/${organizationId}/campaigns`, {
      title: 'Gieo mầm xanh cho thành phố',
      summary: 'Trồng cây tại công viên',
      description: 'Cùng nhau trồng 500 cây xanh.',
      category: 'Môi trường',
      city: 'TP. Hồ Chí Minh',
      locationName: 'Công viên Gia Định',
      skills: ['Làm vườn'],
      startAt: inHours(1),
      endAt: inHours(5),
      capacity,
    })
  ).data.id;
  const positionId: string = (
    await organizer.post(`/campaigns/${campaignId}/positions`, {
      name: 'Trồng cây',
      capacity,
    })
  ).data.id;

  await organizer.post(`/campaigns/${campaignId}/submit`);
  await admin.post(`/admin/campaigns/${campaignId}/publish`);
  await organizer.patch(`/campaigns/${campaignId}/recruitment`, {
    recruitmentStatus: 'OPEN',
  });

  return { organizer, admin, organizationId, campaignId, positionId };
}

export async function joinCampaign(
  test: TestApp,
  campaign: Awaited<ReturnType<typeof createCampaign>>,
  volunteer?: Client,
) {
  const member =
    volunteer ?? (await test.client().register('Tình Nguyện Viên'));
  const applicationId: string = (
    await member.post(`/campaigns/${campaign.campaignId}/applications`, {
      positionId: campaign.positionId,
      contactPhone: '0901234567',
    })
  ).data.id;
  await campaign.organizer.post(
    `/campaigns/${campaign.campaignId}/applications/${applicationId}/review`,
    { action: 'SELECT' },
  );
  await member.post(`/applications/${applicationId}/confirm`);
  return { member, applicationId };
}

export async function linkBankAccount(test: TestApp, organizationId: string) {
  const xid = `ba-${randomUUID()}`;
  await test.db.insert(organizationBankConnections).values({
    organizationId,
    providerBankAccountXid: xid,
    brandName: 'Ngân hàng Thử',
    bankBin: '970000',
    bankCode: 'TEST',
    accountType: 'ORGANIZATION',
    accountNumber: '0000000000',
    accountHolderName: 'CLB MAM XANH',
    qrReady: true,
    qrAccountNumber: '0000000000',
    qrAccountHolderName: 'CLB MAM XANH',
  });
  const [connection] = await test.db
    .select({ id: organizationBankConnections.id })
    .from(organizationBankConnections)
    .where(eq(organizationBankConnections.providerBankAccountXid, xid));
  return { xid, bankConnectionId: connection.id };
}
