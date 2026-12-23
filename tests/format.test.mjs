import test from 'node:test';
import assert from 'node:assert/strict';
import * as f from '../src/lib/format.ts';

test('times are shown in Vietnam time whatever the device zone', () => {
  assert.equal(f.formatDateTime('2026-12-31T17:30:00Z'), '00:30 · 01/01/2027');
  assert.equal(f.formatWeekday('2026-12-31T17:30:00Z'), 'Thứ sáu, 01/01/2027');
  assert.equal(f.dayKey('2026-12-31T17:30:00Z'), '2027-01-01');
  assert.equal(f.formatDate('sai'), 'Chưa cập nhật');
});
test('date input round-trips and rejects impossible dates', () => {
  assert.equal(f.parseLocalDateTime('01/01/2027 00:30'), '2026-12-31T17:30:00.000Z');
  assert.equal(f.toLocalInput('2026-12-31T17:30:00.000Z'), '01/01/2027 00:30');
  for (const value of ['31/02/2026 08:00', '01/13/2026 08:00', '01/01/2026 24:00', '1/1/2026 8:00', '']) assert.equal(f.parseLocalDateTime(value), null, value);
});
test('ranges collapse on the same day', () => {
  assert.equal(f.formatRange('2026-12-29T00:00:00Z', '2026-12-29T03:00:00Z'), 'Thứ ba, 29/12/2026 · 07:00–10:00');
  assert.equal(f.formatRange('2026-12-29T00:00:00Z', '2026-12-30T03:00:00Z'), '07:00 29/12/2026 – 10:00 30/12/2026');
  assert.equal(f.formatRange(null, null), 'Chưa cập nhật thời gian');
  assert.equal(f.formatDays('2026-12-29T00:00:00Z', '2026-12-29T03:00:00Z'), 'Thứ ba, 29/12/2026');
  assert.equal(f.formatDays('2026-12-29T00:00:00Z', '2026-12-30T03:00:00Z'), '29/12/2026 – 30/12/2026');
  assert.equal(f.formatDays(null, null), 'Chưa cập nhật');
});
test('money, duration, percent and time left', () => {
  assert.equal(f.formatMoney(1234567), '1.234.567đ');
  assert.equal(f.formatShortMoney(950000), '950.000đ');
  assert.equal(f.formatShortMoney(16029999), '16,02 triệu');
  assert.equal(f.formatShortMoney(2000000000), '2 tỷ');
  assert.equal(f.formatDuration(45), '45 phút');
  assert.equal(f.formatDuration(266), '4 giờ 26 phút');
  assert.equal(f.percent(5, 0), 0);
  assert.equal(f.percent(300, 100), 100);
  const now = Date.parse('2026-12-20T00:00:00Z');
  assert.equal(f.timeLeft('2026-12-22T01:00:00Z', now), 'Còn 2 ngày');
  assert.equal(f.timeLeft('2026-12-19T00:00:00Z', now), 'Đã kết thúc');
  assert.equal(f.timeLeft(null, now), null);
});
