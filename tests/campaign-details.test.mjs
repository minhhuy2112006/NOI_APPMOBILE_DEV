import test from 'node:test';
import assert from 'node:assert/strict';
import { isFull, seatsLabel, registrationBlock, isActiveApplication, needsConfirmation, canWithdraw, applicationLabels } from '../src/features/campaigns/model.ts';

const now = Date.parse('2026-12-20T00:00:00Z');
const open = { status: 'PUBLISHED', recruitmentStatus: 'OPEN', applicationDeadline: null, capacity: 40, registeredCount: 39 };
test('the final seat closes registration, unlimited campaigns never fill', () => {
  assert.equal(isFull(open), false);
  assert.equal(isFull({ ...open, registeredCount: 40 }), true);
  assert.equal(isFull({ capacity: null, registeredCount: 9999 }), false);
  assert.equal(seatsLabel(open), '39/40');
  assert.equal(seatsLabel({ capacity: null, registeredCount: 7 }), '7');
});
test('registration is blocked with the right reason', () => {
  assert.equal(registrationBlock(open, now), null);
  assert.match(registrationBlock({ ...open, registeredCount: 45 }, now), /đủ số lượng/);
  assert.equal(registrationBlock({ ...open, registeredCount: 45, recruitmentStatus: 'WAITLIST_ONLY' }, now), null);
  assert.match(registrationBlock({ ...open, recruitmentStatus: 'CLOSED' }, now), /ngừng nhận/);
  assert.match(registrationBlock({ ...open, applicationDeadline: '2026-12-19T00:00:00Z' }, now), /hết hạn/);
  assert.match(registrationBlock({ ...open, status: 'CANCELLED' }, now), /hủy/);
  assert.match(registrationBlock({ ...open, status: 'COMPLETED' }, now), /hoàn thành/);
});
test('closed applications allow a new registration, active ones do not', () => {
  for (const status of ['REJECTED', 'DECLINED', 'CONFIRMATION_EXPIRED', 'WITHDRAWN', undefined]) assert.equal(isActiveApplication(status), false);
  for (const status of ['PENDING_REVIEW', 'CONFIRMED', 'WAITLISTED', 'WITHDRAW_REQUESTED']) assert.equal(isActiveApplication(status), true);
  assert.deepEqual(Object.keys(applicationLabels).filter(needsConfirmation), ['SELECTED_PENDING_CONFIRMATION', 'WAITLIST_INVITED']);
  assert.equal(canWithdraw('PARTICIPATION_COMPLETED'), false);
  assert.equal(canWithdraw('CONFIRMED'), true);
});
