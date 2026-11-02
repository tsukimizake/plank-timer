import { createTimerServer } from './server.ts';
import { TrainingTimer } from './timer.ts';

const origin = new URL('http://192.168.50.232:8765');
const timer = new TrainingTimer();
const server = createTimerServer(origin.origin, timer);

server.listen(Number(origin.port), origin.hostname, () => console.log(`Training timer: ${origin.origin}`));

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, () => {
    server.close();
    void timer.stop();
  });
}
