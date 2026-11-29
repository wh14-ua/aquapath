# IT-20 · Obras importables y GeoJSON (C3-03, C3-08)

| Estado | Depende de |
|---|---|
| Hecha | IT-19 |

## Diseño

**Procedencia (C3-03):** cada medición guarda quién midió. La obra indica si sus datos son de demostración (`datosFicticios`); en ese caso cada paso dice «Medidas ficticias de demostración». Si no, «Medido por … el …».

**Importar (C3-03, C3-08):** `POST /api/gestion/obra/importar` con un `FeatureCollection` GeoJSON (WGS84): `Point` para los puntos, `LineString` para los tramos con `desde` y `hasta`, y las propiedades de la obra. Crea una obra nueva con **todos los tramos pendientes y sin medir**: nada importado se recomienda hasta medirlo y validarlo. Si faltan instrucciones, se generan genéricas; si faltan caras de panel, una por punto y vecino. Sustituye la obra actual (el prototipo lleva una obra a la vez; varias obras quedan para el piloto).

**Exportar (C3-08):** `GET /api/obra.geojson` (público) con el estado de cada paso y sus atributos de accesibilidad publicados; `GET /api/gestion/obra/exportar` (gestión) para reimportar.

**Plano (C3-08):** si los puntos tienen coordenadas, el plano se dibuja proyectando la geometría; si no, se usa el esquema dibujado de Reyes Católicos; si tampoco coincide, no se dibuja.

**Ejemplo:** `docs/ejemplos/obra-ejemplo.geojson`, una segunda obra **ficticia**, y el procedimiento en [despliegue](../despliegue.md). La demo de Reyes Católicos sigue sin coordenadas: no hay coordenadas medidas y no se inventan.

## Terminada cuando

- [x] Importar el ejemplo crea una obra sin recomendar ningún paso; medir y validar uno lo publica; exportar y reimportar conserva la red.
- [x] Tres ejecuciones completas en verde; builds correctos.

## Registro

| Tarea | Resultado | Desviaciones |
|---|---|---|
| Procedencia | `medidoPor` (obligatorio en el formulario, no se publica), `datosFicticios` y `procedencia` en la publicación; «Medidas ficticias de demostración» en cada paso | La prueba heredada de la coma decimal rellena «Quién mide» |
| GeoJSON | `src/nucleo/geojson.ts`: importar (todo pendiente, caras automáticas, distancia por haversine) y exportar desde la publicación; `POST /api/gestion/obra/importar` (2 MB) y `GET /api/obra.geojson` | No se hizo `/api/gestion/obra/exportar`: el export público ya sirve para reimportar y no lleva datos internos |
| Plano | `geometria()` proyecta las coordenadas; si no hay, esquema; si no coincide, nada | - |
| Ejemplo | `docs/ejemplos/obra-ejemplo.geojson` (obra ficticia) y procedimiento en despliegue | - |
| Pruebas | 4 de servidor, 1 de pantalla | - |
