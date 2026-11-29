# IT-03 · Datos del paso

| Estado | Depende de |
|---|---|
| Hecha | IT-02 |

## Objetivo

Quien necesita altura libre o poca pendiente transversal recibe una ruta que lo respeta, y el personal mide también el firme.

## Origen

- Datos y preferencias: AquaPathAlex (`height`, `crossSlope`, `surface`, `minHeight`, `maxCrossSlope`).
- Numeración y reglas: especificación S-07 de AquaPath (R-02, R-04, R-07). DF-15 a DF-18.

## Tareas

| Orden | Tarea | Archivos | Prueba |
|---|---|---|---|
| 1 | Tipos: `pendienteTransversalPct`, `firme` en `Medidas`; `alturaLibreCm`, `pendienteTransversalPct`, `firme` en `TramoPublico` | `tipos.ts` | Tipos |
| 2 | R-00 exige los datos nuevos; R-04 justifica más del 2 %; R-07 bloquea firme no estable | `reglas.ts` | `dominio.test.ts` |
| 3 | Publicación solo de lo validado | `publicacion.ts` | `dominio.test.ts` |
| 4 | Aptitud: `alturaMinCm`, `pendienteTransversalMaxPct`; lo desconocido excluye | `rutas.ts` | `dominio.test.ts` |
| 5 | Semilla con los datos nuevos (1 % y estable) | `semilla.ts` | Las rutas de la demo no cambian |
| 6 | Servidor: leer y validar los datos nuevos al medir | `servidor/app.ts` o núcleo | `servidor.test.ts` |
| 7 | Gestión: campos en «medir»; Punto: preferencias nuevas | `Gestion.tsx`, `Punto.tsx` | `web.test.tsx` |

## Terminada cuando

- [x] Pruebas nuevas y anteriores en verde, build sin errores.
- [x] Guion de la demo (80, 110 y 140 cm) con los mismos resultados.

## Registro

| Tarea | Resultado | Desviaciones |
|---|---|---|
| 1-5 | `Firme` y `NOMBRE_FIRME` en `tipos.ts`; R-00, R-04 y R-07 en `reglas.ts`; publicación y aptitud; semilla con 1 % y firme estable | - |
| 6 | `leerMedidas` lee `pendienteTransversalPct` (0 a 100) y `firme` (lista cerrada) | En `src/nucleo/entrada.ts`, no en el servidor, tras IT-02 |
| 7 | Gestión: «Pendiente transversal (%)» y «Firme». Punto: «Altura libre que necesito» y «Pendiente transversal máxima» | La prueba de pantalla «mide, justifica y valida» rellena los dos campos nuevos: sin ellos R-00 bloquea, que es lo esperado |
| Migración | `normalizar()` pone `null` en los estados guardados antes de esta iteración | - |
| Pruebas | 6 nuevas, 130/130 en verde. Rutas de 80, 110 y 140 cm sin cambios | Las preferencias nuevas se prueban en el dominio, no en pantalla |
