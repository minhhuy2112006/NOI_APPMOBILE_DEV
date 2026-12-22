import test from 'node:test';
import assert from 'node:assert/strict';
import { safeNext, validateLogin, validateNewPassword, validateRegister } from '../src/features/auth/validation.ts';

test('login and register explain the first problem', () => {
  assert.equal(validateLogin('a@b.vn', 'x'), null);
  assert.ok(validateLogin('a@b', 'x'));
  assert.ok(validateLogin('a@b.vn', ''));
  const form = { name: 'An An', email: 'a@b.vn', password: '12345678', confirm: '12345678', accepted: true };
  assert.equal(validateRegister(form), null);
  for (const update of [{ name: 'A' }, { email: 'sai' }, { password: '1234567', confirm: '1234567' }, { confirm: 'khác' }, { accepted: false }]) assert.ok(validateRegister({ ...form, ...update }));
  assert.ok(validateNewPassword('a'.repeat(129), 'a'.repeat(129)));
});
test('return path after login stays inside the app', () => {
  assert.equal(safeNext('/campaigns/1'), '/campaigns/1');
  for (const value of ['//evil.vn', 'https://evil.vn', '/auth/login', '/\\evil.vn', undefined, ['/a']]) assert.equal(safeNext(value), '/account');
});
