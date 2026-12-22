import { afterAll, beforeAll, describe, expect, it } from '@jest/globals';

import { VnpayService } from './vnpay.service';

const saved = { ...process.env };

describe('Chữ ký VNPAY', () => {
  const service = new VnpayService();

  beforeAll(() => {
    process.env.VNPAY_TMN_CODE = 'TESTCODE';
    process.env.VNPAY_HASH_SECRET = 'test-secret';
    process.env.VNPAY_RETURN_URL = 'http://localhost/return';
  });

  afterAll(() => {
    process.env = saved;
  });

  const signed = () =>
    Object.fromEntries(
      new URL(
        service.createPaymentUrl({
          amountVnd: 50_000,
          txnRef: 'T1',
          campaignId: 'c1',
          ipAddress: '1.2.3.4',
        }),
      ).searchParams,
    );

  it('chấp nhận tham số nguyên vẹn, số tiền nhân 100', () => {
    const params = signed();
    expect(params.vnp_Amount).toBe('5000000');
    expect(service.verifySignature(params)).toBe(true);
  });

  it('từ chối khi sửa số tiền, thiếu chữ ký hoặc sai mã đơn vị', () => {
    const params = signed();
    expect(service.verifySignature({ ...params, vnp_Amount: '1' })).toBe(false);
    expect(service.verifySignature({ ...params, vnp_SecureHash: '' })).toBe(
      false,
    );
    expect(service.verifySignature({ ...params, vnp_TmnCode: 'KHAC' })).toBe(
      false,
    );
  });
});
