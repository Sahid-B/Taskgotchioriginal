# Evidencias reales de sincronización del frontend

Ejecución local sobre H2 temporal. No se utilizaron bases de datos anteriores.

- `01-dashboard-sincronizado.png`: pestaña observadora después de completar una
  misión desde otra pestaña: 1/1, 100 %, 50 XP, 25 monedas y estado En vivo.
- `02-cocina-sincronizada.png`: despensa y mascota actualizadas desde otra pestaña.
- `03-reconexion.png`: estado Reconectando durante el corte controlado.
- `sincronizacion.json`: mediciones reales de pestañas, escrituras, XP/monedas y aislamiento.
- `reconexion.json`: intervalos medidos, recuperación de un cambio perdido y cierre comprobado en Netty.
- `validacion.json`: resultados extraídos de JUnit, Node y Playwright; hashes de las capturas.

Las imágenes son screenshots completos del navegador, sin edición ni generación
artificial. Las cuentas son sintéticas. No se guardaron JWT, trazas ni HAR.
La caducidad se prueba adelantando solo el reloj del navegador. Los dos 503 son
fallos controlados de la prueba; las escrituras y los estados posteriores se
verifican contra las APIs reales de la aplicación.

Resultados: **92 pruebas backend + 9 del cliente SSE + 4 de navegador aprobadas**;
compilación de TypeScript y Vite correcta. PostgreSQL y despliegue no verificados.
Instrucciones: [Frontend en vivo](../../docs/FRONTEND_EN_VIVO.md).
