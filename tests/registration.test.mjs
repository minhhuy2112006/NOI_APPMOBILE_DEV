import test from 'node:test';
import assert from 'node:assert/strict';
import { emptyRegistration, normalizePhone, validatePhone, validateRegistration } from '../src/features/campaigns/registration.ts';
const valid = { ...emptyRegistration, phone: '0901234567', positionId: 'p1' };

test('phone accepts Vietnamese mobile formats and rejects the rest', () => {
  for (const phone of ['0901234567', '+84 901 234 567', '0901-234-567']) { assert.equal(validatePhone(phone), null); assert.equal(normalizePhone(phone), '0901234567'); }
  for (const phone of ['', '123', '09012345678', 'abc0901234567', '0001234567']) assert.ok(validatePhone(phone), phone);
});
test('submit requires phone, position and consent', () => {
  assert.deepEqual(validateRegistration(valid, true), {});
  assert.deepEqual(Object.keys(validateRegistration({ ...emptyRegistration, phone: '' }, false)).sort(), ['consent', 'phone', 'position']);
});
test('optional message has a strict 300 character boundary', () => {
  assert.equal(validateRegistration({ ...valid, message: 'a'.repeat(300) }, true).message, undefined);
  assert.ok(validateRegistration({ ...valid, message: 'a'.repeat(301) }, true).message);
});
