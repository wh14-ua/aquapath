# IT-05 · Paneles NaviLens, QR y NFC

| Estado | Depende de |
|---|---|
| Hecha | IT-02 |

## Objetivo

Desde «Carteles y códigos» se prepara cada cara de panel para NaviLens, QR y NFC: enlace fijo, locución en castellano y valenciano, QR descargable y ficha CSV de todas.

## Origen

AquaPathAlex (`src/panels.mjs`, `src/Paneles.tsx`) sobre las caras `Codigo` de AquaPath. DF-21 a DF-25.

## Diseño

- `src/dominio/paneles.ts`: `enlaceDeCara(base, codigo)`, `locucion(pub, codigo)` → `{ es, va }`, `fichaCsv(pub, base)`.
- `enlaceDeCara` solo acepta `http:` y `https:` y sin usuario ni contraseña.
- Pantalla: nueva sección en `Carteles.tsx`, que no se imprime, con selector de cara, enlace, locuciones, copiar, descargar QR (PNG) y CSV.

## Tareas

| Orden | Tarea | Archivos | Prueba |
|---|---|---|---|
| 1 | Funciones de dominio | `paneles.ts` | `dominio.test.ts`: enlaces, CSV, locución sin estado |
| 2 | Sección en Carteles | `Carteles.tsx` | `web.test.tsx` |

## Terminada cuando

- [x] Pruebas en verde y build sin errores.
- [x] El CSV tiene diez filas más la cabecera.

## Registro

| Tarea | Resultado | Desviaciones |
|---|---|---|
| 1 | `src/dominio/paneles.ts`: `enlaceDeCara`, `locucion` y `fichaCsv`. `Nodo.nombreVa` en tipos y semilla | Locución: «Abre AquaPath para consultar el estado del paso», como AquaPathAlex; una primera versión («para saber si el paso está abierto») se descartó por sonar a afirmación |
| 2 | Sección «Códigos NaviLens, QR y NFC» en Carteles, fuera de la impresión: cara, enlace, locuciones, copiar, PNG del QR y CSV con BOM | Los QR de los carteles impresos usan ahora `enlaceDeCara`, así el impreso y el de la ficha coinciden |
| Pruebas | 3 de dominio y 1 de pantalla; 136/136. La prueba heredada «genera un cartel con código por cada punto» cuenta ahora solo los QR de `article.panel` | Mantiene su intención: 11 carteles con código |
