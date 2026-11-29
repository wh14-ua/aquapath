# Kit físico

| Archivo | Uso |
|---|---|
| `aviso-cierre.wav` | Mensaje grabado del cierre, copiado de AquaPathAlex. Dice «Paso cortado por obras. Dé la vuelta.», el mismo texto que `MENSAJE_CORTADO` y que la página `/aviso/T-NN`. Para la maqueta o para prototipar un pulsador autónomo |
| `qr/` | Se genera con `npm run kit -- https://direccion-publicada`: un QR en SVG por cara de panel y `caras.csv` con enlaces y locuciones en castellano y valenciano. No se incluye en la entrega: depende de la dirección |

Los paneles A3 con flecha, frase, QR y rótulo de demostración se imprimen desde **Gestión → Carteles y códigos**. Las indicaciones de montaje de la maqueta (vallas, punto de retorno, placa en relieve y braille, ficha de inspección) están en [heredado/alex/README del kit](../docs/heredado/alex/README-proyecto.md) y en el protocolo de [operación](../docs/operacion.md).

Antes de imprimir: comprobar cada código con un móvil distinto, imprimir el dominio junto al código y, en NFC, escribir el mismo enlace como registro URI y bloquear la etiqueta después de leerla. Los códigos NaviLens necesitan la autorización escrita de NaviLens (DEC-08).

## Instalado, simulado y pendiente (IT-21, C3-01)

Para no presentar como disponible lo que no lo está. **Hoy no hay nada instalado en la calle.**

| Elemento (propuesta §3 y §5) | Estado | Qué hay |
|---|---|---|
| Panel amarillo con flecha, frase, QR y referencia | Diseñado e imprimible | Gestión → Carteles y códigos. Impresión en papel sin probar; flechas sin comprobar en el sitio (DEC-05) |
| Placa en relieve y braille con flecha táctil | **Pendiente**: solo el texto | Transcripción en Carteles (borrador, revisar con la ONCE). Falta fabricarla y probarla |
| Código NaviLens | **Pendiente** | Hueco reservado en el cartel; necesita autorización escrita (DEC-08) |
| Etiqueta NFC | **Pendiente** | Zona marcada en el cartel; el enlace está listo; falta la etiqueta |
| Valla continua detectable, franja y pavimento de botones | **Pendiente** (de la obra) | La aplicación pide comprobarlos al medir (R-09 a R-13) y al cerrar (R-21) |
| Aviso sonoro de cierre a batería con pulsador | **Simulado** | Un segundo móvil en `/aviso/T-NN/N-…` y el audio `aviso-cierre.wav` |
| Alternativa visual para personas sordas en el cierre | **Simulado** | Recuadro fijo «PASO CORTADO» y vibración en el mismo móvil |
| Sensor de valla | **Simulado** | Móvil sobre la valla (`/gestion/baliza`) |
| Sensor de anchura | Programado; aparato **sin probar** | Firmware y servidor; simulación en el HTML autónomo |
| Solapa «Recorrido cambiado» | **Pendiente** | Solo diseño |

### Prototipo físico mínimo para la maqueta

Para que una persona pueda **empezar, seguir y terminar el desvío sin escanear nada** (aceptación de C3-01):

1. Valla continua de al menos 90 cm, detectable con bastón, con bases fuera del paso, en todo el recorrido de la maqueta.
2. Un panel en el inicio, en cada decisión y en el final, **en cada sentido**, con flecha comprobada en el sitio y la frase corta.
3. Bajo cada panel, la placa en relieve y braille revisada, con la misma referencia que el panel.
4. Franja táctil o pavimento de botones delante del cierre, en el último punto donde se puede dar la vuelta.
5. Aviso sonoro con pulsador en el cierre y la misma información visible para quien no oye.

La prueba se hace con el [protocolo](../docs/validacion/protocolo-pruebas.md) y sus resultados se anotan allí, **solo si la sesión se ha hecho**.
