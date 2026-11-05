// Console-driven capture of the real local application. Uses a temporary demo task.
// NODE_PATH must point to an installed Playwright package; QA_BROWSER to Chromium.
const { chromium } = require('playwright');
const fs = require('node:fs/promises');
const path = require('node:path');
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const root = path.resolve(__dirname, '..');
const out = path.join(root, 'evidence', 'capturas');
const escape = s => String(s).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');

(async () => {
  await fs.mkdir(out, { recursive: true });
  const browser = await chromium.launch({ headless: true, executablePath: process.env.QA_BROWSER });
  const manifest = { timestamp: new Date().toISOString(), method: 'Playwright Chromium desde consola', captures: [], workflow: {}, pageErrors: [] };
  let taskId;
  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 1050 }, locale: 'es-EC', timezoneId: 'America/Guayaquil' });
    page.on('pageerror', e => manifest.pageErrors.push(e.message));
    async function shot(name, title, caption, locator) {
      await page.evaluate(() => window.scrollTo(0, 0));
      await page.evaluate(() => Promise.race([document.fonts.ready, new Promise(resolve => setTimeout(resolve, 3000))]));
      const file = name + '.png';
      if (locator) await locator.screenshot({ path: path.join(out, file) });
      else await page.screenshot({ path: path.join(out, file), fullPage: name === '01-mundo' });
      manifest.captures.push({ file, title, caption, source: page.url(), capturedAt: new Date().toISOString() });
    }
    async function nav(name) {
      await page.getByRole('navigation', { name: 'Navegación principal' }).getByRole('button', { name, exact: true }).click();
    }
    async function search(title) {
      await page.getByLabel('Buscar misiones').fill(title);
      const done = page.waitForResponse(r => r.url().includes('/api/v1/tasks?') && r.request().method() === 'GET');
      await page.getByRole('button', { name: 'Buscar', exact: true }).click();
      assert.equal((await done).status(), 200);
    }
    const api = async (method, route, data) => {
      const response = await page.request.fetch('http://localhost:8080/api/v1' + route, { method, ...(data && { data }) });
      const text = await response.text();
      return { method, route, status: response.status(), headers: response.headers(), body: text ? JSON.parse(text) : null };
    };
    await page.goto('http://localhost:5173/', { waitUntil: 'domcontentloaded' });
    await page.locator('canvas').waitFor();
    await shot('01-mundo', 'Mundo 2D en ejecución', 'Aplicación real conectada con la API: personaje, compañero, estaciones de interacción y misión activa.');
    await page.setViewportSize({ width: 390, height: 844 });
    await shot('02-movil', 'Vista móvil y controles táctiles', 'Captura a 390 × 844 píxeles. Los controles permiten mover, saltar e interactuar desde la pantalla.');
    manifest.mobile = await page.evaluate(() => ({ viewport: innerWidth, document: document.documentElement.scrollWidth }));
    assert.ok(manifest.mobile.document <= manifest.mobile.viewport);
    await page.setViewportSize({ width: 1440, height: 1050 });
    await nav('Misiones');
    await shot('03-misiones', 'Listado de misiones', 'Tarjetas cargadas desde PostgreSQL mediante la API: dificultad, estado, recompensas, filtros y paginación.');

    const title = 'Documentar la entrega del laboratorio';
    const code = 'EVD-' + Date.now().toString(36).toUpperCase();
    await page.getByRole('button', { name: 'Nueva misión', exact: true }).click();
    await page.getByLabel('¿Cuál es tu misión?').fill(title);
    await page.getByLabel('Código único').fill(code);
    await page.getByLabel('Descripción', { exact: true }).fill('Misión sintética creada para evidenciar el flujo completo de la aplicación.');
    await page.getByLabel('Horas estimadas').fill('1.50');
    await page.getByRole('button', { name: /Fácil/ }).click();
    await shot('04-crear-formulario', 'Formulario de creación', 'Datos reales del formulario antes de enviarlos: código único, horas decimales, dificultad, prioridad, fecha y asociación opcional.');
    const createdPromise = page.waitForResponse(r => r.url().endsWith('/api/v1/tasks') && r.request().method() === 'POST');
    await page.getByRole('button', { name: 'Crear misión', exact: true }).click();
    const created = await createdPromise;
    assert.equal(created.status(), 201);
    const task = await created.json(); taskId = task.id;
    manifest.workflow.created = { status: created.status(), location: created.headers().location, body: task };
    await page.getByRole('dialog').waitFor({ state: 'hidden' });
    await search(title);
    await page.getByRole('heading', { name: title, exact: true }).waitFor();
    await shot('05-creada-busqueda', 'Creación y búsqueda por título', 'La misión recién creada aparece en una búsqueda real. El servidor respondió 201 y devolvió la cabecera Location.');
    await page.getByRole('button', { name: 'Editar: ' + title, exact: true }).click();
    const updatedTitle = title + ' y revisar evidencias';
    await page.getByLabel('¿Cuál es tu misión?').fill(updatedTitle);
    await shot('06-editar-formulario', 'Edición de una misión pendiente', 'El formulario recupera los valores guardados y permite cambiar el título antes de completar la misión.');
    const updatedPromise = page.waitForResponse(r => r.url().endsWith('/api/v1/tasks/' + taskId) && r.request().method() === 'PUT');
    await page.getByRole('button', { name: 'Guardar cambios', exact: true }).click();
    const updated = await updatedPromise;
    assert.equal(updated.status(), 200);
    manifest.workflow.updated = { status: updated.status(), body: await updated.json() };
    await page.getByRole('dialog').waitFor({ state: 'hidden' });
    await page.getByRole('heading', { name: updatedTitle, exact: true }).waitFor();
    const before = (await api('GET', '/pet')).body;
    const completion = page.waitForResponse(r => r.url().endsWith('/tasks/' + taskId + '/complete') && r.request().method() === 'PATCH');
    await page.getByRole('button', { name: 'Completar: ' + updatedTitle, exact: true }).click();
    assert.equal((await completion).status(), 200);
    await page.getByRole('button', { name: 'Completada: ' + updatedTitle, exact: true }).waitFor();
    await page.getByRole('status').waitFor();
    const after = (await api('GET', '/pet')).body;
    manifest.workflow.reward = { xpBefore: before.xp, xpAfter: after.xp, coinsBefore: before.coins, coinsAfter: after.coins };
    assert.equal(after.xp - before.xp, 20); assert.equal(after.coins - before.coins, 10);
    await shot('07-completar-recompensa', 'Misión completada y recompensa', 'La API registró la finalización y acreditó 20 XP y 10 monedas por dificultad fácil. El botón queda deshabilitado.');
    manifest.workflow.repeatedCompletion = await api('PATCH', '/tasks/' + taskId + '/complete');
    assert.equal(manifest.workflow.repeatedCompletion.status, 422);
    const duplicate = { code, title, description: 'Prueba de unicidad', estimatedHours: 1.5, active: true, priority: 'MEDIUM', difficulty: 'EASY' };
    manifest.workflow.duplicateCode = await api('POST', '/tasks', duplicate);
    assert.equal(manifest.workflow.duplicateCode.status, 409);
    await page.getByRole('button', { name: 'Eliminar: ' + updatedTitle, exact: true }).click();
    await shot('08-eliminar-confirmacion', 'Confirmación de eliminación', 'La aplicación pide confirmar la eliminación de la misión sintética usada en esta demostración.');
    const deletedPromise = page.waitForResponse(r => r.url().endsWith('/tasks/' + taskId) && r.request().method() === 'DELETE');
    await page.getByRole('dialog').getByRole('button', { name: 'Eliminar misión', exact: true }).click();
    assert.equal((await deletedPromise).status(), 204);
    await page.getByRole('dialog').waitFor({ state: 'hidden' });
    await page.getByRole('heading', { name: 'No hay coincidencias', exact: true }).waitFor();
    manifest.workflow.deleted = await api('GET', '/tasks/' + taskId);
    assert.equal(manifest.workflow.deleted.status, 404);
    await shot('09-eliminada', 'Consulta posterior a la eliminación', 'La búsqueda deja de devolver la misión. DELETE respondió 204 y una consulta posterior por ID devolvió 404.');
    taskId = undefined;
    if (await page.getByRole('button', { name: 'Cerrar notificación', exact: true }).count()) {
      await page.getByRole('button', { name: 'Cerrar notificación', exact: true }).click();
    }
    await search('');
    for (const [view, file, titleText, caption] of [
      ['Hábitos', '10-habitos', 'Hábitos diarios y rachas', 'Los registros existentes muestran su racha y el estado de cumplimiento del día.'],
      ['Jefes finales', '11-jefes', 'Proyectos como jefes finales', 'Vida del jefe, misiones asociadas y estado de derrota recuperados desde el servidor.'],
      ['Bitácora', '12-bitacora', 'Historial de la aventura', 'Eventos persistidos por el backend: tareas, recompensas, cuidados y evolución.'],
      ['Mi progreso', '13-progreso', 'Progreso del jugador y mascota', 'Resumen de tareas cumplidas, experiencia y estado de la mascota. Los valores corresponden a la cuenta local de demostración.']
    ]) {
      await nav(view);
      await shot(file, titleText, caption);
    }
    await shot('14-mascota', 'Estado y cuidados de Gotchi', 'Etapa, XP, saciedad, ánimo, energía y acciones de cuidado disponibles.', page.locator('.pet-card'));
    await page.getByRole('button', { name: 'Enfocarme', exact: true }).click();
    await page.waitForFunction(() => document.querySelector('.timer')?.textContent !== '25:00');
    await shot('15-enfoque', 'Temporizador de enfoque activo', 'Sesión de enfoque de 25 minutos. El temporizador funciona en el navegador y no entrega XP por dejarlo abierto.', page.locator('.focus-card'));
    await page.getByRole('button', { name: 'Pausar', exact: true }).click();
    await page.getByRole('button', { name: 'Reiniciar', exact: true }).click();
    await page.goto('http://localhost:8080/swagger-ui/index.html', { waitUntil: 'domcontentloaded' });
    await page.locator('.swagger-ui .info').waitFor();
    await shot('16-swagger', 'Documentación OpenAPI de la API', 'Interfaz Swagger generada por el backend en ejecución: contratos y grupos de endpoints.');
    await page.goto('file:///' + path.join(root, 'evidence/index.html').replaceAll('\\', '/'), { waitUntil: 'load' });
    await shot('17-coleccion-newman', 'Colección Postman ejecutada por consola', 'Resumen renderizado a partir de los archivos JSON reales de Newman. Esta imagen no corresponde al Runner de escritorio de Postman.', page.locator('#collection'));
    await shot('18-postgresql', 'PostgreSQL y persistencia tras reinicio', 'Salidas SQL y comparación antes/después guardadas durante la prueba previa. Se conserva su fecha original.', page.locator('#database'));
    const run = JSON.parse(await fs.readFile(path.join(root, 'evidence/lab-summary.json'), 'utf8'));
    const errors = run.cases.filter(c => ['N1', 'N4', 'N5', 'N6', 'N7'].includes(c.name.split(':')[0]));
    const tests = await fs.readFile(path.join(root, 'evidence/java-tests.txt'), 'utf8');
    const git = execFileSync('git', ['log', '-9', '--format=%h %s'], { cwd: root, encoding: 'utf8' });
    const sql = execFileSync('docker', ['exec', 'taskgotchi-postgres', 'psql', '-U', 'taskgotchi', '-d', 'taskgotchidb', '-c', "SELECT id, code, title, estimated_hours, active FROM tasks WHERE code = 'PERSIST-20261025';"], { cwd: root, encoding: 'utf8' });
    manifest.persistenceReadback = sql;
    assert.ok(sql.includes('PERSIST-20261025'));
    await fs.writeFile(path.join(root, 'evidence/persistence-extra-readback.txt'), sql);
    const style = '<style>*{box-sizing:border-box}body{margin:0;padding:32px;background:#eef2ee;color:#203a30;font:16px Arial}section{padding:30px;background:white;border:1px solid #d6e2d8;border-radius:12px;margin:0 0 24px}h1{margin:0 0 12px;font-size:27px}h2{font-size:21px;margin:0 0 12px}p{line-height:1.6;color:#617168}pre{margin:0;padding:20px;background:#f5f7f4;border:1px solid #e0e7de;white-space:pre-wrap;overflow-wrap:anywhere;font:15px/1.6 Consolas,monospace}.grid{display:grid;grid-template-columns:1fr 1fr;gap:22px}.badge{color:#356640;font-weight:bold}</style>';
    const apiHtml = '<!doctype html><html lang="es"><meta charset="utf-8">' + style + '<section id="errors"><h1>Errores uniformes · respuestas reales de la API</h1><p>Fuente: lab-summary.json · Ejecución ' + escape(run.timestamp) + '. Cada respuesta mantiene timestamp, status, error, message, path y errors.</p><div class="grid">' + errors.map(c => '<section><h2>' + escape(c.name.split(':')[0]) + ' · HTTP ' + c.status + '</h2><pre>' + escape(JSON.stringify(JSON.parse(c.body), null, 2)) + '</pre></section>').join('') + '</div></section><section id="verification"><h1>Verificaciones y trazabilidad</h1><p>Pruebas Java registradas en la compilación anterior; consulta SQL y Git obtenidos durante esta captura. Las capturas anteriores siguen documentadas por sus fechas.</p><h2>Pruebas automatizadas</h2><pre>' + escape(tests) + '</pre><h2>Lectura actual del dato persistido</h2><pre>' + escape(sql) + '</pre><h2>Historial local de cambios</h2><pre>' + escape(git) + '</pre></section></html>';
    await fs.writeFile(path.join(out, 'respuestas-y-verificacion.html'), apiHtml);
    await page.goto('file:///' + path.join(out, 'respuestas-y-verificacion.html').replaceAll('\\', '/'));
    await shot('19-errores-api', 'Errores HTTP con estructura uniforme', 'Respuestas auténticas 400, 404, 409, 422 y 405 de la colección, presentadas como informe legible.', page.locator('#errors'));
    await shot('20-pruebas-git-sql', 'Pruebas Java, Git y lectura SQL actual', 'Registro de 17 pruebas Java aprobadas, commits locales por fases y lectura actual del registro de persistencia.', page.locator('#verification'));
    assert.deepEqual(manifest.pageErrors, []);
    await fs.writeFile(path.join(out, 'manifest.json'), JSON.stringify(manifest, null, 2));
    const gallery = '<!doctype html><html lang="es"><meta charset="utf-8"><title>Evidencias adicionales Taskgotchi</title>' + style + '<style>body{max-width:1500px;margin:auto}img{display:block;max-width:100%;max-height:1050px;margin:20px auto}a{color:#286b44}small{overflow-wrap:anywhere}</style><section><h1>Taskgotchi · Evidencias adicionales</h1><p>Capturas reales desde consola, realizadas el ' + escape(manifest.timestamp) + '. Datos sintéticos de la cuenta local. Los resúmenes técnicos indican sus archivos fuente; no sustituyen la captura del Runner de escritorio de Postman.</p><p><b>Flujo comprobado:</b> crear 201 con Location; editar 200; completar 200 (+20 XP/+10 monedas); repetir 422; duplicar código 409; eliminar 204; consultar eliminado 404. Sin errores JavaScript y sin desbordamiento horizontal a 390 px.</p><p>La misión sintética de esta sesión fue eliminada al terminar. Su recompensa permanece en la cuenta de demostración.</p></section>' + manifest.captures.map((c, i) => '<section><h2>' + (i + 1) + '. ' + escape(c.title) + '</h2><p>' + escape(c.caption) + '</p><small>Fuente: ' + escape(c.source) + ' · ' + escape(c.capturedAt) + '</small><a href="' + c.file + '"><img src="' + c.file + '" alt="' + escape(c.title) + '"></a></section>').join('') + '</html>';
    await fs.writeFile(path.join(out, 'index.html'), gallery);
    console.log(JSON.stringify({ captures: manifest.captures.length, errors: manifest.pageErrors, mobile: manifest.mobile, workflow: { created: 201, updated: 200, completed: 200, rewardXp: 20, rewardCoins: 10, repeated: 422, duplicate: 409, deleted: 204, readDeleted: 404 } }, null, 2));
  } finally {
    if (taskId) {
      const cleanup = await browser.newContext();
      await cleanup.request.delete('http://localhost:8080/api/v1/tasks/' + taskId).catch(() => {});
    }
    await browser.close();
  }
})().catch(e => { console.error(e); process.exitCode = 1; });
