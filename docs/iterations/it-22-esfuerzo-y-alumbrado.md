# IT-22 · Esfuerzo, descansos y alumbrado (C3-11)

| Estado | Depende de |
|---|---|
| Hecha | IT-21 |

Primera de tres iteraciones (IT-22 a IT-24) sobre la prioridad media de [correcciones3](../correcciones3.md).

## Qué se puede hacer en software y qué no

| Hallazgo | En software | Fuera del software |
|---|---|---|
| C3-11 | Distancia añadida, tiempo a paso lento, alumbrado y descansos medidos, preferencias y avisos | Medir de verdad el alumbrado y los bancos en la calle |
| C3-10 ([IT-23](it-23-lse-y-textos.md)) | Hueco para vídeos en LSE con subtítulos y controles; limpiar símbolos decorativos para línea braille | **Grabar los vídeos** con intérpretes y personas sordas; probar con línea braille |
| C3-06 ([IT-23](it-23-lse-y-textos.md)) | Rotular la lectura fácil como borrador; extraer todos los textos para revisarlos | Las pruebas de comprensión; los pictogramas (licencia y validación) |
| C3-12 ([IT-24](it-24-indicadores.md)) | Indicadores calculados del estado de la obra en gestión; protocolo de co-diseño con calendario y ética | Los acuerdos con las entidades |

## Diseño de IT-22

- **Distancia añadida:** se compara el recorrido con el **camino más corto de la red sin tener en cuenta cortes ni preferencias**. No es «la acera habitual» (no está en el modelo: la ocupa la obra); se rotula así: «+60 m respecto al camino más corto sin cortes».
- **Tiempo a paso lento:** 40 m por minuto, redondeado hacia arriba.
- **Datos nuevos del tramo:** `alumbrado` (alumbrado público suficiente de noche) y `descanso` (banco o zona para parar). Sin medir = `null`. No entran en R-00: son información para quien la pide, no condición para validar.
- **Preferencias:** «Evitar pasos sin alumbrado» (lo desconocido excluye) y «Necesito parar cada 100 m» (no excluye: el motor busca por tramos y el descanso depende del recorrido entero; **avisa** si hay más de 100 m seguidos sin sitio para parar).
- **Noche:** entre las 20:00 y las 8:00, si un paso del recorrido no tiene alumbrado o no se sabe, aviso destacado.
- La propuesta cita la luz de obra en las condiciones municipales (R-20, ya programada); C3-11 atribuía el alumbrado al art. 30 de la Orden, que trata de pasamanos.

## Terminada cuando

- [x] Pruebas de distancia añadida, tiempo, alumbrado, descansos y aviso nocturno.
- [x] Tres ejecuciones completas en verde al final de IT-24; builds correctos.

## Registro

| Tarea | Resultado | Desviaciones |
|---|---|---|
| Modelo | `alumbrado` y `descanso` por tramo (fuera de R-00), en medición, publicación, GeoJSON y acta; semilla con bancos en T-04 y T-05 (ficticio) | - |
| Rutas | `esfuerzo()`: minutos a 40 m/min, metros de más respecto al camino más corto sin cortes, tramo más largo sin parar, pasos sin alumbrado de 20:00 a 8:00; `evitarSinAlumbrado` excluye | «Parar cada…» solo avisa (DF-137) |
| Pantallas | Campos al medir; preferencias; minutos y metros de más bajo el título del recorrido; avisos de descanso y de noche | El título con los metros no cambia: lo usan pruebas heredadas |
| Pruebas | 4 de dominio, 1 de pantalla | Tres ejecuciones al final de IT-24 |
