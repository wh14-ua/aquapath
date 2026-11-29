# AquaPathFinal

Itinerarios peatonales accesibles durante obras de agua. Reto 1, accesibilidad urbana, Alicante 2026.

Fusión de **AquaPath** (dominio, reglas, estados, rutas, servidor y pruebas) y **AquaPathAlex** (persistencia, plano, paneles NaviLens/QR/NFC bilingües, foto, guardia, sensor físico de anchura, cambio de fase, HTML autónomo y despliegue). Qué se tomó de cada uno y por qué: [análisis](docs/analisis.md), [decisiones](docs/decisiones.md) e [iteraciones](docs/iterations/README.md).

**Es una demostración. Todas las medidas, el teléfono y la orden de trabajo son ficticios. No sirve para circular.**

## Arrancar

Requiere Node 20.19 o superior.

```bash
npm ci
npm run demo
```

**Siempre `npm ci` en el equipo donde se vaya a usar** (Windows, macOS o Linux). `node_modules` lleva binarios propios de cada sistema (esbuild): una carpeta copiada de otro sistema falla con «You installed esbuild for another platform». Si pasa, borrar `node_modules` y ejecutar `npm ci`, o al menos `npm rebuild esbuild` (DF-69).

`demo` construye la web y arranca el servidor en http://localhost:3000. La terminal muestra las direcciones y dónde se guarda el estado (`datos/estado.json`). **Sin PIN, la gestión solo se abre en el ordenador del servidor**; desde un móvil u otro aparato hace falta arrancar con `AQUAPATH_PIN=246810 npm start` (o `AQUAPATH_GESTION_ABIERTA=1` en una red de confianza, DF-63). Reiniciar el servidor conserva los cambios; «Reiniciar demo» en gestión vuelve al principio.

**Sin servidor:** `npm run build:autonomo` y abrir `dist-autonomo/AquaPath.html` con doble clic. Los cambios solo se guardan en ese navegador.

| Para | Orden |
|---|---|
| Pruebas (279) | `npm test` |
| Construir la web | `npm run build` |
| HTML autónomo | `npm run build:autonomo` |
| Arrancar (ya construida) | `npm start` |
| Desarrollar con recarga | `npm start` en una terminal y `npm run dev` en otra |
| HTTPS para los sensores del móvil | `npm run certificado -- <IP>` y arrancar de nuevo (puerto 3443) |
| QR del kit para una dirección | `npm run kit -- https://direccion-publicada` |
| Textos para revisar con personas | `npm run textos` |

Docker, GitHub Pages, sensor físico y Supabase: [despliegue](docs/despliegue.md).

## Pantallas

La cabecera lleva a las tres vistas: **Peatón** (`/`), **Equipo de obra** (`/gestion`) y **Paneles** (`/gestion/carteles`). Todas ocupan el ancho del navegador, en dos columnas en pantallas anchas.

| Dirección | Para qué |
|---|---|
| `/` | Aviso previo: obra, estado de cada paso, plano y puntos |
| `/c/C-0001` … `/c/C-0010` | Lo que abre el código de cada cara de panel: ruta según lo que necesitas, plano, voz, avisos y ayuda |
| `/gestion` | Medición, validación, cierres, avisos con foto, guardia, cambio de fase, sensores de anchura |
| `/gestion/baliza` | Sensor de valla simulado con un móvil |
| `/gestion/carteles` | Paneles A3 con QR y códigos NaviLens/QR/NFC con locución bilingüe y ficha CSV |
| `/aviso/T-01` … | Aviso sonoro de un cierre, en un segundo móvil |

En modo autónomo, las mismas rutas detrás de una almohadilla: `AquaPath.html#/c/C-0001`.

Guion de 3 minutos: [pruebas y demo](docs/pruebas-y-demo.md).

## Estructura

```
src/dominio/   reglas, estados, rutas, publicación, sensores, paneles y datos de ejemplo
src/nucleo/    operaciones de la obra y tabla de la API, comunes al servidor y al modo autónomo
src/web/       pantallas, plano, navegación y API local
servidor/      HTTP, PIN, persistencia, claves de sensores y certificado
pruebas/       dominio, núcleo, almacén, servidor, sensor de anchura, modo local y pantallas
scripts/       HTML autónomo, su comprobación y QR del kit
firmware/      ESP32 + VL53L1X
kit/           audio del cierre e instrucciones
supabase/      migración para el piloto (sin probar)
docs/          análisis, decisiones, iteraciones, arquitectura, despliegue, operación, estado y lo heredado
```

## Sin comprobar

Móviles y navegadores reales, lectores de pantalla, **personas usuarias**, impresión, Docker, Pages, Supabase, firmware con el aparato y el valenciano con una persona hablante. Detalle en [estado](docs/estado.md).

Software de terceros: React, Vite, qrcode, tsx, TypeScript, Testing Library, jsdom y expect, con sus licencias en `node_modules`. Tipografía PT Sans (ParaType, SIL Open Font License 1.1), con su [licencia](public/licencias/pt-sans-OFL.txt). Firmware con la biblioteca VL53L1X de Pololu y el núcleo Arduino ESP32. Código escrito con ayuda de una herramienta de inteligencia artificial.
