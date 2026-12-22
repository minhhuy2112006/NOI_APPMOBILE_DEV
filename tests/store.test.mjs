import test from 'node:test';
import assert from 'node:assert/strict';
import { cleanPhone, giftBlock, giftQuadrant, validateRecipient } from '../src/features/store/model.ts';

test('gift needs stock and enough points; exact balance is enough', () => {
  assert.equal(giftBlock({ points: 250, stock: null }, 250), null);
  assert.match(giftBlock({ points: 250, stock: null }, 249), /Chưa đủ điểm/);
  assert.match(giftBlock({ points: 250, stock: 0 }, 999), /hết quà/);
  assert.equal(giftBlock({ points: 250, stock: 1 }, undefined), null);
});
test('delivery details are checked before points are spent', () => {
  const valid = { name: 'Nguyễn An', phone: '0901 234 567', address: '12 Lê Lợi, Quận 1, TP. Hồ Chí Minh' };
  assert.equal(validateRecipient(valid), null);
  for (const update of [{ name: 'A' }, { phone: '12345' }, { address: 'Quận 1' }]) assert.ok(validateRecipient({ ...valid, ...update }));
  assert.equal(cleanPhone('+84 (901)-234.567'), '+84901234567');
});
test('unknown artwork falls back to a valid tile', () => { for (const imageKey of ['tote', 'bottle', 'notebook', null, 'x']) assert.ok([0, 1, 2, 3].includes(giftQuadrant({ imageKey }))); });
