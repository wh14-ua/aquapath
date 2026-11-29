# IT-07 · Sensor físico de anchura

| Estado | Depende de |
|---|---|
| Hecha | IT-02 |

## Objetivo

Un ESP32 con VL53L1X, con clave propia, envía lecturas; si el paso se estrecha o la lectura deja de ser fiable durante 10 s, el tramo pasa a «sin comprobar». Nunca lo valida.

## Origen

- Protocolo, claves, calibración y firmware: AquaPathAlex (`server/sensors.mjs`, `firmware/`).
- Umbral y estados: AquaPath (`evaluarAnchura`, `registrarEvento`, latido). DF-30 a DF-35.

## Diseño

- `AQUAPATH_SENSORES='{"anchura-1":{"clave":"…12+ caracteres…","tramo":"T-04"}}'`.
- `POST /api/sensores/:id/lectura`, cabecera `x-sensor-clave`, cuerpo `{ "cm": number | null }`. 202 aceptado; 403 clave; 400 lectura imposible; 429 más de una cada 350 ms.
- Núcleo: `lecturaAnchura(tramo, cm)` → latido del sensor del tramo y, si está armado con referencia, `evaluarAnchura` sobre las lecturas de los últimos 15 s → evento `estrechamiento` o `anchura_no_fiable`.
- `GET /api/gestion/sensores-anchura` (lista con última lectura) y `POST /api/gestion/sensores-anchura/:id/armar` | `desarmar`.
- `Sensor.referenciaCm?: number` en el estado.
- Gestión: sección «Sensores de anchura» si hay alguno declarado.

## Tareas

| Orden | Tarea | Archivos | Prueba |
|---|---|---|---|
| 1 | Registro de sensores y claves | `servidor/sensores.ts` | `servidor.test.ts` |
| 2 | Lecturas, calibración y detección | núcleo | `nucleo.test.ts` |
| 3 | Rutas HTTP | `app.ts` | `servidor.test.ts` |
| 4 | Sección en gestión | `Gestion.tsx` | `web.test.tsx` |
| 5 | Firmware adaptado | `firmware/` | Revisión |

## Terminada cuando

- [x] Pruebas en verde y build sin errores.
- [x] Un estrechamiento sostenido retira el tramo y volver a la anchura normal no lo reabre.

## Registro

| Tarea | Resultado | Desviaciones |
|---|---|---|
| 1 | `servidor/sensores.ts`: huella SHA-256 de cada clave y comparación en tiempo constante; declaración mal hecha → `ErrorDeConfiguracion` y el servidor no arranca | - |
| 2 | Núcleo: `lecturaAnchura`, `armarAnchura`, `desarmarAnchura`, lista en `/api/gestion/estado` (`anchura`) | Decisión nueva DF-52: al disparar, el sensor queda **en mantenimiento** (como AquaPathAlex), así no repite avisos y bloquea validar hasta rearmarlo tras inspeccionar. No hace falta `GET` propio: la lista viaja con el estado de gestión |
| 3 | `POST /api/sensores/:id/lectura` fuera de la tabla común (solo existe con servidor), cuerpo de 1 KB, 429 si llega antes de 350 ms | Las lecturas rechazadas no cuentan para el ritmo |
| 4 | Gestión: «Sensores de anchura» si hay alguno declarado; `describirSensor` indica físico y referencia | La sección con sensores declarados no tiene prueba de pantalla: el servidor de las pruebas de pantalla no declara ninguno |
| 5 | Firmware copiado con ruta, cabecera, puerto e identificador nuevos; README con aviso de adaptación | Compilación y prueba con el aparato pendientes |
| Pruebas | `pruebas/sensor-anchura.test.ts` (5) y 1 de pantalla: 148/148 | - |
