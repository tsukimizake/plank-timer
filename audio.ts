import childProcess from 'node:child_process';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const dictionary = '/var/lib/mecab/dic/open-jtalk/naist-jdic';
const voice = '/usr/share/hts-voice/nitech-jp-atr503-m001/nitech_jp_atr503_m001.htsvoice';

export async function speak(message: string, signal: AbortSignal): Promise<void> {
  signal.throwIfAborted();
  const directory = await mkdtemp(join(tmpdir(), 'train-speech-'));
  const text = join(directory, 'message.txt');
  const wave = join(directory, 'speech.wav');
  try {
    await writeFile(text, message, 'utf8');
    await run('open_jtalk', ['-x', dictionary, '-m', voice, '-ow', wave, text], signal);
    await run('aplay', ['-D', 'plughw:CARD=Headphones,DEV=0', wave], signal);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}

function run(command: string, args: string[], signal: AbortSignal): Promise<void> {
  signal.throwIfAborted();
  return new Promise((resolve, reject) => {
    const child = childProcess.spawn(command, args, { stdio: ['ignore', 'ignore', 'pipe'] });
    let errorOutput = '';
    let processError: Error | undefined;
    let killTimer: ReturnType<typeof setTimeout> | undefined;
    const abort = () => {
      child.kill('SIGTERM');
      killTimer = setTimeout(() => child.kill('SIGKILL'), 500);
      killTimer.unref();
    };
    signal.addEventListener('abort', abort, { once: true });
    child.on('error', (error: Error) => { processError = error; });
    child.stderr.on('data', (data: Buffer) => {
      errorOutput = (errorOutput + data.toString()).slice(-4096);
    });
    child.on('close', (code) => {
      signal.removeEventListener('abort', abort);
      clearTimeout(killTimer);
      if (signal.aborted) reject(signal.reason);
      else if (processError) reject(processError);
      else if (code !== 0) reject(new Error(`${command} failed (${code}): ${errorOutput.trim()}`));
      else resolve();
    });
  });
}
