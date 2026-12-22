import test from 'node:test';
import assert from 'node:assert/strict';
import { emptyFilters, options, toCampaignQuery } from '../src/features/campaigns/filters.ts';

// Tìm không dấu, lọc và phân trang chạy ở máy chủ: xem backend/test/volunteer.e2e-spec.ts.
test('no filters asks only for volunteer campaigns', () => {
  assert.deepEqual(toCampaignQuery(emptyFilters), { volunteer: 'true' });
  assert.deepEqual(toCampaignQuery({ ...emptyFilters, query: '   ' }), { volunteer: 'true' });
});
test('screen choices become API parameters and combine', () => {
  assert.deepEqual(toCampaignQuery({ query: ' nấu ăn ', city: 'Hà Nội', category: 'Giáo dục', skill: 'Đọc sách', format: 'Trực tuyến', status: 'Đủ số lượng' }),
    { volunteer: 'true', q: 'nấu ăn', city: 'Hà Nội', category: 'Giáo dục', skill: 'Đọc sách', format: 'ONLINE', recruiting: 'FULL' });
  assert.equal(toCampaignQuery({ ...emptyFilters, format: 'Trực tiếp' }).format, 'ONSITE');
  assert.equal(toCampaignQuery({ ...emptyFilters, status: 'Đang tuyển' }).recruiting, 'OPEN');
});
test('city list has the 34 current provinces without duplicates', () => {
  assert.equal(options.city.length, 34);
  assert.equal(new Set(options.city).size, 34);
});
