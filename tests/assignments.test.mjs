import test from 'node:test';
import assert from 'node:assert/strict';
import { displayStatus, nextAction, sortAssignments } from '../src/features/assignments/model.ts';

const now = Date.parse('2026-10-06T08:00:00+07:00');
const past = '2026-10-05T08:00:00+07:00';
const soon = '2026-10-06T12:00:00+07:00';
test('overdue is derived and never hides submitted or finished work', () => {
  assert.equal(displayStatus({ assignmentStatus: 'ASSIGNED', dueAt: past }, now), 'OVERDUE');
  assert.equal(displayStatus({ assignmentStatus: 'NEEDS_REWORK', dueAt: past }, now), 'OVERDUE');
  assert.equal(displayStatus({ assignmentStatus: 'PENDING_REVIEW', dueAt: past }, now), 'PENDING_REVIEW');
  assert.equal(displayStatus({ assignmentStatus: 'COMPLETED', dueAt: past }, now), 'COMPLETED');
  assert.equal(displayStatus({ assignmentStatus: 'ASSIGNED', dueAt: soon }, now), 'ASSIGNED');
  assert.equal(displayStatus({ assignmentStatus: 'ASSIGNED', dueAt: null }, now), 'ASSIGNED');
});
test('volunteer can only start or submit, never approve', () => {
  const active = { campaignStatus: 'ONGOING', applicationStatus: 'CONFIRMED' };
  for (const closed of [{ campaignStatus: 'COMPLETED' }, { campaignStatus: 'CANCELLED' }, { applicationStatus: 'WITHDRAW_REQUESTED' }]) assert.equal(nextAction({ ...active, ...closed, assignmentStatus: 'IN_PROGRESS' }), null);
  assert.equal(nextAction({ ...active, assignmentStatus: 'ASSIGNED' }), 'start');
  assert.equal(nextAction({ ...active, assignmentStatus: 'NEEDS_REWORK' }), 'start');
  assert.equal(nextAction({ ...active, assignmentStatus: 'IN_PROGRESS' }), 'submit');
  assert.equal(nextAction({ ...active, assignmentStatus: 'PENDING_REVIEW' }), null);
  assert.equal(nextAction({ ...active, assignmentStatus: 'COMPLETED' }), null);
});
test('urgent work comes first and the input is not mutated', () => {
  const items = [
    { assignmentId: 'done', assignmentStatus: 'COMPLETED', dueAt: null }, { assignmentId: 'none', assignmentStatus: 'ASSIGNED', dueAt: null },
    { assignmentId: 'soon', assignmentStatus: 'ASSIGNED', dueAt: soon }, { assignmentId: 'late', assignmentStatus: 'ASSIGNED', dueAt: past },
  ];
  assert.deepEqual(sortAssignments(items, now).map(item => item.assignmentId), ['late', 'soon', 'none', 'done']);
  assert.equal(items[0].assignmentId, 'done');
});
