import { eq } from 'drizzle-orm';

import {
  campaignAttendances,
  campaignDonationSettings,
  organizationBankConnections,
  organizationInvitations,
} from '../src/database/schema';
import {
  createCampaign,
  createTestApp,
  inHours,
  joinCampaign,
  JPEG,
  linkBankAccount,
  type TestApp,
  verifyIdentity,
} from './support';

describe('Vòng đời chiến dịch khớp với ứng dụng', () => {
  let test: TestApp;
  beforeAll(async () => {
    test = await createTestApp();
  });
  afterAll(() => test.app.close());

  const apply = async (
    campaign: Awaited<ReturnType<typeof createCampaign>>,
  ) => {
    const person = await test.client().register();
    const { data } = await person.post(
      `/campaigns/${campaign.campaignId}/applications`,
      { positionId: campaign.positionId },
    );
    return { person, applicationId: data.id as string };
  };
  const notices = async (person: { get: (url: string) => Promise<any> }) =>
    (await person.get('/me/notifications')).data as {
      type: string;
      title: string;
      data: Record<string, string>;
    }[];

  it('người được mời từ danh sách chờ xác nhận một bước là giữ được chỗ', async () => {
    const campaign = await createCampaign(test, { capacity: 1 });
    const { person, applicationId } = await apply(campaign);
    const base = `/campaigns/${campaign.campaignId}/applications/${applicationId}`;
    await campaign.organizer.post(`${base}/review`, { action: 'WAITLIST' });
    expect(
      (await person.request('POST', `/applications/${applicationId}/confirm`))
        .body.code,
    ).toBe('CAMPAIGN_APPLICATION_NOT_CONFIRMABLE');
    await campaign.organizer.post(`${base}/waitlist-invite`);
    const { data } = await person.post(
      `/applications/${applicationId}/confirm`,
    );
    expect(data.status).toBe('CONFIRMED');
  });

  it('sửa công việc đổi được vị trí và xóa được nội dung cũ', async () => {
    const { organizer, campaignId, positionId } = await createCampaign(test);
    const base = `/campaigns/${campaignId}/tasks`;
    const { data: task } = await organizer.post(base, {
      code: 'HC-01',
      title: 'Kê bàn ghế',
      instructions: 'Kê trước 7 giờ',
      dueAt: inHours(5),
    });
    const { data: edited } = await organizer.patch(`${base}/${task.id}`, {
      positionId,
      instructions: null,
      dueAt: null,
    });
    expect(edited).toMatchObject({
      positionId,
      instructions: null,
      dueAt: null,
      title: 'Kê bàn ghế',
    });
    const { data: shared } = await organizer.patch(`${base}/${task.id}`, {
      positionId: null,
    });
    expect(shared.positionId).toBeNull();
  });

  it('đổi ảnh đại diện và chuyển quyền đại diện của tổ chức', async () => {
    const { organizer, organizationId } = await createCampaign(test);
    const heir = await test.client().register('Người Kế Nhiệm');
    await verifyIdentity(test, heir);

    const { data: organization } = await organizer.patch(
      `/organizations/${organizationId}`,
      { logoUrl: 'asset:garden' },
    );
    expect(organization.logoUrl).toBe('asset:garden');

    await organizer.post(`/organizations/${organizationId}/invitations`, {
      email: heir.email,
    });
    const [invitation] = (await heir.get('/organization-invitations/mine'))
      .data;
    await heir.post(`/organization-invitations/${invitation.id}/accept`);

    const { data: transfer } = await organizer.post(
      `/organizations/${organizationId}/representative-transfers`,
      { toUserId: heir.userId },
    );
    const mine = '/organization-representative-transfers/mine';
    for (const person of [organizer, heir]) {
      expect((await person.get(mine)).data).toEqual([
        expect.objectContaining({ id: transfer.id, toName: 'Người Kế Nhiệm' }),
      ]);
    }
    expect((await notices(heir)).map((item) => item.data.screen)).toEqual([
      'organizer',
      'organizer',
    ]);
    await heir.post(
      `/organization-representative-transfers/${transfer.id}/accept`,
    );
    const [membership] = (await heir.get('/organizations/mine')).data;
    expect(membership.membershipRole).toBe('PRIMARY_REPRESENTATIVE');
  });

  it('tải được tệp Excel mẫu mà không cần đăng nhập', async () => {
    const response = await test.app.inject(
      '/public/templates/task-assignments.xlsx',
    );
    expect(response.statusCode).toBe(200);
    expect(response.rawPayload.subarray(0, 2).toString()).toBe('PK');
  });

  it('đổi trạng thái tuyển theo mọi chiều khi chưa bắt đầu', async () => {
    const campaign = await createCampaign(test);
    for (const status of ['WAITLIST_ONLY', 'OPEN', 'CLOSED', 'WAITLIST_ONLY']) {
      const { data } = await campaign.organizer.patch(
        `/campaigns/${campaign.campaignId}/recruitment`,
        { recruitmentStatus: status },
      );
      expect(data.recruitmentStatus).toBe(status);
    }
  });

  it('nêu rõ phần còn thiếu, xóa được nội dung và hủy được bản nháp', async () => {
    const { organizer, organizationId } = await createCampaign(test);
    const { data: draft } = await organizer.post(
      `/organizations/${organizationId}/campaigns`,
      {
        title: 'Nháp',
        summary: 'Tóm tắt cũ',
        startAt: inHours(5),
        endAt: inHours(9),
        applicationDeadline: inHours(2),
        contactPhone: '0901234567',
      },
    );
    const path = `/campaigns/${draft.id}`;
    const submit = await organizer.request('POST', `${path}/submit`);
    expect(submit.body.message).toContain('mô tả chi tiết');
    expect(submit.body.message).toContain('ít nhất một vị trí');

    const late = await organizer.request('PATCH', path, {
      applicationDeadline: inHours(20),
    });
    expect(late.body.code).toBe('INVALID_APPLICATION_DEADLINE');

    await organizer.patch(path, {
      summary: null,
      startAt: null,
      applicationDeadline: null,
      contactPhone: null,
    });
    expect((await organizer.get(path)).data).toMatchObject({
      title: 'Nháp',
      summary: null,
      startAt: null,
      applicationDeadline: null,
      contactPhone: null,
    });
    await organizer.post(`${path}/cancel`);
    expect((await organizer.get(path)).data.status).toBe('CANCELLED');
    expect((await organizer.request('POST', `${path}/cancel`)).status).toBe(
      409,
    );
  });

  it('xóa thông tin liên hệ của tổ chức và báo lỗi bằng tiếng Việt', async () => {
    const { organizer, organizationId } = await createCampaign(test);
    const path = `/organizations/${organizationId}`;
    await organizer.patch(path, {
      contactEmail: 'clb@example.com',
      contactPhone: '0901234567',
    });
    const wrong = await organizer.request('PATCH', path, {
      contactEmail: 'khong-phai-email',
    });
    expect(wrong.body.details).toEqual([
      'Email liên hệ chưa đúng định dạng email.',
    ]);
    const { data } = await organizer.patch(path, {
      contactEmail: '',
      contactPhone: '',
    });
    expect(data).toMatchObject({ contactEmail: null, contactPhone: null });
  });

  it('kết thúc chiến dịch: chỉ báo người tham gia, xử lý đơn xin rút và nghiệm thu nốt việc đã nộp', async () => {
    const campaign = await createCampaign(test);
    const { organizer, campaignId } = campaign;
    const done = await joinCampaign(test, campaign);
    const leaving = await joinCampaign(test, campaign);
    const waiting = await apply(campaign);

    const { data: task } = await organizer.post(
      `/campaigns/${campaignId}/tasks`,
      { code: 'HC-01', title: 'Phát nước', requiresEvidence: true },
    );
    const assignments = `/campaigns/${campaignId}/tasks/${task.id}/assignments`;
    const { data: assignment } = await organizer.post(assignments, {
      campaignApplicationId: done.applicationId,
    });
    await done.member.post(`/tasks/mine/${assignment.id}/start`);
    const evidence = `/task-assignments/${assignment.id}/evidence`;
    const fake = await done.member.upload(
      evidence,
      {},
      Buffer.from('<html>không phải ảnh</html>'),
    );
    expect(fake.body.code).toBe('TASK_EVIDENCE_FILE_TYPE_NOT_ALLOWED');
    const photo = await done.member.upload(evidence, {}, JPEG);
    expect(photo.status).toBe(201);
    const [file] = await organizer
      .get(evidence)
      .then((body) => body.data ?? body);
    expect(
      (await organizer.request('GET', `/task-evidence/${file.id}/file`)).raw,
    ).toEqual(JPEG);
    await done.member.post(`/tasks/mine/${assignment.id}/submit`, {});

    await leaving.member.post(
      `/applications/${leaving.applicationId}/withdraw`,
    );
    await organizer.post(`/campaigns/${campaignId}/start`);
    expect((await notices(done.member))[0]).toMatchObject({
      type: 'ATTENDANCE',
      title: 'Chiến dịch bắt đầu',
      data: { campaignId, screen: 'attendance' },
    });
    expect(
      (await notices(waiting.person)).map((item) => item.title),
    ).not.toContain('Chiến dịch bắt đầu');

    const now = new Date();
    await test.db.insert(campaignAttendances).values({
      campaignId,
      campaignApplicationId: done.applicationId,
      status: 'CHECKED_OUT',
      checkInAt: new Date(now.getTime() - 3_600_000),
      checkOutAt: now,
    });
    await organizer.post(`/campaigns/${campaignId}/complete`);
    expect((await done.member.get('/applications/mine')).data[0].status).toBe(
      'PARTICIPATION_COMPLETED',
    );
    expect(
      (await leaving.member.get('/applications/mine')).data[0].status,
    ).toBe('WITHDRAWN');

    const review = `${assignments}/${assignment.id}/review`;
    expect(
      (await organizer.request('POST', review, { action: 'REWORK' })).body.code,
    ).toBe('CAMPAIGN_TASK_REVIEW_CLOSED');
    const before = (await done.member.get('/me/points')).data.balance;
    await organizer.post(review, { action: 'APPROVE' });
    expect((await done.member.get('/me/points')).data.balance).toBeGreaterThan(
      before,
    );
    expect((await done.member.get('/tasks/mine')).data[0]).toMatchObject({
      campaignStatus: 'COMPLETED',
      applicationStatus: 'PARTICIPATION_COMPLETED',
    });
  });

  it('quyên góp chỉ có ngày đóng: mở đúng hạn, đóng khi quá hạn, tắt được khi tài khoản ngừng', async () => {
    const campaign = await createCampaign(test, { verified: true });
    const { bankConnectionId } = await linkBankAccount(
      test,
      campaign.organizationId,
    );
    const path = `/campaigns/${campaign.campaignId}/donations/settings`;
    const settings = {
      bankConnectionId,
      enabled: true,
      minAmountVnd: 10_000,
      maxAmountVnd: 1_000_000,
      allowAnonymous: true,
      donationExpiresMinutes: 30,
    };
    const open = async () =>
      (
        await test
          .client()
          .request('GET', `/public/campaigns/${campaign.campaignId}`)
      ).body.data.donation.open;

    await campaign.organizer.put(path, { ...settings, closesAt: inHours(2) });
    expect(await open()).toBe(true);
    await test.db
      .update(campaignDonationSettings)
      .set({ closesAt: new Date(Date.now() - 1000) })
      .where(eq(campaignDonationSettings.campaignId, campaign.campaignId));
    expect(await open()).toBe(false);

    await test.db
      .update(organizationBankConnections)
      .set({ active: false, qrReady: false })
      .where(eq(organizationBankConnections.id, bankConnectionId));
    expect(
      (await campaign.organizer.request('PUT', path, settings)).body.code,
    ).toBe('BANK_CONNECTION_INACTIVE');
    await campaign.organizer.put(path, { ...settings, enabled: false });
    expect(await open()).toBe(false);
  });

  it('bộ lọc "Đủ số lượng" không gồm chiến dịch chỉ đóng tuyển', async () => {
    const full = await createCampaign(test, { capacity: 1 });
    await joinCampaign(test, full);
    const closed = await createCampaign(test, { capacity: 5 });
    await closed.organizer.patch(
      `/campaigns/${closed.campaignId}/recruitment`,
      {
        recruitmentStatus: 'CLOSED',
      },
    );
    const { data } = await test
      .client()
      .get('/public/campaigns?recruiting=FULL&limit=50');
    const ids = (data as { id: string }[]).map((item) => item.id);
    expect(ids).toContain(full.campaignId);
    expect(ids).not.toContain(closed.campaignId);
  });

  it('hủy chiến dịch báo cho mọi người và mở trang đăng ký', async () => {
    const campaign = await createCampaign(test);
    const { person } = await apply(campaign);
    await campaign.organizer.post(`/campaigns/${campaign.campaignId}/cancel`);
    expect((await notices(person))[0]).toMatchObject({
      title: 'Chiến dịch đã bị hủy',
      data: { screen: 'registrations' },
    });
    const [row] = (
      await campaign.organizer.get(
        `/campaigns/${campaign.campaignId}/applications`,
      )
    ).data;
    expect(row.positionId).toBe(campaign.positionId);
  });

  it('mời lại được khi lời mời cũ đã hết hạn', async () => {
    const { organizer, organizationId } = await createCampaign(test);
    const person = await test.client().register();
    const path = `/organizations/${organizationId}/invitations`;
    await organizer.post(path, { email: person.email });
    expect(
      (await organizer.request('POST', path, { email: person.email })).status,
    ).toBe(409);
    await test.db
      .update(organizationInvitations)
      .set({ expiresAt: new Date(Date.now() - 1000) })
      .where(eq(organizationInvitations.invitedUserId, person.userId));
    await organizer.post(path, { email: person.email });
  });
});
