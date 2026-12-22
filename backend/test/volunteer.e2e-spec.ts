import { eq } from 'drizzle-orm';
import { Workbook } from 'exceljs';

import {
  campaignApplications,
  campaignAttendances,
} from '../src/database/schema';
import { MaintenanceService } from '../src/scheduler/maintenance.service';
import {
  createCampaign,
  createTestApp,
  inHours,
  joinCampaign,
  JPEG,
  type TestApp,
  verifyIdentity,
} from './support';

const HERE = { latitude: 10.8231, longitude: 106.6297 };

const XLSX = {
  filename: 'phan-cong.xlsx',
  type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
};

describe('Hành trình tình nguyện', () => {
  let test: TestApp;
  beforeAll(async () => {
    test = await createTestApp();
  });
  afterAll(() => test.app.close());

  it('trả hồ sơ thiếu thông tin và cho gửi lại sau khi bị từ chối', async () => {
    const [organizer, admin] = await Promise.all([
      test.client().register(),
      test.admin(),
    ]);
    const early = await organizer.request('POST', '/organizations', {
      name: 'Nhóm A',
    });
    expect(early.body.code).toBe('IDENTITY_VERIFICATION_REQUIRED');
    await verifyIdentity(test, organizer);
    const organizationId = (
      await organizer.post('/organizations', { name: 'Nhóm A' })
    ).data.id;
    const { data: draft } = await organizer.post(
      `/organizations/${organizationId}/campaigns`,
      { title: 'Bản nháp' },
    );
    const incomplete = await organizer.request(
      'POST',
      `/campaigns/${draft.id}/submit`,
    );
    expect(incomplete.body.code).toBe('CAMPAIGN_INCOMPLETE');
    expect(incomplete.body.missingFields).toContain('positions');

    await organizer.patch(`/campaigns/${draft.id}`, {
      description: 'Mô tả',
      locationName: 'Huế',
      startAt: inHours(24),
      endAt: inHours(30),
      capacity: 5,
    });
    await organizer.post(`/campaigns/${draft.id}/positions`, {
      name: 'Hậu cần',
      capacity: 5,
    });
    await organizer.post(`/campaigns/${draft.id}/submit`);
    await admin.post(`/admin/campaigns/${draft.id}/reject`, {
      note: 'Cần bổ sung ảnh.',
    });
    const { data } = await organizer.get(`/campaigns/${draft.id}`);
    expect(data).toMatchObject({
      status: 'DRAFT',
      reviewNote: 'Cần bổ sung ảnh.',
    });
    expect(
      (await test.client().request('GET', `/public/campaigns/${draft.id}`))
        .status,
    ).toBe(404);
  });

  it('tìm chiến dịch không dấu, lọc và phân trang', async () => {
    const { campaignId } = await createCampaign(test, { verified: true });
    const guest = test.client();
    const found = await guest.get(
      '/public/campaigns?q=moi%20truong&recruiting=OPEN&limit=5',
    );
    expect(found.data.map((c: { id: string }) => c.id)).toContain(campaignId);
    expect(found.data[0]).toMatchObject({
      registeredCount: 0,
      donation: { configured: false, open: false, raisedAmountVnd: 0 },
    });
    expect((await guest.get('/public/campaigns?q=100%25')).meta.total).toBe(0);
    expect(
      (await guest.get('/public/campaigns?city=Hu%E1%BA%BF')).meta.total,
    ).toBe(0);
    expect(
      (await guest.request('GET', '/public/campaigns?limit=5000')).status,
    ).toBe(400);

    // Lọc theo tổ chức, quyên góp và danh bạ tổ chức công khai.
    const { organizationId } = found.data.find(
      (c: { id: string }) => c.id === campaignId,
    );
    const own = await guest.get(
      `/public/campaigns?organizationId=${organizationId}`,
    );
    expect(own.data.map((c: { id: string }) => c.id)).toEqual([campaignId]);
    expect(
      (
        await guest.get(
          `/public/campaigns?organizationId=${organizationId}&donation=any`,
        )
      ).meta.total,
    ).toBe(0);
    expect(
      (await guest.request('GET', '/public/campaigns?organizationId=abc'))
        .status,
    ).toBe(400);
    const listed = (await guest.get('/public/organizations')).data.find(
      (o: { id: string }) => o.id === organizationId,
    );
    expect(listed.campaignCount).toBe(1);
    expect(listed.categories).toContain(
      found.data.find((c: { id: string }) => c.id === campaignId).category,
    );
  });

  it('đi hết hành trình: đăng ký → xác nhận → điểm danh → công việc → hoàn thành → nhận điểm', async () => {
    const campaign = await createCampaign(test);
    const { organizer, campaignId } = campaign;
    const { member, applicationId } = await joinCampaign(test, campaign);
    expect(
      (await member.get(`/public/campaigns/${campaignId}`)).data
        .registeredCount,
    ).toBe(1);

    // Công việc
    const { data: task } = await organizer.post(
      `/campaigns/${campaignId}/tasks`,
      {
        code: 'CAY-1',
        title: 'Đào hố trồng cây',
      },
    );
    const { data: assignment } = await organizer.post(
      `/campaigns/${campaignId}/tasks/${task.id}/assignments`,
      { campaignApplicationId: applicationId },
    );
    await member.post(`/tasks/mine/${assignment.id}/start`);
    await member.post(`/tasks/mine/${assignment.id}/submit`, {});
    const review = `/campaigns/${campaignId}/tasks/${task.id}/assignments/${assignment.id}/review`;
    await organizer.post(review, { action: 'REWORK', reviewNote: null });
    await member.post(`/tasks/mine/${assignment.id}/start`);
    await member.post(`/tasks/mine/${assignment.id}/submit`, {
      submissionNote: 'Đã đào sâu 40 cm',
    });
    const assigned = (
      await organizer.get(
        `/campaigns/${campaignId}/tasks/${task.id}/assignments`,
      )
    ).data;
    expect(assigned[0]).toMatchObject({
      status: 'PENDING_REVIEW',
      submissionNote: 'Đã đào sâu 40 cm',
      reviewNote: null,
    });
    await organizer.post(review, { action: 'APPROVE' });
    expect((await member.get('/me/points')).data.balance).toBe(20);

    // Điểm danh
    await organizer.put(`/campaigns/${campaignId}/attendance/settings`, {
      ...HERE,
      radiusMeters: 100,
      requiresLocation: true,
      checkInOpensAt: inHours(-1),
      checkInClosesAt: inHours(2),
      checkOutClosesAt: inHours(8),
    });
    const base = `/campaigns/${campaignId}/attendance`;
    const gps = {
      latitude: String(HERE.latitude),
      longitude: String(HERE.longitude),
      accuracy: '12',
    };
    const noPhoto = await member.request('POST', `${base}/check-in`, HERE);
    expect(noPhoto.body.code).toBe('ATTENDANCE_PHOTO_REQUIRED');
    const far = await member.upload(
      `${base}/check-in`,
      { ...gps, latitude: '10.9' },
      JPEG,
    );
    expect(far.body.code).toBe('ATTENDANCE_OUTSIDE_ALLOWED_RADIUS');
    const vague = await member.upload(
      `${base}/check-in`,
      { ...gps, accuracy: '500' },
      JPEG,
    );
    expect(vague.body.code).toBe('ATTENDANCE_GPS_INACCURATE');
    const invalid = await member.upload(
      `${base}/check-in`,
      { latitude: 'abc', longitude: '1' },
      JPEG,
    );
    expect(invalid.status).toBe(400);
    expect((await member.upload(`${base}/check-in`, gps, JPEG)).status).toBe(
      201,
    );
    expect((await member.upload(`${base}/check-in`, gps, JPEG)).body.code).toBe(
      'ALREADY_CHECKED_IN',
    );

    // Lùi giờ check-in để có 3 giờ tham gia.
    await test.db
      .update(campaignAttendances)
      .set({ checkInAt: new Date(Date.now() - 3 * 3_600_000 - 1000) })
      .where(eq(campaignAttendances.campaignApplicationId, applicationId));
    const checkout = await member.upload(`${base}/check-out`, gps, JPEG);
    expect(checkout.status).toBe(201);

    // Ảnh điểm danh là dữ liệu riêng tư.
    const [row] = (await organizer.get(base)) as { attendanceId: string }[];
    const photo = `${base}/${row.attendanceId}/photos/check-in`;
    expect((await organizer.request('GET', photo)).status).toBe(200);
    expect((await member.request('GET', photo)).status).toBe(200);
    const stranger = await test.client().register();
    expect((await stranger.request('GET', photo)).status).toBe(403);
    expect((await test.client().request('GET', photo)).status).toBe(401);

    // Hoàn thành chiến dịch tự ghi nhận người đã check-out.
    await organizer.post(`/campaigns/${campaignId}/start`);
    await organizer.post(`/campaigns/${campaignId}/complete`);
    const [mine] = (await member.get('/applications/mine')).data;
    expect(mine.status).toBe('PARTICIPATION_COMPLETED');
    // 20 điểm công việc + 50 điểm tham gia + 3 giờ × 10.
    expect((await member.get('/me/points')).data).toMatchObject({
      balance: 100,
      earned: 100,
    });
    await test.app.get(MaintenanceService).reconcilePoints();
    expect((await member.get('/me/points')).data.balance).toBe(100);
    expect((await member.get('/me/stats')).data).toMatchObject({
      completedActivities: 1,
      serviceMinutes: 180,
    });
  });

  it('nhập phân công từ Excel: xem trước không ghi, báo dòng lỗi, chặn file quá 1 MB', async () => {
    const campaign = await createCampaign(test);
    const { organizer, campaignId } = campaign;
    const { member } = await joinCampaign(test, campaign);
    const { data: task } = await organizer.post(
      `/campaigns/${campaignId}/tasks`,
      { code: 'CAY-1', title: 'Đào hố trồng cây' },
    );
    const workbook = new Workbook();
    workbook.addWorksheet('PHAN_CONG').addRows([
      ['taskCode*', 'volunteerEmail*'],
      ['CAY-1', member.email],
      ['CAY-1', 'khong-co@example.com'],
    ]);
    const file = Buffer.from(await workbook.xlsx.writeBuffer());
    const url = `/campaigns/${campaignId}/task-assignments/import`;
    const assignments = async () =>
      (
        await organizer.get(
          `/campaigns/${campaignId}/tasks/${task.id}/assignments`,
        )
      ).data.length;

    const preview = await organizer.upload(
      `${url}?preview=true`,
      {},
      file,
      XLSX,
    );
    expect(preview.status).toBeLessThan(300);
    expect(await assignments()).toBe(0);

    const imported = await organizer.upload(url, {}, file, XLSX);
    expect(imported.status).toBeLessThan(300);
    expect(JSON.stringify(imported.body)).toContain('FAILED');
    expect(await assignments()).toBe(1);

    const huge = Buffer.concat([file, Buffer.alloc(1024 * 1024)]);
    expect((await organizer.upload(url, {}, huge, XLSX)).body.code).toBe(
      'EXCEL_FILE_READ_FAILED',
    );
    expect((await member.upload(url, {}, file, XLSX)).status).toBe(403);
  });

  it('không nhận quá số suất khi nhiều người xác nhận cùng lúc', async () => {
    const campaign = await createCampaign(test, { capacity: 1 });
    const people = await Promise.all(
      [1, 2, 3].map(() => test.client().register()),
    );
    const applications = await Promise.all(
      people.map(async (person) => {
        const { data } = await person.post(
          `/campaigns/${campaign.campaignId}/applications`,
          {
            positionId: campaign.positionId,
          },
        );
        await campaign.organizer.post(
          `/campaigns/${campaign.campaignId}/applications/${data.id}/review`,
          { action: 'SELECT' },
        );
        return data.id as string;
      }),
    );
    const results = await Promise.all(
      people.map((person, i) =>
        person.request('POST', `/applications/${applications[i]}/confirm`),
      ),
    );
    expect(results.filter((r) => r.status === 201).length).toBeLessThanOrEqual(
      1,
    );
    expect(results.every((r) => r.status === 201 || r.status === 409)).toBe(
      true,
    );
    const detail = await campaign.organizer.get(
      `/public/campaigns/${campaign.campaignId}`,
    );
    expect(detail.data.registeredCount).toBeLessThanOrEqual(1);
  });

  it('rút đơn đang chờ và đăng ký lại; người bị loại không đăng ký lại được', async () => {
    const campaign = await createCampaign(test);
    const person = await test.client().register();
    const apply = () =>
      person.request('POST', `/campaigns/${campaign.campaignId}/applications`, {
        positionId: campaign.positionId,
      });
    const first = await apply();
    expect((await apply()).body.code).toBe(
      'CAMPAIGN_APPLICATION_ALREADY_EXISTS',
    );
    await person.post(`/applications/${first.body.data.id}/withdraw`);
    const second = await apply();
    expect(second.status).toBe(201);
    await campaign.organizer.post(
      `/campaigns/${campaign.campaignId}/applications/${second.body.data.id}/review`,
      { action: 'REJECT', reviewNote: 'Đã đủ người có kinh nghiệm.' },
    );
    expect((await apply()).status).toBe(409);
  });

  it('tự hết hạn lời mời quá 48 giờ', async () => {
    const campaign = await createCampaign(test);
    const person = await test.client().register();
    const { data } = await person.post(
      `/campaigns/${campaign.campaignId}/applications`,
      {
        positionId: campaign.positionId,
      },
    );
    await campaign.organizer.post(
      `/campaigns/${campaign.campaignId}/applications/${data.id}/review`,
      { action: 'SELECT' },
    );
    await test.db
      .update(campaignApplications)
      .set({ confirmationExpiresAt: new Date(Date.now() - 1000) })
      .where(eq(campaignApplications.id, data.id));
    await test.app.get(MaintenanceService).expireDeadlines();
    const [mine] = (await person.get('/applications/mine')).data;
    expect(mine.status).toBe('CONFIRMATION_EXPIRED');
  });

  it('người ngoài tổ chức không quản lý được chiến dịch', async () => {
    const campaign = await createCampaign(test);
    const stranger = await test.client().register();
    const id = campaign.campaignId;
    const attempts: [
      Parameters<typeof stranger.request>[0],
      string,
      unknown?,
    ][] = [
      ['PATCH', `/campaigns/${id}`, { title: 'Chiếm quyền' }],
      ['GET', `/campaigns/${id}/applications`],
      ['POST', `/campaigns/${id}/cancel`],
      ['GET', `/campaigns/${id}/attendance`],
      [
        'POST',
        `/campaigns/${id}/milestones`,
        { title: 'Giả', startAt: inHours(1) },
      ],
      ['POST', `/campaigns/${id}/posts`, { type: 'UPDATE', title: 'Giả mạo' }],
      ['GET', `/campaigns/${id}/donations`],
    ];
    for (const [method, url, payload] of attempts) {
      expect([
        url,
        (await stranger.request(method, url, payload)).status,
      ]).toEqual([url, 403]);
    }
  });

  it('lịch trình, bài cập nhật, báo cáo chi và yêu thích', async () => {
    const { organizer, campaignId } = await createCampaign(test);
    const { data: milestone } = await organizer.post(
      `/campaigns/${campaignId}/milestones`,
      {
        title: 'Tập trung',
        startAt: inHours(1),
        endAt: inHours(2),
      },
    );
    await organizer.put(`/campaigns/${campaignId}/milestones/${milestone.id}`, {
      title: 'Tập trung & hướng dẫn',
      startAt: inHours(1),
    });
    const guest = test.client();
    expect(
      (await guest.get(`/public/campaigns/${campaignId}/milestones`)).data[0]
        .title,
    ).toBe('Tập trung & hướng dẫn');
    const noReceipt = await organizer.request(
      'POST',
      `/campaigns/${campaignId}/posts`,
      {
        type: 'EXPENSE_REPORT',
        title: 'Mua cây giống',
        amountVnd: 5_000_000,
      },
    );
    expect(noReceipt.body.code).toBe('EXPENSE_REPORT_INCOMPLETE');
    const { data: report } = await organizer.post(
      `/campaigns/${campaignId}/posts`,
      {
        type: 'EXPENSE_REPORT',
        title: 'Mua cây giống',
        amountVnd: 5_000_000,
        receiptUrls: ['https://example.com/hoa-don.jpg'],
      },
    );
    const remove = await organizer.request(
      'DELETE',
      `/campaigns/${campaignId}/posts/${report.id}`,
    );
    expect(remove.body.code).toBe('EXPENSE_REPORT_IMMUTABLE');

    const fan = await test.client().register();
    await fan.put(`/me/favorites/${campaignId}`);
    await fan.put(`/me/favorites/${campaignId}`);
    expect((await fan.get('/me/favorites')).data).toHaveLength(1);
    await fan.request('DELETE', `/me/favorites/${campaignId}`);
    expect((await fan.get('/me/favorites')).data).toHaveLength(0);
    expect((await guest.get('/public/stats')).data.reportedSpendingVnd).toBe(
      5_000_000,
    );
  });
});
