import assert from 'node:assert/strict';
import { request as httpRequest } from 'node:http';
import { test } from 'node:test';
import type { TestContext } from 'node:test';
import { setTimeout as sleep } from 'node:timers/promises';
import { TrainingTimer } from '../timer.ts';
import { createTimerServer } from '../server.ts';

type RequestOptions = { method?: string; headers?: Record<string, string>; body?: string };

async function fixture(t: TestContext) {
  const timer = new TrainingTimer({
    now: () => performance.now(),
    speak: async (_message, signal) => { await sleep(60000, undefined, { signal }); },
    waitUntil: async () => {},
  });
  const server = createTimerServer('http://timer.local', timer);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  assert.ok(address && typeof address !== 'string');
  t.after(async () => {
    await timer.stop();
    await new Promise<void>((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
  });
  return (path: string, options: RequestOptions = {}) => new Promise<Response>((resolve, reject) => {
    const request = httpRequest(`http://127.0.0.1:${address.port}${path}`, {
      method: options.method ?? 'GET',
      headers: { host: 'timer.local', ...options.headers },
    }, (response) => {
      const chunks: Buffer[] = [];
      response.on('data', (chunk: Buffer) => chunks.push(chunk));
      response.on('error', reject);
      response.on('end', () => resolve(new Response(Buffer.concat(chunks), {
        status: response.statusCode!,
        headers: Object.fromEntries(Object.entries(response.headers).filter((entry) => entry[1] !== undefined).map(([key, value]) => [key, String(value)])),
      })));
    });
    request.on('error', reject);
    request.end(options.body);
  });
}

const action: RequestOptions = {
  method: 'POST',
  headers: { origin: 'http://timer.local' },
};

test('serves UI and recipe names with restrictive browser headers', async (t) => {
  const request = await fixture(t);
  for (const [path, contentType] of [['/', 'text/html'], ['/app.js', 'text/javascript']] as const) {
    const response = await request(path);
    assert.equal(response.status, 200);
    assert.ok(response.headers.get('content-type')?.startsWith(contentType));
    assert.equal(response.headers.get('cache-control'), 'no-store');
    assert.equal(response.headers.get('x-content-type-options'), 'nosniff');
    assert.ok(response.headers.get('content-security-policy')?.includes("frame-ancestors 'none'"));
    assert.equal(response.headers.get('access-control-allow-origin'), null);
  }
  assert.deepEqual(await (await request('/workouts')).json(), [
    { name: 'plank', label: 'プランク' },
    { name: 'pushup', label: '腕立て' },
    { name: 'kettlebell_swing', label: 'ケトルベルスイング' },
  ]);
});

test('starts, rejects overlap and stops without a state API', async (t) => {
  const request = await fixture(t);
  const started = await request('/run/plank', action);
  assert.equal(started.status, 202);
  assert.equal(await started.json(), null);
  assert.equal((await request('/run/pushup', action)).status, 409);
  assert.equal((await request('/stop', action)).status, 200);
  assert.equal((await request('/stop', action)).status, 200);
  assert.equal((await request('/run/pushup', action)).status, 202);
});

test('rejects unknown hosts, cross-site requests and missing origins', async (t) => {
  const request = await fixture(t);
  assert.equal((await request('/workouts', { headers: { host: 'evil.example' } })).status, 403);
  assert.equal((await request('/run/plank', { method: 'POST' })).status, 403);
  assert.equal((await request('/run/plank', { ...action, headers: { origin: 'http://localhost' } })).status, 403);
  assert.equal((await request('/run/plank', {
    method: 'POST',
    headers: { origin: 'https://evil.example', 'content-type': 'application/x-www-form-urlencoded' },
    body: 'start=1',
  })).status, 403);
  assert.equal((await request('/run/plank', action)).status, 202);
});

test('does not expose project files, timer state or actions via GET', async (t) => {
  const request = await fixture(t);
  for (const path of ['/main.ts', '/package.json', '/state', '/../package.json', '/__proto__', '/run/plank', '/stop']) {
    assert.equal((await request(path)).status, 404);
  }
  assert.equal((await request('/run/no_such_workout', action)).status, 404);
  assert.equal((await request('/workouts', { method: 'OPTIONS' })).status, 405);
  assert.equal((await request('/run/plank', action)).status, 202);
});
