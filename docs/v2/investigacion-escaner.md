# Investigación: escáner de obras en directo (AquaPath) · 29-11-2026

**Entorno:** Capacitor 8 + React sobre Android WebView (Xiaomi 17 con HyperOS China, **sin GMS**) e iOS WKWebView. Visión local en JS/WASM, Gemini sobre fotogramas elegidos, sensores y Supabase para consolidar. **Fuentes:** documentación oficial, npm, código de Capacitor, Chromium y WebKit, y la API de Hugging Face para los tamaños. **[NV]** = no verificado; «estimación» = cálculo propio. Las páginas `ai.google.dev/gemini-api/docs/*` redirigen ahora a `aistudio.google.com/docs/*`.

**Resumen:** la Live API ya no sirve para recibir texto o JSON en directo: todos sus modelos conversacionales responden solo en AUDIO y cobran el contexto en cada turno. Lo viable esta noche es MediaPipe en el móvil y `generateContent` por fotograma clave desde la función `ia`.

## 1. Gemini Live API
- **Modelos con vídeo** (fotogramas JPEG/PNG, máx. 1 fps): `gemini-3.8-live` y `gemini-3.8-live-extended-thinking` (GA desde 15-09-2026), `gemini-3.1-flash-live-preview` y `gemini-2.5-flash-native-audio-preview-12-2025` (se retira el 31-03-2027). El texto solo llega por `outputAudioTranscription`: «The native audio models only support `AUDIO` response modality» ([capabilities](https://aistudio.google.com/docs/live-api/capabilities)). Los Live con salida TEXT se apagaron el 09-12-2025 ([deprecations](https://aistudio.google.com/docs/deprecations)); solo queda `gemini-robotics-er-2-streaming-preview`, en preview y para robótica.
- **Protocolo:** `wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContent?key=…`; con token efímero, `…BidiGenerateContentConstrained?access_token=<token>`. Primero `setup` y esperar `setupComplete`; luego `realtimeInput` (video/audio/text), `clientContent` y `toolResponse`. El servidor manda `serverContent`, `toolCall`, `toolCallCancellation`, `goAway`, `sessionResumptionUpdate` y `usageMetadata` ([referencia](https://aistudio.google.com/api-reference/live)). `setup` no admite `responseSchema`, así que el JSON llega como argumentos de una función.
- **Tokens efímeros** (sirven para no meter la clave en la app): `POST https://generativelanguage.googleapis.com/v1beta/auth_tokens` con la cabecera `x-goog-api-key` ([ephemeral-tokens](https://aistudio.google.com/docs/live-api/ephemeral-tokens)). Parámetros: `uses` (1 por defecto), `expireTime` (30 min), `newSessionExpireTime` (60 s) y la configuración bloqueada; el SDK la llama `liveConnectConstraints` y la referencia REST `bidiGenerateContentSetup` (hay que probar cuál acepta [NV]).
  - SDK `@google/genai` 3.6.1: `ai.authTokens.create({config:{uses:1, expireTime, newSessionExpireTime, liveConnectConstraints:{model, config}}})`; en Python, `client.auth_tokens.create(...)`. Solo sirven para Live, y tanto Live como los tokens siguen en «preview».
- **Funciones durante la sesión:** sí. Llega `toolCall` y se responde con `toolResponse.functionResponses[{id,name,response}]`. En 3.8 Live son NON_BLOCKING por defecto, con `scheduling` SILENT, WHEN_IDLE o INTERRUPT; 3.1 Flash Live solo admite llamadas síncronas. `googleSearch` disponible ([tools](https://aistudio.google.com/docs/live-api/tools)).
- **Vídeo:** como mucho 1 fps. Los fotogramas solos no abren turno: hay que mandar también texto o audio. En Gemini 3, cada fotograma de vídeo son 70 tokens (LOW/MEDIUM) o 280 (HIGH); una imagen suelta, 280/560/1120 ([media-resolution](https://aistudio.google.com/docs/media-resolution)). El ejemplo oficial usa 640×480, JPEG 0,8 y 1 fps.
- **Precios** (USD por 1M tokens, [pricing](https://aistudio.google.com/docs/pricing)). Cobro por turno: «The API charges you per turn for all tokens present in the session context window» ([best-practices](https://aistudio.google.com/docs/live-api/best-practices)).

| Modelo | Entrada texto | Entrada audio | Entrada imagen/vídeo | Salida texto | Salida audio |
|---|---|---|---|---|---|
| 3.8 Live | 0,75 | 3,00 | 1,00 | 4,50 | 12,00 |
| 2.5 native audio | 0,50 | 3,00 | 3,00 | 2,00 | 12,00 |
- **Coste por minuto de vídeo (estimación):** con solo los tokens nuevos, 1 fps × 70 tokens = 4.200 tokens/min, **≈ $0,004/min** ($0,016 con 258 tokens por fotograma). Cobrando el contexto en cada turno (uno cada 5 s, ventana de 8k–25k), **≈ $0,20/min**. A eso se suma el audio de salida con su transcripción; el texto de salida cuesta $0,0045 por cada 1.000 tokens.
- **Límites** ([session-management](https://aistudio.google.com/docs/live-api/session-management)): audio+vídeo, 2 min sin compresión (solo audio, 15 min); con `contextWindowCompression.slidingWindow`, ilimitado. La conexión dura ~10 min (aviso `goAway`) y el handle de `sessionResumption` vale 2 h. Contexto de 128k en los modelos de audio nativo. Sesiones concurrentes por tier: solo constan en AI Studio [NV].
- **Desde el WebView:** funciona; es el modo cliente-servidor previsto, con WebSocket nativo y `access_token` en la URL ([ejemplo oficial](https://github.com/google-gemini/gemini-live-api-examples)). El WebSocket no pasa por CORS [NV]. El móvil conecta directamente con Google: la API no da servicio en China continental ni en Hong Kong ([regiones](https://ai.google.dev/gemini-api/docs/available-regions)), en España sí.
```js
// Edge Function (Deno): token de un uso con el modelo fijado; la app abre …BidiGenerateContentConstrained?access_token=<name>
const r = await fetch('https://generativelanguage.googleapis.com/v1beta/auth_tokens', { method: 'POST', headers: { 'x-goog-api-key': Deno.env.get('GEMINI_API_KEY')!, 'content-type': 'application/json' },
  body: JSON.stringify({ uses: 1, expireTime: new Date(Date.now() + 18e5).toISOString(), newSessionExpireTime: new Date(Date.now() + 6e4).toISOString(), bidiGenerateContentSetup: { model: 'models/gemini-3.8-live' } }) })
```
```json
{"setup":{"model":"models/gemini-3.8-live","generationConfig":{"responseModalities":["AUDIO"],"mediaResolution":"MEDIA_RESOLUTION_LOW"},"outputAudioTranscription":{},
 "systemInstruction":{"parts":[{"text":"Detecta vallas, conos, zanjas y andamios; llama a reportar_obra."}]},"sessionResumption":{},
 "tools":[{"functionDeclarations":[{"name":"reportar_obra","parameters":{"type":"OBJECT","properties":{"elementos":{"type":"ARRAY","items":{"type":"STRING"}}},"required":["elementos"]}}]}],
 "contextWindowCompression":{"triggerTokens":25000,"slidingWindow":{"targetTokens":8000}}}}
{"realtimeInput":{"video":{"mimeType":"image/jpeg","data":"<JPEG en base64>"}}}
{"realtimeInput":{"text":"¿Qué hay delante?"}}
```
Son tres mensajes separados: la configuración, el fotograma y un texto para abrir el turno. `mediaChunks` está obsoleto (la referencia dice «DEPRECATED: Use one of audio, video, or text»).

## 2. MediaPipe Tasks Vision (web), ya integrado en `app/src/lib/vision.ts`
- **Versión:** `@mediapipe/tasks-vision` **1.2.3** (11-11-2026; pasó de 0.10.35 a 1.0.0 en julio de 2026), Apache-2.0. `vision_wasm_internal.wasm` ocupa 14,7 MB y ya no hay variante sin SIMD, así que exige WASM SIMD (deducido del paquete).
- **Sin GMS:** solo necesita WASM y WebGL2, o CPU. Todo se puede servir en local con `FilesetResolver.forVisionTasks('./mediapipe/wasm')` y `modelAssetPath`/`modelAssetBuffer` ([setup web](https://developers.google.com/edge/mediapipe/solutions/setup_web)).

| ObjectDetector | Entrada | int8 | fp16 | fp32 | Pixel 6 nativo CPU / GPU |
|---|---|---|---|---|---|
| EfficientDet-Lite0 | 320² | 4,6 MB | 7,3 MB | 13,8 MB | int8 29 ms · fp16 54 / 28 ms |
| EfficientDet-Lite2 | 448² | 7,5 MB | 12,1 MB | 23,1 MB | int8 71 ms · fp16 199 / 47 ms |
| SSD MobileNetV2 | 256² | — | 5,9 MB | 11,3 MB | fp16 37 / 28 ms |
- **Latencias:** las oficiales son solo nativas ([object_detector](https://developers.google.com/edge/mediapipe/solutions/vision/object_detector)); no hay FPS publicados en web móvil [NV]. Hay que medirlo en el Xiaomi (estimación: 10–20 fps con Lite0).
- **Clases COCO-80 útiles:** person, bicycle, car, motorcycle, bus, truck, traffic light, stop sign, fire hydrant, bench y parking meter (`categoryAllowlist`). **No hay ninguna de obra**: cono, valla, barrera, zanja, andamio, excavadora, escalera ni bordillo.
- **Segmentador y caras:** DeepLab-v3 trabaja a 257², pesa 2,8 MB y tiene 21 clases VOC (solo sirve «person»); en Pixel 6, 124 / 103 ms. BlazeFace short-range (128², 0,23 MB, 2,9 ms en CPU) está pensado para caras a ≤2 m; en la calle hay que usar **full-range** (192², 1,08 MB).
- **Riesgos:** en [#5618](https://github.com/google-ai-edge/mediapipe/issues/5618), el modo VIDEO no detectaba nada con WebView 91 y se arregló con WebView 128, así que hay que exigir versión mínima. En [#6142](https://github.com/google-ai-edge/mediapipe/issues/6142), el segmentador por GPU fallaba en iOS; ya está corregido. Model Maker 0.2.1.4 (abril de 2024, Python ≤3.10) está en la práctica sin mantener.

## 3. Detectores de vocabulario abierto en navegador (transformers.js 4.3.2 · onnxruntime-web 1.31.1)
| Modelo (ONNX en HF) | q4f16 | q8 | fp32 | Licencia |
|---|---|---|---|---|
| OWL-ViT B/32 (`Xenova/owlvit-base-patch32`) | 127 MB | 155 MB | 612 MB | Apache-2.0 |
| OWLv2 B/16 (`Xenova/owlv2-base-patch16-ensemble`) | 128 MB | 155 MB | 614 MB | Apache-2.0 |
| Grounding DINO tiny (`onnx-community/grounding-dino-tiny-ONNX`) | 151 MB | 204 MB | 719 MB | Apache-2.0 |
| YOLO-World v2-s (export con `set_classes`) | — | — | ≈ 51 MB | **AGPL-3.0** (Ultralytics) / GPL-3.0 (AILab) |
- **Latencia en móvil:** ninguno la publica [NV]. Pesan 127 MB o más, son ViT-B y en el WebView el WASM va **sin hilos** (§6), así que no son viables en continuo; como mucho, una consulta cada varios segundos con WebGPU (estimación).
- **YOLO-World y YOLOE:** solo las variantes `worldv2` exportan con vocabulario fijo ([docs](https://docs.ultralytics.com/models/yolo-world/)). La AGPL obliga a publicar el código de la app y del servicio, o a comprar la licencia Enterprise.
- **Detector propio con licencia permisiva** (no da tiempo hoy): RF-DETR Nano (Apache-2.0, 19 MB en q4f16) o D-FINE nano (4,5 MB en q8), entrenados con ROADWork (CMU, ICCV 2025: conos, bidones, barreras, vallas, señales y operarios; ODC-By con una parte CC BY-NC-SA; [repo](https://github.com/anuragxel/roadwork-dataset)). Para zanja, andamio, escalera y bordillo no encontré ningún dataset con licencia verificada.

## 4. Profundidad en el navegador
- **Depth Anything V2 Small** (24,8 M, Apache-2.0; Base y Large son CC BY-NC): ONNX de 19 MB en q4f16, 27 MB en q8, 50 MB en fp16 y 99 MB en fp32 ([HF](https://huggingface.co/onnx-community/depth-anything-v2-small)). No hay latencia publicada en navegador móvil [NV]. Como referencia nativa, en Snapdragon 8 Gen 3 a 518²: 34 ms en ONNX fp32 y 19 ms en w8a16 ([Qualcomm](https://huggingface.co/qualcomm/Depth-Anything-V2)).
- **Alternativas:** Distill-Any-Depth Small (24,8 M, MIT); DA3-Small (Apache-2.0, 29 MB en q8, 90–113 ms a 322 px en hardware no indicado); Video Depth Anything Small (28 M, Apache-2.0, estable entre fotogramas); MiDaS v2.1 small (67 MB). Con escala métrica: DA V2 Metric Outdoor Small (licencia no declarada [NV]) y Metric3D ViT-S (76 MB en fp16).
- **Para qué sirve:** la profundidad relativa en el móvil indica «hay hueco o desnivel», no centímetros. La anchura libre se estima en el servidor o con una referencia de tamaño conocido.

## 5. Segment Anything en el navegador
- **En el móvil:** SlimSAM-77 (5,5 M) pesa 8,9 MB de codificador en q8 más 4,9 MB de decodificador. SAM 2.1 hiera-tiny pesa 28,5 MB de codificador en q4f16 (134 MB en fp32) más 4,6 MB de decodificador. MobileSAM (9,7 M) tarda 12 ms en GPU de escritorio. EdgeSAM supera 30 fps en iPhone 14 nativo, pero su licencia S-Lab puede no permitir uso comercial [NV]. La latencia del codificador en navegador móvil no está publicada [NV].
- **En el servidor:** SAM 3 (Meta, 848 M) segmenta a partir de **texto** y su licencia SAM permite uso comercial. Tarda 30 ms por imagen en una H200, y fal.ai lo ofrece a $0,005 por imagen ([fal](https://fal.ai/models/fal-ai/sam-3/image)).

## 6. Xiaomi 17 con HyperOS China (sin GMS)
- **WebView:** no hay documentación de qué paquete ni qué Chromium trae la ROM china, ni de cómo se actualiza sin Play Store [NV]. Hay que mirarlo en el móvil (`adb shell dumpsys webviewupdate`, `navigator.userAgent`) y exigir Chromium ≥128 (#5618).
- **Cámara:** Capacitor 8 ya concede `getUserMedia` en `BridgeWebChromeClient.onPermissionRequest`, que pide CAMERA en tiempo de ejecución ([código](https://github.com/ionic-team/capacitor/blob/8.x/android/capacitor/src/main/java/com/getcapacitor/BridgeWebChromeClient.java)). La app corre en `https://localhost`, que es contexto seguro.
- **WASM y GPU:** SIMD desde Chrome 91 y WebGL2 desde 58 (WebView sigue a Chrome). **No hay hilos WASM**: WebView no admite COOP/COEP, así que no hay `SharedArrayBuffer` y ONNX Runtime Web corre en un solo hilo. WebGPU está en Chrome Android desde la 121; en WebView solo consta el «compatibility mode» desde la M146 [NV si está completo]. Se detecta con `navigator.gpu?.requestAdapter()`.
- **Sensores:** WebView concede siempre SENSORS, así que `deviceorientation` y `devicemotion` funcionan sin diálogo ([aw_permission_manager.cc](https://github.com/chromium/chromium/blob/main/android_webview/browser/aw_permission_manager.cc)). `deviceorientationabsolute` da el rumbo.
- **GPS sin GMS:** `navigator.geolocation` usa el `LocationManager` del sistema cuando no hay Play Services ([LocationProviderFactory.java](https://github.com/chromium/chromium/blob/main/services/device/geolocation/android/java/src/org/chromium/device/geolocation/LocationProviderFactory.java)), y Capacitor responde a `onGeolocationPermissionsShowPrompt`. `@capacitor/geolocation` 8.2.6 trae `enableLocationFallback`, activo por defecto, que también pasa a `LocationManager` ([CHANGELOG](https://github.com/ionic-team/capacitor-geolocation/blob/main/CHANGELOG.md)). `dispositivo.ts` ya cae a `navigator.geolocation`.
- **ARCore y WebXR:** el Xiaomi 17 solo figura en la lista global, no en la de China ([dispositivos ARCore](https://developers.google.com/ar/devices)). Android WebView no implementa WebXR, así que no hay AR posible.
- **Voz:** el reconocimiento de voz de WebView necesita el servicio de Google y falla sin GMS. `@capacitor-community/speech-recognition` depende del reconocedor del sistema [NV en Xiaomi]. Alternativas: Whisper o Moonshine con transformers.js, Vosk/sherpa-onnx, o mandar el audio a Gemini a través del servidor.

## 7. iOS WKWebView
- **Cámara:** `getUserMedia` desde iOS 14.3. Capacitor 8 (iOS ≥15) concede cámara, orientación y movimiento en `WebViewDelegationHandler` y activa el vídeo en línea ([código](https://github.com/ionic-team/capacitor/blob/8.x/ios/Capacitor/Capacitor/WebViewDelegationHandler.swift)). Faltan `NSCameraUsageDescription` y `<video playsinline muted>`. `capacitor://localhost` es contexto seguro.
- **Sensores:** `DeviceOrientationEvent.requestPermission()` y `DeviceMotionEvent.requestPermission()` tienen que llamarse **dentro de un toque**; sin gesto no hay eventos. El rumbo sale de `webkitCompassHeading`.
- **Gráficos:** WebGL2 desde Safari 15 y WASM SIMD desde 16.4. WebGPU viene activado por defecto en iOS 26, también en WKWebView ([Apple](https://developer.apple.com/forums/thread/770862)). Los hilos WASM requieren aislamiento cross-origin [NV en `capacitor://`].
- **MediaPipe:** funciona con WebGL2. Riesgos: se pierde el contexto WebGL al pasar a segundo plano y el proceso GPU se cae en iOS 26.4 ([foro](https://developer.apple.com/forums/thread/822200)), así que hay que reiniciar el detector en `visibilitychange`. No hay cifra oficial del límite de memoria de WKWebView [NV].

## 8. Escaneo espacial y reconstrucción desde vídeo
- **WebXR:** no está en Android WebView, no funciona sin ARCore y tampoco hay en Safari ni WKWebView de iPhone (solo visionOS). Descartado.
- **Open source, con licencias comerciales:** **MapAnything** (Meta; pesos `map-anything-apache` Apache-2.0, métrico, exporta a COLMAP), **Depth Anything 3** (pose y profundidad desde vídeo; Small y Base Apache-2.0), **VGGT-1B-Commercial** (con aprobación) y COLMAP 4.x (BSD, con GLOMAP; ya se usa en `experimentos/3d`).
- **Open source, no comerciales o copyleft:** VGGT-1B (CC BY-NC), MASt3R-SLAM (15 fps en RTX 4090; CC BY-NC-SA), ORB-SLAM3 (GPLv3, monocular-inercial), π³ y StreamVGGT (pesos CC BY-NC). En navegador, AlvaAR (SLAM en WASM, GPLv3).
- **APIs comerciales:** Polycam no tiene API pública de procesado (solo Enterprise). Luma cerró la captura 3D (Flythroughs y Genie, 01-01-2026). KIRI Engine cobra $1 por captura con un mínimo de 500 créditos ([api](https://www.kiriengine.app/api)). Niantic Spatial cobra 1.800 créditos por minuto de escaneo; el plan Pro cuesta $50/mes por 105k créditos ([precios](https://www.nianticspatial.com/pricing)). World Labs Marble sale a ≈ $1,20 por mundo, pero es generativo y no métrico.

## RECOMENDACIÓN para implementar esta noche
**Móvil (WebView; la visión es local y no necesita GMS ni red):**
1. **Cámara:** `getUserMedia({video:{facingMode:'environment', width:1280, height:720}})`. Al abrir, comprobar Chromium (≥128 en el UA), SIMD, WebGL2 y `navigator.gpu`; si algo falla, volver al modo «foto a foto» actual.
2. **MediaPipe 1.2.3** (ya en `vision.ts`): EfficientDet-Lite0 int8 a 5–10 Hz para avisar al instante de personas, bicis y vehículos, y **FaceDetector full-range** para difuminar caras **antes** de enviar.
3. **Selector de fotogramas clave en JS** (sin ML): como mucho uno cada 2 s, y solo si es nítido (varianza del laplaciano a 160×90), estable (`devicemotion.rotationRate` < ~30 °/s) y nuevo (dHash distinto, ≥4 m de GPS o giro >25°). Se envía como JPEG de 768 px de lado largo y calidad 0,7.
4. **Sensores con cada fotograma:** lat/lon con su precisión, rumbo (`deviceorientationabsolute`/`webkitCompassHeading`), inclinación y hora.

**Servidor (Supabase, función `ia`):**
5. **Acción nueva `escanear`**, con su propio límite (los 40/h por IP de `analizar` se agotan en 80 s de escaneo). Usa `generateContent` con `gemini-3-flash-preview` (reserva `gemini-3.1-flash-lite`), razonamiento bajo y `mediaResolution` MEDIUM (560 tokens). `responseSchema`: `[{clase ∈ {valla, cono, barrera, zanja, andamio, excavadora, escalera, bordillo, otro}, box_2d 0–1000, confianza, invade_acera, anchura_libre_m|null}]`, más cajas de caras y matrículas.
6. **Consolidación:** guardar las detecciones por sesión (sin imagen o difuminada) y agruparlas por clase, radio de 8–10 m y rumbo. Con ≥2 fotogramas o confianza ≥0,7, crear o actualizar un obstáculo «detectado», nunca «confirmado» (principio 3).
7. **Evaluación:** con `evaluacion/videos/` y la cámara simulada de Chrome (ver su FUENTES.md). Se ajusta con el vídeo de desarrollo y se mide con los independientes.

**Fuera de esta noche:** Gemini Live (solo AUDIO, contexto re-facturado, sesiones de 2 min sin compresión y todavía en preview), que queda para una «guía por voz» con token efímero (§1). Tampoco entran transformers.js de vocabulario abierto, SAM, profundidad ni 3D (que iría en servidor con GPU: MapAnything-apache o DA3).

**Coste por minuto de escaneo** (estimación con los precios de [pricing](https://aistudio.google.com/docs/pricing)):

| Opción | Supuestos | $/min |
|---|---|---|
| Recomendada: `gemini-3-flash-preview` ($0,50 / $3,00 por 1M) | 30 fotogramas/min; entrada 560 imagen + 600 prompt; salida 300 | **≈ 0,044** |
| La misma con `gemini-3.1-flash-lite` ($0,25 / $1,50) | mismos tokens | ≈ 0,022 |
| Un fotograma cada 3 s (20/min) | 3-flash / 3.1-flash-lite | ≈ 0,030 / 0,015 |
| Live `gemini-3.8-live` a 1 fps | solo tokens nuevos (70/fotograma) · con el contexto re-facturado | 0,004 · **≈ 0,20** + audio |

La visión local, los sensores y el GPS cuestan 0 €. Una sesión de 10 min sale por ≈ $0,15–0,45; si se activa el razonamiento, esos tokens cuentan como salida.
