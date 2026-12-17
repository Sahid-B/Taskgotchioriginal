# Frontend sincronizado con SSE

Mejora posterior al merge `749a53e`. Conserva los mundos, los estilos, las acciones
REST y las reglas de recompensas del proyecto.

## Comportamiento

- `api/liveEvents.ts` abre un stream con `fetch` y `Authorization: Bearer …`.
  No utiliza JWT en parámetros, mensajes de diagnóstico ni capturas.
- Un canal por instancia autenticada de React: los renders y cambios de pantalla
  no abren conexiones adicionales. StrictMode cancela la conexión de su montaje
  descartado. Cada pestaña mantiene su propio canal.
- Los eventos solo invalidan lecturas. Se agrupan las ráfagas y las consultas se
  serializan; las respuestas de filtros o sesiones anteriores no sustituyen datos
  actuales. No se llama a completar tareas, conceder XP ni otras escrituras desde
  el consumidor SSE. La bitácora se vuelve a consultar tras una espera adicional
  para los efectos secundarios post-commit.
- Overview proporciona resumen, semana, productividad y mensaje de la mascota.
  Al abrir «Mi progreso» se consulta también `/dashboard/productivity`, y se
  muestran porcentaje, totales, XP, dificultad, palabras frecuentes y urgencias.
  Se conservan los filtros de misiones y se corrige la página si pierde registros.
- La cocina vuelve a consultar despensa y estado, sin desmontar el mundo ni
  reiniciar los formularios abiertos por una notificación.
- Reconexión exponencial con variación aleatoria: aproximadamente 1, 2, 4, 8…
  segundos, hasta 30 segundos. Se detectan fin del stream, red offline y ausencia
  de datos durante 45 segundos; el servidor envía heartbeat cada 15 segundos.
  Al reconectar se lee el estado completo porque el bus no reproduce eventos.
- Al cerrar sesión, recibir 401/403 o llegar a `exp`, se aborta el stream y se
  cancelan reintentos. El cambio de sesión se propaga por `storage` entre pestañas.
  `pagehide` cierra el canal y `pageshow` permite recuperar una página en bfcache.
- El servidor filtra por usuario autenticado. El cliente comprueba además que el
  propietario del evento corresponda a la sesión. Una respuesta 401 atrasada de
  otra sesión no cierra la actual.

Se reutiliza `@Auditable` para notificar también ediciones de tareas, altas,
ediciones y eliminaciones de hábitos, caricias y golpecitos. No cambian sus reglas
de negocio ni se incorporan endpoints de escritura nuevos. Los logs DEBUG
`SSE_OPEN`/`SSE_CLOSE` permiten comprobar suscripciones sin registrar tokens.

## Rutas y despliegue

Ver [`frontend/.env.example`](../frontend/.env.example). Vite, tanto en desarrollo
como en preview, aplica primero la ruta `/api/v1/reactive` a 8081; `/api` va a 8080.
El proxy transmite la respuesta incremental y cancela Netty si el cliente se va.

En producción se necesita el mismo enrutamiento en el proxy público o configurar
`VITE_API_BASE_URL` y `VITE_REACTIVE_API_BASE_URL` con las bases HTTPS respectivas.
Las variables `VITE_` se fijan al compilar. La configuración del backend debe
permitir el origen del frontend si son dominios distintos. Vite no configura el
proxy de un despliegue externo.

## Reproducir las verificaciones en Windows

Requisitos usados: JDK 21, Node 22.18 o superior y Microsoft Edge instalado (el
runner Playwright usa su canal `msedge`, sin descargar un navegador). Las pruebas
usan cuentas sintéticas y una base H2 temporal dentro de un proceso separado.

Terminal 1, desde la raíz, con 8080 y 8081 libres:

```powershell
$env:JAVA_HOME='C:\Program Files\Java\jdk-21'
$env:PATH="$env:JAVA_HOME\bin;$env:PATH"
$env:SERVER_ADDRESS='127.0.0.1'
$env:PORT='8080'
$env:REACTIVE_PORT='8081'
$env:SPRING_DATASOURCE_URL='jdbc:h2:mem:taskgotchidb;DB_CLOSE_DELAY=-1;DB_CLOSE_ON_EXIT=FALSE'
$env:SPRING_DATASOURCE_USERNAME='sa'
$env:SPRING_DATASOURCE_PASSWORD=''
$env:SPRING_DATASOURCE_DRIVER_CLASS_NAME='org.h2.Driver'
$env:AUTH_RATE_LIMIT_MAX='100'
$env:LOGGING_LEVEL_EC_EDU_ESPE_PA_TASKGOTCHI_REACTIVE='DEBUG'
New-Item -ItemType Directory -Force .local | Out-Null
.\mvnw.cmd --no-transfer-progress '-Dspring-boot.run.profiles=h2' '-Dspring-boot.run.jvmArguments=-Dspring.devtools.restart.enabled=false' spring-boot:run *> .local/live-runtime-backend.log
```

Terminal 2, desde `frontend`:

```powershell
$env:VITE_API_BASE_URL='/api/v1'
$env:VITE_REACTIVE_API_BASE_URL='/api/v1/reactive'
npm.cmd ci
npm.cmd run dev
```

Terminal 3, desde la raíz (mantener Java 21 para Maven):

```powershell
.\mvnw.cmd --no-transfer-progress test
npm.cmd --prefix frontend test
npm.cmd --prefix frontend run test:e2e
npm.cmd --prefix frontend run build
```

Los E2E leen `.local/live-runtime-backend.log` para verificar cierres reales en
Netty; por eso requieren el nivel DEBUG y la redirección indicada. No se guardan
trazas ni HAR que puedan contener cabeceras de autorización. Screenshots y JSON
sin credenciales quedan en [`evidence/frontend-sse`](../evidence/frontend-sse).
Los logs y resultados detallados de los runners están en `.local/live-*`.

## Alcance de la validación

Se comprobaron dos pestañas de una cuenta y otra cuenta en contexto aislado,
escrituras REST observadas en vivo, recompensas exactas, datos de dashboard,
despensa, recuperación de cambios perdidos, cierre de pestaña y logout entre
pestañas. La desconexión se provoca en el contexto de navegador y dos respuestas
503 controladas verifican el backoff. La expiración se simula adelantando solo
el reloj del navegador; también se comprueba una respuesta 401 del canal.

El 17/12/2026 Docker no tenía daemon disponible y no había PostgreSQL escuchando
en 5432/5433. No se inició Docker ni se modificaron bases anteriores: **PostgreSQL
y despliegue remoto no verificados**. El bus es local a la instancia del backend;
un despliegue con varias instancias requeriría un bus compartido. Los contadores
de productividad describen misiones; el XP de la mascota incluye además hábitos
y otros premios, por lo que esas cifras pueden diferir correctamente.
