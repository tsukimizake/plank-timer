import { setTimeout as sleep } from 'node:timers/promises';
import { speak } from './audio.ts';
import { WORKOUTS, preparationSeconds } from './workouts.ts';
import type { WorkoutName } from './workouts.ts';

export type TimerRuntime = {
  now: () => number;
  waitUntil: (deadline: number, signal: AbortSignal) => Promise<void>;
  speak: (message: string, signal: AbortSignal) => Promise<void>;
};

const runtime: TimerRuntime = {
  now: () => performance.now(),
  waitUntil: async (deadline, signal) => {
    await sleep(Math.max(0, deadline - performance.now()), undefined, { signal });
  },
  speak,
};

export class TrainingTimer {
  private active: { controller: AbortController; done: Promise<void> } | null = null;
  private readonly runtime: TimerRuntime;

  constructor(timerRuntime: TimerRuntime = runtime) {
    this.runtime = timerRuntime;
  }

  start(name: WorkoutName): boolean {
    if (this.active) return false;
    const controller = new AbortController();
    this.active = { controller, done: Promise.resolve() };
    this.active.done = this.run(name, controller.signal)
      .catch((error: unknown) => {
        if (!controller.signal.aborted) console.error(`Could not run ${name}:`, error);
      })
      .finally(() => { this.active = null; });
    return true;
  }

  async stop(): Promise<void> {
    const active = this.active;
    active?.controller.abort();
    await active?.done;
  }

  private async run(name: WorkoutName, signal: AbortSignal): Promise<void> {
    const workout = WORKOUTS[name];
    const announce = async (message: string) => {
      signal.throwIfAborted();
      await this.runtime.speak(message, signal);
    };
    const countdown = async (seconds: number, cues: readonly number[]) => {
      signal.throwIfAborted();
      const deadline = this.runtime.now() + seconds * 1000;
      for (const remaining of cues) {
        const cueTime = deadline - remaining * 1000;
        await this.runtime.waitUntil(cueTime, signal);
        if (this.runtime.now() < Math.min(cueTime + 1000, deadline)) {
          await announce(String(remaining));
        }
      }
      await this.runtime.waitUntil(deadline, signal);
    };

    await announce(`${preparationSeconds}秒後に${workout.label}開始`);
    await countdown(preparationSeconds, []);
    for (let round = 0; round < workout.rounds; round++) {
      for (const step of workout.steps) {
        await announce(step.message);
        await countdown(step.seconds, step.cues);
        await announce('完了');
      }
    }
    await announce('終了');
  }
}
