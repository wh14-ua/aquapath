# IT-13 · Correcciones de prioridad media

| Estado | Depende de |
|---|---|
| Hecha | IT-12 |

## Objetivo

Aplicar los hallazgos de prioridad media de [correcciones](../correcciones.md). C-05 ya se aplicó en IT-12.

## Qué se aplica y qué no

| Hallazgo | Decisión | Cambio |
|---|---|---|
| C-04 | Aplicar (DF-70) | `esEstadoValido` comprueba sentidos, instrucciones, fechas, cierre, obra e incidencias |
| C-06 | **Aplazar** | Las funciones RPC con las transiciones son trabajo del piloto (DEC-01); el README ya lo dice |
| C-07 | Aplicar (DF-72) | Preferencia «Solo firme estable» |
| C-08 | Aplicar (DF-75) | Aviso sonoro por extremo: `/aviso/T-04/N-CHB`. Solo indica por dónde seguir si hay un recorrido validado y sin excepciones |
| C-09 | Aplicar (DF-80) | `AQUAPATH_PROXIES`: con un proxy de confianza, la IP del cliente sale de `X-Forwarded-For` |
| C-10 | Aplicar (DF-81) | A los 30 días de resolver un aviso se borran su texto, contacto y foto |
| C-18 | Aplicar (DF-76) | La voz avisa del peligro sin revisar en cada paso afectado |
| C-19 | Aplicar (DF-77) | La foto se reduce en el navegador antes de enviarla |
| C-20 | Aplicar (DF-73) | Gestión puede cambiar si un punto tiene sitio para dar la vuelta; las rutas lo usan |
| C-21 | Aplicar (DF-78) | Pendiente sin medición: la acción principal es medir, no validar |
| C-22 | Aplicar (DF-79) | Confirmación antes de «Cerrar paso» y «Marcar sin comprobar» |
| C-23 | Aplicar (DF-74) | Vuelven los modos de publicación Aviso, Guía y Rutas de la propuesta (§4) |
| C-24 | **Aplazar** | La propuesta pide paneles bilingües, no la web (ver IT-12). Traducir toda la web necesita una persona hablante; queda para el piloto con S-06 |
| C-25 | Aplicar (DF-71) | Identificadores de aviso en formato UUID |

## Pruebas

Cada cambio aplicado lleva prueba de dominio, núcleo, servidor o pantalla. La reducción de fotos depende de `canvas`, que jsdom no tiene: se prueba la lógica de decisión, no el dibujo.

## Terminada cuando

- [x] Pruebas en verde, `npm run build` y `npm run build:autonomo` correctos.
- [x] `correcciones.md` actualizado.

## Registro

| Tarea | Resultado | Desviaciones |
|---|---|---|
| C-04 | Validación de cada entidad del estado guardado | 8 pruebas de archivos rotos en `almacen.test.ts` |
| C-25 | `nuevoId()` da UUID v4 con `getRandomValues` | - |
| C-07, C-20, C-23 | `soloFirmeEstable`; `POST …/puntos/:id/giro`; `Obra.modo` y `POST …/modo`; sección «Publicación y puntos» en gestión; Punto sin preferencias de ruta en modo Guía; aviso en Obras en modo Aviso | La prueba heredada «mide, justifica y valida» busca la nueva nota sobre el giro |
| C-18 | `resumirParaVoz` recibe los pasos con peligro | Probado con una síntesis de voz simulada |
| C-19 | `src/web/foto.ts` (`prepararFoto`) con `createImageBitmap` y `canvas` | **Sin probar el dibujo**: jsdom no tiene `canvas`; se prueba que lo no admitido se rechaza. La prueba heredada de la foto espera el mensaje con `findByText` |
| C-08 | `mensajeDeCierre` en el dominio; `/api/aviso/:tramo/:nodo`; gestión abre un aviso por extremo | Con la semilla, todos los extremos dicen solo «Dé la vuelta»: las alternativas tienen excepciones. Se prueba con una variante sin ellas |
| C-21, C-22 | «Validar» solo con medición; confirmación en «Cerrar paso» y «Marcar sin comprobar» | `comprobar-autonomo.mjs` acepta ahora la confirmación |
| C-09, C-10 | `AQUAPATH_PROXIES` e `ipDelCliente`; `resueltaEn` y borrado en `vigilar()` | Detrás de un proxy en el mismo equipo sin `AQUAPATH_PROXIES`, todo parece local: el despliegue ya pide `AQUAPATH_PIN` en ese caso |
| Aplazadas | C-06 (funciones RPC) y C-24 (web bilingüe) | DF-82 |
| Pruebas | 184/184 (21 nuevas). `npm run build` y `npm run build:autonomo` correctos | - |
