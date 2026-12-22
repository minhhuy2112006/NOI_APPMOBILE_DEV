import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { validateReply } from '../src/features/assistant/context.ts';
import { routeContext } from '../src/features/assistant/routeContext.ts';

test('ungrounded or malformed answers are never shown', () => {
  const context = { route: '/campaigns/x', scope: 'Chiến dịch', facts: { campaign: { id: 'x' } } };
  assert.throws(() => validateReply({ answer: 'claim', evidenceKeys: [] }, context));
  assert.throws(() => validateReply({ answer: 'claim', evidenceKeys: ['unknown'] }, context));
  assert.throws(() => validateReply({ answer: '   ', evidenceKeys: ['campaign'] }, context));
  assert.throws(() => validateReply({ answer: 'claim', evidenceKeys: [], handoff: 'approve-attendance' }, context));
  assert.equal(validateReply({ answer: 'Needs review', evidenceKeys: [], handoff: 'leader' }, context).handoff, 'leader');
  assert.equal(validateReply({ answer: 'Grounded', evidenceKeys: ['campaign'] }, context).answer, 'Grounded');
});
test('route context names the screen and carries no data by itself', () => {
  assert.deepEqual(routeContext('/campaigns/abc'), { route: '/campaigns/abc', scope: 'Chiến dịch', facts: {} });
  assert.equal(routeContext('/contributions/donate/abc').scope, 'Quyên góp');
  assert.equal(routeContext('/contributions/abc').scope, 'Chi tiết đóng góp');
  assert.equal(routeContext('/attendance').scope, 'Điểm danh');
  assert.equal(routeContext('/không-có').scope, 'NOI');
});
test('five tabs unchanged and main routes share the assistant frame', () => {
  const tabs = fs.readFileSync('src/app/(tabs)/_layout.tsx', 'utf8');
  assert.equal((tabs.match(/name: '/g) || []).length, 5);
  assert.ok(!tabs.includes("name: 'assistant'"));
  for (const route of ['(tabs)/index', '(tabs)/contributions', '(tabs)/about', '(tabs)/store', '(tabs)/account', 'campaigns/[id]', 'contributions/[id]', 'contributions/donate/[id]', 'assignments', 'attendance']) {
    assert.match(fs.readFileSync(`src/app/${route}.tsx`, 'utf8'), /Assistant/, route);
  }
});
