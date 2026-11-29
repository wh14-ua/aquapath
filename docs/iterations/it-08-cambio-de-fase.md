# IT-08 · Cambio de fase

| Estado | Depende de |
|---|---|
| Hecha | IT-02 |

## Objetivo

Antes de mover vallas, el encargado publica «obra cambiando» con un toque: todos los pasos dejan de recomendarse y los sensores quedan en mantenimiento.

## Origen

AquaPathAlex («Cerrar para cambiar de fase»); especificación S-08 de AquaPath reducida. DF-36 y DF-37.

## Diseño

- Motivo nuevo `cambio_fase`. `Obra.cambioDeFaseDesde: string | null`, publicado.
- `POST /api/gestion/fase/empezar`: tramos no cerrados → `registrarEvento(…, 'cambio_fase')`; sensores → mantenimiento; tarea urgente para el personal.
- `POST /api/gestion/fase/terminar`: quita el aviso general. Los tramos siguen sin comprobar.
- `calcularRuta` devuelve `solo_aviso` mientras `cambioDeFaseDesde` tenga valor.
- Obras y Punto muestran «Obra cambiando de fase desde …».

## Tareas

| Orden | Tarea | Archivos | Prueba |
|---|---|---|---|
| 1 | Dominio y publicación | `tipos.ts`, `rutas.ts`, `publicacion.ts` | `dominio.test.ts` |
| 2 | Operaciones y rutas HTTP | núcleo, `app.ts` | `servidor.test.ts` |
| 3 | Pantallas | `Gestion.tsx`, `Obras.tsx`, `Punto.tsx` | `web.test.tsx` |

## Terminada cuando

- [x] Pruebas en verde y build sin errores.
- [x] Terminar el cambio de fase no deja ningún tramo validado.

## Registro

| Tarea | Resultado | Desviaciones |
|---|---|---|
| 1 | Motivo `cambio_fase`, `Obra.cambioDeFaseDesde` (publicado con la obra) y `solo_aviso` en `calcularRuta` | - |
| 2 | `empezarFase` y `terminarFase` en el núcleo; `POST /api/gestion/fase/empezar` y `/terminar`, 409 si no procede | Los tramos cerrados no cambian: siguen cerrados con sus comprobaciones |
| 3 | Gestión: «Cambio de fase» con confirmación; Obras y Punto: aviso «Obra cambiando de fase» | - |
| Pruebas | 1 de dominio, 1 de servidor, 1 de pantalla: 151/151 | - |
