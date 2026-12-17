import { test, expect, Browser, Page, APIRequestContext } from '@playwright/test';
import { mkdir, writeFile, readFile } from 'node:fs/promises';
import path from 'node:path';

const base = 'http://127.0.0.1:5173';
const evidence = path.resolve(process.env.TASKGOTCHI_EVIDENCE_DIR || '../evidence/frontend-sse');
const databaseProfile = process.env.TASKGOTCHI_TEST_DATABASE || 'h2';
const backendLog = path.resolve(process.env.TASKGOTCHI_BACKEND_LOG || '../.local/live-runtime-backend.log');
type Session = { token: string; tokenType: string; user: { id: number; username: string; email: string; createdAt: string } };
const password = 'SoloPruebaLocal_2026!';

async function register(request: APIRequestContext, prefix: string): Promise<Session> {
  const username = prefix + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const response = await request.post('/api/v1/auth/register', { data: { username, email: `${username}@example.test`, password } });
  expect(response.status()).toBe(201); return response.json();
}
async function rest(request: APIRequestContext, session: Session, method: string, url: string, data?: unknown) {
  return request.fetch('/api/v1' + url, { method, data, headers: { Authorization: `Bearer ${session.token}` } });
}
async function task(request: APIRequestContext, session: Session, title: string) {
  const data = { title, code: 'E2E-' + Date.now().toString(36), estimatedHours: 1, active: true, difficulty: 'MEDIUM', priority: 'HIGH' };
  const response = await rest(request, session, 'POST', '/tasks', data);
  expect(response.status()).toBe(201); return { data, result: await response.json() };
}
function observe(page: Page, session: Session) {
  const metrics = { active: new Set<unknown>(), connections: 0, insecureUrls: 0, badHeaders: 0, tokenInConsole: 0,
    verifiedHandshakes: 0, documents: 0, writes: [] as { method: string; path: string }[], reads: [] as string[], errors: [] as string[] };
  page.on('request', request => {
    const url = new URL(request.url());
    if (request.isNavigationRequest() && request.resourceType() === 'document') metrics.documents++;
    if (url.pathname.endsWith('/reactive/events')) {
      metrics.connections++; metrics.active.add(request);
      if (url.search || /\beyJ[\w-]+\.[\w-]+\.[\w-]+\b/.test(request.url())) metrics.insecureUrls++;
    }
    if (url.pathname.startsWith('/api/')) {
      if (request.method() === 'GET') metrics.reads.push(url.pathname);
      else if (!url.pathname.includes('/auth/')) metrics.writes.push({ method: request.method(), path: url.pathname });
    }
  });
  page.on('response', async response => {
    if (new URL(response.url()).pathname.endsWith('/reactive/events') && response.status() === 200) {
      // El login puede emitir otro JWT: verificar la cabecera enviada y su propietario,
      // sin comparar con el token anterior de registro ni escribir ninguno en evidencias.
      const headers = await response.request().allHeaders();
      try {
        if (!headers.authorization?.startsWith('Bearer ')) throw new Error('Falta Authorization');
        const subject = JSON.parse(Buffer.from(headers.authorization.slice(7).split('.')[1], 'base64url').toString()).sub;
        if (String(subject) !== String(session.user.id)) metrics.badHeaders++;
      } catch { metrics.badHeaders++; }
      metrics.verifiedHandshakes++;
    }
  });
  page.on('requestfinished', request => metrics.active.delete(request));
  page.on('requestfailed', request => metrics.active.delete(request));
  page.on('console', message => { if (/\beyJ[\w-]+\.[\w-]+\.[\w-]+\b/.test(message.text())) metrics.tokenInConsole++; });
  page.on('pageerror', error => metrics.errors.push(error.message.replaceAll(session.token, '[OCULTO]')));
  return metrics;
}
async function serverConnections(userId: number) {
  const log = await readFile(backendLog, 'utf8');
  const active = new Set<string>();
  for (const match of log.matchAll(/SSE_(OPEN|CLOSE) stream=(\S+) userId=(\d+)/g)) {
    if (Number(match[3]) === userId) {
      if (match[1] === 'OPEN') active.add(match[2]); else active.delete(match[2]);
    }
  }
  return active.size;
}
const live = (page: Page) => page.getByLabel('Estado de sincronización', { exact: true });
async function ready(page: Page) {
  await expect(live(page)).toHaveAttribute('data-state', 'connected');
  await expect(page.getByRole('button', { name: 'Cerrar sesión', exact: true })).toBeVisible();
}
async function account(browser: Browser, session: Session) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
  await context.addInitScript(value => localStorage.setItem('taskgotchi.session', JSON.stringify(value)), session);
  return context;
}

test('dos pestañas: tareas, mascota, hábitos, despensa, dashboard y aislamiento sin duplicar premios', async ({ browser, request }) => {
  test.setTimeout(120000); await mkdir(evidence, { recursive: true });
  const alice = await register(request, 'livealice'), bob = await register(request, 'livebob');
  const ca = await browser.newContext({ viewport: { width: 1440, height: 1000 } }), cb = await account(browser, bob);
  try {
    const a = await ca.newPage(), b = await ca.newPage(), other = await cb.newPage();
    const ma = observe(a, alice), mb = observe(b, alice), mo = observe(other, bob);
    await a.goto(base);
    await a.getByLabel('Usuario o correo electrónico', { exact: true }).fill(alice.user.username);
    await a.getByLabel('Contraseña', { exact: true }).fill(password);
    await a.getByRole('button', { name: 'Entrar a mi mundo' }).click(); await ready(a);
    await b.goto(base); await other.goto(base); await ready(b); await ready(other);
    await expect(a.getByRole('region', { name: 'Mundo jugable Taskgotchi' })).toBeVisible();
    await expect.poll(() => ma.active.size).toBe(1); await expect.poll(() => mb.active.size).toBe(1);
    await a.getByRole('button', { name: 'Misiones', exact: true }).click();
    await b.getByRole('button', { name: 'Mi progreso', exact: true }).click();
    await other.getByRole('button', { name: 'Misiones', exact: true }).click();
    await expect(b.getByRole('region', { name: 'Productividad de tus misiones' })).toBeVisible();
    // Dejar terminar las lecturas iniciales antes de medir invalidaciones ajenas.
    await expect.poll(() => mo.reads.filter(url => url.endsWith('/dashboard/overview')).length).toBeGreaterThan(0);
    await other.waitForTimeout(600);
    const otherReads = mo.reads.filter(url => url.endsWith('/dashboard/overview')).length;
    const starts = [ma.connections, mb.connections];
    const title = 'Mision sincronizada ' + Date.now();
    await a.getByRole('button', { name: 'Nueva misión', exact: true }).click();
    await a.getByRole('dialog').getByLabel('¿Cuál es tu misión?').fill(title);
    await a.getByRole('button', { name: 'Crear misión', exact: true }).click();
    await expect(b.getByRole('heading', { name: title, exact: true })).toBeVisible();
    await expect(b.getByLabel('Misiones completadas y total', { exact: true })).toContainText('0 / 1');
    await a.getByRole('button', { name: 'Completar: ' + title, exact: true }).click();
    await expect(b.getByRole('button', { name: 'Completada: ' + title, exact: true })).toBeDisabled();
    await expect(b.getByLabel('Misiones completadas y total', { exact: true })).toContainText('1 / 1');
    await expect(b.getByLabel('Porcentaje completado', { exact: true })).toHaveText('100%');
    await b.waitForTimeout(1600); // Incluye la lectura diferida de bitácora post-commit.
    const pet = await (await rest(request, alice, 'GET', '/pet')).json();
    expect({ xp: pet.xp, coins: pet.coins }).toEqual({ xp: 50, coins: 25 });
    expect(ma.writes.filter(item => item.method === 'PATCH' && item.path.endsWith('/complete'))).toHaveLength(1);
    expect(mb.writes).toHaveLength(0);
    expect(mo.reads.filter(url => url.endsWith('/dashboard/overview')).length).toBe(otherReads);
    await expect(other.getByRole('heading', { name: title, exact: true })).toHaveCount(0);
    expect(mb.reads).toContain('/api/v1/dashboard/overview'); expect(mb.reads).toContain('/api/v1/dashboard/productivity');
    await b.screenshot({ path: path.join(evidence, '01-dashboard-sincronizado.png'), fullPage: true });

    const editable = await task(request, alice, 'Tarea antes de editar');
    await expect(b.getByRole('heading', { name: 'Tarea antes de editar', exact: true })).toBeVisible();
    expect((await rest(request, alice, 'PUT', '/tasks/' + editable.result.id, { ...editable.data, title: 'Tarea editada en otra pestaña' })).status()).toBe(200);
    await expect(b.getByRole('heading', { name: 'Tarea editada en otra pestaña', exact: true })).toBeVisible();
    expect((await rest(request, bob, 'GET', '/tasks/' + editable.result.id)).status()).toBe(404);
    expect((await request.get('/api/v1/reactive/tasks/' + editable.result.id, { headers: { Authorization: `Bearer ${bob.token}` } })).status()).toBe(404);

    await a.getByRole('button', { name: 'Hábitos', exact: true }).click();
    await b.getByRole('button', { name: 'Hábitos', exact: true }).click();
    expect((await rest(request, alice, 'POST', '/habits', { name: 'Leer con mi Gotchi', frequency: 'DAILY' })).status()).toBe(201);
    await expect(b.getByRole('heading', { name: 'Leer con mi Gotchi', exact: true })).toBeVisible();
    await a.getByRole('button', { name: 'Marcar hoy', exact: true }).click();
    await expect(b.getByRole('button', { name: 'Hecho hoy ✓', exact: true })).toBeDisabled();

    await a.getByRole('button', { name: 'Cocina', exact: true }).click();
    await b.getByRole('button', { name: 'Cocina', exact: true }).click();
    const apple = a.locator('.shop-item').filter({ has: a.getByRole('heading', { name: 'Manzana', exact: true }) });
    await apple.getByRole('button').click();
    await expect(b.getByRole('button', { name: /^Manzana, 1 en la despensa/ })).toBeVisible();
    expect((await rest(request, alice, 'POST', '/kitchen/feed', { foodId: 'APPLE' })).status()).toBe(200);
    await expect(b.getByRole('button', { name: /^Manzana, 1 en la despensa/ })).toHaveCount(0);
    await expect(b.getByRole('progressbar', { name: 'Saciedad', exact: true })).toHaveAttribute('value', '95');
    await b.screenshot({ path: path.join(evidence, '02-cocina-sincronizada.png'), fullPage: true });
    const finalPet = await (await rest(request, alice, 'GET', '/pet')).json();
    expect({ xp: finalPet.xp, coins: finalPet.coins }).toEqual({ xp: 70, coins: 30 });
    expect([ma.connections, mb.connections]).toEqual(starts);
    expect([ma.documents, mb.documents]).toEqual([1, 1]);
    for (const metric of [ma, mb, mo]) {
      expect({ urls: metric.insecureUrls, headers: metric.badHeaders, console: metric.tokenInConsole }).toEqual({ urls: 0, headers: 0, console: 0 });
      expect(metric.verifiedHandshakes).toBeGreaterThan(0); expect(metric.errors).toEqual([]);
    }
    await b.getByRole('button', { name: 'Cerrar sesión', exact: true }).click();
    await expect(a.getByRole('button', { name: 'Entrar a mi mundo' })).toBeVisible();
    await expect(b.getByRole('button', { name: 'Entrar a mi mundo' })).toBeVisible();
    await expect.poll(() => ma.active.size + mb.active.size).toBe(0);
    await expect.poll(() => serverConnections(alice.user.id)).toBe(0);
    await ready(other); // La otra cuenta conserva su propia sesión.
    await other.getByRole('button', { name: 'Cerrar sesión', exact: true }).click();
    await expect.poll(() => serverConnections(bob.user.id)).toBe(0);
    await writeFile(path.join(evidence, 'sincronizacion.json'), JSON.stringify({
      profile: databaseProfile, sameAccountTabs: 2, isolatedAccounts: 2, documents: [ma.documents, mb.documents],
      completedTaskRequests: ma.writes.filter(item => item.path.endsWith('/complete')).length,
      observerWrites: mb.writes.length, finalPet: { xp: finalPet.xp, coins: finalPet.coins },
      tokenInUrlsOrConsole: ma.insecureUrls + mb.insecureUrls + ma.tokenInConsole + mb.tokenInConsole,
      checked: ['crear y completar tarea', 'editar tarea', 'aislamiento MVC y R2DBC', 'dashboard overview/productividad',
        'crear y completar hábito', 'comprar y alimentar en cocina', 'sin recarga de documentos', 'sin reconectar por render', 'logout entre pestañas'],
    }, null, 2));
  } finally { await ca.close(); await cb.close(); }
});

test('recupera cambios perdidos tras offline y fallos con espera progresiva', async ({ browser, request }) => {
  const session = await register(request, 'livereconnect'), context = await account(browser, session);
  try {
    const a = await context.newPage(), b = await context.newPage(); const ma = observe(a, session), mb = observe(b, session);
    await a.goto(base); await b.goto(base); await ready(a); await ready(b);
    await a.getByRole('button', { name: 'Misiones', exact: true }).click(); await b.getByRole('button', { name: 'Misiones', exact: true }).click();
    await context.setOffline(true); await expect(live(b)).toHaveAttribute('data-state', 'offline');
    const missed = await task(request, session, 'Creada durante desconexion');
    const attempts: number[] = [];
    await b.route('**/api/v1/reactive/events', async route => {
      attempts.push(Date.now());
      if (attempts.length <= 2) await route.fulfill({ status: 503, contentType: 'application/json', body: '{}' });
      else await route.continue();
    });
    await context.setOffline(false); await expect(live(b)).toHaveAttribute('data-state', 'reconnecting');
    await b.screenshot({ path: path.join(evidence, '03-reconexion.png'), fullPage: true });
    await ready(b); await ready(a);
    await expect(b.getByRole('heading', { name: missed.data.title, exact: true })).toBeVisible();
    await expect(a.getByRole('heading', { name: missed.data.title, exact: true })).toBeVisible();
    expect(attempts.length).toBe(3); expect(attempts[1] - attempts[0]).toBeGreaterThanOrEqual(700);
    expect(attempts[2] - attempts[1]).toBeGreaterThanOrEqual(1500);
    expect(ma.writes.length + mb.writes.length).toBe(0);
    await expect.poll(() => mb.active.size).toBe(1);
    await b.close();
    // Playwright deja de emitir eventos requestfailed al destruir Page: comprobar Netty directamente.
    await expect.poll(() => serverConnections(session.user.id)).toBe(1); await expect.poll(() => ma.active.size).toBe(1);
    const pet = await (await rest(request, session, 'GET', '/pet')).json(); expect(pet.xp).toBe(0);
    await writeFile(path.join(evidence, 'reconexion.json'), JSON.stringify({ profile: databaseProfile,
      retryIntervalsMs: [attempts[1] - attempts[0], attempts[2] - attempts[1]], attempts: attempts.length,
      missedTaskRecovered: true, observerWrites: 0, xp: pet.xp, serverConnectionsAfterClosingOneOfTwoTabs: 1 }, null, 2));
  } finally { await context.close(); }
});

test('caducidad del JWT abierto cierra las dos pestañas sin filtrar el token', async ({ browser, request }) => {
  const session = await register(request, 'liveexpiry'), context = await account(browser, session);
  try {
    const a = await context.newPage(), b = await context.newPage(); const ma = observe(a, session), mb = observe(b, session);
    // Solo se adelanta el reloj del navegador de prueba; el backend y sus fechas no se alteran.
    await a.clock.install({ time: new Date() });
    await a.goto(base); await b.goto(base); await ready(a); await ready(b);
    const expires = JSON.parse(Buffer.from(session.token.split('.')[1], 'base64url').toString()).exp * 1000;
    await a.clock.fastForward(expires - Date.now() + 1000);
    await expect(a.getByRole('button', { name: 'Entrar a mi mundo' })).toBeVisible();
    await expect(b.getByRole('button', { name: 'Entrar a mi mundo' })).toBeVisible();
    await expect.poll(() => ma.active.size + mb.active.size).toBe(0);
    expect(ma.insecureUrls + mb.insecureUrls + ma.tokenInConsole + mb.tokenInConsole).toBe(0);
  } finally { await context.close(); }
});

test('401 del canal invalida la sesión y no deja reintentos huérfanos', async ({ browser, request }) => {
  const session = await register(request, 'live401'), context = await account(browser, session);
  try {
    const page = await context.newPage(); const metrics = observe(page, session);
    await page.route('**/api/v1/reactive/events', route => route.fulfill({ status: 401, contentType: 'application/json', body: '{}' }));
    await page.goto(base); await expect(page.getByRole('button', { name: 'Entrar a mi mundo' })).toBeVisible();
    const attempts = metrics.connections; await page.waitForTimeout(1500);
    expect(metrics.connections).toBe(attempts); await expect.poll(() => metrics.active.size).toBe(0);
  } finally { await context.close(); }
});
