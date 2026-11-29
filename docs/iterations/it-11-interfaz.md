# IT-11 · Interfaz a ancho completo y sin PIN

| Estado | Depende de |
|---|---|
| Hecha | IT-10 |

## Objetivo

Tras revisar la fusión, se pide que la web se parezca a AquaPathAlex: pantallas que ocupan todo el navegador, botones **Peatón**, **Equipo de obra** y **Paneles** en la cabecera, y gestión sin PIN. Se conserva la cabecera azul con la ola de AquaPath.

## Origen

- Disposición, portada (*hero*), tarjetas y navegación segmentada: AquaPathAlex (`src/style.css`, `main.tsx`).
- Cabecera con ola, colores con contraste medido y alto contraste: AquaPath. DF-57 a DF-62.

## Diseño

| Pieza | Cambio |
|---|---|
| Cabecera | Marca a la izquierda y navegación a la derecha: Peatón (`/` y `/c/…`), Equipo de obra (`/gestion`, `/gestion/baliza`), Paneles (`/gestion/carteles`). Enlaces con `aria-current="page"` |
| Portada | Componente `Portada`: franja degradada en azul de marca con antetítulo, el `h1` de cada página, subtítulo y distintivo «Demostración · Medidas ficticias» |
| Contenedor | `main` a todo el ancho con márgenes laterales; rejilla de dos columnas desde 60 rem y una en móvil |
| Punto | Izquierda: destino, recorrido, botones y avisos. Derecha: plano, «Lo que necesito» y «Desde aquí» |
| Obras | Izquierda: estado de la obra. Derecha: plano y puntos |
| Gestión | Izquierda: avisos y tramos. Derecha: guardia, cambio de fase, aviso urgente, sensores y registro |
| Acceso | Sin PIN por defecto: entra directamente. Con `AQUAPATH_PIN` definido, lo pide como antes |

## Tareas

| Orden | Tarea | Archivos | Prueba |
|---|---|---|---|
| 1 | PIN opcional en el servidor y `GET /api/acceso` (`{ conPin }`) | `servidor/`, `src/nucleo/api.ts` | `servidor.test.ts` |
| 2 | `Acceso` entra sin PIN si el servidor no lo exige; sin PIN en modo autónomo | `Acceso.tsx`, `local.ts`, `App.tsx` | `web.test.tsx`, `local.test.ts` |
| 3 | Cabecera con navegación | `Cabecera.tsx`, `App.tsx` | `web.test.tsx` |
| 4 | Portada y rejilla en todas las páginas | `Portada.tsx`, páginas, `estilos.css` | Pruebas existentes |
| 5 | Comprobación del HTML autónomo sin PIN | `scripts/comprobar-autonomo.mjs` | `npm run build:autonomo` |

## Terminada cuando

- [x] Pruebas en verde, `npm run build` y `npm run build:autonomo` correctos.
- [x] Sin desbordamiento horizontal a 320 px.

## Registro

| Tarea | Resultado | Desviaciones |
|---|---|---|
| 1 | `AQUAPATH_PIN` opcional: sin él, `exigirPin` no comprueba nada; `GET /api/acceso` devuelve `{ conPin }`; `fijarPin()` para cambiarlo sin reiniciar | La terminal dice «Gestión sin PIN» y cómo exigirlo |
| 2 | `Acceso`: pregunta a `/api/acceso` y entra directamente si no hace falta; «Salir» solo existe con PIN. Modo autónomo sin PIN | Si el servidor responde 401 a pesar de todo, vuelve al formulario |
| 3 | `Cabecera` con Peatón, Equipo de obra y Paneles (`aria-current`), conservando la ola | Enlaces en lugar de botones (DF-60) |
| 4 | `Portada` en todas las páginas; `main` a todo el ancho; Punto, Obras y Gestión en dos columnas desde 60 rem; tarjetas con esquinas de 20 px. La franja amarilla de demostración queda solo en modo local: el distintivo de la portada la sustituye | **Sin revisión visual en un navegador real**: el puerto 3000 estaba ocupado por otro proceso y la extensión de Chrome no respondió |
| 5 | `comprobar-autonomo.mjs` sin pasos de PIN | - |
| Pruebas | 4 nuevas (2 de servidor, 2 de pantalla) y `local.test.ts` sin PIN: 158/158. Las pruebas de pantalla que escriben el PIN esperan antes al formulario. `npm run build` y `npm run build:autonomo` correctos | - |
