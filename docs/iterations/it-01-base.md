# IT-01 · Base

| Estado | Depende de |
|---|---|
| Hecha | IT-00 |

## Objetivo

AquaPathFinal arranca y pasa las 111 pruebas de AquaPath sin cambios de comportamiento.

## Origen

AquaPath: `src/`, `servidor/`, `pruebas/`, `public/`, `index.html`, configuración y `node_modules` (DF-01, DF-07). Sin `.git`, `dist/` ni `certificado/` (contiene claves privadas).

## Tareas

| Orden | Tarea | Archivos |
|---|---|---|
| 1 | Copiar el código y la configuración de AquaPath | raíz |
| 2 | Copiar `node_modules` | `node_modules/` |
| 3 | Copiar la documentación de los dos proyectos como referencia | `docs/heredado/` (DF-05) |
| 4 | Ajustar `package.json` (nombre `aquapath-final`, versión 1.0.0) y `.gitignore` (añadir `datos/`) | `package.json`, `.gitignore` |
| 5 | README provisional | `README.md` |

## Pruebas

`npm test` con las 111 de AquaPath y `npm run build`.

## Terminada cuando

- [x] 111 pruebas en verde.
- [x] `npm run build` sin errores.
- [x] Ningún archivo de los proyectos de origen modificado.

## Registro

| Tarea | Resultado | Desviaciones |
|---|---|---|
| 1-3 | Copiados código, configuración, `node_modules` y documentación de los dos proyectos | `certificado/` no se copia: tiene una clave privada |
| 4 | `aquapath-final` 1.0.0; `.gitignore` con `datos/` y `dist-autonomo/` | - |
| 5 | README provisional | - |
| Pruebas | 111/111 y build correcto | La primera ejecución dio 110/111: una prueba de pantallas que depende de tiempos falló una vez y pasó al repetir. Se vigila en las siguientes iteraciones |
