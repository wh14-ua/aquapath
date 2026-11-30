# Balizas visuales accesibles para AquaPath 2: investigación

30/11/2026, 08:21–08:55. Explorador tecnológico. Solo se investiga: no se ha tocado `app/` ni `supabase/`.

Cada dato lleva su etiqueta:
- **[medido]**: lo he comprobado yo hoy (código fuente, API de GitHub o simulación).
- **[publicado]**: sale de una fuente fiable (artículo revisado, patente o código).
- **[comercial]**: es una afirmación de marketing del fabricante.
- **[no verificado]**: solo lo he leído en fuentes secundarias o lo deduzco yo.

## Resumen
1. La elección del constructor es correcta: **AprilTag 3 (BSD-2-Clause), familia `tag36h11`, en WebAssembly dentro de un Web Worker**. Hay una compilación WASM mantenida (arenaxr, BSD-3-Clause, actualizada el 17/11/2026) que ya trae `tag36h11` y la pose.
2. La ventaja de alcance se explica por la geometría. Un QR con una URL de 42 caracteres sale en la versión 3: 29 módulos, o 37 con la zona de silencio. `tag36h11` mide 10 celdas con su margen blanco. En mi simulación (AprilTag 3 frente a zxing-cpp), **`tag36h11` se lee entre 3,8 y 5,1 veces más lejos que ese QR del mismo tamaño impreso** [medido, sintético].
3. NaviLens publica en su patente una medida concreta: **un marcador 5×5 de 20×20 cm se detecta a 8,12 m con 1280×720 y luz de día**. Todo lo demás («12 veces más que un QR», «160°», «1/30 s», 30 m) es comercial y no he encontrado pruebas independientes con mediciones.
4. **Riesgo legal**: la patente EP3561729B1 (titular: Universidad de Alicante; activa; vence hacia 2037; familia en EE. UU., España, China, Japón…) reivindica la cuadrícula N×N de **cuatro tonos de color** con la paleta en las esquinas y la CRC en la fila y la columna centrales. Un marcador AprilTag en blanco y negro no tiene esos elementos. «NAVILENS» es una marca registrada de Nuevos Sistemas Tecnológicos S.L. (Neosistec). No hay que imitar sus colores ni usar sus nombres.
5. Riesgos propios: cualquiera puede imprimir un `tag36h11` con el mismo número (suplantación o choque con otros usos), las condiciones en la calle (desenfoque, reflejos, suciedad) y la falta de SIMD en iOS 15. Con 587 identificadores hay para cientos de carteles. Si hacen falta más, `tagStandard41h12` da 2115 con un alcance parecido.

---

## 1. NaviLens

### Cómo funciona
- **Marcador** [publicado, reivindicación 1 de EP3561729B1]: un marco negro sobre fondo blanco con una cuadrícula N×N dentro (N = 5, 7, 9 u 11) y **cuatro tonos de color**. En la realización preferida son CMYK: cian, magenta, amarillo y negro.
  - Cada esquina tiene un color distinto de la paleta. El elemento más oscuro marca la última posición de la paleta.
  - La celda central indica el tamaño de la cuadrícula.
  - Las celdas de la fila y la columna centrales llevan una CRC.
  - El resto de celdas son datos: 2N²−4N−6 bits. Para 5×5 son 24 bits, es decir, 16.777.216 combinaciones.
  - Fuente: https://patents.google.com/patent/EP3561729B1/en
- **Presentación del fabricante** [comercial]: tres capas, «patrón multicromático» de colores saturados sobre fondo negro, fondo negro y marco blanco. Detección sin enfocar y de varios códigos a la vez. Fuente: https://navilens.com/en/technology
- **Capacidad**: según la patente, 24 bits en 5×5, frente a los «500–1024» códigos de los sistemas QR y AprilTag que cita [publicado]. El contenido de cada código está en sus servidores y se reproduce en 42 idiomas [comercial].
- **Accessible QR (AQR)**: un código NaviLens de 9×9 que rodea a un QR normal, que cualquier lector puede leer [comercial]. Fuentes: https://navilens.com/accessibleqrcode/en y https://www.visionary.org.uk/latest/create-your-own-accessible-qr-code-for-free/

### Cifras
| Dato | Valor | Tipo | Fuente |
|---|---|---|---|
| Distancia máxima, 5×5 impreso a 20×20 cm, cámara de 1280×720, luz de día | **8,12 m** (unas 40 veces el lado) | publicado (en la patente, por los inventores) | EP3561729B1 |
| Velocidad | 18,6 fps de media y 20,43 ms por fotograma (en el extracto no consta el dispositivo) | publicado (patente) | EP3561729B1 |
| Distancia frente a un QR | «hasta 12 veces» | comercial | navilens.com/en/technology |
| Distancia absoluta | «100 ft» (30 m), sin decir el tamaño del código | comercial | navilens.com/en/technology |
| Tamaño frente a distancia (AQR) | «a 2 in code is comfortably scanned at 16 feet»: 5 cm a 4,9 m, unas 96 veces el lado | comercial | navilens.com/accessibleqrcode/en |
| Ángulo | 160°, es decir, 80° a cada lado | comercial | navilens.com/en/technology; AFB AccessWorld |
| Tiempo de lectura | «1/30 s» | comercial | navilens.com/en/technology |
| En movimiento, sin enfocar, varios códigos a la vez, poca luz | se afirma, sin cifras | comercial | navilens.com/en/technology |
| «60 feet» (18 m) | se repite en la prensa especializada, sin medirlo | comercial, repetido | https://afb.org/aw/24/3/18243 |
| Tabla oficial de tamaño y distancia | no encontrada: la web solo dice que la distancia crece con el tamaño | — | navilens.com/en/technology |

- **Artículo científico**: Sáez, Lozano, Escolano y Pita Lozano, «An efficient, dense and long-range marker system for the guidance of the visually impaired», *Machine Vision and Applications* 31, 57 (2020), https://doi.org/10.1007/s00138-020-01097-y. Hay preimpresión en RUA: https://rua.ua.es/dspace/handle/10045/109040. El repositorio me devolvió HTML en lugar del PDF, así que **no he podido leer sus cifras** [no verificado]. El resumen dice que supera a las alternativas en distancia y ángulo.
- **Pruebas independientes con mediciones**: **no encontradas**. El artículo de AFB AccessWorld (Judy Dixon, marzo de 2023) cuenta una experiencia de uso y repite las cifras del fabricante, sin medir nada.

### Origen
- Viene del Laboratorio de Investigación en Visión Móvil de la Universidad de Alicante, junto con Neosistec (Nuevos Sistemas Tecnológicos S.L., Murcia).
- Inventores: Juan Manuel Sáez Martínez, Francisco Escolano Ruiz, Miguel Ángel Lozano Ortega y Javier Pita Lozano.
- Fuentes: la patente; https://en.wikipedia.org/wiki/NaviLens; https://accessible-eu-centre.ec.europa.eu/navilens-smart-signage-system-inclusive-way-finding-spain_en

### Patentes y marcas
- **EP3561729B1**, «Method for detecting and recognising long-range high-density visual markers» [publicado, Google Patents].
  - Titular: Universidad de Alicante.
  - Prioridad: 20/12/2016. Presentación: 03/03/2017. Concesión: 27/07/2022.
  - Estado: activa. Vencimiento previsto: 03/03/2037. Este estado lo da Google Patents y no es una consulta jurídica.
  - Familia: US10956799B2, ES2616146B2, WO2018115542A1, CN110114781B, JP6856956B2, KR102375325B1, AU2017380263B2, CA3045391C, DK3561729T3, BR112019012244A8, RU2729399C1 e IL267201B.
  - Según Wikipedia, los derechos de explotación los tiene Neosistec [no verificado].
- **Marca NAVILENS**: titular Nuevos Sistemas Tecnológicos SL. Registro en EE. UU. n.º 5790582, de 02/07/2019, por la vía internacional 79238836. Es el texto con un logotipo de lupa con piernas y cubre software de orientación y guiado [publicado, Justia]. Fuente: https://trademarks.justia.com/792/38/navilens-79238836.html. No he consultado el registro de la EUIPO [no verificado].
- Otros nombres del fabricante que conviene no usar: «Magnet™», que aparece con TM en su web [comercial], y «NaviLens Accessible QR».
- **Qué evitar** (no es asesoramiento jurídico):
  - Cuadrículas de 4 colores con la paleta en las esquinas, la celda central de tamaño y la CRC en la fila y la columna centrales.
  - La estética de «colores saturados sobre negro con marco blanco».
  - Los nombres «NaviLens», «Accessible QR» y «Magnet».
  - Un AprilTag en blanco y negro no reproduce ninguno de esos elementos.

### Vías oficiales de integración
- Las apps NaviLens y NaviLens GO son gratuitas para quien las usa. Las organizaciones pagan una licencia [comercial].
- El uso público de los códigos exige una licencia de Neosistec. El uso personal está licenciado gratis «por ahora» [no verificado: lo dice Wikipedia].
- Precios del AQR [comercial]: gratis hasta 2 códigos dinámicos; Starter a 7,99 €/mes con 10 códigos; Premium a 49,99 €/mes con 100 códigos.
- **SDK o API pública**: **no encontrada**. `navilens.com/en/sdk`, `/en/developers`, `/en/pricing` y `/en/faq` devuelven 404 [medido]. El contacto es info@navilens.com.
- Conclusión: no hay integración libre. Para leer sus códigos hace falta su app o un acuerdo con Neosistec.

---

## 2. Alternativas de código abierto

### Familias de AprilTag
Todos los valores de esta tabla salen de los `.c` de AprilRobotics/apriltag [medido].

| Familia | Códigos | Hamming | Anchura hasta el borde negro | Anchura total (celdas) | Borde invertido (datos fuera) | Para carteles de ciudad |
|---|---|---|---|---|---|---|
| tag16h5 | 30 | 5 | 6 | 8 | no | No: muy pocos códigos y muchos falsos positivos |
| tag25h9 | 35 | 9 | 7 | 9 | no | No: muy pocos códigos |
| **tag36h11** | **587** | **11** | 8 | **10** | no | **Sí**: alcance y robustez probados |
| tagCircle21h7 | 38 | 7 | 5 | 9 | sí | No: 85 a 1867 falsos positivos en LabelMe (Krogius, tabla II) |
| tagCircle49h12 | 65535 (el artículo dice 65698) | 12 | 5 | 11 | sí | Posible, pero es más denso |
| tagStandard41h12 | 2115 | 12 | 5 | 9 | sí | Sí, si se pasa de 587 |
| tagStandard52h13 | 48714 | 13 | 6 | 10 | sí | Posible (sin simular) |
| tagCustom48h12 | 42211 | 12 | 6 | 10 | sí, con hueco central | Para marcadores anidados (recursivos) |

### Comparativa
La licencia y la actividad salen de la API de GitHub a 30/11/2026 [medido], salvo donde se indica otra cosa.

| Tecnología | Licencia | Actividad | Web/WASM | Android/iOS | Identificadores | Robustez (fuente) | Esfuerzo | Veredicto |
|---|---|---|---|---|---|---|---|---|
| **AprilTag 3** (AprilRobotics/apriltag) | **BSD-2-Clause** (LICENSE.md, U. Michigan) | v3.4.5 del 29/08/2025; último *push* 07/08/2026; 2636★ | C99 sin dependencias, se compila con Emscripten | En WebView mediante WASM; también en nativo | 30 a 65535, según la familia | Detecta más lejos que AprilTag 2 y ArUco 3 (Krogius, fig. 8); 99,74 % de detección (FMAC 2026); falsos positivos muy bajos (Wang y Olson) | Bajo con arenaxr; medio con una compilación propia | **Elegida** |
| **apriltag-js-standalone** (arenaxr) | **BSD-3-Clause**, más el submódulo BSD-2 | *push* 17/11/2026; 33★ | **WASM ya hecho** (`apriltag_wasm.js/.wasm`) | WebView | Solo `tag36h11` | Pose con `set_tag_size(id, tamaño)`; 150 mm si no se indica | **Bajo** (horas) | **Base recomendada** |
| OpenCV objdetect (ArUco) | Apache-2.0 | muy activo (*push* hoy) | **OpenCV.js trae `ArucoDetector`** [medido en `opencv_js.config.py`]; el peso del paquete no lo he medido | WebView o nativo | 4×4 a 7×7 (50 a 1000), MIP_36h12 y AprilTag 16h5/25h9/36h10/36h11 | 100 % entre 0,5 y 1,5 m (FMAC 2026); en el ángulo, 416 de 1000 fotogramas fallidos a 80° (STag) | Medio, y el paquete pesa | Alternativa si ya se usara OpenCV |
| ArUco 3 (UCO, SourceForge) | **GPLv3 desde la 3.1.0**, con licencia comercial aparte | 3.1.12 | C++ con OpenCV, sin WASM | nativo | diccionarios y marcadores fractales | — | Alto | No: la GPL contagia al APK |
| js-aruco / js-aruco2 | MIT | *push* 03/2024 y 08/2023 | **JS puro** | WebView | ARUCO: 1023 códigos, Hamming 3. **ARUCO_MIP_36h12: 250 códigos, Hamming 12, 8×8** | Sin estudios propios [no verificado] | Bajo | Plan B ligero, pero tiene menos códigos que tag36h11 |
| STag (bbenligiray; fork de ManfredStoiber) | MIT | 12/2023 y 06/2025 | C++ con OpenCV, sin WASM | nativo | HD11: 22.309 · HD13: 2884 · HD15: 766 · HD17: 157 · HD19: 38 | Ángulo de 80° con 4 fallos de 1000 (Benligiray); pero 84,27 % de detección y mal por debajo de 40 px (FMAC) | Alto | No: peor con marcadores pequeños, es decir, lejanos |
| CCTag (alicevision) | MPL-2.0 | *push* 10/2026 | C++ (CUDA opcional), sin WASM | nativo | pocos (anillos concéntricos) [no verificado] | Diseñado para desenfoque y oclusión [no verificado] | Alto | No |
| ChromaTag (CogChameleon) | MIT | 06/2019, parado | no | — | [no verificado] | De color: rápido según sus autores [no verificado] | Alto | No: parado y de color |
| TopoTag (herohuyongtao) | **sin licencia** | 11/2021 | binario | — | — | 57,65 % de detección; solo de 0,5 a 1 m (FMAC) | — | No: no se puede usar legalmente |
| RUNE-Tag (fork artursg) | MIT | 08/2021 | no | — | — | Falla los 1000 fotogramas a 125 cm con 15 cm; 579,9 ms por fotograma de 720p (STag) | — | No |
| Pi-Tag (mpetroff) | sin licencia (el generador de raultron es MIT) | 2019 | no | — | pocos [no verificado] | — | — | No |
| WhyCon / WhyCode | GPL-2.0 (lrse, 2019) / LGPL-2.1 (xldenis, 2024) | poca | no | ROS | pocos, pensado para enjambres de robots [no verificado] | — | Alto | No |
| Chilitags (EPFL) | LGPL-3 (según el README) | 10/2021, parado | no | — | [no verificado] | — | Alto | No |
| JAB Code (color) | MIT (relicenciado; LICENSE) | *push* 04/2026 | C (compilable) | — | es un código de datos, no un marcador | Necesita muchos píxeles por módulo [no verificado] | — | No: es para densidad, no para alcance |
| ARToolKitX / ARToolKit5 / AR.js | LGPLv3 con excepción / LGPLv3 / MIT (AR.js usa artoolkit5) | 11/2026 / 2020 / 06/2026 | sí (jsartoolkit) | sí | marcadores de matriz de 3×3 a 6×6 [no verificado] | — | Medio | No: está orientado a realidad aumentada y pesa más |
| zxing-cpp (QR) | Apache-2.0 | *push* 27/11/2026 | WASM disponible [no verificado] | sí | — | Ver la simulación | Bajo | **Complemento**: un QR en el mismo cartel para quien no tenga la app |
| luka598/apriltag_wasm | sin licencia | 06/2026, 0★ | WASM | — | — | — | — | No: no tiene licencia |

---

## 3. Estudios con cifras
- **Wang y Olson 2016 (AprilTag 2, IROS)** [publicado]: en la base LabelMe, la tasa de falsos positivos por cuadrilátero candidato bajó de 145 en 51.075.971 candidatos (0,000284 %) a 6 en 13.623.725 (0,000044 %). https://april.eecs.umich.edu/media/pdfs/wang2016iros.pdf
- **Krogius, Haggenmiller y Olson 2019 (AprilTag 3, IROS)** [publicado]:
  - `tagStandard41h12` tiene 9×9 celdas, 2115 códigos y Hamming 12, frente a las 10×10 celdas y 587 códigos de `tag36h11`. «Impresa al mismo tamaño, la 9×9 tiene un paso de bit mayor, lo que mejora el alcance».
  - Hay un matiz: ajustadas al máximo *recall*, las dos familias rinden «más o menos igual». Con decimación alta, `41h12` detecta menos, quizá porque el fondo blanco le da a `36h11` un borde efectivo mayor.
  - Un marcador recursivo de 90,2 cm se detectó **de 0,08 a 16,15 m con 640×480**.
  - La figura 8 muestra que AprilTag 3 detecta a más distancia que AprilTag 2 y ArUco 3.
  - Falsos positivos de `41h12` en LabelMe (tabla I): 0, 0, 4 y 44 al corregir 0, 1, 2 y 3 bits.
  - https://april.eecs.umich.edu/media/pdfs/krogius2019iros.pdf
- **Benligiray, Topal y Akinlar 2019 (STag)** [publicado]:
  - A 80° de ángulo de visión, STag falla en 4 de 1000 fotogramas y ArUco en 416 (en todos a 85°). ARToolKit+ no detecta a partir de 70°.
  - Tiempo por imagen de 1280×720 con un núcleo: STag 18,1 ms, ArUco 10,0 ms, RUNE-Tag 579,9 ms y ARToolKit+ 2,6 ms.
  - https://arxiv.org/abs/1707.06292
- **FMAC 2026 (arXiv 2601.07723)** [publicado, preimpresión]:
  - Detección entre 500 y 1500 mm: ArUco (OpenCV 4.13) 100 %, **AprilTag 3.4.5 99,74 %**, STag 84,27 % (mal por debajo de 40 px) y TopoTag 57,65 % (necesita más de 50 px).
  - AprilTag es el más preciso en rotación (unos 0,1°).
  - https://arxiv.org/html/2601.07723v1
- **Kalaitzakis et al. 2021**, *J. Intell. Robot. Syst.* (ARTag, AprilTag, ArUco y STag): el texto completo es de pago, así que **cifras no encontradas**. https://doi.org/10.1007/s10846-020-01307-9
- **Sáez et al. 2020 (NaviLens)**: cifras no encontradas porque no pude descargar el PDF. Su patente da 8,12 m con 20 cm a 720p.
- **Comparación publicada de alcance de un marcador fiducial frente a un QR**: no encontrada, salvo el «12 veces» comercial de NaviLens.

### Simulación propia: alcance relativo frente a un QR [medido, sintético]
- **Montaje**:
  - Imágenes oficiales de `apriltag-imgs`; QR de la URL `https://aquapath.example.es/b/ALC-0001-XYZ` (42 caracteres, nivel M, versión 3, 29 módulos y 37 con la zona de silencio de 4), generado con `qrcode` de Node.
  - Para imitar la cámara a cada distancia: muestreo por área, desenfoque gaussiano, ruido de σ = 4 y 4 desplazamientos subpíxel.
  - Criterio: decodificar en al menos 3 de los 4 desplazamientos, en ese paso y en el siguiente.
  - Detectores: AprilTag 3 C mediante `pupil-apriltags` 1.0.4 (decimación 1, `decode_sharpening` 0,25) y QR con `zxing-cpp` 3.2.0.
  - El guion está en `/tmp/sim/sim.py`.
- **Límites**: no es una cámara real. El ángulo de 60° se modela como un escorzo de 0,5 en horizontal, sin perspectiva.

| Condición | tag36h11: px por celda (px totales) | tagStandard41h12 | tag16h5 | QR v3-M: px por módulo (px totales) | Alcance de tag36h11 frente al QR |
|---|---|---|---|---|---|
| Frontal, nítido | 1,2 (12) | 1,4 (13) | 1,1 (9) | 1,3 (48) | **4,0×** |
| Desenfoque σ = 1 px | 2,3 (23) | 2,4 (22) | 2,1 (17) | 2,4 (89) | **3,9×** |
| Desenfoque σ = 2 px | 4,1 (41) | 4,3 (39) | 3,7 (30) | 4,2 (155) | **3,8×** |
| 60° | 1,9 (19) | 2,4 (22) | 1,8 (14) | 2,6 (96) | **5,1×** |

`tagStandard41h12` queda entre 3,8 y 4,5 veces y `tag16h5` entre 5,3 y 6,7, pero con solo 30 códigos.

**Distancia aproximada** [no verificado: la focal es una suposición]. Con una focal de unos 1000 px para una imagen de 1280 px de ancho (unos 65° de campo horizontal), d ≈ 1000 · L / N, donde L es el lado impreso con el margen blanco y N los px totales de la tabla:
- `tag36h11` de 20 cm: 16,7 m si está nítido, 8,7 m con σ = 1 y 4,9 m con σ = 2.
- Es del mismo orden que los 8,12 m publicados por NaviLens para 20 cm a 720p.
- Para llegar a **15 m con desenfoque moderado** (σ = 1) hacen falta unos **35 cm** de lado, y unos **60 cm** con σ = 2.

---

## 4. Recomendación

**Tecnología**: AprilTag 3, partiendo de la compilación WASM de arenaxr (BSD-3/BSD-2), en un Web Worker, con fotogramas en gris de 1280×720.
- Decimación de 1 a 1,5 y `refine_edges` activado.
- **Como mucho 1 bit corregido** (la biblioteca corrige 2 por defecto): `apriltag_detector_add_family_bits(td, tf, 1)`.
- Confirmación temporal: el mismo identificador en al menos 2 de 3 fotogramas antes de hablar.
- Pose con el tamaño real de cada cartel guardado en el servidor, para decir dirección («a tu derecha») y distancia («unos 6 m»).

**Familia: `tag36h11`**.
- **Alcance**: tiene 10 celdas frente a los 37 módulos del QR con una URL de unos 40 caracteres. Cada celda es 3,7 veces mayor, y en la simulación se lee entre 3,8 y 5,1 veces más lejos al mismo tamaño impreso.
- **Robustez**: Hamming 11 y falsos positivos mínimos.
- **Capacidad**: 587 identificadores bastan para cientos de carteles por ciudad, porque el identificador solo es una clave y el mensaje y la obra viven en el servidor.
- Si se pasa de unos 500 carteles activos, conviene `tagStandard41h12` (2115 códigos, alcance similar), dejando el margen blanco exterior que exige su borde invertido. Hay que probarla antes, porque Krogius vio menos detección con decimación alta.
- Descartadas: `tag16h5` y `tag25h9` (30 y 35 códigos; `16h5` además da muchos falsos positivos) y `tagCircle21h7` (falsos positivos).

**Tamaños orientativos**: unos 20 cm (A4) para leer de 1 a 8 m y de 35 a 40 cm para llegar a 15 m. Hay que validarlos en la calle con 2 o 3 móviles, a pie, sin apuntar y con el móvil a la altura del pecho, porque la persona no apunta.

**Riesgos y mitigaciones**:
1. **Suplantación o choque de identificadores**: `tag36h11` es abierta y la usan robots y realidad aumentada. El servidor guarda dónde está cada cartel y la app comprueba la proximidad GPS; si no cuadra, avisa de «cartel no verificado». Ningún cartel dice que el paso es seguro (principio 1).
2. **Calle**: reflejos y suciedad en las vallas. Impresión mate y de alto contraste, con un margen blanco de al menos una celda.
3. **iOS 15**: WebAssembly SIMD solo llega con Safari 16.4 [no verificado]. El comentario de `app/src/lib/vision.ts` (línea 35) habla de WASM SIMD; MediaPipe resuelve por su cuenta qué variante carga, pero un detector AprilTag compilado a mano no lo hará. Hay que compilar sin SIMD (o tener dos versiones y elegir al arrancar) y medir la CPU y la batería en un Android modesto.
4. **Legal**: nada de cuadrículas de 4 colores ni de los nombres «NaviLens», «Accessible QR» o «Magnet». Si Aguas quisiera usar NaviLens, el titular de la patente es la propia Universidad de Alicante, y eso es una vía de licencia [no verificado].
5. **Inclusión**: el reto pide no depender solo de la app. El mismo cartel debería llevar un QR pequeño con su URL (lo leen las apps de cámara), el texto en lectura fácil y relieve o braille.

**Esfuerzo** [no verificado, estimación]:
- Detector en un Worker partiendo de arenaxr: unas 3–4 h.
- Tabla `balizas` (id, familia, tamaño en mm, latitud, longitud, obra, mensaje) con su acción en `control`: unas 2 h.
- Lectura por voz y vibración: unas 2 h.
- Prueba en la calle: unas 2 h.
- No cabe con garantías antes de las 13:00 de hoy, salvo una demostración mínima.
- Dónde iría: `app/src/lib/balizas.ts` y un worker nuevos, la cámara de `app/src/scan/EnDirecto.tsx` o de la vista de la ciudadanía, y una migración en `supabase/migrations/`.

---

## Fuentes
- Patente EP3561729B1 (y su familia): https://patents.google.com/patent/EP3561729B1/en
- ES2616146 A1 (OEPM): https://consultas2.oepm.es/pdf/ES/0000/000/02/61/61/ES-2616146_A1.pdf
- NaviLens, tecnología: https://navilens.com/en/technology
- NaviLens Accessible QR: https://navilens.com/accessibleqrcode/en
- Visionary (AQR gratuito): https://www.visionary.org.uk/latest/create-your-own-accessible-qr-code-for-free/
- Wikipedia, NaviLens: https://en.wikipedia.org/wiki/NaviLens
- AFB AccessWorld (Dixon, 2023): https://afb.org/aw/24/3/18243
- Accessible EU Centre: https://accessible-eu-centre.ec.europa.eu/navilens-smart-signage-system-inclusive-way-finding-spain_en
- Marca NAVILENS (Justia): https://trademarks.justia.com/792/38/navilens-79238836.html
- Sáez et al. 2020, MVA: https://doi.org/10.1007/s00138-020-01097-y · RUA: https://rua.ua.es/dspace/handle/10045/109040
- AprilTag 3: https://github.com/AprilRobotics/apriltag · imágenes: https://github.com/AprilRobotics/apriltag-imgs
- apriltag-js-standalone: https://github.com/arenaxr/apriltag-js-standalone
- Wang y Olson 2016: https://april.eecs.umich.edu/media/pdfs/wang2016iros.pdf
- Krogius et al. 2019: https://april.eecs.umich.edu/media/pdfs/krogius2019iros.pdf
- STag: https://arxiv.org/abs/1707.06292 · https://github.com/bbenligiray/stag · https://github.com/ManfredStoiber/stag
- FMAC 2026: https://arxiv.org/html/2601.07723v1
- Kalaitzakis et al. 2021: https://doi.org/10.1007/s10846-020-01307-9
- OpenCV (ArUco en OpenCV.js): https://github.com/opencv/opencv/blob/4.x/platforms/js/opencv_js.config.py
- ArUco 3 (UCO): https://www.uco.es/investiga/grupos/ava/portfolio/aruco · https://sourceforge.net/projects/aruco/
- js-aruco / js-aruco2: https://github.com/jcmellado/js-aruco · https://github.com/damianofalcioni/js-aruco2
- CCTag: https://github.com/alicevision/CCTag · ChromaTag: https://github.com/CogChameleon/ChromaTag · TopoTag: https://github.com/herohuyongtao/topotag
- RUNE-Tag: https://github.com/artursg/RUNEtag · Pi-Tag: https://github.com/mpetroff/pi-tag-detector · WhyCon: https://github.com/lrse/whycon · WhyCode: https://github.com/xldenis/whycode
- Chilitags: https://github.com/chili-epfl/chilitags · JAB Code: https://github.com/jabcode/jabcode · artoolkitX: https://github.com/artoolkitx/artoolkitx · AR.js: https://github.com/AR-js-org/AR.js
- zxing-cpp: https://github.com/zxing-cpp/zxing-cpp
