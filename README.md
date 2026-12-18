<p align="center">
  <img src="logo.png" alt="Taskgotchi" width="160" />
</p>

<h1 align="center">Taskgotchi</h1>

<p align="center">
  Aplicación de productividad para estudiantes que convierte tareas y hábitos en <strong>misiones</strong>.<br/>
  Gana XP y monedas, cuida a tu mascota virtual <strong>Gotchi</strong> y derrota a los <strong>jefes</strong> que representan tus proyectos más grandes.
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Java-21-ED8B00?style=for-the-badge&logo=openjdk&logoColor=white" />
  <img src="https://img.shields.io/badge/Spring_Boot-4.1-6DB33F?style=for-the-badge&logo=springboot&logoColor=white" />
  <img src="https://img.shields.io/badge/Spring_Security-JWT-6DB33F?style=for-the-badge&logo=springsecurity&logoColor=white" />
  <img src="https://img.shields.io/badge/PostgreSQL-16-4169E1?style=for-the-badge&logo=postgresql&logoColor=white" />
  <br/>
  <img src="https://img.shields.io/badge/React-61DAFB?style=for-the-badge&logo=react&logoColor=black" />
  <img src="https://img.shields.io/badge/TypeScript-3178C6?style=for-the-badge&logo=typescript&logoColor=white" />
  <img src="https://img.shields.io/badge/Vite-646CFF?style=for-the-badge&logo=vite&logoColor=white" />
  <img src="https://img.shields.io/badge/Docker-2496ED?style=for-the-badge&logo=docker&logoColor=white" />
  <img src="https://img.shields.io/badge/Postman-Newman-FF6C37?style=for-the-badge&logo=postman&logoColor=white" />
  <img src="https://img.shields.io/badge/GitHub_Actions-CI%2FCD-2088FF?style=for-the-badge&logo=githubactions&logoColor=white" />
</p>

<p align="center">
  <img src="docs/images/Taskgotchi-mundo.jpg" alt="Mundo 2D de Taskgotchi" width="90%" />
</p>

---

## Concepto

Taskgotchi mezcla un **gestor de tareas** con un **juego de mascota virtual**. Cada tarea real es una misión: al completarla en la vida real y entregarla en la app, ganas experiencia y monedas para cuidar y hacer evolucionar a Gotchi. Los proyectos grandes son jefes cuya vida baja con cada misión asociada que completas.

> Caminar y saltar en el mundo no da recompensas: el progreso solo llega al entregar misiones cumplidas de verdad.

## Funcionalidades

### Mundo 2D
- Bosque dibujado con **Canvas**, donde exploras acompañado de Gotchi.
- Controles: **A/D** o flechas para moverte, **Espacio** para saltar y **E** para interactuar. También hay controles táctiles para móvil.
- Puntos de interacción: **cocina**, **tablón de misiones**, **taller**, **fogata** y **portal**.

### Misiones
- Crear, buscar, filtrar, paginar, editar, completar y eliminar tareas.
- Las tareas vencidas pasan automáticamente a estado `OVERDUE`.
- Recompensas según la dificultad:

| Dificultad | XP | Monedas |
|---|---|---|
| Fácil | 20 | 10 |
| Media | 50 | 25 |
| Difícil | 100 | 60 |

### Hábitos diarios
- Un cumplimiento por día, con **rachas** y bonificación por constancia.

### Mascota Gotchi
- Estadísticas de **saciedad**, **ánimo** y **energía**.
- Cuidados y caricias, **evolución por etapas** y bitácora de eventos.
- Animada en SVG.

### Cocina
- Compra comida con tus monedas, guárdala en la despensa y alimenta a Gotchi.

### Minijuegos
- Arcade con **Catch**, **Echo** y **Memory** para subir el ánimo de la mascota.

### Jefes
- Crea un jefe por proyecto y asóciale misiones. Al derrotarlo obtienes **150 XP y 100 monedas**.

### Más
- **Creador y editor de avatar** para personalizar tu personaje.
- **Asistente** integrado (implementación simulada; no usa IA externa en esta versión).
- **Panel de estadísticas** semanal y **temporizador de enfoque**.
- **Cuentas individuales**: cada estudiante se registra y solo ve sus propios datos.

<p align="center">
  <img src="docs/images/Taskgotchi-movil.jpg" alt="Taskgotchi en móvil" width="300" />
</p>

## Arquitectura

```mermaid
flowchart LR
    FE[Frontend<br/>React + TypeScript + Vite<br/>:5173] -->|REST + JWT| API
    subgraph API[Backend Spring Boot :8080]
        F[Filtros<br/>Request ID, monitoreo,<br/>rate limit, JWT] --> C[Controllers]
        C --> S[Services]
        S --> R[Repositories]
        A[Aspectos<br/>rendimiento y auditoría] -.-> S
    end
    subgraph RX[API reactiva WebFlux + Netty :8081]
        N[Rutas y handler] --> Q[Consultas R2DBC]
        E[Bus de eventos] -->|SSE| N
    end
    A -.->|eventos| E
    N -->|WebClient| C
    Q --> DB
    R --> DB[(PostgreSQL 16<br/>:5433)]
```

- Paquete base: `ec.edu.espe.pa.taskgotchi`.
- Arquitectura en capas: **controller → service → repository**, con DTOs y mappers.

### Middlewares y auditoría
- **Filtros:** ID de petición (`X-Request-Id`), monitoreo de peticiones lentas, límite de intentos en login y registro, y validación JWT.
- **Interceptor:** auditoría HTTP de las acciones que modifican datos.
- **Aspectos (AOP):** medición del rendimiento de los servicios y auditoría de negocio con `@Auditable` para recompensas, jefes y mascota.

### Tienda y acceso con Google / GitHub
- **Tienda**: TaskCoins con PayPal (sandbox, dinero de prueba) y ropa para el personaje, incluido un disfraz de dinosaurio.
- **Acceso con Google o GitHub** además del registro normal.
- Configuración y pruebas: [`docs/TIENDA_Y_OAUTH.md`](docs/TIENDA_Y_OAUTH.md).

### API reactiva y programación avanzada
- **WebFlux + Netty** en el puerto 8081: lectura de misiones con **R2DBC** y eventos del juego en vivo por **SSE**.
- **CompletableFuture**, programación funcional y Streams en el panel de estadísticas.
- Qué concepto está en qué archivo: [`docs/PROGRAMACION_AVANZADA.md`](docs/PROGRAMACION_AVANZADA.md).

React mantiene las escrituras por REST y escucha el canal SSE autenticado para
actualizar tareas, recompensas, mascota, hábitos, jefes y cocina entre pestañas.
El JWT viaja en `Authorization`, nunca en la URL. El dashboard usa `overview` y
`productivity`. Vite dirige `/api/v1/reactive` a Netty (8081) y el resto de `/api`
a MVC (8080), y propaga el cierre del stream. Configuración, pruebas y límites:
[`docs/FRONTEND_EN_VIVO.md`](docs/FRONTEND_EN_VIVO.md).

## Stack tecnológico

| Capa | Tecnología |
|---|---|
| Backend | Java 21, Spring Boot 4.1, Spring MVC, Spring Data JPA, Bean Validation, Spring AOP |
| API reactiva | Spring WebFlux, Project Reactor, Netty, WebClient, R2DBC, SSE |
| Seguridad | Spring Security, JWT, rate limiting en autenticación |
| Base de datos | PostgreSQL 16 (perfil `h2` en memoria para demos y CI) |
| Documentación API | springdoc-openapi (Swagger UI) |
| Frontend | React, TypeScript, Vite, Canvas, SVG |
| Pruebas | JUnit, Spring Boot Test, Spring Security Test, Postman + Newman |
| DevOps | Docker Compose, GitHub Actions |

## Estructura del proyecto

```
Taskgotchioriginal/
├── src/main/java/ec/edu/espe/pa/taskgotchi/
│   ├── aspect/          # Auditoría de negocio y rendimiento (AOP)
│   ├── config/          # Seguridad, CORS, OpenAPI, filtros e interceptor
│   ├── controller/      # Auth, tareas, hábitos, mascota, jefes, cocina, dashboard, asistente
│   ├── dto/             # Objetos de petición y respuesta
│   ├── entity/          # Entidades JPA y enums
│   ├── exception/       # Excepciones y manejador global
│   ├── functional/      # Reglas puras, predicados y estadísticas con Streams
│   ├── mapper/          # Conversión entidad ↔ DTO
│   ├── reactive/        # API WebFlux: Netty, R2DBC, WebClient, eventos SSE
│   ├── repository/      # Repositorios Spring Data
│   ├── security/        # JWT, usuario autenticado, rate limit
│   └── service/         # Lógica de negocio e implementaciones
├── src/test/            # Pruebas unitarias y de integración
├── frontend/src/        # Mundo, auth, avatar, cocina, minijuegos
├── postman/             # Colección y entorno de Postman
├── tools/               # Ejecución de Newman y generación de evidencias
├── scripts/             # start-backend.ps1, start-web.ps1
├── docs/                # Documentación de entrega e imágenes
├── compose.yaml         # PostgreSQL 16
└── .github/workflows/   # CI/CD
```

## Puesta en marcha

### Requisitos previos

- JDK 21
- Node.js 20 o superior
- Docker Desktop

### Ejecución (Windows, PowerShell)

```powershell
# Backend con PostgreSQL (pide la contraseña de la base de datos de forma oculta)
.\scripts\start-backend.ps1

# Backend en modo demo, sin PostgreSQL (H2 en memoria)
.\scripts\start-backend.ps1 -Demo

# Frontend, en otra terminal
.\scripts\start-web.ps1
```

Para detener: `Ctrl + C` en cada terminal y luego `docker stop taskgotchi-postgres`. No borres el volumen `proyecto_taskgotchi-data`, porque ahí están los datos.

### Puertos y URLs

| Servicio | Valor por defecto | Variable |
|---|---|---|
| Interfaz web | http://localhost:5173 | — |
| Backend | http://localhost:8080 | `SERVER_PORT` |
| API reactiva | http://localhost:8081/api/v1/reactive | `REACTIVE_PORT` |
| PostgreSQL | `localhost:5433` | `DB_PORT` |
| Swagger UI | http://localhost:8080/swagger-ui/index.html | — |

El frontend apunta al backend con `VITE_API_BASE_URL`.

### Variables de entorno

| Variable | Descripción | Valor por defecto |
|---|---|---|
| `DB_PASSWORD` | Contraseña de PostgreSQL | Se pide al iniciar |
| `JWT_SECRET` | Clave para firmar los JWT (mínimo 32 caracteres) | Aleatoria en cada arranque |
| `JWT_EXPIRATION_MINUTES` | Duración del token | `120` |
| `AUTH_RATE_LIMIT_MAX` | Intentos permitidos de login/registro | `10` |
| `AUTH_RATE_LIMIT_WINDOW_SECONDS` | Ventana del límite | `60` |
| `DEV_USER_PASSWORD` | Contraseña del usuario de desarrollo `devstudent` | — |
| `R2DBC_URL` | Conexión reactiva; defínela si cambias `SPRING_DATASOURCE_URL` | Se arma con `DB_HOST`, `DB_PORT` y `DB_NAME` |
| `SLOW_REQUEST_MS` / `SLOW_METHOD_MS` | Umbrales para registrar peticiones y métodos lentos | `1000` / `500` |

## API

Todas las rutas bajo `/api/v1/**` requieren `Authorization: Bearer <token>`, salvo registro y login. En Swagger UI usa el botón **Authorize**.

| Método | Ruta | Descripción |
|---|---|---|
| `GET` | `/api/v1/tasks` | Listado paginado y búsqueda por título |
| `GET` | `/api/v1/tasks/{id}` | Consultar una misión |
| `POST` | `/api/v1/tasks` | Crear una misión (`201`) |
| `PUT` | `/api/v1/tasks/{id}` | Actualizar una misión |
| `DELETE` | `/api/v1/tasks/{id}` | Eliminar una misión (`204`) |
| `PATCH` | `/api/v1/tasks/{id}/complete` | Completar y entregar las recompensas una sola vez |
| `GET` | `/api/v1/dashboard/overview` | Panel completo, calculado en paralelo |
| `GET` | `/api/v1/dashboard/productivity` | XP ganada, cumplimiento y misiones urgentes |

En el puerto 8081, con el mismo token (no aparecen en Swagger UI):

| Método | Ruta | Descripción |
|---|---|---|
| `GET` | `/api/v1/reactive/tasks` | Misiones con R2DBC; filtro opcional `?status=` |
| `GET` | `/api/v1/reactive/tasks/{id}` | Consultar una misión |
| `GET` | `/api/v1/reactive/summary` | Misiones por estado y mascota |
| `GET` | `/api/v1/reactive/events` | Eventos en vivo (SSE) |

Los errores usan un formato uniforme con los códigos `400`, `401`, `404`, `405`, `409`, `422` y `429`. Una misión completada no se puede editar, y una inactiva no se puede completar.

## Pruebas

```powershell
# Backend: pruebas unitarias y de integración
.\mvnw.cmd --batch-mode --no-transfer-progress test

# Pruebas específicas del procesamiento asíncrono
.\mvnw.cmd test "-Dtest=TaskServiceTest,HabitServiceTest,PetServiceTest,AuditInterceptorTest,TaskFlowIntegrationTest,AsyncProcessingIntegrationTest"

# Frontend: verificación de tipos y build
npm.cmd --prefix frontend run build

# Contrato de la API con Newman
npm.cmd --prefix tools ci --no-audit --no-fund
npm.cmd --prefix tools run lab
```

Los resultados de Newman se guardan en `evidence/newman-run.json` y `evidence/lab-summary.json`.
## Procesamiento asíncrono de misiones
El flujo principal de `PATCH /api/v1/tasks/{id}/complete` conserva en la transacción principal: validación y propiedad, cambio a `COMPLETED`, entrega de XP/monedas, actualización/evolución de la mascota y daño/recompensas de jefe (con protección contra duplicados y `@Version` en tareas).

Tras el commit se procesan en segundo plano (`@TransactionalEventListener(AFTER_COMMIT)` + `@Async("taskgotchiExecutor")`): bitácora informativa `PetEvent`, auditoría de negocio confirmada y notificaciones internas (evolución/jefe derrotado). Los eventos son inmutables, incluyen `eventId`, `userId`, `taskId` (cuando aplica), recompensas, datos de notificación y `requestId`, y solo transportan identificadores/datos simples.

```mermaid
sequenceDiagram
    autonumber
    participant C as Cliente
    participant T as TaskServiceImpl (tx principal)
    participant DB as PostgreSQL/H2
    participant P as ApplicationEventPublisher
    participant L as DomainEventAsyncListener (tg-async-*)
    participant S as SecondaryEffectProcessor (nueva tx)

    C->>T: PATCH /api/v1/tasks/{id}/complete
    T->>DB: Validar, completar tarea, XP/monedas, evolución, jefe
    T->>P: Publicar evento inmutable (eventId, requestId, userId...)
    T-->>C: 200 TaskResponse (resultado confirmado)
    P-->>L: AFTER_COMMIT
    L->>S: Ejecutar efectos con idempotencia (eventId + tipo)
    S->>DB: PetEvent / auditoría / notificación (tx independiente)
    Note over S,DB: 3 intentos totales, backoff 200ms exponencial; fallos transitorios se registran y pueden reprocesarse
```

Configuración del ejecutor `taskgotchiExecutor`: `corePoolSize=2`, `maxPoolSize=4`, `queueCapacity=100`, prefijo `tg-async-`, `CallerRunsPolicy`, apagado ordenado con espera de hasta 20 s. Se propaga y restaura `MDC`/`SecurityContext` por tarea y se limpia al finalizar.

**Idempotencia y fallos:** cada efecto se registra en `async_processed_effects` con restricción única (`event_id`, `effect_type`) y se procesa de forma atómica. Hasta 3 intentos totales para errores transitorios (200 ms inicial, exponencial); sin reintentos para errores de validación/negocio. Los fallos se registran con `eventId`, `requestId` y `userId`, se persisten y un reprocesador programado los reintenta dentro del límite. Un fallo secundario no revierte recompensas ya confirmadas.

**Limitaciones:** `CallerRunsPolicy` puede ejecutar trabajo secundario en el hilo llamador cuando se satura la cola, aumentando la latencia de la respuesta. Los eventos publicados en memoria no sobreviven a una caída abrupta del proceso antes de persistir/procesar sus efectos; este mecanismo no sustituye un outbox transaccional (el estado de efectos procesados/fallidos sí se persiste para idempotencia y reproceso dentro del sistema).

## Validación de la integración de upstream — 17 de diciembre de 2026

Registro histórico del merge `749a53e`. La integración posterior del frontend con
SSE se documenta en [`docs/FRONTEND_EN_VIVO.md`](docs/FRONTEND_EN_VIVO.md).

Base local `8ea48ee` integrada con `upstream/main` (`92540b4`). Se conserva el
procesamiento post-commit, la idempotencia, los reintentos y la propagación de
contexto originales, junto con la API reactiva, el dashboard asíncrono y los mundos.
El dashboard usa `taskgotchiExecutor`; el aspecto de rendimiento conserva hilo,
resultado y error, y mide la terminación real de `CompletableFuture` y `Mono`.

Validaciones ejecutadas en Windows con JDK 21:

- ` .\mvnw.cmd --no-transfer-progress clean test`: **92 pruebas, 0 fallos, 0 errores,
  0 omitidas; BUILD SUCCESS**. Incluye las cinco pruebas de integración reactiva y
  cuatro regresiones nuevas del aspecto. La prueba de seguridad espera la auditoría
  post-commit de su propio `requestId`; la prueba de cocina usa fechas dentro del
  intervalo de desgaste, conservando sus resultados esperados.
- `npm.cmd --prefix frontend run build`: TypeScript y compilación Vite correctos.
- Aplicación en perfil H2: nueve comprobaciones HTTP de MVC, proxy Vite, R2DBC,
  JWT, aislamiento, SSE, WebClient y overview. En el navegador se verificaron el
  inicio de sesión, el mundo pixel art, la finalización de una misión, el aumento
  de XP/monedas y el cierre de sesión. La lectura R2DBC confirmó el cambio hecho
  desde React. Los servidores temporales se detuvieron al terminar.

Los 19 YAML sin seguimiento de `postman/collections/` y `postman/environments/`
son una exportación del laboratorio anterior sin autenticación JWT. Se conservan
localmente y no se incorporan al merge; la colección JSON versionada ya incluye
autenticación. Esta validación no ejecutó Newman, PostgreSQL/Docker ni el despliegue
remoto, y no añadió consumo de SSE a React ni publicó cambios en GitHub.
Los registros de ejecución permanecen en `.local/integration-*` (ignorados por Git).

## Bitácora breve de cambios y validaciones previas a la integración
- **Implementación:** `AsyncConfig` (executor + propagación/restauración de MDC/SecurityContext), eventos de dominio inmutables, listener `AFTER_COMMIT` + `@Async`, coordinador con idempotencia/reintentos/fallos persistidos, procesador secundario con transacciones nuevas, publicación desde `TaskServiceImpl.completeTask` y `HabitServiceImpl.checkHabit`, auditoría de negocio confirmada movida a procesamiento post-commit, adaptación de observabilidad (tiempos principal/secundario, hilo, resultado/errores).
- **Validaciones ejecutadas (entorno local, Windows, perfil H2 en pruebas):** `TaskServiceTest,HabitServiceTest,PetServiceTest,AuditInterceptorTest` (11 pruebas, OK), `AsyncProcessingIntegrationTest` (4 pruebas, OK: recompensas confirmadas + efectos post-commit en otro hilo, rollback sin efectos secundarios, fallo secundario sin pérdida de recompensas y registro de fallo, reintento idempotente con `requestId/userId` preservados), `TaskFlowIntegrationTest` (1 prueba, OK, contrato y no duplicación de recompensas).
- **No ejecutado en este entorno por alcance/tiempo:** suite completa `mvnw test` sin filtro, `frontend build`, Newman/lab (`npm.cmd --prefix tools run lab`). No se afirma que hayan pasado. Pasos para demostración: completar una misión (`PATCH /api/v1/tasks/{id}/complete`) y observar respuesta inmediata con recompensas; revisar logs `Procesamiento secundario`/`BUSINESS`/`NOTIFICATION` y tabla `async_processed_effects` para evidenciar post-commit, hilo `tg-async-*`, `requestId` y estado de efectos.

Consulta de persistencia:
```powershell
docker exec taskgotchi-postgres psql -U taskgotchi -d taskgotchidb -c "SELECT id, code, title FROM tasks ORDER BY id;"
```
La configuración ddl-auto=update se limita al laboratorio. Para producción se
recomiendan migraciones versionadas con Flyway/Liquibase y ddl-auto=validate.

<p align="center">
  <img src="docs/images/Taskgotchi-pruebas.png" alt="Pruebas" width="45%" />
  <img src="docs/images/Taskgotchi-postgresql.png" alt="Persistencia en PostgreSQL" width="45%" />
</p>

## CI/CD

El workflow de GitHub Actions se ejecuta en cada push y pull request a `main`:

1. **Backend:** `./mvnw verify` con JDK 21 y empaquetado del JAR.
2. **Frontend:** `npm ci` y `npm run build`.
3. **Contrato de API:** levanta el backend con el perfil `h2` y ejecuta la colección de Postman con Newman.
4. **Release:** al publicar un tag `v*`, crea un GitHub Release con el JAR del backend y el build del frontend.

## Notas

- `ddl-auto=update` se usa solo en el laboratorio. Para producción se recomienda Flyway o Liquibase con `ddl-auto=validate`.
- El multijugador y la IA externa no forman parte de esta versión.
- Más detalles de la entrega en [`docs/ENTREGA.md`](docs/ENTREGA.md).

## Autores

<table align="center">
  <tr>
    <td align="center">
      <a href="https://github.com/Sahid-B">
        <img src="https://github.com/Sahid-B.png" width="110" style="border-radius:50%;" alt="Sahid Bosquez" /><br/>
        <sub><b>Sahid Bosquez</b></sub>
      </a><br/>
      <sub>@Sahid-B</sub>
    </td>
    <td align="center">
      <a href="https://github.com/EMLarco">
        <img src="https://github.com/EMLarco.png" width="110" style="border-radius:50%;" alt="Esteban Larco" /><br/>
        <sub><b>Esteban Larco</b></sub>
      </a><br/>
      <sub>@EMLarco</sub>
    </td>
    <td align="center">
      <a href="https://github.com/Joel3012">
        <img src="https://github.com/Joel3012.png" width="110" style="border-radius:50%;" alt="Jhonny Romero" /><br/>
        <sub><b>Jhonny Romero</b></sub>
      </a><br/>
      <sub>@Joel3012</sub>
    </td>
  </tr>
</table>

<p align="center">
  Ingeniería en Tecnologías de la Información — Universidad de las Fuerzas Armadas ESPE
</p>
