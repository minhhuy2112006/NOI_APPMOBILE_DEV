import test from 'node:test';
import assert from 'node:assert/strict';
import { attendanceState, blockReason, nextKind, servedMinutes, validateCapture, distanceMeters, monthCells } from '../src/features/attendance/model.ts';
import { captureEvidence, PermissionError } from '../src/features/attendance/captureFlow.ts';

const at = (time) => Date.parse(`2026-10-07T${time}:00+07:00`);
const iso = (time) => new Date(at(time)).toISOString();
const now = at('07:02');
const settings = { latitude: 0, longitude: 0, radiusMeters: 100, requiresLocation: true, requiresPhoto: true, checkInOpensAt: iso('06:30'), checkInClosesAt: iso('08:00'), checkOutClosesAt: iso('12:30') };
const item = { campaignStatus: 'PUBLISHED', applicationStatus: 'CONFIRMED', startAt: iso('07:00'), endAt: iso('11:30'), settings, attendance: null };
const checkedIn = { ...item, attendance: { status: 'CHECKED_IN', checkInAt: iso('07:02'), checkOutAt: null } };
const done = { ...item, attendance: { status: 'CHECKED_OUT', checkInAt: iso('07:02'), checkOutAt: iso('11:28') } };
const evidence = { photo: 'camera-new.jpg', capturedAt: now - 1000, locationAt: now, latitude: 0, longitude: 0, accuracy: 5 };
const reason = (value, when) => blockReason(value, when, () => 'GIỜ');

test('state follows the server record, not the clock alone', () => {
  assert.equal(attendanceState({ ...item, settings: null }, now), 'NOT_CONFIGURED');
  assert.equal(attendanceState(item, now), 'NOT_CHECKED_IN');
  assert.equal(attendanceState(checkedIn, now), 'CHECKED_IN');
  assert.equal(attendanceState(checkedIn, at('11:30')), 'WAITING_CHECK_OUT');
  assert.equal(attendanceState(done, now), 'DONE');
  assert.equal(attendanceState({ ...item, attendance: { status: 'ABSENT', checkInAt: null, checkOutAt: null } }, now), 'ABSENT');
});
test('check-in and check-out windows are explained', () => {
  assert.match(reason(item, at('06:00')), /mở lúc GIỜ/);
  assert.equal(reason(item, now), null);
  assert.match(reason(item, at('08:01')), /hết giờ check-in/);
  assert.equal(reason(checkedIn, at('12:00')), null);
  assert.match(reason(checkedIn, at('12:31')), /hết giờ check-out/);
  assert.match(reason(done, now), /hoàn tất/);
  assert.match(reason({ ...item, campaignStatus: 'CANCELLED' }, now), /hủy/);
  assert.match(reason({ ...item, campaignStatus: 'COMPLETED' }, now), /kết thúc/);
  assert.match(reason({ ...item, applicationStatus: 'WITHDRAW_REQUESTED' }, now), /xin rút/);
  assert.equal(nextKind(item), 'in');
  assert.equal(nextKind(checkedIn), 'out');
});
test('distance boundary passes at the radius and fails just beyond it', () => {
  const latitude = m => m / 6371000 * 180 / Math.PI;
  assert.ok(Math.abs(distanceMeters(0, 0, latitude(100), 0) - 100) < 1e-6);
  for (const d of [0, 99.9]) assert.doesNotThrow(() => validateCapture(settings, { ...evidence, latitude: latitude(d) }, now));
  for (const d of [100.01, 101, 500]) assert.throws(() => validateCapture(settings, { ...evidence, latitude: latitude(d) }, now), /vượt bán kính/);
});
test('stale GPS or photo, missing accuracy and spoofed location are rejected', () => {
  for (const update of [{ locationAt: now - 61_000 }, { capturedAt: now - 121_000 }, { accuracy: null }, { accuracy: 101 }, { latitude: NaN }, { mocked: true }, { photo: '' }]) {
    assert.throws(() => validateCapture(settings, { ...evidence, ...update }, now), JSON.stringify(update));
  }
});
test('served minutes need both check-in and check-out and never go negative', () => {
  assert.equal(servedMinutes(done), 266);
  assert.equal(servedMinutes(checkedIn), 0);
  assert.equal(servedMinutes({ ...done, attendance: { ...done.attendance, checkOutAt: iso('07:00') } }), 0);
});
test('camera/location denials and cancellation are safe; every flow asks for fresh GPS', async () => {
  let calls = [];
  const device = {
    now: () => now, cameraPermission: async () => ({ granted: true, canAskAgain: true }), locationPermission: async () => ({ granted: true, canAskAgain: true }),
    takePhoto: async () => { calls.push('photo'); return 'new.jpg'; }, position: async () => { calls.push('gps'); return { latitude: 0, longitude: 0, accuracy: 5, locationAt: now }; },
  };
  await assert.rejects(captureEvidence({ ...device, cameraPermission: async () => ({ granted: false, canAskAgain: false }) }), PermissionError);
  assert.equal(await captureEvidence({ ...device, takePhoto: async () => null }), null);
  assert.deepEqual(calls, []);
  await assert.rejects(captureEvidence({ ...device, locationPermission: async () => ({ granted: false, canAskAgain: true }) }), PermissionError);
  calls = [];
  await captureEvidence(device);
  await captureEvidence(device);
  assert.deepEqual(calls, ['photo', 'gps', 'photo', 'gps']);
  calls = [];
  const located = await captureEvidence({ ...device, cameraPermission: async () => assert.fail('không cần camera') }, false);
  assert.deepEqual([located.photo, calls], [null, ['gps']]);
  assert.doesNotThrow(() => validateCapture({ ...settings, requiresPhoto: false }, located, now));
});
test('calendar handles leap year and month boundaries', () => {
  assert.equal(monthCells(2028, 1).filter(Boolean).length, 29);
  assert.equal(monthCells(2026, 11).filter(Boolean).length, 31);
  assert.equal(monthCells(2026, 11).length % 7, 0);
  assert.equal(monthCells(2026, 11).findIndex(Boolean), 1);
});
