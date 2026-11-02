import assert from 'node:assert/strict';
import { setImmediate } from 'node:timers/promises';
import { test } from 'node:test';
import { TrainingTimer } from '../timer.ts';
import type { TimerRuntime } from '../timer.ts';
import { WORKOUTS, preparationSeconds } from '../workouts.ts';
import type { WorkoutName } from '../workouts.ts';

function testTimer(overrides: Partial<TimerRuntime> = {}) {
  return new TrainingTimer({
    now: () => 0,
    waitUntil: async () => {},
    speak: async () => {},
    ...overrides,
  });
}

for (const name of Object.keys(WORKOUTS) as WorkoutName[]) {
  test(`${name}: all rounds and countdowns run at the scheduled time`, async () => {
    let now = 0;
    const messages: { message: string; at: number }[] = [];
    const timer = testTimer({
      now: () => now,
      waitUntil: async (deadline) => { now = Math.max(now, deadline); },
      speak: async (message) => { messages.push({ message, at: now }); },
    });
    assert.equal(timer.start(name), true);
    await setImmediate();
    const workout = WORKOUTS[name];
    assert.equal(now, (preparationSeconds + workout.rounds * workout.steps.reduce((total, step) => total + step.seconds, 0)) * 1000);
    assert.deepEqual(messages.map(({ message }) => message), [
      `${preparationSeconds}秒後に${workout.label}開始`,
      ...Array.from({ length: workout.rounds }, () => workout.steps.flatMap((step) => [step.message, ...step.cues.map(String), '完了'])).flat(),
      '終了',
    ]);
    if (name === 'pushup') {
      assert.deepEqual(messages.filter(({ message }) => /^\d+$/.test(message)).map(({ message, at }) => [message, at]), [
        ['9', 6000], ['8', 7000], ['7', 8000], ['6', 9000], ['5', 10000], ['4', 11000], ['3', 12000], ['2', 13000], ['1', 14000],
      ]);
    }
    assert.equal(timer.start(name), true);
    await timer.stop();
  });
}

test('slow synthesis and playback do not queue stale countdown cues', async () => {
  let now = 0;
  const cues: { message: string; at: number }[] = [];
  const timer = testTimer({
    now: () => now,
    waitUntil: async (deadline) => { now = Math.max(now, deadline); },
    speak: async (message) => {
      if (/^\d+$/.test(message)) {
        cues.push({ message, at: now });
        now += 2200;
      }
    },
  });
  timer.start('pushup');
  await setImmediate();
  assert.ok(cues.length < 9);
  assert.ok(cues.every(({ at }) => at < 15000));
  assert.ok(cues.every(({ message, at }) => at < 15000 - Number(message) * 1000 + 1000));
});

test('stopping prevents subsequent announcements', async () => {
  const messages: string[] = [];
  const timer = testTimer({
    waitUntil: async () => { void timer.stop(); },
    speak: async (message) => { messages.push(message); },
  });
  timer.start('plank');
  await setImmediate();
  assert.equal(messages.length, 1);
});

test('prevents overlap until speech has stopped', async () => {
  const waiting = Promise.withResolvers<void>();
  const timer = testTimer({ waitUntil: async () => waiting.promise });
  assert.equal(timer.start('pushup'), true);
  await setImmediate();
  assert.equal(timer.start('plank'), false);
  const stopped = timer.stop();
  assert.equal(timer.start('plank'), false);
  waiting.resolve();
  await stopped;
  assert.equal(timer.start('plank'), true);
  await timer.stop();
});

test('speech failures are logged and release the running workout', async (t) => {
  const log = t.mock.method(console, 'error', () => {});
  const timer = testTimer({ speak: async () => { throw new Error('speech unavailable'); } });
  timer.start('plank');
  await setImmediate();
  assert.equal(log.mock.callCount(), 1);
  assert.match(String(log.mock.calls[0]?.arguments[1]), /speech unavailable/);
  assert.equal(timer.start('pushup'), true);
  await timer.stop();
});
