import test from 'node:test';
import assert from 'node:assert/strict';
import { ApiError, buildUrl, createApiClient, errorMessage } from '../src/lib/api/client.ts';

const json = (status, body) => new Response(body === undefined ? null : JSON.stringify(body), { status });
function setup(handler, tokens = { accessToken: 'old', refreshToken: 'r1' }) {
  const calls = []; let saved = tokens; let expired = 0;
  const client = createApiClient({
    baseUrl: 'http://api/', onSessionExpired: () => { expired += 1; },
    store: { read: async () => saved, write: async (next) => { saved = next; }, clear: async () => { saved = null; } },
    fetch: async (url, init) => { const call = { path: url.replace('http://api', ''), token: init.headers.Authorization, init }; calls.push(call); return handler(call); },
  });
  return { client, calls, saved: () => saved, expired: () => expired };
}
const refreshed = json.bind(null, 200, { data: { tokens: { accessToken: 'new', refreshToken: 'r2' } } });

test('parallel 401s share a single refresh and are retried with the new token', async () => {
  const t = setup(({ path, token }) => path === '/auth/refresh' ? refreshed() : token === 'Bearer new' ? json(200, { data: path }) : json(401, { code: 'UNAUTHORIZED' }));
  const results = await Promise.all(['/a', '/b', '/c'].map((path) => t.client.request(path)));
  assert.deepEqual(results.map((item) => item.data), ['/a', '/b', '/c']);
  assert.equal(t.calls.filter((call) => call.path === '/auth/refresh').length, 1);
  assert.deepEqual(t.saved(), { accessToken: 'new', refreshToken: 'r2' });
  assert.equal(t.expired(), 0);
});
test('a rejected refresh ends the session once', async () => {
  const t = setup(() => json(401, { code: 'UNAUTHORIZED', message: 'Hết phiên' }));
  await assert.rejects(t.client.request('/a'), (error) => error.status === 401);
  assert.equal(t.saved(), null);
  assert.equal(t.expired(), 1);
});
test('a server failure while refreshing keeps the user signed in', async () => {
  const t = setup(({ path }) => path === '/auth/refresh' ? json(503, {}) : json(401, {}));
  await assert.rejects(t.client.request('/a'), (error) => error.status === 503 && error.retryable);
  assert.equal(t.saved().refreshToken, 'r1');
  assert.equal(t.expired(), 0);
});
test('a wrong current password does not trigger a refresh', async () => {
  const t = setup(() => json(401, { code: 'INVALID_CURRENT_PASSWORD', message: 'Mật khẩu hiện tại chưa đúng.' }));
  await assert.rejects(t.client.request('/auth/change-password', { method: 'POST', body: {} }), { code: 'INVALID_CURRENT_PASSWORD' });
  assert.equal(t.calls.length, 1);
});
test('errors become friendly messages, including HTML and offline responses', async () => {
  const html = setup(() => new Response('<html>502</html>', { status: 502 }));
  await assert.rejects(html.client.request('/a'), (error) => error instanceof ApiError && !/html/i.test(errorMessage(error)));
  const offline = setup(() => { throw new TypeError('fetch failed'); });
  await assert.rejects(offline.client.request('/a'), (error) => error.code === 'NETWORK' && /Không kết nối/.test(errorMessage(error)));
  const invalid = setup(() => json(400, { code: 'VALIDATION', message: 'Chung', details: ['Tên quá ngắn.'] }));
  await assert.rejects(invalid.client.request('/a'), (error) => errorMessage(error) === 'Tên quá ngắn.');
  assert.equal(errorMessage(new Error('bí mật nội bộ')).includes('bí mật'), false);
});
test('public calls carry no token, private files do', async () => {
  const t = setup(({ path }) => path === '/file' ? new Response(new Uint8Array([1, 2, 3]), { headers: { 'content-type': 'image/png' } }) : json(204));
  assert.equal(await t.client.request('/auth/login', { method: 'POST', body: {}, auth: false }), undefined);
  assert.equal(t.calls[0].token, undefined);
  const file = await t.client.requestFile('/file');
  assert.deepEqual([file.type, [...file.bytes]], ['image/png', [1, 2, 3]]);
  assert.equal(t.calls[1].token, 'Bearer old');
});
const jwt = (sub, tag) => `h.${Buffer.from(JSON.stringify({ sub, tag })).toString('base64url')}.s`;
/** Hai tab dùng chung kho token và một khóa, như trình duyệt. */
function tabs(handler) {
  const world = { saved: { accessToken: jwt('u1', 'old'), refreshToken: 'r1' }, refreshes: 0, expired: 0 };
  let queue = Promise.resolve();
  const exclusive = (run) => { const next = queue.then(run); queue = next.catch(() => {}); return next; };
  const open = () => createApiClient({
    baseUrl: 'http://api', exclusive, onSessionExpired: () => { world.expired += 1; },
    store: { read: async () => world.saved, write: async (next) => { world.saved = next; }, clear: async () => { world.saved = null; } },
    fetch: async (url, init) => {
      if (url.endsWith('/auth/refresh')) { world.refreshes += 1; world.saved = null; return json(200, { data: { tokens: { accessToken: jwt('u1', 'new'), refreshToken: 'r2' } } }); }
      return handler(init.headers.Authorization);
    },
  });
  return { world, open };
}
test('two tabs refresh once and both keep the session', async () => {
  const { world, open } = tabs((token) => token === `Bearer ${jwt('u1', 'new')}` ? json(200, { data: 'ok' }) : json(401, {}));
  const results = await Promise.all([open(), open()].map((tab) => tab.request('/a')));
  assert.deepEqual(results.map((item) => item.data), ['ok', 'ok']);
  assert.equal(world.refreshes, 1);
  assert.equal(world.expired, 0);
  assert.equal(world.saved.refreshToken, 'r2');
});
test('an account switch in another tab never replays the request as the new user', async () => {
  const seen = [];
  const { world, open } = tabs((token) => { seen.push(token); return json(401, {}); });
  const stale = open();
  world.saved = { accessToken: jwt('u1', 'old'), refreshToken: 'r1' };
  const request = stale.request('/pay', { method: 'POST', body: {} });
  await Promise.resolve(); await Promise.resolve();
  world.saved = { accessToken: jwt('u2', 'x'), refreshToken: 'other' };
  await assert.rejects(request, { status: 401 });
  assert.equal(seen.includes(`Bearer ${jwt('u2', 'x')}`), false);
  assert.equal(world.expired, 1);
  assert.equal(world.saved.refreshToken, 'other');
});
test('signing out while a refresh is running does not bring the session back', async () => {
  let release;
  const gate = new Promise((resolve) => { release = resolve; });
  const t = setup(async ({ path }) => { if (path !== '/auth/refresh') return json(401, {}); await gate; return refreshed(); });
  const request = t.client.request('/a');
  while (!t.calls.some((call) => call.path === '/auth/refresh')) await new Promise(setImmediate);
  await t.client.setTokens(null);
  release();
  await assert.rejects(request, { status: 401 });
  assert.equal(t.saved(), null);
});
test('a body that never finishes is cut off by the timeout', async () => {
  const t = setup(({ init }) => new Response(new ReadableStream({ start(controller) { init.signal.addEventListener('abort', () => controller.error(init.signal.reason)); } })));
  await assert.rejects(t.client.request('/slow', { timeoutMs: 20 }), (error) => error.status === 0 && error.retryable);
});
test('query strings skip empty values and escape the rest', () => {
  assert.equal(buildUrl('http://api/', '/x', { q: 'cây & lá', a: '', b: null, c: 0 }), 'http://api/x?q=c%C3%A2y%20%26%20l%C3%A1&c=0');
});
