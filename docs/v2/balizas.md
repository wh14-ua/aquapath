# Balizas AquaPath: señalización accesible que el móvil lee de lejos

**Qué es.** Un cartel con un marcador grande en blanco y negro que la app AquaPath detecta con la cámara a varios metros, sin tener que apuntar, varios a la vez y **sin conexión a Internet**. Al detectarlo, la app dice en voz alta qué es, hacia dónde está («a tu izquierda», «a las 2») y a cuántos metros aproximados, y lee el mensaje que ha escrito el personal de la obra. Es funcionalmente equivalente a los códigos NaviLens. Está hecho con tecnología abierta (AprilTag 3, licencia BSD) y sin servicios de pago.

El cartel **solo lleva un número** (0–586). Lo que dice cada baliza vive en el servidor: el personal lo cambia, o desactiva la baliza, desde el panel sin reimprimir nada. Cada cartel lleva además un QR pequeño de respaldo que abre la ficha de la baliza en cualquier móvil sin la app.

Investigación previa y fuentes: [balizas-investigacion.md](balizas-investigacion.md). Resultados medidos: [balizas-resultados.md](balizas-resultados.md).

## Cómo funciona

```
cámara (hasta 1920 px) ──► fotograma RGBA ──► Web Worker: AprilTag 3 en WebAssembly (tag36h11)
                                                   │  diezmado alterno 2 (rápido, cerca) / 1 (máximo alcance)
                                                   ▼
             número, esquinas, pose (traslación para 1 m) ──► seguimiento entre fotogramas
                                                   │  cuenta si margen ≥ 20 (y ≥ 40 si corrige 2 bits);
                                                   │  se anuncia tras 2 lecturas en 1,5 s
                                                   ▼
   tamaño impreso de esa baliza (servidor) ──► distancia = |t| × tamaño · dirección = ángulo al centro
                                                   ▼
          voz (frase) · sonido que suena del lado de la baliza · vibración · región aria-live
```

- **Detector**: [AprilTag 3](https://github.com/AprilRobotics/apriltag) (Universidad de Míchigan, BSD-2-Clause), compilado a WebAssembly con Emscripten mediante `app/scripts/apriltag/compilar.sh`. El puente C es `app/scripts/apriltag/aquapath_apriltag.c` y el resultado, un único módulo de 171 kB con el `.wasm` dentro (`app/src/lib/balizas/apriltag-wasm.mjs`). El mismo código corre en el navegador, en el APK de Android (WebView), en iPhone (WKWebView) y en Node, donde se usa para las pruebas y los experimentos. Se compila sin SIMD para que funcione en iOS 15.
- **Familia tag36h11**: 587 números y distancia de Hamming mínima de 11 entre códigos. El marcador tiene 8 celdas de lado (10 con el borde blanco), frente a los 29 módulos (37 con margen) de un QR con una URL de unos 40 caracteres. Por eso, impreso al mismo tamaño, cada celda es unas 3,6 veces más grande y se lee desde mucho más lejos.
- **Dirección y distancia**: la pose de AprilTag se calcula para una baliza de 1 m y se escala con el tamaño real impreso que guarda el servidor. El campo de visión de la cámara se supone de 66° en el lado largo, sin calibrar, así que **la distancia es aproximada**. Se dice redondeada («a unos 4 metros»). La dirección se da como «delante», «un poco a la izquierda»… o como la esfera del reloj.
- **Sin conexión**: la detección es local. La lista de balizas se guarda en el móvil cada vez que se descarga. Sin conexión, la app usa esa copia y dice desde cuándo es («Información guardada en el móvil hace 3 horas: puede haber cambiado»). Si no hay ninguna copia, lo dice: «No puedo saber qué dice: no hay conexión».
- **Privacidad**: las imágenes de la cámara nunca salen del móvil para leer balizas.

## Resultados medidos (resumen)

Todo sale de [balizas-resultados.md](balizas-resultados.md), donde cada cifra dice si es real o simulada.

| | Baliza | QR convencional | Tipo de dato |
|---|---|---|---|
| Alcance de una A4 (cuadrado de 16 cm), cámara de 1920×1080 | **18,1 m** | 4,6 m el del mismo lado; 1,04 m el del cartel | SIMULADO (techo) |
| Alcance de una A4 a 1280×720 | **11,9 m** | 3,1 m | SIMULADO |
| A 10 y 15 m (A4, 1920×1080) | 100 % y 100 % | — | SIMULADO |
| Giro del cartel | 100 % hasta 70° a 5 m y hasta 60° a 10 m | 100 % hasta 60° a 2 m | SIMULADO |
| Varias a la vez | 4–6 por imagen, 0 confusiones en 1902 análisis | — | SIMULADO |
| Falsos positivos en vídeo real de calle | **0 anuncios** en 4650 análisis | — | REAL |
| Tiempo por imagen en Chrome (escritorio) | 21,5 ms (720p, diezmado 2) a 186,5 ms (1080p, diezmado 1) | — | REAL |
| App completa en Chrome con cámara simulada | La baliza 7 aparece en 0,8–1,4 s; 16,5 imágenes/s y 47 ms por imagen | — | REAL (vídeo sintético) |
| Acercamiento con vaivén (vídeo) | Primer anuncio a 8,2 m de una A4 | — | SIMULADO, detector real |

**Pendiente**: prueba física con un móvil real y carteles impresos (distancias, luz, ángulos), con TalkBack y VoiceOver.

## Uso

### Personal de la obra (panel, `#/control` → pestaña «Balizas»)
1. «Nueva baliza»: tipo (obra, obstáculo, entrada, salida, desvío, ruta accesible, información), obra u obstáculo asociado, título, mensaje, indicaciones, tamaño de impresión, posición del cartel y destino (para desvíos y entradas). El número lo asigna el servidor.
2. Descargar el cartel en **PDF** (vectorial, tamaño real), **SVG** o **PNG**.
3. Para cambiar el mensaje o desactivar la baliza, basta con editarla: el cartel no cambia. Solo hay que reimprimir si cambia el tamaño, porque la distancia se calcula con él.

Las acciones van por la función `control` con el código de gestión: `crear_baliza`, `editar_baliza`, `activar_baliza` y `desactivar_baliza`, todas con historial. El público solo puede leer, a través de la vista `balizas_mapa`.

### Ciudadanía (`#/balizas`; en la pantalla principal, «Buscar balizas con la cámara»)
- Se pulsa «Empezar» y se lleva el móvil delante, sin apuntar. Cada baliza nueva se anuncia con un sonido que suena del lado en el que está, una vibración y la voz. Si hay varias, se anuncian juntas, de la más cercana a la más lejana.
- «Guíame hasta aquí»: pitidos más seguidos cuanto más cerca y más agudos cuando la baliza queda de frente, con indicaciones habladas cada pocos segundos hasta «Has llegado».
- La ficha de la baliza (`#/b/<número>`, que también abre el QR de respaldo) enseña la obra asociada, sus obstáculos (los «detectados» se marcan como sin confirmar) y «Ruta alternativa», que calcula la ruta hasta el destino del desvío.
- Si la baliza está registrada a más de 200 m de donde dice el GPS de la persona (con buena precisión), la app avisa de que su información puede no corresponder a ese sitio.

## Imprimir los carteles

Los carteles de demostración están en [`entregables/balizas/`](../../entregables/balizas/): `balizas-todas.pdf` (8 páginas A4) y PDF, SVG y PNG de cada una. Se regeneran desde el servidor con `cd app && npx tsx scripts/carteles-demo.ts`.

- Imprimir **al 100 % / «tamaño real»**, nunca «ajustar a la página». Después, comprobar con una regla que **el cuadrado negro mide 16 cm** en A4 (11 cm en A5, 22 cm en A3, 32 cm en A2): la distancia se calcula con esa medida.
- Mejor papel mate. El plástico brillante da reflejos que tapan celdas.
- Colocarlos a la altura del pecho o de los ojos (1–1,6 m), bien iluminados, sin doblar y con el borde blanco alrededor del cuadrado negro.

| Formato | Lado del cuadrado negro | Uso |
|---|---|---|
| A5 | 11 cm | puertas, interiores |
| A4 | 16 cm | valla de obra a pocos metros |
| A3 | 22 cm | cruces y entradas de obra |
| A2 | 32 cm | lectura desde el otro lado de la calle |

## Cómo probarlo

1. **Con un móvil y los carteles impresos**: instalar el APK o abrir https://wh14-ua.github.io/aquapath/#/balizas. Imprimir `entregables/balizas/balizas-todas.pdf`, pegar las páginas en la pared y caminar hacia ellas con el escáner abierto. La baliza 8 está desactivada a propósito: la app debe decir que ya no es válida. La 4 tiene destino: su «Ruta alternativa» calcula una ruta.
2. **Sin móvil**: abrir un PNG de `entregables/balizas/` en otra pantalla y apuntarle con la cámara del portátil desde `https://wh14-ua.github.io/aquapath/#/balizas`.
3. **Pruebas automáticas**: `cd app && npm test` (`pruebas/balizas.test.ts`). Comprueban que cualquier número se lee, varias balizas a la vez, entrada RGBA y gris, la distancia por pose, que el ruido y una imagen lisa no dan detecciones, que las celdas impresas coinciden con AprilTag, que el PDF es válido, los textos de dirección y distancia, el seguimiento (2 lecturas para anunciar, pérdida y recuperación) y que las frases dicen de dónde sale la información.
4. **Experimentos reproducibles**: `evaluacion/balizas/` (ver [balizas-resultados.md](balizas-resultados.md)).

## Seguridad
- La baliza transmite lo que ha escrito el personal; la app no dice «puedes pasar». Los obstáculos que ha detectado la IA se presentan como sin confirmar.
- **Suplantación**: cualquiera puede imprimir un marcador tag36h11 con el mismo número. Contra eso hay tres medidas: el aviso de posición por GPS, la desactivación desde el panel y el QR de respaldo, que lleva al dominio oficial.
- **Falsos positivos**: hace falta leer la baliza 2 veces en 1,5 s con margen suficiente. Las lecturas que corrigen 2 bits solo cuentan con buen contraste.

## Licencias y propiedad industrial
- AprilTag 3: BSD-2-Clause. El aviso se distribuye en `app/public/licencias/apriltag-BSD-2-Clause.txt` y en la cabecera del módulo. `qrcode` (QR de respaldo): MIT.
- No se usa la marca NaviLens ni su diseño. Su patente (EP3561729B1, Universidad de Alicante) protege una cuadrícula de **cuatro colores** con paleta en las esquinas y CRC en la fila y la columna centrales. Las balizas AquaPath son marcadores AprilTag en blanco y negro, publicados desde 2011–2019, sin color, sin paleta y sin esa CRC (ver la investigación). Esto no es asesoramiento jurídico.

## Archivos
| Archivo | Qué hace |
|---|---|
| `app/scripts/apriltag/` | puente C, compilación a WebAssembly y generación de los dibujos de las 587 balizas |
| `app/src/lib/balizas/apriltag.ts`, `apriltag-wasm.mjs`, `tag36h11.ts` | detector y dibujos |
| `app/src/lib/balizas/detector.ts`, `detector.worker.ts` | fotogramas de la cámara al Worker |
| `app/src/lib/balizas/geometria.ts`, `guia.ts`, `sonido.ts` | dirección, distancia, seguimiento, frases y sonidos |
| `app/src/lib/balizas/datos.ts`, `cartel.ts` | datos con copia local, carteles SVG/PDF/PNG |
| `app/src/ciudadano/Balizas.tsx` y ficha | escáner y ficha de la ciudadanía |
| `app/src/control/Balizas.tsx` | pestaña del panel |
| `supabase/migrations/20261130090000_balizas.sql`, `supabase/functions/control` | tabla, vista, permisos y acciones |
| `app/scripts/carteles-demo.ts`, `entregables/balizas/` | carteles imprimibles |
| `app/pruebas/balizas.test.ts`, `evaluacion/balizas/` | pruebas y experimentos |
