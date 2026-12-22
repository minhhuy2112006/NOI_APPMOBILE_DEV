import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { cleanPhone, giftBlock, giftImage, GIFT_IMAGES, validateRecipient } from '../src/features/store/model.ts';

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
test('every gift picture is different and unknown artwork falls back', () => {
  const files = GIFT_IMAGES.map((key) => createHash('md5').update(readFileSync(new URL(`../assets/store/${key}.webp`, import.meta.url))).digest('hex'));
  assert.equal(new Set(files).size, GIFT_IMAGES.length);
  assert.equal(giftImage({ imageKey: 'bottle-green' }), 'bottle-green');
  for (const imageKey of [null, 'x']) assert.equal(giftImage({ imageKey }), 'pin');
});
