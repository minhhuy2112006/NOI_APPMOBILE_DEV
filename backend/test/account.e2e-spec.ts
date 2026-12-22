import { eq } from 'drizzle-orm';

import { authSessions } from '../src/database/schema';
import { Client, createTestApp, JPEG, PASSWORD, type TestApp } from './support';

describe('Tài khoản', () => {
  let test: TestApp;
  beforeAll(async () => {
    test = await createTestApp();
  });
  afterAll(() => test.app.close());

  it('báo tình trạng hệ thống', async () => {
    const { status, body } = await test.client().request('GET', '/health');
    expect(status).toBe(200);
    expect(body).toMatchObject({ status: 'ok', database: 'up' });
  });

  it('đăng ký, đăng nhập và từ chối email trùng', async () => {
    const user = await test.client().register('An');
    const other = new Client(test.app, user.email);
    const duplicate = await other.request('POST', '/auth/register', {
      email: user.email.toUpperCase(),
      password: PASSWORD,
      name: 'Bê',
    });
    expect(duplicate.status).toBe(409);
    expect(duplicate.body.code).toBe('EMAIL_ALREADY_REGISTERED');

    const login = await other.post('/auth/login', {
      email: user.email,
      password: PASSWORD,
    });
    expect(login.data.user.id).toBe(user.userId);
    expect(JSON.stringify(login)).not.toContain('argon2');
  });

  it('trả cùng một lỗi khi sai mật khẩu và khi email không tồn tại', async () => {
    const user = await test.client().register();
    const wrong = await user.request('POST', '/auth/login', {
      email: user.email,
      password: 'sai-mat-khau',
    });
    const missing = await user.request('POST', '/auth/login', {
      email: 'khong-co@example.com',
      password: 'sai-mat-khau',
    });
    expect([wrong.status, wrong.body.code, wrong.body.message]).toEqual([
      missing.status,
      missing.body.code,
      missing.body.message,
    ]);
  });

  it('chặn dò mật khẩu quá nhanh', async () => {
    const attacker = test.client();
    const statuses: number[] = [];
    for (let i = 0; i < 11; i += 1) {
      statuses.push(
        (
          await attacker.request('POST', '/auth/login', {
            email: 'nan-nhan@example.com',
            password: 'doan-mo-123',
          })
        ).status,
      );
    }
    expect(statuses.at(-1)).toBe(429);
  });

  it('xoay refresh token và thu hồi phiên khi token cũ bị dùng lại', async () => {
    const user = await test.client().register();
    const stolen = user.refreshToken;
    const rotated = await user.post('/auth/refresh', { refreshToken: stolen });
    user.useTokens(rotated.data.tokens);
    await user.get('/auth/me');

    // Mất phản hồi lúc đổi token: gửi lại ngay thì vẫn giữ được phiên.
    const retry = await user.post('/auth/refresh', { refreshToken: stolen });
    user.useTokens(retry.data.tokens);
    await user.get('/auth/me');

    await test.db
      .update(authSessions)
      .set({ rotatedAt: new Date(Date.now() - 120_000) })
      .where(eq(authSessions.userId, user.userId));
    const reuse = await user.request('POST', '/auth/refresh', {
      refreshToken: stolen,
    });
    expect(reuse.status).toBe(401);
    expect((await user.request('GET', '/auth/me')).status).toBe(401);
  });

  it('nhiều yêu cầu làm mới cùng lúc không làm mất phiên', async () => {
    const user = await test.client().register();
    const results = await Promise.all(
      [1, 2, 3].map(() =>
        user.request('POST', '/auth/refresh', {
          refreshToken: user.refreshToken,
        }),
      ),
    );
    expect(results.map((item) => item.status)).toEqual([200, 200, 200]);
    await user.get('/auth/me');
  });

  it('đặt lại mật khẩu bằng mã email và đăng xuất mọi thiết bị', async () => {
    const user = await test.client().register();
    await user.post('/auth/forgot-password', { email: user.email });
    await user.post('/auth/forgot-password', { email: 'khong-co@example.com' });
    await new Promise((resolve) => setTimeout(resolve, 300));
    const mails = test.sentMails.filter((mail) => mail.to === user.email);
    expect(mails).toHaveLength(1);
    expect(test.sentMails.some((m) => m.to.startsWith('khong-co'))).toBe(false);

    const code = /\b\d{6}\b/.exec(mails[0].text)![0];
    const wrongCode = code === '000000' ? '111111' : '000000';
    const wrong = await user.request('POST', '/auth/reset-password', {
      email: user.email,
      code: wrongCode,
      newPassword: 'MatKhauMoi#1',
    });
    expect(wrong.body.code).toBe('RESET_CODE_INVALID');

    await user.post('/auth/reset-password', {
      email: user.email,
      code,
      newPassword: 'MatKhauMoi#1',
    });
    expect((await user.request('GET', '/auth/me')).status).toBe(401);
    await user.post('/auth/login', {
      email: user.email,
      password: 'MatKhauMoi#1',
    });
    const reused = await user.request('POST', '/auth/reset-password', {
      email: user.email,
      code,
      newPassword: 'MatKhauMoi#2',
    });
    expect(reused.status).toBe(400);
  });

  it('khóa mã đặt lại sau 5 lần nhập sai', async () => {
    const user = await test.client().register();
    await user.post('/auth/forgot-password', { email: user.email });
    await new Promise((resolve) => setTimeout(resolve, 300));
    const code = /\b\d{6}\b/.exec(test.sentMails.at(-1)!.text)![0];
    const attempt = (value: string) =>
      user.request('POST', '/auth/reset-password', {
        email: user.email,
        code: value,
        newPassword: 'MatKhauMoi#1',
      });
    for (let i = 0; i < 5; i += 1) {
      await attempt(code === '000000' ? '111111' : '000000');
    }
    expect((await attempt(code)).status).toBe(400);
  });

  it('cập nhật hồ sơ, xóa trường bằng chuỗi rỗng và từ chối trường lạ', async () => {
    const user = await test.client().register();
    const { data } = await user.patch('/me/profile', {
      name: '  Bình ',
      phone: '0912345678',
      birthday: '2000-02-29',
      skills: ['Y tế', ' Y tế ', ''],
      goalHours: 40,
    });
    expect(data).toMatchObject({
      name: 'Bình',
      phone: '0912345678',
      birthday: '2000-02-29',
      skills: ['Y tế'],
      goalHours: 40,
    });
    const cleared = await user.patch('/me/profile', {
      phone: '',
      birthday: null,
    });
    expect(cleared.data).toMatchObject({
      phone: null,
      birthday: null,
      name: 'Bình',
    });

    const escalation = await user.request('PATCH', '/me/profile', {
      role: 'ADMIN',
    });
    expect(escalation.status).toBe(400);
    expect(escalation.body.code).toBe('VALIDATION_FAILED');
  });

  it('nhận ảnh thật, từ chối file giả ảnh và ảnh quá 5 MB', async () => {
    const user = await test.client().register();
    const uploaded = await user.upload('/media', {}, JPEG);
    expect(uploaded.status).toBe(201);
    const url: string = uploaded.body.data.url;
    const image = await test.client().request('GET', url);
    expect(image.headers['content-type']).toBe('image/jpeg');
    expect(image.raw.equals(JPEG)).toBe(true);
    await user.patch('/me/profile', { avatarUrl: url });

    const fake = await user.upload('/media', {}, Buffer.from('<script>'));
    expect(fake.body.code).toBe('IMAGE_TYPE_NOT_ALLOWED');
    const huge = await user.upload(
      '/media',
      {},
      Buffer.concat([JPEG, Buffer.alloc(5 * 1024 * 1024)]),
    );
    expect(huge.status).toBe(413);
    expect((await test.client().upload('/media', {}, JPEG)).status).toBe(401);
  });

  it('chỉ quản trị viên xem được khu quản trị', async () => {
    const user = await test.client().register();
    for (const url of [
      '/admin/campaigns/pending-review',
      '/admin/verifications',
      '/admin/redemptions',
      '/admin/support/tickets',
      '/admin/gifts',
    ]) {
      expect((await user.request('GET', url)).body.code).toBe('ADMIN_REQUIRED');
      expect((await test.client().request('GET', url)).status).toBe(401);
    }
  });

  it('xác minh danh tính: gửi, chặn gửi trùng, duyệt và nhận thông báo', async () => {
    const [user, admin] = await Promise.all([
      test.client().register('Cường'),
      test.admin(),
    ]);
    const dto = {
      legalName: 'Nguyễn Văn Cường',
      documentType: 'CCCD',
      documentLast4: '1234',
    };
    const { data: request } = await user.post('/me/identity-verification', dto);
    const again = await user.request('POST', '/me/identity-verification', dto);
    expect(again.body.code).toBe('VERIFICATION_ALREADY_PENDING');

    await admin.post(`/admin/verifications/${request.id}/review`, {
      action: 'APPROVE',
    });
    expect((await user.get('/me/identity-verification')).data.status).toBe(
      'VERIFIED',
    );
    const inbox = await user.get('/me/notifications');
    expect(inbox.meta.unread).toBe(1);
    await user.post('/me/notifications/read-all');
    expect((await user.get('/me/notifications')).meta.unread).toBe(0);
  });

  it('gửi yêu cầu hỗ trợ và nhận phản hồi', async () => {
    const [user, admin] = await Promise.all([
      test.client().register(),
      test.admin(),
    ]);
    const { data: ticket } = await user.post('/support/tickets', {
      subject: 'Không thấy điểm',
      message: 'Tôi đã hoàn thành chiến dịch nhưng chưa thấy điểm.',
    });
    await admin.post(`/admin/support/tickets/${ticket.id}/reply`, {
      reply: 'Điểm đã được cộng, bạn kiểm tra lại giúp NOI.',
      resolved: true,
    });
    const { data } = await user.get('/support/tickets');
    expect(data[0]).toMatchObject({ status: 'RESOLVED' });
    const stranger = await test.client().register();
    expect((await stranger.get('/support/tickets')).data).toEqual([]);
  });

  it('xóa tài khoản: cần đúng mật khẩu và không đăng nhập lại được', async () => {
    const user = await test.client().register();
    const wrong = await user.request('POST', '/me/delete-account', {
      password: 'sai',
    });
    expect(wrong.body.code).toBe('INVALID_CURRENT_PASSWORD');
    await user.post('/me/delete-account', { password: PASSWORD });
    expect((await user.request('GET', '/auth/me')).status).toBe(401);
    const login = await user.request('POST', '/auth/login', {
      email: user.email,
      password: PASSWORD,
    });
    expect(login.status).toBe(401);
  });

  it('trợ lý AI báo rõ khi chưa cấu hình', async () => {
    const user = await test.client().register();
    expect((await user.get('/assistant/status')).data.enabled).toBe(false);
    const chat = await user.request('POST', '/assistant/chat', {
      context: { route: '/', scope: 'NOI', facts: {} },
      messages: [{ role: 'user', text: 'Xin chào' }],
    });
    expect(chat.body.code).toBe('ASSISTANT_NOT_CONFIGURED');
  });
});
