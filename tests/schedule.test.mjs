import test from 'node:test';
import assert from 'node:assert/strict';
import { byDay, milestoneStatus } from '../src/features/schedule/model.ts';
const base = { id: 'm', startAt: '2026-10-06T08:00:00+07:00', endAt: '2026-10-06T10:00:00+07:00' };

test('milestone status switches exactly at its boundaries', () => {
  assert.equal(milestoneStatus(base, Date.parse('2026-10-06T07:59:59+07:00')), 'UPCOMING');
  assert.equal(milestoneStatus(base, Date.parse(base.startAt)), 'ONGOING');
  assert.equal(milestoneStatus(base, Date.parse(base.endAt)), 'ENDED');
  const open = { ...base, endAt: null };
  assert.equal(milestoneStatus(open, Date.parse('2026-10-06T08:59:00+07:00')), 'ONGOING');
  assert.equal(milestoneStatus(open, Date.parse('2026-10-06T09:00:00+07:00')), 'ENDED');
});
test('days are grouped by Vietnam time and sorted', () => {
  // 23:30 UTC ngày 6 đã là sáng ngày 7 ở Việt Nam.
  const next = { ...base, id: 'next', startAt: '2026-10-06T23:30:00Z', endAt: null };
  const overlap = { ...base, id: 'overlap', startAt: '2026-10-06T09:00:00+07:00' };
  const days = byDay([next, overlap, base]);
  assert.deepEqual(days.map(day => [day.date, day.items.map(item => item.id)]), [['2026-10-06', ['m', 'overlap']], ['2026-10-07', ['next']]]);
});
