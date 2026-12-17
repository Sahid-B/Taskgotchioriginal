# Resumen de entrega: correcciones y verificación PostgreSQL

Repositorio de entrega: [Sahid-B/Taskgotchioriginal, main](https://github.com/Sahid-B/Taskgotchioriginal). Esta actualización continúa la integración `749a53e` y la mejora SSE/frontend `a7a17e0`, sin añadir funcionalidades ni desplegar servicios.

## Correcciones incluidas

- `frontend/proxyLifecycle.ts` y `frontend/vite.config.ts`: propagan al backend la cancelación del cliente incluso antes de recibir cabeceras SSE, evitando conexiones huérfanas. Las escrituras siguen mediante REST.
- `frontend/tests/proxyLifecycle.test.mjs`: regresión con servidores HTTP reales; comprueba el cierre antes y después de cabeceras. Usa una caché separada del servidor de desarrollo.
- `frontend/e2e/live.spec.ts`: permite separar las evidencias PostgreSQL de las históricas H2 mediante variables de entorno, sin modificar su lógica de negocio.
- `frontend/e2e/postgres-natural.spec.ts`, `frontend/playwright.postgres.config.ts` y `frontend/playwright.config.ts`: prueba dedicada del vencimiento natural del JWT, separada de la suite habitual.
- `Dockerfile` y `src/main/resources/application-production.yml`: se elimina la clave JWT fija y el perfil H2 del contenedor; el perfil production exige PostgreSQL y variables privadas. No se publican valores de secretos. Esto prepara la configuración, sin desplegarla.

## Resultados reales del 17 de diciembre de 2026

| Comprobación | Resultado |
|---|---|
| PostgreSQL 16.15 aislado en Docker | Base, contenedor y volumen nuevos; bases anteriores conservadas. |
| Autenticación y operaciones principales | 22 comprobaciones API aprobadas, incluidas recompensas, dashboard y aislamiento MVC/R2DBC. |
| Persistencia tras reiniciar la aplicación | 3 comprobaciones aprobadas: login, igualdad de datos antes/después y lectura R2DBC. |
| Edge con PostgreSQL | 2 E2E aprobadas: pestañas, aislamiento, premios exactos, reconexión y cierre SSE. |
| Vencimiento natural | 1 E2E aprobada: JWT de 60 segundos, cierre de sesión al llegar a exp; MVC y API reactiva devuelven 401 después de los 60 segundos de tolerancia del validador. Ningún reloj fue adelantado. |
| Pruebas frontend | 10 aprobadas, incluida la regresión del proxy. |
| Compilación frontend | TypeScript y Vite correctos. |
| Empaquetado backend | Maven correcto con pruebas omitidas; no equivale a ejecutar nuevamente la suite backend. |
| Conservación del entorno | 19 archivos Postman idénticos al respaldo; estados de 35 contenedores anteriores y todos los volúmenes anteriores conservados. |

Estos resultados proceden de ejecuciones anteriores a este commit, cuyos registros se incluyen. Para preparar y publicar el commit se revisaron los archivos y resultados guardados, sin repetir las pruebas ya aprobadas. La prueba histórica H2 con reloj de navegador adelantado se conserva como evidencia distinta del nuevo vencimiento natural.

## Evidencias disponibles

Las cinco capturas auténticas de Edge, resultados JSON y registros de ejecución están en [evidence/postgres-verification](../evidence/postgres-verification/README.md). Su índice explica cada imagen y documenta tanto los fallos intermedios como la repetición final aprobada. No se publican trazas con Authorization, credenciales, archivos privados de .local ni los 19 archivos Postman sin seguimiento.

## Estado y límites

La aplicación se verificó con PostgreSQL independiente en el entorno de comprobación. El contenedor quedó detenido y el volumen se conserva. Las pruebas H2 aprobadas anteriormente no se repitieron.

No se construyó una nueva imagen Docker de la aplicación ni se configuraron proveedores, secretos remotos o HTTPS público para REST/SSE. El despliegue queda fuera del alcance por indicación del usuario. No se crearon recursos de pago. Para usar el perfil production deben proporcionarse `DB_HOST`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`, `JWT_SECRET` y `CORS_ORIGINS`; `DB_PORT` tiene como valor predeterminado 5432. El JWT de 60 segundos pertenece exclusivamente a la sesión de prueba, sin cambiar la duración normal del sistema.
