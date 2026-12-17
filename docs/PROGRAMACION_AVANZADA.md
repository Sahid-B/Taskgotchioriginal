# Programación avanzada: qué hay y dónde está

Rutas relativas a `src/main/java/ec/edu/espe/pa/taskgotchi/`. **Ya estaba** = existía antes; **Nuevo** = agregado en esta ampliación.

## Cómo encaja

La API principal sigue en Spring MVC + JPA (Tomcat, puerto 8080). JPA es bloqueante, así que pasarla a WebFlux habría obligado a reescribir todos los servicios sin ganar nada. La parte reactiva es un segundo servidor (Netty, puerto 8081) dentro de la misma aplicación, con la misma base de datos y los mismos tokens JWT.

| Ruta nueva | Puerto | Qué hace |
|---|---|---|
| `GET /api/v1/dashboard/overview` | 8080 | Panel completo, calculado en paralelo con `CompletableFuture` |
| `GET /api/v1/dashboard/productivity` | 8080 | Estadísticas con la Streams API |
| `GET /api/v1/reactive/tasks` (`?status=PENDING`) | 8081 | Misiones leídas con R2DBC (`Flux`) |
| `GET /api/v1/reactive/tasks/{id}` | 8081 | Una misión (`Mono`) |
| `GET /api/v1/reactive/summary` | 8081 | Une una consulta R2DBC y una llamada con `WebClient` |
| `GET /api/v1/reactive/events` | 8081 | Eventos del juego en vivo (SSE) |

## 1. Programación no bloqueante

| Tema | Estado | Dónde |
|---|---|---|
| Spring WebFlux | Nuevo | `reactive/ReactiveRoutes`, `reactive/ReactiveHandler` |
| Event loop | Nuevo | `reactive/ReactiveServer`. En el log, `ReactiveFilters` muestra el hilo `reactor-http-nio-N` |
| Operaciones asíncronas | Nuevo | `service/impl/DashboardOverviewServiceImpl` |
| `CompletableFuture` | Nuevo | `DashboardOverviewServiceImpl.getOverview()` |
| `thenApply()` | Nuevo | El mismo método: transforma la respuesta del asistente en texto y arma el resultado final |
| `thenCompose()` | Nuevo | El mismo método: el mensaje de la mascota espera a que el resumen actualice su estado |

`config/SecurityConfig` permite ahora el despacho `ASYNC`. Sin eso, Spring Security responde 401 al retomar una petición asíncrona ya autenticada.

## 2. Programación funcional

| Tema | Estado | Dónde |
|---|---|---|
| Expresiones lambda | Ya estaba | Por ejemplo `TaskServiceImpl.getTasks()`, `SecurityConfig` |
| `Predicate` | Nuevo | `functional/TaskRules` |
| `Function` | Nuevo | `functional/RewardRules`, `functional/TaskRules` |
| `Consumer` | Nuevo | `reactive/LiveEventSubscriber` |
| `Supplier` | Ya estaba / Nuevo | `orElseThrow(() -> ...)` en los servicios / `ProductivityServiceImpl.clock` |
| Funciones puras | Nuevo | `functional/RewardRules`, `functional/ProductivityAnalyzer` |
| Inmutabilidad | Ya estaba / Nuevo | Records de `dto/` / `Reward`, `TaskSnapshot`, `LiveEvent` |
| Composición de funciones | Nuevo | `RewardRules.HABIT_XP` (`andThen`), `TaskRules.needsAttention()` (`and`, `or`, `negate`) |

`TaskServiceImpl` y `HabitServiceImpl` usan ahora `RewardRules`. Los valores de las recompensas no cambiaron; antes estaban repetidos en dos métodos.

## 3. Streams API

| Tema | Estado | Dónde |
|---|---|---|
| `filter()` | Ya estaba | `KitchenServiceImpl` |
| `map()` | Ya estaba | `HabitServiceImpl`, `CategoryServiceImpl`, `BossServiceImpl` |
| `flatMap()` | Nuevo | `ProductivityAnalyzer.keywords()` |
| `reduce()` | Nuevo | `ProductivityAnalyzer.analyze()`: XP total |
| `collect()` y `Collectors` | Nuevo | `ProductivityAnalyzer`: `groupingBy`, `counting` |
| `parallelStream()` | Nuevo | `ProductivityAnalyzer.urgent()` |

`parallelStream()` trabaja sobre `TaskSnapshot` (inmutable) y no sobre entidades JPA, que no son seguras entre hilos. Con pocas misiones no es más rápido que un stream normal.

## 4. Programación reactiva

| Tema | Estado | Dónde |
|---|---|---|
| Project Reactor | Nuevo | Paquete `reactive/` |
| `Mono` y `Flux` | Nuevo | `reactive/ReactiveTaskRepository`, `service/impl/ReactiveTaskServiceImpl` |
| `Publisher` | Nuevo | `LiveEventBus.events()` |
| `Subscriber` | Nuevo | `LiveEventSubscriber`, que usa `LiveEventLogger` |
| Operadores | Nuevo | `zip`, `flatMap`, `filter`, `switchIfEmpty`, `timeout`, `onErrorResume`, `merge`, `limitRate` |
| Backpressure | Nuevo | `LiveEventBus` (búfer de 64 que descarta lo más antiguo), `LiveEventSubscriber` (`request(n)`), `limitRate(50)` |
| Publicador-suscriptor | Nuevo | `aspect/LiveEventAspect` publica; los clientes SSE y `LiveEventLogger` se suscriben |

## 5. APIs reactivas

| Tema | Estado | Dónde |
|---|---|---|
| Spring WebFlux | Nuevo | `reactive/ReactiveRoutes` |
| Netty | Nuevo | `reactive/ReactiveServer` |
| `WebClient` | Nuevo | `reactive/PetApiClient` |
| R2DBC | Nuevo | `reactive/R2dbcConfig`, `reactive/ReactiveTaskRepository` |
| SSE | Nuevo | `ReactiveHandler.events()` |

R2DBC solo lee. Las escrituras siguen en JPA, donde están las reglas de negocio.

## 6. Programación orientada a aspectos (AOP)

Ya estaba completa; solo se amplió.

| Tema | Estado | Dónde |
|---|---|---|
| Logging | Ya estaba | `aspect/BusinessAuditAspect`, `aspect/PerformanceAspect` |
| Tiempo de ejecución | Ya estaba, ampliado | `PerformanceAspect` (`@Around`): ahora también mide `CompletableFuture` y `Mono` hasta que terminan |
| Manejo de excepciones | Ya estaba | `BusinessAuditAspect.afterFailure()` (`@AfterThrowing`) y `PerformanceAspect`. La respuesta HTTP la da `GlobalExceptionHandler` |
| Registro de operaciones | Ya estaba | `@Auditable` + `BusinessAuditAspect` |
| Eventos en vivo | Nuevo | `aspect/LiveEventAspect`: publica cada método `@Auditable` después del commit |

## Cómo probarlo

1. Arranca el backend con `.\scripts\start-backend.ps1 -Demo`.
2. En otra PowerShell, crea una cuenta y guarda el token:

   ```powershell
   $cuenta = @{ username='prueba1'; email='prueba1@espe.edu.ec'; password='Sintetica_2026' } | ConvertTo-Json
   $token = (Invoke-RestMethod http://localhost:8080/api/v1/auth/register -Method Post -ContentType application/json -Body $cuenta).token
   ```

3. Abre el canal de eventos. Se queda esperando:

   ```powershell
   curl.exe -N -H "Authorization: Bearer $token" http://localhost:8081/api/v1/reactive/events
   ```

4. Entra a la web con esa misma cuenta y crea o completa una misión: el evento aparece al instante en la consola.

Pruebas automáticas nuevas: `ReactiveApiIntegrationTest`, `LiveEventBusTest`, `ProductivityAnalyzerTest`, `RewardRulesTest` y `PerformanceAspectTest`.
