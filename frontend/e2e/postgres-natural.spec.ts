import { test, expect } from '@playwright/test';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';

test('PostgreSQL: JWT vence naturalmente sin alterar reloj del navegador o servidor', async ({ browser, request }) => {
  const evidence = path.resolve('../evidence/postgres-verification');
  await mkdir(evidence, { recursive: true });
  const username = 'pgnatural' + Date.now().toString(36);
  const registered = await request.post('/api/v1/auth/register', { data: {
    username, email: username + '@example.test', password: 'SoloVerificacionNatural_2026!',
  } });
  expect(registered.status()).toBe(201);
  const session = await registered.json();
  const claims = JSON.parse(Buffer.from(session.token.split('.')[1], 'base64url').toString());
  expect(claims.exp - claims.iat).toBe(60);
  const monotonicStart = process.hrtime.bigint();
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
  await context.addInitScript(value => localStorage.setItem('taskgotchi.session', JSON.stringify(value)), session);
  try {
    const page = await context.newPage();
    let open = 0, closed = 0;
    const streams = new Set<unknown>();
    page.on('request', req => {
      if (new URL(req.url()).pathname.endsWith('/reactive/events')) { open++; streams.add(req); }
    });
    page.on('requestfailed', req => { if (streams.delete(req)) closed++; });
    page.on('requestfinished', req => { if (streams.delete(req)) closed++; });
    await page.goto('http://127.0.0.1:5174');
    await expect(page.getByLabel('Estado de sincronización', { exact: true })).toHaveAttribute('data-state', 'connected');
    await expect(page.getByRole('region', { name: 'Mundo jugable Taskgotchi' })).toBeVisible();
    await page.screenshot({ path: path.join(evidence, '04-jwt-natural-vigente.png'), fullPage: true });
    // Espera REAL. No se instala ni modifica ningún reloj de Playwright.
    const remaining = Math.max(1000, claims.exp * 1000 - Date.now());
    await expect(page.getByRole('button', { name: 'Entrar a mi mundo' })).toBeVisible({ timeout: remaining + 15000 });
    const logoutAt = Date.now();
    const waitedMs = Number(process.hrtime.bigint() - monotonicStart) / 1e6;
    expect(logoutAt).toBeGreaterThanOrEqual(claims.exp * 1000);
    expect(waitedMs).toBeGreaterThan(45000);
    await expect.poll(() => streams.size).toBe(0);
    expect(await page.evaluate(() => localStorage.getItem('taskgotchi.session'))).toBeNull();
    await page.screenshot({ path: path.join(evidence, '05-jwt-natural-caducado.png'), fullPage: true });
    // JwtTimestampValidator admite 60 segundos de tolerancia. Se espera también
    // ese margen real antes de comprobar rechazo tanto en MVC como en Netty.
    const rejectionAt = claims.exp * 1000 + 62000;
    while (Date.now() < rejectionAt) await delay(Math.min(2000, rejectionAt - Date.now()));
    const mvc = await request.get('/api/v1/tasks', { headers: { Authorization: `Bearer ${session.token}` } });
    const reactive = await request.get('/api/v1/reactive/tasks', { headers: { Authorization: `Bearer ${session.token}` } });
    expect(mvc.status()).toBe(401); expect(reactive.status()).toBe(401);
    await writeFile(path.join(evidence, 'jwt-natural.json'), JSON.stringify({
      database: 'PostgreSQL 16, base separada para expiración', tokenLifetimeSeconds: claims.exp - claims.iat,
      issuedAt: new Date(claims.iat * 1000).toISOString(), expiresAt: new Date(claims.exp * 1000).toISOString(),
      frontendLogoutAt: new Date(logoutAt).toISOString(), realWaitToLogoutMs: Math.round(waitedMs),
      checkedRejectionAt: new Date().toISOString(), validatorClockSkewSeconds: 60,
      mvcStatus: mvc.status(), reactiveStatus: reactive.status(), sessionCleared: true,
      openedRequests: open, closedRequests: closed, remainingBrowserStreams: streams.size,
      clockAdvanced: false, backendClockChanged: false,
    }, null, 2));
  } finally { await context.close(); }
});
