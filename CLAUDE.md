# AquaPath 2 · guía para Claude Code

App de navegación accesible ante obras de Aguas de Alicante (hackathon de accesibilidad, Alicante 2026; entrega el 30/11 a las 13:00). La ciudadanía busca un destino y recibe una ruta peatonal real que esquiva obras y obstáculos según sus necesidades (silla, visión, audición, cognitiva…), pregunta con una foto «¿Puedo pasar por aquí?» y avisa de obstáculos. El personal los valida en un panel. Todo en español; los identificadores también.

**Arranca Claude Code en la raíz del repositorio** (no en `app/`): así cargan `.claude/settings.json` y los agentes de `.claude/agents/`.

## Mapa
```
app/                    AquaPath 2 (lo que se entrega): React 19 + Vite, Capacitor Android
  src/App.tsx           rutas con almohadilla: #/ ciudadanía · #/scan inspección · #/control panel
  src/ciudadano/        Ciudadano.tsx (mapa, búsqueda, ruta, navegación), Avisar.tsx (foto + IA, aviso), Perfil.tsx
  src/control/          Control.tsx: panel del personal (validar, descartar, obras, itinerarios, GeoJSON)
  src/scan/Scan.tsx     inspección de una obra con IA (fotos y vídeo)
  src/scan/EnDirecto.tsx escáner en directo (#/scan/directo): cámara, visión local, IA por fotogramas clave, panel
  src/lib/escaneo.ts    cuándo enviar un fotograma, consolidación sin duplicados, cobertura (con pruebas)
  src/lib/vision.ts     MediaPipe (EfficientDet-Lite0, local, sin GMS): detección, seguimiento, métricas de imagen
  src/lib/compat.ts     funciones web de reserva para iOS 15–17.3
  src/lib/balizas/      balizas accesibles: AprilTag 3 en WebAssembly (detector, Worker), geometría, guía por voz, datos con copia, carteles SVG/PDF/PNG
  src/ciudadano/Balizas.tsx  escáner de balizas (#/balizas) y ficha (#/b/N); src/control/Balizas.tsx pestaña del panel
  scripts/apriltag/     compilación de AprilTag a WebAssembly (docker emscripten/emsdk); scripts/carteles-demo.ts genera entregables/balizas/
  public/descargar/     página pública de descarga (APK + TestFlight); el APK lo copia el flujo de Pages
  src/lib/              rutas.ts (Valhalla), buscar.ts (Photon), datos.ts (Supabase), obstaculos.ts, perfil.ts, dispositivo.ts
  pruebas/              vitest (nucleo.test.ts)
  android/              proyecto Capacitor
supabase/functions/ia       analizar (Gemini visión → barreras, privacidad) y reportar (crea obstáculos «detectado»)
supabase/functions/control  acciones del personal con código de gestión (confirmar, rechazar, resolver, obras, balizas…)
supabase/functions/voz      hablar (texto → WAV) y transcribir (audio → texto) para móviles sin voz ni reconocimiento
app/ios/ + .github/workflows/ios.yml  iPhone: compila, firma con certificado temporal (API de App Store Connect) y sube a TestFlight
supabase/migrations/        esquema: obras, obstaculos, inspecciones, historial, balizas; privado.ajustes y privado.uso
evaluacion/             juicio independiente: criterios.md, e2e.mjs, ia/, balizas/ (experimentos de detección), salidas/ (no se sube), ultima-evaluacion.md
raíz (src/, servidor/…) app heredada (AquaPath 1). No se toca.
```
Servicios externos: mapa MapLibre + OpenFreeMap, rutas Valhalla público (`valhalla1.openstreetmap.de`), búsqueda Photon (`photon.komoot.io`), backend Supabase.

## Órdenes
| Para | Orden |
|---|---|
| Desarrollar | `cd app && npm run dev` |
| Compilar la web | `cd app && npm run build` (tipos + Vite → `app/dist`) |
| Pruebas unitarias | `cd app && npm test` |
| Tipos + pruebas (lo que exige el gancho) | `cd app && npm run comprobar` |
| Servir la compilación | `cd app && npx vite preview --host --port 4173 --strictPort` |
| APK de depuración | `cd app && npm run android:apk` → `app/android/app/build/outputs/apk/debug/app-debug.apk` (cópialo a `entregables/AquaPath.apk`: al subirlo, Pages lo publica en la página de descarga) |
| iPhone a TestFlight | GitHub → Actions → «AquaPath iOS» → Run workflow (secretos `APPLE_TEAM_ID`, `ASC_KEY_ID`, `ASC_ISSUER_ID`, `ASC_KEY_P8`) |
| Escáner con vídeo real | Chrome con `--use-file-for-fake-video-capture=evaluacion/videos/*.y4m` (ver `evaluacion/videos/FUENTES.md`) |
| Instalar la evaluación (una vez) | `cd evaluacion && npm ci` |
| Evaluación e2e (Chrome real, ~3–4 min) | `cd evaluacion && npm run e2e` (o `cd app && npm run evaluar`) |
| Evaluación de la IA (11 llamadas) | `cd evaluacion && npm run ia` (o `cd app && npm run evaluar:ia`) |

`e2e.mjs`: `BASE=https://…` para otra dirección y `E2E_SECCIONES=movil,ia,aviso,panel,adversario,codigo` para un subconjunto (sale con código 3 «incompleta»). Código 1 = fallo crítico.

## Despliegue
- Supabase, proyecto `dpzlrkfgkppmczenmwjn`. Funciones `ia` y `control` (Deno). La clave del modelo está en los secretos de las funciones (`GEMINI_API_KEY`) o en Vault; nunca en la app.
- Modelo de IA y razonamiento sin volver a desplegar: tabla `privado.ajustes`, claves `modelo_ia` (p. ej. `gemini-3-flash-preview`) y `pensamiento_ia` (`bajo` o `alto`).
- Código de gestión: solo su huella (`pin_gestion_sha256` en `privado.ajustes`). El valor está en `app/.env.local` como `AQUAPATH_CODIGO_GESTION`: **nunca** se imprime, se copia ni se sube.
- `app/.env.local`: `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY` (públicas: acaban en la web y el APK).
- CI (`.github/workflows/calidad.yml`): tipos, pruebas, compilación y APK como artefacto. Necesita en el repositorio los secretos o variables `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY`.
- Límites: `ia`/`analizar` 150 por hora y por IP (1.500 al día; ajustes `limite_ia_ip_hora`, `limite_ia_dia`); `ia`/`escanear` 600/h y 2.000/día (`limite_escaneo_ip_hora`, `limite_escaneo_dia`); `voz` 120/h y 3.000/día; `reportar` 30 por hora y por IP; `control` 300 cada 15 min y **8 códigos fallidos en 15 min bloquean la IP** (también para el código correcto).

## Principios de seguridad del producto
1. Nunca presentar como segura una ruta no verificada. Cada tramo dice su evidencia: **inspeccionada** (alguien la recorrió en las últimas 48 h), **cartografía** (solo OpenStreetMap) o **incierta** (hay avisos sin confirmar).
2. Si faltan datos (sin servidor, sin GPS, GPS impreciso), decirlo donde la persona decide, no en otra pantalla.
3. La IA solo **detecta** (estado «detectado», con su confianza); el personal **confirma**. Nada de la IA se aplica como confirmado ni se dice «puedes pasar» sin advertir que puede equivocarse.
4. Caras y matrículas se difuminan antes de guardar una foto; si no se puede difuminar, la foto no se guarda.
5. Sin secretos en la web ni en el APK: solo la URL y la clave anónima de Supabase. Escribir solo a través de las funciones.
6. Ningún perfil se deduce de un diagnóstico: la persona elige sus necesidades y puede combinarlas.

## Protocolo de calidad
**Constructor → Juez → Equipo rojo → Juez UX → correcciones → reevaluación**, en cada iteración importante.
1. **Constructor** (la sesión principal o un agente): implementa, `cd app && npm run comprobar`, compila y deja la web servida en :4173.
2. **Juez** (`.claude/agents/juez.md`): ejecuta `npm run e2e`, mira las capturas y puntúa con `evaluacion/criterios.md`.
3. **Equipo rojo** (`red-team.md`): ataca con red mala, GPS, fotos difíciles, XSS, fuerza bruta, privacidad.
4. **Juez UX** (`juez-ux.md`): móvil y escritorio frente a Google Maps, Waze, Be My Eyes y Seeing AI.
5. **Explorador tecnológico** (`explorador-tecnologico.md`), cuando haga falta: mejor tecnología con beneficio demostrado.
6. Correcciones por prioridad (P0 → P3) y reevaluación con el juez. Un defecto solo se cierra con evidencia nueva.

Reglas:
- Los jueces son independientes: no ven la nota de los otros antes de poner la suya ni la negocian con quien construye.
- Quien construye **no edita `evaluacion/criterios.md`** ni debilita, salta o borra comprobaciones de `evaluacion/e2e.mjs` o `evaluacion/ia/` para aprobar. Un umbral se cambia solo con un commit propio de la persona responsable.
- Se puntúa lo verificado en el producto real, no lo documentado. «No verificado» vale 0.
- Datos de prueba: descripción con «[PRUEBA AUTOMÁTICA]» y descartarlos al acabar (`control`, acción `rechazar`). No tocar los de prueba recientes de otros agentes.
- Gancho al parar (`.claude/settings.json` → `evaluacion/ganchos/al-parar.sh`): ejecuta `npm run comprobar` en `app/`; si falla, Claude lo ve y debe corregirlo.

## Retomar una sesión nueva
1. Lee este archivo.
2. Lee `evaluacion/ultima-evaluacion.md`: nota actual, métricas y defectos priorizados con su reproducción.
3. Comprueba el estado real: `cd app && npm run comprobar`, compila y sirve en :4173 y ejecuta `cd evaluacion && npm run e2e`. Compara con la última evaluación antes de tocar nada.
4. Ataca los defectos por prioridad y vuelve a evaluar. Actualiza `evaluacion/ultima-evaluacion.md` con un juez, no con quien ha construido.
