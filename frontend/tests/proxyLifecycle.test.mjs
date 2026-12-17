import { test } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import path from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { createServer } from 'vite';
import { configureReactiveProxy } from '../proxyLifecycle.ts';

test('El proxy cierra el upstream si el cliente aborta antes o después de las cabeceras SSE', async () => {
  let opened = 0, closed = 0;
  const backend = http.createServer((_request, response) => {
    opened++;
    const timer = setTimeout(() => {
      response.writeHead(200, { 'Content-Type': 'text/event-stream' });
      response.write(': conectado\n\n');
    }, 100);
    response.once('close', () => { clearTimeout(timer); closed++; });
  });
  await new Promise(resolve => backend.listen(0, '127.0.0.1', resolve));
  const port = backend.address().port;
  const proxy = await createServer({ configFile: false, logLevel: 'silent', cacheDir: path.resolve('../.local/proxy-regression-cache'), optimizeDeps: { noDiscovery: true, include: [] },
    server: { host: '127.0.0.1', port: 0, strictPort: false,
      proxy: { '/api': { target: `http://127.0.0.1:${port}`, configure: configureReactiveProxy } } } });
  await proxy.listen();
  const proxyPort = proxy.httpServer.address().port;
  const eventually = async predicate => {
    for (let n = 0; n < 100 && !predicate(); n++) await delay(10);
    assert.ok(predicate());
  };
  try {
    for (let n = 1; n <= 3; n++) {
      const request = http.get(`http://127.0.0.1:${proxyPort}/api/events`);
      request.on('error', () => {});
      await eventually(() => opened === n);
      request.destroy();
      await eventually(() => closed === n);
    }
    const request = http.get(`http://127.0.0.1:${proxyPort}/api/events`);
    request.on('error', () => {});
    await new Promise(resolve => request.once('response', response => response.once('data', resolve)));
    request.destroy();
    await eventually(() => opened === 4 && closed === 4);
  } finally {
    await proxy.close(); backend.closeAllConnections();
    await new Promise(resolve => backend.close(resolve));
  }
});
