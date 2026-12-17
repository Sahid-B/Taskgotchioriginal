import { test } from 'node:test';
import assert from 'node:assert/strict';
import { setImmediate as immediate } from 'node:timers/promises';
import { createSseParser, connectLiveEvents, reconnectDelay, tokenExpiresAt } from '../src/api/liveEvents.ts';

test('SSE: CRLF partido, comentarios y datos multilinea', () => {
  const frames = []; let heartbeats = 0;
  const parse = createSseParser((...frame) => frames.push(frame), () => heartbeats++);
  for (const char of ': conectado\r\nevent: TASK_UPDATED\r\ndata: uno\r\ndata: dos\r\n\r\n') parse(char);
  assert.deepEqual(frames, [['TASK_UPDATED', 'uno\ndos']]); assert.equal(heartbeats, 1);
  parse('data: incompleto'); assert.equal(frames.length, 1);
});

test('Backoff exponencial acotado y lectura de expiracion', () => {
  assert.deepEqual([0, 1, 2, 3, 4, 8].map(n => reconnectDelay(n, 0.5)), [1000, 2000, 4000, 8000, 16000, 30000]);
  const jwt = `cabecera.${Buffer.from(JSON.stringify({ exp: 1234 })).toString('base64url')}.firma`;
  assert.equal(tokenExpiresAt(jwt), 1234000); assert.equal(tokenExpiresAt('invalido'), undefined);
});

function fixture(extra = {}) {
  const requests = [], frames = [], states = [], streams = [];
  let unauthorized = 0, connected = 0, active = 0;
  const options = {
    url: 'http://localhost/api/v1/reactive/events', token: 'token-sintetico', userId: 7,
    isCurrent: () => true, onEvent: event => frames.push(event), onState: state => states.push(state),
    onConnected: () => connected++, onUnauthorized: () => unauthorized++,
    fetcher: async (url, init) => {
      requests.push({ url, init }); active++;
      let closed = false;
      const stream = new ReadableStream({ start(controller) {
        const close = () => { if (!closed) { closed = true; active--; controller.close(); } };
        init.signal.addEventListener('abort', close, { once: true });
        streams.push({ emit: text => controller.enqueue(new TextEncoder().encode(text)), close });
        controller.enqueue(new TextEncoder().encode(': conectado\n\n'));
      }, cancel() { if (!closed) { closed = true; active--; } } });
      return new Response(stream, { headers: { 'Content-Type': 'text/event-stream' } });
    }, ...extra,
  };
  return { options, requests, frames, states, streams, get unauthorized() { return unauthorized; },
    get connected() { return connected; }, get active() { return active; } };
}

test('Authorization en header, filtro de propietario y cierre sin reconexion', async t => {
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'], now: 1000 });
  const f = fixture(); const stop = connectLiveEvents(f.options); await immediate();
  assert.equal(f.active, 1); assert.equal(f.connected, 1);
  assert.equal(f.requests[0].init.headers.Authorization, 'Bearer token-sintetico');
  assert.equal(f.requests[0].init.method, undefined); assert.ok(!f.requests[0].url.includes('token'));
  const emit = userId => f.streams[0].emit(`event: TASK_UPDATED\ndata: ${JSON.stringify({ userId, type: 'TASK_UPDATED', details: {}, at: 'ahora' })}\n\n`);
  emit(99); emit(7); f.streams[0].emit('event: TASK_UPDATED\ndata: invalido\n\n'); await immediate();
  assert.equal(f.frames.length, 1); assert.equal(f.frames[0].userId, 7);
  stop(); await immediate(); t.mock.timers.tick(120000); await immediate();
  assert.equal(f.active, 0); assert.equal(f.requests.length, 1);
});

test('EOF reconecta y vuelve a sincronizar sin repetir escrituras', async t => {
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'], now: 1000 });
  const f = fixture(); const stop = connectLiveEvents(f.options); await immediate();
  f.streams[0].close(); await immediate();
  assert.equal(f.states.at(-1), 'reconnecting');
  t.mock.timers.tick(1201); await immediate();
  assert.equal(f.requests.length, 2); assert.equal(f.connected, 2); assert.equal(f.active, 1);
  assert.ok(f.requests.every(r => r.init.method === undefined)); stop(); await immediate();
});

test('401 detiene reintentos y expira solamente la sesion vigente', async t => {
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'], now: 1000 });
  const f = fixture({ fetcher: async () => new Response('', { status: 401 }) });
  connectLiveEvents(f.options); await immediate(); assert.equal(f.unauthorized, 1);
  let resolve;
  const old = fixture({ fetcher: () => new Promise(r => { resolve = r; }) });
  let current = true; const stop = connectLiveEvents({ ...old.options, isCurrent: () => current });
  current = false; resolve(new Response('', { status: 401 })); await immediate();
  assert.equal(old.unauthorized, 0); stop(); t.mock.timers.tick(60000); await immediate();
  assert.equal(f.unauthorized, 1);
});

test('El JWT que expira cierra incluso un stream abierto', async t => {
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'], now: 1000 });
  const f = fixture({ expiresAt: 2000 }); connectLiveEvents(f.options); await immediate();
  t.mock.timers.tick(1001); await immediate();
  assert.equal(f.active, 0); assert.equal(f.unauthorized, 1);
  t.mock.timers.tick(60000); await immediate(); assert.equal(f.requests.length, 1);
});

test('Offline/online cancela el stream y abre uno solo al recuperar red', async () => {
  const network = new EventTarget(), f = fixture({ network });
  const stop = connectLiveEvents(f.options); await immediate();
  network.dispatchEvent(new Event('offline')); await immediate();
  assert.equal(f.active, 0); assert.equal(f.states.at(-1), 'offline');
  network.dispatchEvent(new Event('online')); network.dispatchEvent(new Event('online')); await immediate();
  assert.equal(f.active, 1); assert.equal(f.requests.length, 2);
  stop(); await immediate(); network.dispatchEvent(new Event('online')); await immediate();
  assert.equal(f.active, 0); assert.equal(f.requests.length, 2);
});

test('Canal silencioso se cierra con watchdog y frames gigantes se rechazan', async t => {
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'], now: 1000 });
  const f = fixture(); const stop = connectLiveEvents(f.options); await immediate();
  t.mock.timers.tick(45001); await immediate(); assert.equal(f.active, 0);
  assert.equal(f.states.at(-1), 'reconnecting'); stop();
  assert.throws(() => createSseParser(() => {}, () => {})('a'.repeat(262145)));
});

test('Salir cancela el canal y volver desde bfcache abre uno solo', async () => {
  const network = new EventTarget(), f = fixture({ network });
  const stop = connectLiveEvents(f.options); await immediate();
  network.dispatchEvent(new Event('pagehide')); await immediate(); assert.equal(f.active, 0);
  network.dispatchEvent(new Event('pageshow')); await immediate();
  assert.equal(f.active, 1); assert.equal(f.connected, 2);
  stop(); await immediate(); network.dispatchEvent(new Event('pageshow')); await immediate(); assert.equal(f.active, 0);
});
