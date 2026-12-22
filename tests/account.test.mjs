import test from 'node:test';
import assert from 'node:assert/strict';
import { registrationMatches, registrationFilters, donationMatches, paidTotal, goalPercent, splitTags, normalizeSearch } from '../src/features/account/model.ts';
import { applicationLabels } from '../src/features/campaigns/model.ts';

test('every registration status belongs to exactly one filter besides "Tất cả"', () => {
  for (const status of Object.keys(applicationLabels)) {
    const matches = registrationFilters.filter(item => item.statuses && registrationMatches(status, item.label));
    assert.equal(matches.length, 1, status);
    assert.equal(registrationMatches(status, 'Tất cả'), true);
  }
  assert.equal(registrationMatches('CONFIRMED', 'Đã xác nhận'), true);
  assert.equal(registrationMatches('REJECTED', 'Đã hủy'), false);
  assert.equal(registrationMatches('CONFIRMED', 'không tồn tại'), false);
});
test('donation total counts only money the bank confirmed', () => {
  const entries = [
    { donationStatus: 'SUCCESS', receivedAmountVnd: 100 }, { donationStatus: 'OVERPAID', receivedAmountVnd: 250 },
    { donationStatus: 'PENDING_PAYMENT', receivedAmountVnd: 0 }, { donationStatus: 'PARTIALLY_PAID', receivedAmountVnd: 40 }, { donationStatus: 'EXPIRED', receivedAmountVnd: 0 },
  ];
  assert.equal(paidTotal(entries), 350);
  assert.equal(entries.filter(e => donationMatches(e, 'Hoàn tất')).length, 2);
  assert.equal(entries.filter(e => donationMatches(e, 'Đang chờ')).length, 2);
  assert.equal(entries.filter(e => donationMatches(e, 'Hết hạn')).length, 1);
  assert.equal(entries.filter(e => donationMatches(e, 'Tất cả')).length, 5);
});
test('goal progress is bounded for empty and exceeded goals', () => {
  assert.equal(goalPercent(86, 100), 86);
  assert.equal(goalPercent(120, 100), 100);
  assert.equal(goalPercent(86, 0), 0);
});
test('tags are split, trimmed and deduplicated; search ignores accents', () => {
  assert.deepEqual(splitTags('Nấu ăn, Sơ cứu;Nấu ăn\n , '), ['Nấu ăn', 'Sơ cứu']);
  assert.equal(normalizeSearch('  Đăng Ký '), 'dang ky');
});
