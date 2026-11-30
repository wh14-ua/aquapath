# AquaPath 2 · Demo del lunes 30/11 y entrega

Entrega online: **lunes 30/11 a las 13:00**. Pitch: martes 1/12, 10:00, Parque Científico. Fuentes del reto y de las obras: [investigación](../docs/v2/investigacion-reto-y-obras.md).

## 1. Instalar la app (2 minutos)

**Página pública de descarga (cualquier móvil, sin acceso al repositorio): https://wh14-ua.github.io/aquapath/descargar/** (con QR, tamaño y huella SHA-256 del APK). Versión publicada el 30/11 a las 01:45: **AquaPath 2.0.0 (código 2), SHA-256 `c5d06f82ae5329020e26ffce6e668472883dc4ac4d1f450f5e7e2ab694acb3bd`** (lleva las correcciones de las rondas 4 y 5 del juez; e2e 38/38) (descargada desde la página y comprobada: misma huella, firma v2 válida).

**Android** (7 o posterior; también móviles sin servicios de Google, como la ROM china de Xiaomi):
1. En la página de descarga, «Descargar AquaPath.apk» (o pasa `entregables/AquaPath.apk` por cable, Drive o Telegram).
2. Ábrelo. Android pedirá permitir «Instalar apps desconocidas» para el navegador: acéptalo solo para instalar AquaPath. En Xiaomi (HyperOS/MIUI) puede salir un análisis de seguridad: «Instalar de todos modos».
3. Abre **AquaPath** y concede **Ubicación (precisa)**, **Cámara** y **Micrófono** cuando los pida.
4. Elige tus necesidades (para la demo: «Voy en silla de ruedas») y «Guardar y empezar».

**iPhone** (iOS 15 o posterior), por **TestFlight**: instala TestFlight desde la App Store, abre en el iPhone el correo de invitación «AquaPath Alicante» que llega al Apple ID de la cuenta de desarrollador y pulsa «Ver en TestFlight» → «Instalar». La compilación la firma y sube el flujo «AquaPath iOS» de GitHub Actions (ver §9).

Funciona con datos móviles: mapas (OpenFreeMap), rutas (Valhalla/OpenStreetMap), IA (Gemini en Supabase) y datos compartidos (Supabase, París) están en internet; el portátil no hace falta.

**Riesgo principal de la demo: la IA de Google saturada.** La facturación de Gemini ya está activa (sin cuota diaria), pero el 29/11 entre las 17 y las 19 h el modelo «preview» devolvió errores 503 (saturado) en ráfagas; la función pasa a modelos de reserva. Medido el 29/11: 4–7 s por foto (768–1280 px) y una mediana de 5–6 s por fotograma en el escáner en directo. Si la IA falla en directo, la app lo dice y ofrece «Volver a intentarlo», «Hacer otra foto» y «Avisar sin foto»; el escáner sigue con la visión local y reintenta solo.

**Panel de gestión**: en la app, abajo del todo, «¿Trabajas en la obra? → Panel de gestión», o en el portátil: `cd app && npm run build && npm run preview` y abrir `http://localhost:4173/#/control`. El **código de gestión** está en `app/.env.local` (línea `AQUAPATH_CODIGO_GESTION`); no lo compartas en el vídeo.

## 2. Dónde grabar

| | Sitio | Qué hay (fuente oficial) | Confianza |
|---|---|---|---|
| **1** | **Reyes Católicos, acera sur entre Pintor Aparicio y Portugal** | Ocupación de acera (agua potable) hasta el 5/12 y corte de tráfico. [Previsión del Ayuntamiento, 27/11](https://www.alicante.es/es/contenidos/prevision-cortes-trafico) · [Aguas de Alicante](https://www.aguasdealicante.es/obra-renovacion-saneamiento-reyes-catolicos) | Confirmada en el listado |
| 1b | Reyes Católicos, calzada entre Churruca y Óscar Esplá | Ocupación de calzada (colector) hasta el 11/12 | Confirmada en el listado |
| 2 | Fernando Díaz de Mendoza (San Gabriel) | Acera y calzada ocupadas hasta el 15/12; corte de agua el 30/11 de 9:00 a 12:30 | Muy probable que haya cuadrilla |
| 3 | Calle Jazmín (Carolinas Bajas) | Acera y calzada ocupadas, 8:00–18:00, hasta el 11/12 | Confirmada; ejecutor sin confirmar |

Las dos obras de Reyes Católicos **ya están en AquaPath** con su zona aproximada (dibujada sobre las aceras reales de OpenStreetMap). Al llegar, compruébala y corrígela si hace falta (paso 5 del guion).

Antes de grabar: llega sobre las 8:30, comprueba que las vallas están, graba desde la vía pública, avisa al encargado, **no grabes caras sin permiso** (la app difumina caras y matrículas en las fotos que guarda, pero el vídeo de la demo no) y mide con cinta métrica el paso libre.

## 3. Guion (≈2 min 30 s)

| Tiempo | Plano | Qué se hace | Qué se ve |
|---|---|---|---|
| 0:00 | La acera vallada de Reyes Católicos | «Esta acera está cortada por una obra de Aguas. Para quien va en silla de ruedas, ¿por dónde sigue?» | La barrera real |
| 0:12 | Móvil | Abrir AquaPath | Mapa real, tu posición GPS y «Cerca de ti: Reyes Católicos, acera sur… Aguas de Alicante, hasta el 5 de diciembre» |
| 0:25 | Móvil apuntando a la valla | «¿Puedo pasar por aquí?» → «Hacer una foto» | En unos 5 s: cajas numeradas sobre la foto, veredicto «No pases por aquí» para silla de ruedas, qué no se puede saber con la foto |
| 0:45 | Móvil | «Enviar aviso» | «Aviso enviado. Ya aparece como sin confirmar» |
| 0:52 | Portátil o segundo móvil (panel) | El aviso aparece solo, sin recargar (≈1 s) | Foto con las caras difuminadas, recomendación de la IA («retranquear la valla para dejar 1,50 m…») |
| 1:05 | Cinta métrica en la acera | Medir el paso libre, escribirlo en «Paso libre medido (cm)» y «Confirmar» | El dato pasa de «estimado por la IA» a «medido con cinta» |
| 1:12 | Móvil recorriendo la valla (AquaPath Scan → «Escanear en directo») | Caminar despacio junto a la obra girando el móvil hacia cada lado | Cámara abierta, cajas de lo que ve el móvil, «IA: 2 barreras en 5 s», la lista crece sin repetir y la rosa marca qué direcciones faltan; las barreras claras llegan solas al panel |
| 1:20 | Móvil | Micrófono: «Llévame al Mercado Central sin escaleras» | El asistente busca, calcula y responde en voz: ruta real que **evita la acera cortada**, con «Evitamos: acera cortada» |
| 1:40 | Móvil | Ver la barra de evidencia y «Empezar» | Línea discontinua = solo datos del mapa; instrucciones grandes paso a paso |
| 1:55 | Panel | Obra → «Qué cambiar en esta obra» | Actuaciones ordenadas por prioridad y a quién afecta |
| 2:10 | Panel en la acera alternativa | «Registrar itinerario comprobado» tocando el recorrido que has recorrido | Ese tramo pasa a verde: comprobado en persona (48 h) |
| 2:20 | Móvil | Perfil → «Veo poco o nada» y «Prefiero instrucciones sencillas» | Voz y lectura fácil: «Gira a la derecha. Luego sigue unos 50 metros.» |
| 2:30 | Panel | «Cortes de agua programados» (servicio público de Aguas de Alicante) | Dónde habrá cuadrilla hoy: anticipar la próxima barrera |

Cierre (voz en off): «Datos reales, IA que detecta, personas que confirman y rutas que se recalculan. Lo que no está comprobado, AquaPath lo dice.»

Si algo falla en directo: la IA tarda >15 s → «Cancelar» y «Avisar sin foto»; sin cobertura → el aviso se guarda y se envía solo al volver; sin GPS → tocar en el mapa el punto de salida.

## 4. Prueba con personas (menos de 10 minutos por persona)

Sin explicar la app. Con consentimiento oral, sin grabar la cara. Nadie camina por un sitio no comprobado guiado solo por la app: la persona va acompañada.

1. (1 min) «Elige lo que necesitas para moverte.» Anotar: ¿lo entiende sin ayuda?, tiempo.
2. (2 min) «Busca cómo ir a una farmacia.» Tiempo hasta ver una ruta; nº de toques; ¿entiende «solo datos del mapa»?
3. (2 min) «Estás delante de esta valla: ¿puedes pasar?» (foto). ¿Interpreta bien el veredicto?
4. (2 min) «Avisa de este obstáculo.» ¿Lo consigue sin ayuda?
5. (2 min) Preguntas: ¿qué te sobra?, ¿qué te sería útil de verdad?, ¿te fiarías? Anotar citas literales.

Registro por persona: necesidades, tiempos, errores, ayudas, citas. Con lector de pantalla (TalkBack): repetir 2 y 3.

## 5. Qué funciona de verdad y qué no

**Operativo y comprobado** (pruebas automáticas, navegador real y emulador Android 15 con el APK): mapa real, GPS del móvil, búsqueda de destinos en Alicante (castellano y valenciano), rutas reales Valhalla por perfil (silla de ruedas, visión, paso lento…), obras reales excluidas de las rutas, foto → IA (Gemini) → barreras con cajas → aviso, cámara nativa, difuminado de caras, panel en tiempo real (≈1 s), confirmar/descartar/resolver, recálculo que evita lo confirmado, asistente por voz que usa herramientas reales, avisos sin conexión.

**Operativo, pendiente de validación física**: GPS en la calle (precisión entre aceras), voz (TTS) y reconocimiento de voz en un móvil real, TalkBack, uso con personas, el APK en un móvil físico.

**Escáner en directo (AquaPath Scan → «Escanear en directo»)**: operativo y medido con la cámara simulada de Chrome alimentada con dos vídeos reales de obra que no se usaron para ajustarlo (ver §10). Pendiente de medir en un móvil físico (fps de la visión local con GPU y batería).

**iPhone**: compilación firmada y procesada por Apple en TestFlight (compilación 2, 29/11) y probada en el simulador de iPhone 17 Pro; pendiente de probar en un iPhone físico (cámara, GPS, voz).

**Experimental**: vista 2.5D en Scan (profundidad relativa con Depth Anything V2 calculada en el propio móvil, sin medidas); vídeo en Scan (fotogramas extraídos en el móvil y analizados uno a uno); reconstrucción 3D en CPU con COLMAP + OpenMVS sobre un vídeo real de obra (40/40 imágenes registradas, error 0,48 px, ≈10 min, **sin escala métrica**: ver `experimentos/3d/INFORME.md`; para grabar mañana un vídeo y reconstruirlo: `experimentos/3d/reconstruir.sh video.mp4`); estimación de anchuras por la IA (solo orientativa; la medida que cuenta es la de cinta).

**Fuente externa real**: cortes de agua programados de Aguas de Alicante (su servicio ArcGIS público, no es una integración oficial) en el mapa, en «Cerca de ti» y en el panel.

**No implementado**: integración oficial con NaviLens (en su lugar, balizas AquaPath abiertas: sección 11), integración con los sistemas de Aguas o del Ayuntamiento (las obras se registran a mano o desde el listado público), mapas sin conexión, reconstrucción 3D en el servidor tras el escaneo (el experimento con COLMAP funciona aparte, en un ordenador), enlace público de TestFlight (necesita la revisión beta de Apple).

## 6. Coste (estimación)

IA: `gemini-3-flash-preview` a 0,50 $/M tokens de entrada y 3 $/M de salida ([precios](https://ai.google.dev/gemini-api/docs/pricing)): una foto ≈ 1.900 tokens de entrada y ≈ 800 de salida → **≈ 0,3 céntimos de dólar por foto**; una pregunta al asistente ≈ 0,3 céntimos. Demo: 0 € (nivel gratuito). Supuestos por usuario activo y mes: 20 rutas, 2 fotos, 5 preguntas.

| Usuarios activos | IA | Datos (Supabase) | Rutas | Total aprox. |
|---|---|---|---|---|
| 100 | 2 $ | 0 € (gratuito) | servidor público de OpenStreetMap | **≈ 2 €/mes** |
| 1.000 | 22 $ | 25 $ (Pro) | servidor Valhalla propio ≈ 40 € | **≈ 90 €/mes** |
| 10.000 | 220 $ | ≈ 110 $ | 2 servidores ≈ 80 € | **≈ 400 €/mes** |
| 100.000 | 2.200 $ | ≈ 600 $ | ≈ 300 € + mapas ≈ 100 € | **≈ 3.200 €/mes (0,03 €/usuario)** |

Una inspección de obra con Scan (≈20 fotos, análisis minucioso) ≈ 0,12 $. **Escáner en directo: ≈ 0,03 $ por minuto** medido (8,4 fotogramas por minuto a la IA como mucho, ≈0,34 céntimos cada uno); la visión local del móvil no cuesta nada. Un escaneo de 10 minutos ≈ 0,30 $. El servidor público de Valhalla no es para producción: con más de unos cientos de usuarios hay que montar uno propio.

## 7. Pitch (4 minutos)

1. **El problema (30 s)**: una acera vallada en Reyes Católicos. Quien va en silla de ruedas, ve poco o no oye se entera cuando ya está delante. Y Aguas de Alicante se entera tarde de lo que su obra provoca.
2. **Qué hace AquaPath (60 s)**: el vídeo de la demo. Foto → IA → veredicto para tus necesidades → aviso que llega al panel en un segundo → el personal lo confirma con cinta métrica → las rutas de todo el mundo lo evitan al momento.
3. **Por qué es distinto (45 s)**: (a) cada tramo dice su evidencia: comprobado en persona, solo mapa o avisos sin confirmar; nunca promete accesibilidad que nadie ha comprobado; (b) la IA detecta y propone qué cambiar en la obra; decide una persona; (c) la herramienta es también de Aguas: «Qué cambiar en esta obra», cambios entre inspecciones y sus propios cortes de agua programados para anticipar la próxima barrera.
4. **Accesibilidad para todos (30 s)**: perfiles por necesidades combinables, voz, vibración, lectura fácil con pictogramas, contraste alto, texto grande; sin depender del mapa ni de un solo canal.
5. **Viabilidad (30 s)**: tecnologías abiertas (OpenStreetMap, Valhalla, MapLibre, Supabase); ≈0,3 céntimos por foto; ≈90 €/mes para 1.000 usuarios. APK descargable desde una página pública e iPhone en TestFlight (por ahora, con invitación del equipo); una sola base para web, Android e iOS.
6. **Qué falta y cómo lo haríamos (30 s)**: pruebas con personas y con el personal de obra (protocolo preparado), integración con las órdenes de trabajo de Aguas, servidor de rutas propio, medida métrica en 3D en servidor (MapAnything o Depth Anything 3) y escáner con guía por voz (Gemini Live).

## 8. Tecnologías y licencias

| Pieza | Para qué | Licencia |
|---|---|---|
| React, Vite, TypeScript | App web y APK | MIT · Apache-2.0 |
| Capacitor y plugins (GPS, cámara, voz, vibración) | App Android nativa | MIT |
| MapLibre GL JS | Mapa | BSD-3-Clause |
| OpenFreeMap / OpenMapTiles + OpenStreetMap | Teselas y datos del mapa | Datos ODbL © OpenStreetMap contributors |
| Valhalla (servidor público de FOSSGIS) | Rutas peatonales y en silla de ruedas, exclusión de obras | MIT (software); uso del servidor público según su política |
| Photon (komoot) | Búsqueda de destinos | Apache-2.0 (software); API pública de uso razonable |
| Turf.js | Geometría (zonas, distancias) | MIT |
| Supabase (PostgreSQL + PostGIS, Storage, Realtime, Edge Functions) | Backend | Apache-2.0 (cliente) · PostGIS GPL-2.0 (servidor) |
| Gemini (Google) | Análisis de fotos y asistente | Servicio comercial (Términos de la API de Gemini) |
| transformers.js + ONNX Runtime Web + Depth Anything V2 small | Profundidad en el móvil | Apache-2.0 · MIT · Apache-2.0 |
| MediaPipe Tasks Vision 1.2.3 + EfficientDet-Lite0 (int8) | Visión local continua del escáner (personas, vehículos, mobiliario), empaquetada en la app, sin servicios de Google | Apache-2.0 |
| GitHub Actions (macOS) + API de App Store Connect | Compilar, firmar y subir la app de iPhone a TestFlight sin Mac | Servicio (minutos de Actions del plan) |
| imagescript | Pixelado de caras y matrículas | MIT |
| Atkinson Hyperlegible Next | Tipografía | OFL-1.1 |
| COLMAP · OpenMVS (experimento 3D) | Reconstrucción 3D | BSD-3-Clause · AGPL-3.0 (ojo si se ofrece como servicio) |
| Playwright, axe-core, Vitest | Evaluación | Apache-2.0 · MPL-2.0 · MIT |
| Aguas de Alicante, ArcGIS «CortesProgramadosWeb» | Cortes de agua programados | Servicio público de su visor; no es una API documentada: pedir permiso para uso continuado |

## 9. iPhone

- **Instalar**: TestFlight (ver §1). Hoy la prueba es **interna**: la ve el Apple ID del equipo de desarrollador (grupo «Equipo AquaPath»). Para que cualquier iPhone la instale con un enlace público (`testflight.apple.com/join/…`) hace falta la **revisión beta de Apple** (suele tardar menos de 24–48 h): en App Store Connect → AquaPath Alicante → TestFlight → «Pruebas externas» → «+», añadir la compilación, rellenar la información de prueba (contacto con teléfono) y «Enviar a revisión»; después, «Activar enlace público».
- **Nueva compilación**: GitHub → Actions → «AquaPath iOS» → «Run workflow». El flujo comprueba las credenciales, compila en macOS, crea un certificado de distribución **temporal** con la API de App Store Connect, firma, verifica y sube el IPA, espera el procesado de Apple, lo da al grupo interno y revoca el certificado. Secretos: `APPLE_TEAM_ID`, `ASC_KEY_ID`, `ASC_ISSUER_ID`, `ASC_KEY_P8`. Coste: minutos de macOS del plan de GitHub (≈15 min por compilación; en repositorios privados cuentan ×10).
- **Verificado**: compilaciones 2, 3, 5, 6 y 7 firmadas (IPA de 9 MB, perfil App Store), procesadas por Apple como «VALID» en ≈2 min. La **7** (30/11, 01:32) es la de la demo: lleva las correcciones de las rondas 4 y 5 del juez y la visión local del escáner por CPU en iOS (WebGL solo para el mapa). La 5 (00:09) llevaba: escáner con los arreglos del juez 3, voz de reserva, compatibilidad con iOS 15–17.3 y protección del mapa. En el simulador de CI la pantalla principal ya funciona con el aviso «Este móvil no puede dibujar el mapa…» (antes la página quedaba en blanco porque iOS la cerraba tras varias caídas del proceso gráfico). En el simulador de iPhone 17 Pro (Xcode 26.6): arranca, perfil guardado, barra de estado legible y pantalla principal. Info.plist con textos de cámara, ubicación, micrófono, voz, movimiento y galería; manifiesto de privacidad; sin cifrado propio.
- **No verificado sin un iPhone físico**: el mapa no se pinta en el simulador de GitHub Actions porque el proceso gráfico de WebKit se cae en esa máquina virtual (`GPUProcessProxy::gpuProcessExited: reason=Crash`), así que el mapa (WebGL) queda por comprobar en un iPhone real, igual que la cámara (el simulador no tiene), el GPS real, el micrófono y VoiceOver. Si un móvil no puede dibujar el mapa, la app ahora lo dice y la búsqueda, la ruta y la navegación paso a paso siguen funcionando (probado con Chrome sin WebGL).
- **Enlaces `aquapath://`** (p. ej. un QR en la valla: `aquapath://scan/directo`): iOS pregunta «¿Abrir en AquaPath?» antes de abrirlos, como con cualquier app.

## 10. Escáner en directo: cómo funciona, medidas y alternativas

**Arquitectura híbrida** (todo en el móvil salvo la IA y el panel; no usa servicios de Google ni ARCore, que no existen en la ROM china de Xiaomi):
1. Cámara trasera a pantalla completa (`getUserMedia`), con la pantalla siempre encendida mientras escanea.
2. **Visión local continua** (MediaPipe EfficientDet-Lite0 en WebAssembly): personas, vehículos y mobiliario con **seguimiento entre fotogramas** y cajas sobre el vídeo. Mide su propio coste: si la GPU del móvil va lenta pasa a CPU, y se pausa antes que congelar la pantalla.
3. **Selección automática de fotogramas** para la IA: solo si hay luz, no está movido (nitidez, movimiento relativo a la escena, giroscopio) y aporta algo (escena nueva, giro ≥30°, ≥6 m recorridos o balizamiento a la vista), con una llamada a la vez y tope de 10 por minuto.
4. **IA en la nube** (Gemini por la función `ia`): barreras con cajas, gravedad y a quién afectan; las caras y matrículas se difuminan antes de guardar.
5. **Consolidación sin duplicados**: mismo tipo, a menos de 12 m y mirando hacia el mismo lado = mismo hallazgo (suma vistas). Va al panel **una sola vez**, como «detectado», cuando se ha visto dos veces o bloquea con confianza alta; sin conexión, se guarda y se envía al volver.
6. **Cobertura y modelo 2D**: rosa de 8 direcciones (brújula) con lo que falta por mirar, plano del recorrido (GPS) con cada hallazgo en la dirección en que se vio, último fotograma analizado con sus cajas, voz opcional y resumen con métricas al terminar. El personal confirma después, con su código.

**Medidas** (29/11, Chrome real con cámara simulada; vídeos CC de `evaluacion/videos/`, que no se usaron para ajustar):

| Vídeo | Fotogramas a la IA | Latencia (mediana · máx.) | Hallazgos distintos | Avistamientos agrupados | Coste |
|---|---|---|---|---|---|
| Chicago, acera cerrada (vallas, bidones, conos) | 7 en 50 s (8,4/min) | 6,0 s · 10,4 s | 7 (valla, acera cortada, sin paso alternativo, paso estrecho…) | 5 | 0,029 $/min |
| Liubliana, zanja con excavadoras | 7 en 50 s (8,4/min) | 5,3 s · 7,4 s | 4 (zanja, maquinaria, acera cortada, falta señalización) | 15 | 0,029 $/min |

**Medidas del juez independiente** (ronda 4, 30/11 00:10–00:40, `evaluacion/escaner.mjs` con 4 vídeos, uno de ellos —Saint-Étienne— nunca visto por quien construye): cámara siempre activa (≥4,73 s de vídeo por cada 5 s), primer envío a la IA a los 1,6 s, 96/96 fotogramas respondidos con mediana de 3,8–4,4 s, ≤10 fotogramas por minuto, precisión del 86–100 %, **12/12 barreras evidentes detectadas**, todo lo detectado en el panel en 77–501 ms (sin errores 429), tarea más larga del navegador ≤341 ms; coste ≈0,036–0,039 $/min según la app. Nota global de la ronda 4: **63/100, no rechazado** (`evaluacion/ultima-evaluacion.md`); sus defectos D-23c, D-26, D-28, D-29, D-30, D-31 y D-32 se corrigieron después (30/11, 00:45).

En ese ordenador sin GPU la visión local fue a ≈2 fps (CPU emulada); en un móvil con GPU se espera bastante más: **pendiente de medir en el Xiaomi**. La e2e completa del juez se superó sin regresiones con el escáner integrado.

**APIs comerciales revisadas** (precios del 29/11; detalle y enlaces en `docs/v2/investigacion-escaner.md`): ninguna es claramente mejor para detectar barreras en directo con un JSON fiable.
- **Gemini Live** (`gemini-3.8-live`): solo responde en audio (el texto llega como transcripción), sesiones de 2 min con vídeo sin compresión y cobra todo el contexto en cada turno: **≈0,20 $/min** más el audio, frente a ≈0,03 $/min de AquaPath. Útil más adelante para una guía por voz.
- **3D comercial**: KIRI Engine API, 1 $ por captura (mínimo 500 créditos); Niantic Spatial, 50 $/mes por 105.000 créditos (≈58 min de escaneo); Polycam no tiene API pública; Luma cerró la captura 3D. Para AquaPath, el 3D iría en servidor con modelos abiertos (MapAnything o Depth Anything 3, Apache-2.0) cuando haga falta medir.

Capturas reales en `entregables/capturas/` (APK en el emulador Android 15, Chrome real y el panel).

## 11. Balizas AquaPath (alternativa abierta a NaviLens)

Carteles con un marcador AprilTag 3 (BSD) que el móvil lee de lejos, sin apuntar, varios a la vez y sin conexión; la app dice qué es, hacia dónde está y a cuántos metros, y guía con pitidos hasta la baliza. Detalles, pruebas y límites: [`docs/v2/balizas.md`](../docs/v2/balizas.md); cifras medidas: [`docs/v2/balizas-resultados.md`](../docs/v2/balizas-resultados.md).

- **Imprimir**: [`entregables/balizas/balizas-todas.pdf`](balizas/balizas-todas.pdf) (8 páginas A4) **al 100 %**; el cuadrado negro debe medir 16 cm. Balizas 1–7 de demostración; la 8 está desactivada a propósito.
- **Demo (1 minuto)**: pegar 2–3 carteles en la pared. Abrir «Buscar balizas con la cámara», empezar a 6–8 m y caminar sin apuntar. La app anuncia las balizas, de la más cercana a la más lejana. Con «Guíame hasta aquí» en la 7 se llega con los pitidos. Después, en el panel (pestaña «Balizas»), cambiar el mensaje de la 7 y volver a escanear: dice el texto nuevo sin reimprimir. La 8 dice que está desactivada.
- **Sin la app**: el QR pequeño de cada cartel abre su ficha en `https://wh14-ua.github.io/aquapath/#/b/<n>`.

