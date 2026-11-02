import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { TrainingTimer } from './timer.ts';
import { isWorkoutName, workoutList } from './workouts.ts';

export function createTimerServer(origin: string, timer = new TrainingTimer()) {
  const files: Record<string, { name: string; type: string }> = {
    '/': { name: 'index.html', type: 'text/html; charset=utf-8' },
    '/elm.js': { name: 'elm.js', type: 'text/javascript; charset=utf-8' },
    '/app.js': { name: 'app.js', type: 'text/javascript; charset=utf-8' },
  };

  const handle = async (request: IncomingMessage, response: ServerResponse) => {
    request.resume();
    response.setHeader('content-security-policy', "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; connect-src 'self'; img-src 'self' data:; base-uri 'none'; frame-ancestors 'none'; form-action 'none'");
    response.setHeader('x-content-type-options', 'nosniff');
    response.setHeader('referrer-policy', 'no-referrer');
    response.setHeader('cache-control', 'no-store');
    const send = (status: number, body: unknown) => {
      response.writeHead(status, { 'content-type': 'application/json; charset=utf-8' });
      response.end(JSON.stringify(body));
    };
    if (`http://${request.headers.host}` !== origin) {
      return send(403, { error: 'このホスト名でのアクセスは許可されていません。' });
    }
    const path = new URL(request.url ?? '/', origin).pathname;

    if (request.method === 'GET') {
      if (path === '/workouts') return send(200, workoutList());
      const file = Object.hasOwn(files, path) ? files[path] : undefined;
      if (!file) return send(404, { error: 'Not found' });
      try {
        const body = await readFile(new URL(`./public/${file.name}`, import.meta.url));
        response.writeHead(200, { 'content-type': file.type });
        response.end(body);
      } catch {
        send(503, { error: '画面が未ビルドです。npm run build を実行してください。' });
      }
      return;
    }
    if (request.method !== 'POST') {
      response.setHeader('allow', 'GET, POST');
      return send(405, { error: 'Method not allowed' });
    }
    if (request.headers.origin !== origin) {
      return send(403, { error: '同じサイトの操作画面から実行してください。' });
    }
    if (path === '/stop') {
      await timer.stop();
      return send(200, null);
    }
    const name = path.match(/^\/run\/([a-z0-9_-]+)$/)?.[1];
    if (!name || !isWorkoutName(name)) return send(404, { error: 'Unknown workout' });
    if (!timer.start(name)) return send(409, { error: '別のトレーニングが実行中です。停止してから開始してください。' });
    send(202, null);
  };

  const server = createServer((request, response) => {
    void handle(request, response).catch((error: unknown) => {
      console.error(error);
      if (!response.headersSent && !response.destroyed) {
        response.writeHead(500, { 'content-type': 'application/json; charset=utf-8' });
        response.end(JSON.stringify({ error: 'サーバーでエラーが発生しました。' }));
      }
    });
  });
  server.on('close', () => { void timer.stop(); });
  return server;
}
