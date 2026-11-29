# IT-10 · Despliegue y entrega

| Estado | Depende de |
|---|---|
| Hecha | IT-09 |

## Objetivo

El proyecto se puede desplegar, probar en campo y entregar, con la documentación al día.

## Origen

- Docker, `.env.example`, Pages, Supabase, kit, operación y validación: AquaPathAlex.
- Protocolo, coste, guion de demo y estética: AquaPath. DF-43 a DF-47.

## Tareas

| Orden | Tarea | Archivos |
|---|---|---|
| 1 | `Dockerfile`, `.dockerignore`, `.env.example` | raíz |
| 2 | Workflow de GitHub Pages con el modo autónomo | `.github/workflows/pages.yml` |
| 3 | Migración Supabase adaptada, sin probar | `supabase/` |
| 4 | Kit: audio y `npm run kit` para QR en SVG | `kit/`, `scripts/kit.ts` |
| 5 | Documentación vigente: arquitectura, API, operación, validación, despliegue, estado | `docs/` |
| 6 | README final con arranque, pantallas y guion | `README.md` |
| 7 | Pasada final: pruebas, builds y comprobación de que los proyectos de origen no cambiaron | - |

## Terminada cuando

- [x] `npm test`, `npm run build`, `npm run build:autonomo` en verde.
- [x] README y documentación sin referencias rotas a archivos de este proyecto.

## Registro

| Tarea | Resultado | Desviaciones |
|---|---|---|
| 1 | `Dockerfile` (dos etapas, pruebas y build en la primera, `tsx` y volumen `/data`), `.dockerignore`, `.env.example` | **Sin probar**: no hay Docker en el equipo |
| 2 | `.github/workflows/pages.yml`: pruebas, `build:autonomo` y `AquaPath.html` como `index.html` | Sin ejecutar: el proyecto no está en un repositorio |
| 3 | `supabase/migrations/001_aquapath_final.sql` con vista `tramos_publicos` que oculta medidas sin validar | **Sin probar** |
| 4 | `kit/aviso-cierre.wav`, `kit/README.md`, `npm run kit` (`scripts/kit.ts`): 10 QR en SVG y `caras.csv` | Probado con una dirección de ejemplo; la salida no se deja en el proyecto |
| 5 | `docs/README.md`, `arquitectura.md`, `despliegue.md`, `operacion.md`, `estado.md`, `pruebas-y-demo.md` | La operación remite a los protocolos heredados en lugar de copiarlos |
| 6 | README final | - |
| 7 | 154/154, `npm run build` y `npm run build:autonomo` correctos; ningún enlace roto en la documentación propia | Comparación con las huellas tomadas antes de empezar: en `AquaPathAlex/dist` faltan tres archivos de metadatos de Windows (`*:Zone.Identifier`). Esa carpeta se reconstruyó a las 19:47 y a las 19:46 apareció `AquaPathAlex/node_modules`, sin que ninguna orden de esta fusión se ejecutara allí. El contenido de `index.html`, JS y CSS es idéntico. No se restauran para no tocar el proyecto |
