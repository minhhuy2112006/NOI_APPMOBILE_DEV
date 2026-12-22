import test from 'node:test';
import assert from 'node:assert/strict';
import { amountError, donationBlock, isPaid, isWaiting, medicalFormValid, medicalState, medicalTicket } from '../src/features/contributions/model.ts';
const fund = { status: 'ONGOING', donation: { configured: true, open: true, goalAmountVnd: 1000, raisedAmountVnd: 0 } };

test('donation opens only for a live, configured and enabled campaign', () => {
  assert.equal(donationBlock(fund), null);
  assert.ok(donationBlock({ ...fund, status: 'COMPLETED' }));
  assert.ok(donationBlock({ ...fund, status: 'CANCELLED' }));
  assert.ok(donationBlock({ ...fund, donation: { ...fund.donation, configured: false } }));
  assert.ok(donationBlock({ ...fund, donation: { ...fund.donation, open: false } }));
});
test('amount respects limits at both ends', () => {
  const limits = { minAmountVnd: 10_000, maxAmountVnd: 500_000 };
  for (const amount of [10_000, 500_000]) assert.equal(amountError(amount, limits), null);
  for (const amount of [0, -1, NaN, 9_999, 500_001, 10_000.5]) assert.ok(amountError(amount, limits), String(amount));
});
test('only bank-confirmed statuses count as paid', () => {
  assert.deepEqual(['PENDING_PAYMENT', 'PARTIALLY_PAID', 'SUCCESS', 'OVERPAID', 'EXPIRED'].filter(isPaid), ['SUCCESS', 'OVERPAID']);
  assert.deepEqual(['PENDING_PAYMENT', 'PARTIALLY_PAID', 'SUCCESS', 'OVERPAID', 'EXPIRED'].filter(isWaiting), ['PENDING_PAYMENT', 'PARTIALLY_PAID']);
});
test('medical case state and request form', () => {
  assert.equal(medicalState(fund), 'Cần hỗ trợ');
  assert.equal(medicalState({ ...fund, donation: { ...fund.donation, raisedAmountVnd: 1000 } }), 'Đủ kinh phí');
  assert.equal(medicalState({ ...fund, status: 'COMPLETED' }), 'Đã giải ngân');
  const form = { contact: 'Nguyễn An', phone: '0901234567', relationship: 'Con', hospital: 'Chợ Rẫy', cost: '5000000', summary: 'Cần phẫu thuật tim gấp.' };
  assert.equal(medicalFormValid(form), true);
  assert.equal(medicalFormValid({ ...form, cost: '0' }), false);
  assert.match(medicalTicket(form, []).message, /5\.000\.000đ/);
});
