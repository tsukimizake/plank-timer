import assert from 'node:assert/strict';
import childProcess from 'node:child_process';
import type { SpawnOptions } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { access } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { setTimeout as sleep } from 'node:timers/promises';
import { speak } from '../audio.ts';

const spawn = childProcess.spawn;

function wavePath(args: readonly string[]): string {
  return args[args.indexOf('-ow') + 1]!;
}

function synthesize(args: readonly string[], options: SpawnOptions) {
  return spawn(process.execPath, ['-e', 'require("node:fs").writeFileSync(process.argv[1], "WAVE")', wavePath(args)], options);
}

test('synthesizes Japanese text, plays the result, then removes temporary files', async (t) => {
  const commands: string[] = [];
  let wave = '';
  t.mock.method(childProcess, 'spawn', (command: string, args: readonly string[], options: SpawnOptions) => {
    commands.push(command);
    assert.deepEqual(options, { stdio: ['ignore', 'ignore', 'pipe'] } satisfies SpawnOptions);
    if (command === 'open_jtalk') {
      wave = wavePath(args);
      assert.deepEqual(args, [
        '-x', '/var/lib/mecab/dic/open-jtalk/naist-jdic',
        '-m', '/usr/share/hts-voice/nitech-jp-atr503-m001/nitech_jp_atr503_m001.htsvoice',
        '-ow', wave, join(dirname(wave), 'message.txt'),
      ]);
      assert.equal(readFileSync(args.at(-1)!, 'utf8'), '交代。あと10秒。$(exit 1)');
      return synthesize(args, options);
    }
    assert.equal(command, 'aplay');
    assert.deepEqual(args, ['-D', 'plughw:CARD=Headphones,DEV=0', wave]);
    assert.equal(readFileSync(wave, 'utf8'), 'WAVE');
    return spawn(process.execPath, ['-e', 'process.exit(0)'], options);
  });
  await speak('交代。あと10秒。$(exit 1)', new AbortController().signal);
  assert.deepEqual(commands, ['open_jtalk', 'aplay']);
  await assert.rejects(access(dirname(wave)), { code: 'ENOENT' });
});

for (const failingCommand of ['open_jtalk', 'aplay']) {
  test(`${failingCommand} failure is reported and temporary files are removed`, async (t) => {
    const commands: string[] = [];
    let wave = '';
    t.mock.method(childProcess, 'spawn', (command: string, args: readonly string[], options: SpawnOptions) => {
      commands.push(command);
      if (command === 'open_jtalk') wave = wavePath(args);
      if (command === failingCommand) {
        return spawn(process.execPath, ['-e', 'process.stderr.write("audio failed"); process.exit(2)'], options);
      }
      return synthesize(args, options);
    });
    await assert.rejects(speak('交代', new AbortController().signal), new RegExp(`${failingCommand} failed.*audio failed`));
    assert.deepEqual(commands, failingCommand === 'open_jtalk' ? ['open_jtalk'] : ['open_jtalk', 'aplay']);
    await assert.rejects(access(dirname(wave)), { code: 'ENOENT' });
  });

  test(`missing ${failingCommand} is reported and temporary files are removed`, async (t) => {
    let wave = '';
    t.mock.method(childProcess, 'spawn', (command: string, args: readonly string[], options: SpawnOptions) => {
      if (command === 'open_jtalk') wave = wavePath(args);
      if (command === failingCommand) return spawn(`/nonexistent/${command}`, [], options);
      return synthesize(args, options);
    });
    await assert.rejects(speak('交代', new AbortController().signal), { code: 'ENOENT' });
    await assert.rejects(access(dirname(wave)), { code: 'ENOENT' });
  });

  test(`stop terminates ${failingCommand} before removing temporary files`, async (t) => {
    const commands: string[] = [];
    const controller = new AbortController();
    let directory = '';
    let ready = '';
    t.mock.method(childProcess, 'spawn', (command: string, args: readonly string[], options: SpawnOptions) => {
      commands.push(command);
      if (command === 'open_jtalk') directory = dirname(wavePath(args));
      if (command !== failingCommand) return synthesize(args, options);
      ready = join(directory, 'ready');
      return spawn(process.execPath, ['-e',
        'process.on("SIGTERM", () => {}); require("node:fs").writeFileSync(process.argv[1], "ready"); setInterval(() => {}, 1000)', ready,
      ], options);
    });
    const stopped = assert.rejects(speak('交代', controller.signal), { name: 'AbortError' });
    try {
      for (let tries = 0; tries < 200; tries++) {
        if (ready && await access(ready).then(() => true, () => false)) break;
        await sleep(10);
      }
      await access(ready);
    } finally {
      controller.abort();
      await stopped;
    }
    assert.deepEqual(commands, failingCommand === 'open_jtalk' ? ['open_jtalk'] : ['open_jtalk', 'aplay']);
    await assert.rejects(access(directory), { code: 'ENOENT' });
  });
}

test('an already stopped workout does not launch speech synthesis', async (t) => {
  const mocked = t.mock.method(childProcess, 'spawn');
  const controller = new AbortController();
  controller.abort();
  await assert.rejects(speak('交代', controller.signal), { name: 'AbortError' });
  assert.equal(mocked.mock.callCount(), 0);
});
