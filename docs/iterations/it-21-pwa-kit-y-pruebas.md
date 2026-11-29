# IT-21 · Aplicación sin red, kit físico y pruebas con personas (C3-07, C3-01, C3-02)

| Estado | Depende de |
|---|---|
| Hecha | IT-20 |

## Diseño

**Aplicación instalable (C3-07):** `manifest.webmanifest`, iconos y un Service Worker que guarda la aplicación (no la API) para que abra sin red. La API va siempre a la red: los datos sin conexión son los que la página ya guardaba, presentados como «Modo sin conexión: último dato recibido a las HH:MM. No está confirmado» (propuesta §11: «nada se presenta como vigente»). Solo se registra con HTTPS o en `localhost`.

**Placa táctil y braille (C3-01):** en «Carteles y códigos», una hoja por cara con el texto corto y su transcripción a braille (signografía española, grado 1), para encargarla a quien la fabrique. **Borrador que debe revisar la ONCE** o una persona experta antes de producirla.

**Instalado, simulado y pendiente (C3-01):** tabla en el [kit](../../kit/README.md) y en el [estado](../estado.md) con cada elemento físico.

**Pruebas con personas (C3-02):** `docs/validacion/protocolo-pruebas.md` con tareas, consentimiento, seguridad, apoyos, métricas y plantilla de resultados **vacía**.

## Terminada cuando

- [x] El Service Worker deja abrir la aplicación sin red y nunca devuelve una respuesta de la API guardada.
- [x] La transcripción braille tiene pruebas con letras acentuadas, mayúsculas y números.
- [x] Tres ejecuciones completas en verde; builds correctos.

## Registro

| Tarea | Resultado | Desviaciones |
|---|---|---|
| C3-07 | `public/manifest.webmanifest`, iconos PNG generados del icono SVG, `public/sw.js` (aplicación en caché, API a la red), registro solo en producción con HTTPS o `localhost`; texto «Modo sin conexión» | El HTML autónomo quita el manifiesto. Sin probar con modo avión en un móvil real |
| C3-01 | `src/dominio/braille.ts` y sección de placas en Carteles; tabla de instalado, simulado y pendiente y prototipo mínimo en el kit | Transcripción sin revisar por la ONCE |
| C3-02 | `docs/validacion/protocolo-pruebas.md` con la plantilla vacía | - |
| Pruebas | 4 de braille, 2 del Service Worker; **271/271 en tres ejecuciones completas seguidas** (cubren IT-18 a IT-21). `npm run build` y `npm run build:autonomo` correctos | - |
