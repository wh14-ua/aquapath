# IT-09 · Modo autónomo

| Estado | Depende de |
|---|---|
| Hecha | IT-04 a IT-08 |

## Objetivo

`AquaPath.html` se abre con doble clic, sin servidor, y permite recorrer la demo completa en un navegador.

## Origen

AquaPathAlex (`scripts/inline-build.mjs`, modo `file:`), sobre el núcleo de IT-02. DF-38 a DF-42.

## Diseño

- `src/web/local.ts`: si `import.meta.env.VITE_AUTONOMO === '1'`, `pedir()` no usa la red: llama a un enrutador local que reproduce la API con el núcleo y guarda en `localStorage` (`aquapath.local.estado`).
- El enrutador local y el servidor comparten la tabla de rutas a través del núcleo, para que no diverjan.
- Rutas con almohadilla (`#/c/C-0001`) en modo autónomo; `navegar.ts` da `ruta()` y `enlace()`.
- Sin `EventSource`: la consulta periódica basta.
- `vite.config.ts` con modo `autonomo`: un solo trozo, recursos dentro; `scripts/autonomo.mjs` mete JS y CSS en el HTML y lo deja en `dist-autonomo/AquaPath.html`.

## Tareas

| Orden | Tarea | Archivos | Prueba |
|---|---|---|---|
| 1 | Navegación con almohadilla | `navegar.ts`, `App.tsx`, enlaces | `web.test.tsx` |
| 2 | API local con el núcleo | `local.ts`, `api.ts` | `local.test.ts` |
| 3 | Rótulo de modo local y PIN visible | `App.tsx`, `Acceso.tsx` | `local.test.ts` |
| 4 | Construcción en un archivo | `vite.config.ts`, `scripts/autonomo.mjs`, `package.json` | `npm run build:autonomo` |

## Terminada cuando

- [x] Pruebas en verde, `npm run build` y `npm run build:autonomo` sin errores.
- [x] El HTML no carga nada externo.

## Registro

| Tarea | Resultado | Desviaciones |
|---|---|---|
| 1 | `src/web/navegar.ts` (`rutaActual`, `parametros`, `enlace`); todos los `href` internos pasan por `enlace()`; `App` escucha también `hashchange` | - |
| 2 | `src/web/local.ts`: `atenderLocal` con `crearApi` y `crearObra`; `pedir()` lo usa en modo autónomo; sin `EventSource` y con el evento `storage` para otras pestañas | DF-56: la obra se reconstruye desde `localStorage` en cada petición para que varias pestañas compartan estado. DF-55: copias con JSON, no `structuredClone` (jsdom no lo tiene y la primera comprobación falló por eso) |
| 3 | Rótulo «Modo local…» con el PIN y nota en el acceso | - |
| 4 | `vite.config.ts` con modo `autonomo`; `scripts/autonomo.mjs` une JS, CSS, fuentes y licencia en `dist-autonomo/AquaPath.html` (unos 500 KB) | DF-54: script **clásico**, no de módulo, comprobado con `vm.Script` como en AquaPathAlex |
| Comprobación | `scripts/comprobar-autonomo.mjs`, dentro de `npm run build:autonomo`: abre el HTML como `file://` en jsdom sin red, recorre aviso previo, punto, gestión con PIN local y cierre | La comprobación leía al principio todo el `body` y daba falsos positivos con el texto del propio script: ahora mira solo `#raiz`. jsdom no da `localStorage` a `file://`, así que de paso prueba la copia en memoria |
| Pruebas | `pruebas/local.test.ts` (3): 154/154. `npm run build` y `npm run build:autonomo` correctos | Falta abrirlo en navegadores reales (Chrome, Firefox, Safari) |
