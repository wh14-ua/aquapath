# IT-02 · Núcleo y persistencia

| Estado | Depende de |
|---|---|
| Hecha | IT-01 |

## Objetivo

Reiniciar el servidor no reabre ni olvida nada, y las operaciones de la obra se pueden ejecutar sin HTTP.

## Origen

- Persistencia atómica en JSON: AquaPathAlex (`server/index.mjs`, `persist()`).
- Operaciones, vigilancia y PIN: AquaPath (`servidor/app.ts`).

## Diseño

```
src/nucleo/obra.ts      crearObra({ estado?, plazoMin, latidoS, ahora, aleatorio, alCambiar })
                         → reportar, accionTramo, avisoUrgente, resolver, sensor, vigilar,
                           publicacion, estadoGestion, aviso, reiniciar
src/nucleo/errores.ts   ErrorDeOperacion(codigo, mensaje)
src/nucleo/validar.ts   esEstadoValido(estado): comprobación de forma al cargar
servidor/almacen.ts     leerEstado(ruta) y guardarEstado(ruta, estado), atómico
servidor/app.ts         solo HTTP: rutas, PIN, límites, cuerpo, archivos, SSE
```

El núcleo no importa nada de Node (`node:crypto` se sustituye por `crypto.getRandomValues`) para poder usarlo en el navegador (IT-09). Tras cada cambio, `alCambiar(estado)` lo guarda.

## Tareas

| Orden | Tarea | Archivos | Prueba |
|---|---|---|---|
| 1 | Mover las operaciones al núcleo sin cambiar su comportamiento | `src/nucleo/obra.ts`, `servidor/app.ts` | Las 111 siguen en verde |
| 2 | Almacén atómico, lectura validada (DF-12, DF-13) | `servidor/almacen.ts` | `pruebas/almacen.test.ts` |
| 3 | `crearAplicacion({ archivo })` carga y guarda | `servidor/app.ts`, `servidor/main.ts` | Reinicio conserva cierre y avisos |
| 4 | Sensores armados pasan a «sin conexión» al cargar (DF-14) | `src/nucleo/obra.ts` | Prueba de servidor |
| 5 | Pruebas del núcleo sin HTTP | `pruebas/nucleo.test.ts` | - |

## Comprobación a mano

| Hacer | Ver |
|---|---|
| `npm start`, cerrar T-04, parar y volver a arrancar | T-04 sigue cerrado |
| Estropear `datos/estado.json` y arrancar | Mensaje claro y el servidor no arranca |

## Terminada cuando

- [x] Pruebas nuevas y anteriores en verde, build sin errores.
- [x] El núcleo no importa módulos `node:`.

## Registro

| Tarea | Resultado | Desviaciones |
|---|---|---|
| 1 | Operaciones movidas a `src/nucleo/obra.ts`; tabla de rutas común en `src/nucleo/api.ts`; `servidor/app.ts` queda como transporte | El PIN y el límite de avisos se comprueban antes de leer el cuerpo, como antes. Validación de entrada movida a `src/nucleo/entrada.ts` |
| 2 | `servidor/almacen.ts`: escritura síncrona con temporal y `rename`; lectura con `esEstadoValido` | Escritura **síncrona** para que el orden de los guardados sea el de los cambios |
| 3 | `AQUAPATH_ESTADO` (por defecto `datos/estado.json`, `memoria` para no guardar). La semilla se guarda al primer arranque | - |
| 4 | Sensores armados → sin conexión al cargar | - |
| 5 | `pruebas/almacen.test.ts` y `pruebas/nucleo.test.ts`: 13 pruebas nuevas, 124/124 en verde | - |
| A mano | Cerrar T-04, reiniciar: sigue cerrado. Archivo roto: «No se puede arrancar…» y salida 1 | - |
