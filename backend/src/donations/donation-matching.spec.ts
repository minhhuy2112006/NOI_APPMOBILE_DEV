import { describe, expect, it } from '@jest/globals';

import { extractDonationReferences, settleDonation } from './donation-matching';

const REF = 'NOIA4CF2117BF58';

describe('extractDonationReferences', () => {
  it('nhận mã dù ngân hàng đổi hoa thường, chèn dấu hoặc thêm nội dung', () => {
    expect(extractDonationReferences(`MBVCB.123 ${REF} CT tu 0123`)).toEqual([
      REF,
    ]);
    expect(extractDonationReferences('noi-a4cf 2117.bf58')).toEqual([REF]);
    expect(extractDonationReferences(REF, null, REF)).toEqual([REF]);
  });

  it('trả về mọi mã khác nhau và bỏ qua mã thiếu ký tự', () => {
    expect(extractDonationReferences(`${REF} NOI0123456789AB`)).toHaveLength(2);
    expect(extractDonationReferences('NOI12345', undefined, '')).toEqual([]);
    expect(extractDonationReferences('NOIXYZXYZXYZXYZ')).toEqual([]);
  });
});

describe('settleDonation', () => {
  const at = new Date('2026-12-20T03:00:00Z');
  const pending = {
    amountVnd: 100_000,
    receivedAmountVnd: 0,
    expiresAt: new Date('2026-12-20T03:30:00Z'),
    hasLatePayment: false,
    paidAt: null,
    status: 'PENDING_PAYMENT' as const,
  };

  it('phân biệt chuyển thiếu, đủ và thừa', () => {
    const pay = (amountVnd: number) =>
      settleDonation(pending, { amountVnd, transactionAt: at });
    expect(pay(99_999)).toMatchObject({
      status: 'PARTIALLY_PAID',
      paidAt: null,
    });
    expect(pay(100_000)).toMatchObject({
      status: 'SUCCESS',
      paidAt: at,
      hasLatePayment: false,
    });
    expect(pay(100_001)).toMatchObject({
      status: 'OVERPAID',
      receivedAmountVnd: 100_001,
    });
  });

  it('cộng dồn và giữ thời điểm thanh toán đủ đầu tiên', () => {
    const paidAt = new Date('2026-12-20T02:00:00Z');
    expect(
      settleDonation(
        { ...pending, receivedAmountVnd: 100_000, status: 'SUCCESS', paidAt },
        { amountVnd: 5_000, transactionAt: at },
      ),
    ).toMatchObject({ status: 'OVERPAID', receivedAmountVnd: 105_000, paidAt });
  });

  it('đánh dấu tiền đến sau khi hết hạn', () => {
    const late = {
      amountVnd: 100_000,
      transactionAt: new Date('2026-12-20T04:00:00Z'),
    };
    expect(settleDonation(pending, late).hasLatePayment).toBe(true);
    expect(
      settleDonation(
        { ...pending, status: 'EXPIRED' },
        { amountVnd: 100_000, transactionAt: at },
      ).hasLatePayment,
    ).toBe(true);
  });
});
