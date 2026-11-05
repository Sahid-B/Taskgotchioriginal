# Entrega del Laboratorio 1.2

El proyecto y el laboratorio comparten la entidad Task y la API /api/v1/tasks.

## Verificación técnica

- Java 21 y Spring Boot 4.1.2, Jackson 3 y starter webmvc.
- PostgreSQL 16 en Docker, puerto local 5433, volumen proyecto_taskgotchi-data.
- Capas controller, service, repository, entity, dto, mapper y exception.
- CRUD con DTO, búsqueda derivada, paginación y auditoría automática.
- Código único por usuario, reglas de negocio transaccionales y errores de seis campos.
- Colección Postman reproducible E1-E5, N1-N9, E6 y GET posterior 404.
- Evidencias de SQL, reinicio, pruebas y commits en evidence/.

## Alcance del juego

Mundo 2D con movimiento, salto, compañero e interacción; misiones CRUD con
filtros, dificultad, XP y monedas; hábitos diarios y rachas;
mascota animada con cuidados y evolución; proyectos como jefes finales;
bitácora real y temporizador de enfoque sin recompensas artificiales.

La versión es local de un jugador. DevCurrentUserProvider selecciona el usuario
de desarrollo; no ofrece todavía autenticación JWT ni separación de sesiones
de usuarios. El asistente IA antiguo es un mock y no aparece como IA real en
la interfaz. Estas ampliaciones corresponden al desarrollo posterior del proyecto.

## Antes de subir al aula

1. Revisar nombre, NRC y fecha del informe. El aula muestra NRC 32821 y la guía
   genérica 32808; se empleó el valor del aula para los datos del estudiante.
2. Incluir la URL del repositorio propio que se use para entregar.
3. Importar los dos JSON de postman/ y ejecutar la colección completa con el
   entorno PA-Lab2-local. El orden se controla con Scripts; no usar un orden manual distinto.
4. La colección pasó 33 verificaciones con Newman. Además se recibieron quince
   capturas originales del Runner de escritorio, con 33 comprobaciones visibles
   en PASS, guardadas en evidence/postman-runner/. Se añadieron los nueve JSON
   negativos y cuatro respuestas exitosas en evidence/postman-runner/responses/.
   Falta completar esa evidencia con la vista general de totales del Runner.
5. Para apagar al finalizar, detener las dos terminales con Ctrl+C y ejecutar
   docker stop taskgotchi-postgres. No eliminar el volumen ni la base.

El remoto de origen se conserva como referencia. No se publica ningún cambio
automáticamente en GitHub.

## Evidencias adicionales

Se guardaron 20 capturas originales en `evidence/capturas/`, acompañadas de
`index.html` para revisarlas y `manifest.json` con las fechas, fuentes y
respuestas del flujo de demostración. El anexo PDF está en
`docs/Taskgotchi-evidencias-adicionales.pdf`.

Cubren mundo 2D, móvil, listado y búsqueda, creación, edición, finalización con
recompensas, eliminación, hábitos, jefes, bitácora, progreso, cuidados,
temporizador, OpenAPI, Newman, errores HTTP, SQL y pruebas Java.

El flujo adicional creó una misión sintética, la actualizó, la completó y la
eliminó: 201 con Location, 200, recompensa de 20 XP y 10 monedas, repetición
422, código duplicado 409, eliminación 204 y consulta posterior 404. La misión
temporal fue eliminada; su recompensa permanece en la cuenta de demostración.
No hubo errores JavaScript ni desbordamiento horizontal a 390 px.

Los resúmenes técnicos conservan la fecha de los registros fuente. Las pruebas
Java y Newman mostradas corresponden a sus ejecuciones previas registradas;
la consulta SQL adicional se realizó al tomar estas capturas.

Las quince capturas del Runner aportadas por el estudiante están en
`evidence/postman-runner/`, junto con una galería y un manifest con los códigos
de estado, el número de PASS visibles y las huellas SHA-256. Las dos copias
idénticas de E1 y E6 no se duplicaron. Las trece capturas posteriores muestran
las respuestas de N1 a N9 y de E1, E2, E4 y E5. Los nueve errores tienen el cuerpo
completo; la captura E4 muestra la coincidencia y los metadatos, con el cierre
inferior recortado. El informe principal incorpora 47 figuras y utiliza los JSON
de Postman en el análisis; el anexo PDF conserva las veinte capturas técnicas anteriores y su
estado en el momento de elaboración. El informe principal refleja el estado
actual de la evidencia de Postman.

`tools/capture-extra-evidence.cjs` permite repetir las capturas desde consola.
Requiere la API en 8080, Vite en 5173, Docker, Playwright disponible mediante
NODE_PATH y la ruta a Chromium en QA_BROWSER. Repetirlo crea y completa otra
misión sintética y agrega su recompensa a la cuenta local.
