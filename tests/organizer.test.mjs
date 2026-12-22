import test from 'node:test';
import assert from 'node:assert/strict';
import { attendanceBody, campaignBody, campaignFormError, can, citySuggestions, emptyCampaign, fromCampaign, parseAmount } from '../src/features/organizer/model.ts';
const form = { ...emptyCampaign, title: ' Trồng cây ', startAt: '31/12/2026 08:00', endAt: '31/12/2026 17:00', capacity: '20', skills: 'Hậu cần, , Giao tiếp', contactPhone: '0901 234 567' };

test('campaign form explains problems and sends only filled fields', () => {
  assert.equal(campaignFormError(form), null);
  for (const update of [{ title: ' ' }, { startAt: '31/12/2026' }, { endAt: '31/12/2026 07:00' }, { capacity: '0' }, { capacity: '1.5' }, { applicationDeadline: '01/01/2027 08:00' }, { contactPhone: '123' }, { city: 'Sài Gòn' }]) assert.ok(campaignFormError({ ...form, ...update }), JSON.stringify(update));
  const body = campaignBody(form);
  assert.equal(body.title, 'Trồng cây');
  assert.equal(body.startAt, '2026-12-31T01:00:00.000Z');
  assert.equal(body.contactPhone, '0901234567');
  assert.deepEqual(body.skills, ['Hậu cần', 'Giao tiếp']);
  assert.equal('summary' in body, false);
});
test('editing a saved campaign keeps its values', () => {
  const again = campaignBody(fromCampaign({ ...campaignBody(form), reviewNote: 'x' }));
  assert.deepEqual(again, campaignBody(form));
});
test('clearing a field while editing removes the old value', () => {
  const body = campaignBody({ ...form, summary: ' ', contactPhone: '', capacity: '', endAt: '' }, true);
  assert.deepEqual([body.summary, body.contactPhone, body.capacity, body.endAt], [null, null, null, null]);
  assert.equal(body.title, 'Trồng cây');
  assert.equal(body.startAt, '2026-12-31T01:00:00.000Z');
});
test('attendance settings need a place, a radius and ordered times', () => {
  const valid = { latitude: '10,7769', longitude: '106.7009', radiusMeters: '150', requiresPhoto: true, checkInOpensAt: '31/12/2026 07:30', checkInClosesAt: '31/12/2026 09:00', checkOutClosesAt: '31/12/2026 18:00' };
  assert.equal(attendanceBody(valid).body.latitude, 10.7769);
  for (const update of [{ latitude: '' }, { longitude: '181' }, { radiusMeters: '19' }, { radiusMeters: '2001' }, { checkInOpensAt: '' }, { checkInClosesAt: '31/12/2026 07:00' }, { checkOutClosesAt: '31/12/2026 09:00' }]) assert.ok(attendanceBody({ ...valid, ...update }).error, JSON.stringify(update));
});
test('city suggestions lead to the exact name used by the filter', () => {
  assert.deepEqual(citySuggestions('ho chi'), ['TP. Hồ Chí Minh']);
  assert.deepEqual(citySuggestions('TP. Hồ Chí Minh'), []);
  assert.deepEqual(citySuggestions(''), []);
  assert.equal(campaignFormError({ ...form, city: 'Hà Nội' }), null);
});
test('money input and permissions', () => {
  assert.equal(parseAmount('2.500.000 đ'), 2_500_000);
  assert.ok(Number.isNaN(parseAmount('-5')));
  assert.ok(Number.isNaN(parseAmount('')));
  assert.equal(can.manageCampaigns('STAFF'), false);
  assert.equal(can.updateOrganization('CAMPAIGN_MANAGER'), false);
  assert.equal(can.manageMembers('MANAGER'), false);
});
test('campaign photos survive an edit and can all be removed', () => {
  const photos = ['/media/a', '/media/b'];
  assert.deepEqual(campaignBody(fromCampaign({ title: 'Trồng cây', galleryUrls: photos }), true).galleryUrls, photos);
  assert.deepEqual(campaignBody({ ...emptyCampaign, title: 'Trồng cây' }, true).galleryUrls, []);
  assert.equal('galleryUrls' in campaignBody({ ...emptyCampaign, title: 'Trồng cây' }), false);
});
