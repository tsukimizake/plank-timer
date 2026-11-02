import assert from 'node:assert/strict';
import { test } from 'node:test';
import { setTimeout as sleep } from 'node:timers/promises';
import { chromium } from 'playwright';
import type { Page } from 'playwright';
import { TrainingTimer } from '../timer.ts';
import { createTimerServer } from '../server.ts';

async function operate(page: Page, button: string, path: string) {
  const response = page.waitForResponse((response) => new URL(response.url()).pathname === path);
  await page.getByRole('button', { name: button, exact: true }).click();
  return response;
}

test('Elm provides only recipe start and stop controls, without polling', { timeout: 30000 }, async () => {
  const origin = 'http://127.0.0.1:18765';
  const messages: string[] = [];
  const timer = new TrainingTimer({
    now: () => performance.now(),
    speak: async (message, signal) => {
      messages.push(message);
      await sleep(60000, undefined, { signal });
    },
    waitUntil: async () => {},
  });
  const server = createTimerServer(origin, timer);
  const browser = await chromium.launch({ channel: 'chrome' });
  try {
    await new Promise<void>((resolve, reject) => {
      server.once('error', reject);
      server.listen(18765, '127.0.0.1', resolve);
    });
    const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const errors: string[] = [];
    const requests: string[] = [];
    context.on('page', (page) => page.on('pageerror', (error) => errors.push(error.message)));
    context.on('request', (request) => requests.push(new URL(request.url()).pathname));
    const page = await context.newPage();
    await page.goto(origin);
    await page.getByRole('button', { name: 'プランクを開始', exact: true }).waitFor();
    assert.equal(await page.getByRole('button').count(), 4);
    assert.equal(await page.getByRole('status').count(), 0);
    assert.equal(await page.getByRole('button', { name: '停止', exact: true }).isEnabled(), true);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true);
    const requestCount = requests.length;
    await sleep(1500);
    assert.equal(requests.length, requestCount);
    assert.equal((await operate(page, 'プランクを開始', '/run/plank')).status(), 202);
    await page.close();
    assert.equal(timer.start('pushup'), false);
    const reopened = await context.newPage();
    await reopened.goto(origin);
    assert.equal((await operate(reopened, '腕立てを開始', '/run/pushup')).status(), 409);
    await reopened.getByRole('alert').getByText('別のトレーニングが実行中です。停止してから開始してください。', { exact: true }).waitFor();
    assert.equal((await operate(reopened, '停止', '/stop')).status(), 200);
    assert.equal((await operate(reopened, '腕立てを開始', '/run/pushup')).status(), 202);
    assert.equal((await operate(reopened, '停止', '/stop')).status(), 200);
    await reopened.route('**/run/plank', (route) => route.abort());
    await reopened.getByRole('button', { name: 'プランクを開始', exact: true }).click();
    await reopened.getByRole('alert').getByText('Pi に接続できません。', { exact: true }).waitFor();
    await reopened.unroute('**/run/plank');
    assert.equal((await operate(reopened, 'プランクを開始', '/run/plank')).status(), 202);
    assert.equal((await operate(reopened, '停止', '/stop')).status(), 200);
    assert.deepEqual(messages, ['5秒後にプランク開始', '5秒後に腕立て開始', '5秒後にプランク開始']);
    assert.equal(requests.includes('/state'), false);
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
    await timer.stop();
    if (server.listening) await new Promise<void>((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
  }
});
