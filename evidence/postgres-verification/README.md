# Verificación real con PostgreSQL — 17 de diciembre de 2026

Base de la mejora: [Sahid-B/Taskgotchioriginal, a7a17e0](https://github.com/Sahid-B/Taskgotchioriginal/commit/a7a17e088610d785336bf9190eae238aa8bfef28). Esta carpeta acompaña al commit posterior de correcciones y verificación PostgreSQL. El [resumen de entrega](../../docs/RESUMEN_VERIFICACION_POSTGRESQL.md) distingue estas comprobaciones de las pruebas H2 anteriores.

## Resultados ejecutados

- PostgreSQL 16.15 en un contenedor y volumen nuevos, puerto exclusivo 127.0.0.1:55432. No se reutilizaron bases anteriores.
- 22 comprobaciones API aprobadas: registro, login, tareas, hábitos, jefes, cocina, mascota, premios exactos, dashboard, aislamiento MVC/R2DBC y resumen reactivo. Véase `api-postgres.json`.
- Reinicio real de la aplicación: login conservado, datos de negocio idénticos y lectura R2DBC correcta. Véanse `persistencia-antes.json`, `persistencia-despues.json` y `persistencia-resultado.json`.
- 2 pruebas E2E aprobadas en Microsoft Edge con PostgreSQL: pestañas, premios, aislamiento, reconexión, lecturas de dashboard y cierre de SSE. Véanse `sincronizacion.json`, `reconexion.json` y `edge-postgres.log`.
- 1 prueba de vencimiento natural aprobada en Edge, con otra base y JWT de 60 segundos: cierre de sesión al llegar a exp; después del margen de 60 segundos del validador, MVC y API reactiva respondieron 401. No se adelantó ningún reloj. Véanse `jwt-natural.json` y `jwt-natural.log`.
- 10 pruebas de frontend aprobadas, incluida regresión del cierre del proxy antes/después de cabeceras; compilación TypeScript/Vite correcta. El empaquetado Maven se realizó con pruebas omitidas. No se repitió la suite H2 anterior.
- Los 19 archivos Postman permanecen idénticos al respaldo; se conservaron los estados de 35 contenedores anteriores y todos los volúmenes anteriores. Véase `aislamiento-entorno.json`.

## Capturas auténticas

| Archivo | Evidencia |
|---|---|
| 01-dashboard-sincronizado.png | La pestaña observadora refleja tarea completada y productividad. |
| 02-cocina-sincronizada.png | La mascota y la despensa reflejan la operación realizada desde otra pestaña. |
| 03-reconexion.png | Estado observado durante la recuperación de la conexión; el resultado y las esperas se registran en reconexion.json. |
| 04-jwt-natural-vigente.png | Sesión de prueba breve antes del vencimiento natural. |
| 05-jwt-natural-caducado.png | Retorno a la pantalla de acceso tras el vencimiento real. |

Capturas tomadas mediante Playwright con el canal msedge; no son imágenes recreadas. Las capturas y pruebas H2 históricas permanecen separadas en evidence/frontend-sse.

## Correcciones verificadas y límites

La primera prueba PostgreSQL detectó que cancelar una solicitud SSE antes de recibir cabeceras podía dejar conexiones del proxy abiertas en el backend. Se corrigió `frontend/proxyLifecycle.ts`, integrado desde `vite.config.ts`, y se añadió una regresión con un servidor HTTP real. La repetición final aprobó ambos escenarios Edge. Otros intentos intermedios fallaron por caché compartida del banco de pruebas y por iniciar Vite sin sobrescribir la URL remota del archivo .env; se aislaron las cachés y se repitió con las URLs locales en variables del proceso, sin modificar .env.

El Dockerfile dejó de incluir la clave JWT fija y ahora selecciona un perfil production que requiere PostgreSQL y secretos mediante variables de entorno. El perfil está incluido en el JAR. No se construyó ni desplegó una imagen Docker nueva; Docker se utilizó para la base PostgreSQL. No se han configurado secretos privados en proveedores ni verificado REST/SSE públicos por HTTPS.

Por indicación del usuario, el despliegue queda fuera del trabajo. No se crearon recursos de pago. El contenedor de prueba quedó detenido y su volumen se conserva para recuperar los datos. Las credenciales y los auxiliares privados permanecen en .local, excluidos de Git. Los registros publicados no contienen JWT ni credenciales privadas.
