import { randomUUID } from 'node:crypto';

import { eq } from 'drizzle-orm';

import { donations, gifts, pointEntries } from '../src/database/schema';
import { MaintenanceService } from '../src/scheduler/maintenance.service';
import {
  type Client,
  createCampaign,
  createTestApp,
  linkBankAccount,
  type TestApp,
} from './support';

describe('Quyên góp và Điểm Phước', () => {
  let test: TestApp;
  beforeAll(async () => {
    test = await createTestApp();
  });
  afterAll(() => test.app.close());

  async function donationCampaign() {
    const campaign = await createCampaign(test, { verified: true });
    const bank = await linkBankAccount(test, campaign.organizationId);
    await campaign.organizer.put(
      `/campaigns/${campaign.campaignId}/donations/settings`,
      {
        bankConnectionId: bank.bankConnectionId,
        enabled: true,
        goalAmountVnd: 10_000_000_000,
        minAmountVnd: 10_000,
        maxAmountVnd: 500_000_000,
        allowAnonymous: true,
        donationExpiresMinutes: 30,
      },
    );
    return { ...campaign, ...bank };
  }

  /** Giả lập ngân hàng báo có tiền, đúng định dạng SePay Bank Hub. */
  function bankTransfer(
    xid: string,
    amount: number,
    content: string,
    id = randomUUID(),
  ) {
    return test.client().request(
      'POST',
      '/payments/sepay/bank-hub/ipn',
      {
        gateway: 'TEST',
        transaction_date: '2026-12-22 10:00:00',
        account_number: '0000000000',
        bank_account_xid: xid,
        va: null,
        payment_code: null,
        content,
        transfer_type: 'credit',
        amount,
        reference_code: null,
        accumulated: 3_000_000_000,
        transaction_id: id,
      },
      { authorization: 'Apikey test-ipn-key' },
    );
  }

  const donate = async (
    donor: Client,
    campaignId: string,
    amountVnd: number,
    extra = {},
  ) =>
    donor.post(`/campaigns/${campaignId}/donations`, { amountVnd, ...extra });
  const statusOf = async (donor: Client, id: string) => {
    const donation = await donor.get(`/donations/${id}`);
    return [donation.donationStatus, donation.receivedAmountVnd];
  };

  it('tổ chức chưa xác minh không được bật nhận tiền', async () => {
    const campaign = await createCampaign(test);
    const { bankConnectionId } = await linkBankAccount(
      test,
      campaign.organizationId,
    );
    const result = await campaign.organizer.request(
      'PUT',
      `/campaigns/${campaign.campaignId}/donations/settings`,
      {
        bankConnectionId,
        enabled: true,
        minAmountVnd: 10_000,
        maxAmountVnd: 1_000_000,
        allowAnonymous: true,
        donationExpiresMinutes: 30,
      },
    );
    expect(result.body.code).toBe('ORGANIZATION_NOT_VERIFIED');
  });

  it('chỉ ghi nhận thành công khi ngân hàng báo có, và không cộng hai lần', async () => {
    const { campaignId, xid } = await donationCampaign();
    const donor = await test.client().register('Nhà Hảo Tâm');
    const donation = await donate(donor, campaignId, 200_000);
    expect(await statusOf(donor, donation.donationId)).toEqual([
      'PENDING_PAYMENT',
      0,
    ]);

    const id = randomUUID();
    // Ngân hàng đổi thành chữ thường và chèn khoảng trắng.
    const memo = `ck ung ho ${donation.reference.toLowerCase().replace('noi', 'noi ')} cam on`;
    const results = await Promise.all(
      [1, 2, 3].map(() => bankTransfer(xid, 200_000, memo, id)),
    );
    expect(results.every((r) => r.status === 201 && r.body.success)).toBe(true);
    expect(await statusOf(donor, donation.donationId)).toEqual([
      'SUCCESS',
      200_000,
    ]);

    const { data } = await donor.get(`/public/campaigns/${campaignId}`);
    expect(data.donation).toMatchObject({
      raisedAmountVnd: 200_000,
      donorCount: 1,
      open: true,
    });
    const inbox = await donor.get('/me/notifications');
    expect(
      inbox.data.filter((n: { type: string }) => n.type === 'DONATION'),
    ).toHaveLength(1);
  });

  it('cộng dồn chuyển thiếu, chuyển thừa và hai giao dịch đến cùng lúc', async () => {
    const { campaignId, xid } = await donationCampaign();
    const donor = await test.client().register();
    const first = await donate(donor, campaignId, 100_000);
    await bankTransfer(xid, 40_000, first.reference);
    expect(await statusOf(donor, first.donationId)).toEqual([
      'PARTIALLY_PAID',
      40_000,
    ]);
    await bankTransfer(xid, 70_000, first.reference);
    expect(await statusOf(donor, first.donationId)).toEqual([
      'OVERPAID',
      110_000,
    ]);

    const second = await donate(donor, campaignId, 100_000);
    await Promise.all([
      bankTransfer(xid, 50_000, second.reference),
      bankTransfer(xid, 50_000, second.reference),
    ]);
    expect(await statusOf(donor, second.donationId)).toEqual([
      'SUCCESS',
      100_000,
    ]);
    const summary = await donor.get(
      `/campaigns/${campaignId}/donations/summary`,
    );
    expect(summary.totalAmountVnd).toBe(210_000);
  });

  it('từ chối webhook giả, bỏ qua tiền ra và tiền vào sai tài khoản', async () => {
    const [target, other] = await Promise.all([
      donationCampaign(),
      donationCampaign(),
    ]);
    const donor = await test.client().register();
    const donation = await donate(donor, target.campaignId, 100_000);
    const forged = await test
      .client()
      .request(
        'POST',
        '/payments/sepay/bank-hub/ipn',
        { amount: 100_000 },
        { authorization: 'Apikey sai-khoa' },
      );
    expect(forged.status).toBe(401);
    await bankTransfer(other.xid, 100_000, donation.reference);
    expect(await statusOf(donor, donation.donationId)).toEqual([
      'PENDING_PAYMENT',
      0,
    ]);

    // Kế toán của đúng tổ chức nhận tiền không thể gán cho chiến dịch tổ chức khác.
    const unmatched = await other.organizer.get(
      `/organizations/${other.organizationId}/bank-transactions/unmatched`,
    );
    expect(unmatched.data).toHaveLength(1);
    const wrong = await other.organizer.request(
      'POST',
      `/organizations/${other.organizationId}/bank-transactions/${unmatched.data[0].id}/match`,
      { reference: donation.reference },
    );
    expect(wrong.status).toBe(404);
  });

  it('đối soát thủ công giao dịch thiếu mã', async () => {
    const { organizer, organizationId, campaignId, xid } =
      await donationCampaign();
    const donor = await test.client().register();
    const donation = await donate(donor, campaignId, 100_000);
    await bankTransfer(xid, 100_000, 'ung ho chien dich');
    const base = `/organizations/${organizationId}/bank-transactions`;
    const [transaction] = (await organizer.get(`${base}/unmatched`)).data;
    const match = () =>
      organizer.request('POST', `${base}/${transaction.id}/match`, {
        reference: donation.reference,
      });
    expect((await match()).body.data.status).toBe('SUCCESS');
    expect((await match()).body.code).toBe('BANK_TRANSACTION_ALREADY_MATCHED');
    expect((await donor.request('GET', `${base}/unmatched`)).status).toBe(403);
  });

  it('hết hạn mã QR nhưng vẫn ghi nhận tiền đến muộn', async () => {
    const { campaignId, xid } = await donationCampaign();
    const donor = await test.client().register();
    const donation = await donate(donor, campaignId, 100_000);
    await test.db
      .update(donations)
      .set({ expiresAt: new Date('2026-01-01') })
      .where(eq(donations.id, donation.donationId));
    await test.app.get(MaintenanceService).expireDeadlines();
    expect((await statusOf(donor, donation.donationId))[0]).toBe('EXPIRED');
    await bankTransfer(xid, 100_000, donation.reference);
    const paid = await donor.get(`/donations/${donation.donationId}`);
    expect(paid).toMatchObject({
      donationStatus: 'SUCCESS',
      hasLatePayment: true,
    });
  });

  it('không lộ người ẩn danh và không xem được khoản góp của người khác', async () => {
    const { campaignId, xid, organizer } = await donationCampaign();
    const donor = await test.client().register('Tên Thật Cần Giấu');
    const donation = await donate(donor, campaignId, 50_000, {
      anonymous: true,
    });
    await bankTransfer(xid, 50_000, donation.reference);
    const publicList = JSON.stringify(
      await donor.get(`/public/campaigns/${campaignId}/donors`),
    );
    // Ứng dụng dựa vào meta để biết còn trang sau hay không.
    const donors = await donor.request(
      'GET',
      `/public/campaigns/${campaignId}/donors?page=1&limit=1`,
    );
    expect(donors.body.meta).toMatchObject({ page: 1, limit: 1 });
    expect(donors.body.meta.total).toBeGreaterThanOrEqual(1);
    const orgList = JSON.stringify(
      await organizer.get(`/campaigns/${campaignId}/donations`),
    );
    for (const text of [publicList, orgList]) {
      expect(text).toContain('Nhà hảo tâm ẩn danh');
      expect(text).not.toContain('Tên Thật');
      expect(text).not.toContain(donor.email);
      expect(text).not.toContain(donor.userId);
    }
    const stranger = await test.client().register();
    expect(
      (await stranger.request('GET', `/donations/${donation.donationId}`))
        .status,
    ).toBe(404);
  });

  const address = () => ({
    requestId: randomUUID(),
    recipientName: 'Nguyễn An',
    recipientPhone: '0901234567',
    recipientAddress: '12 Nguyễn Huệ, Quận 1, TP. Hồ Chí Minh',
  });

  async function giftAndWallet(stock: number | null, balance: number) {
    const [gift] = await test.db
      .insert(gifts)
      .values({
        title: 'Túi tote',
        description: 'Vải bố',
        points: 100,
        stock,
        isPartner: false,
      })
      .returning();
    const user = await test.client().register();
    await test.db.insert(pointEntries).values({
      userId: user.userId,
      delta: balance,
      source: 'ADJUSTMENT',
      sourceId: randomUUID(),
      description: 'Điểm thử',
    });
    return { gift, user };
  }

  it('không tiêu quá số điểm khi bấm đổi quà nhiều lần cùng lúc', async () => {
    const { gift, user } = await giftAndWallet(null, 150);
    const results = await Promise.all(
      [1, 2, 3].map(() =>
        user.request('POST', `/gifts/${gift.id}/redeem`, address()),
      ),
    );
    expect(results.map((r) => r.status).sort((a, b) => a - b)).toEqual([
      201, 409, 409,
    ]);
    expect((await user.get('/me/points')).data).toMatchObject({
      balance: 50,
      earned: 150,
    });
  });

  it('gửi lại cùng yêu cầu chỉ trừ điểm một lần', async () => {
    const { gift, user } = await giftAndWallet(5, 500);
    const dto = address();
    const first = await user.post(`/gifts/${gift.id}/redeem`, dto);
    const retry = await user.post(`/gifts/${gift.id}/redeem`, dto);
    expect(retry.data.code).toBe(first.data.code);
    expect((await user.get('/me/points')).data.balance).toBe(400);
  });

  it('hết quà thì không trừ điểm; hủy đơn hoàn lại điểm và quà', async () => {
    const { gift, user } = await giftAndWallet(1, 500);
    const { data } = await user.post(`/gifts/${gift.id}/redeem`, address());
    const soldOut = await user.request(
      'POST',
      `/gifts/${gift.id}/redeem`,
      address(),
    );
    expect(soldOut.body.code).toBe('GIFT_UNAVAILABLE');
    expect((await user.get('/me/points')).data.balance).toBe(400);

    const admin = await test.admin();
    await admin.patch(`/admin/redemptions/${data.id}`, { status: 'CANCELLED' });
    expect((await user.get('/me/points')).data).toMatchObject({
      balance: 500,
      earned: 500,
    });
    const again = await admin.request(
      'PATCH',
      `/admin/redemptions/${data.id}`,
      {
        status: 'CANCELLED',
      },
    );
    expect(again.status).toBe(409);
    await user.post(`/gifts/${gift.id}/redeem`, address());
  });
});
