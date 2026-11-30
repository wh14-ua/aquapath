# AquaPath

Movilidad accesible ante obras en Alicante: rutas por calles reales que evitan las barreras que afectan a cada persona, IA que detecta obstáculos en una foto y un panel para que Aguas de Alicante decida qué cambiar en la calle. Hackathon de Tecnologías Accesibles e Inclusivas, Alicante 2026, reto de Aguas de Alicante.

| Para | Dónde |
|---|---|
| Instalar en el móvil | **https://wh14-ua.github.io/aquapath/descargar/** (APK de Android y pasos de TestFlight para iPhone) · web: https://wh14-ua.github.io/aquapath/ · guion de la demo en [`entregables/DEMO-Y-ENTREGA.md`](entregables/DEMO-Y-ENTREGA.md) |
| Código de la app (ciudadano, Scan, Control) | [`app/`](app/) — React + MapLibre + Capacitor |
| Backend | [`supabase/`](supabase/) — PostgreSQL/PostGIS, funciones `ia` (fotos, escáner, avisos), `asistente`, `control` y `voz` |
| iPhone | proyecto `app/ios/` y flujo [`.github/workflows/ios.yml`](.github/workflows/ios.yml): firma y sube a TestFlight sin Mac |
| Evaluación (jueces, pruebas reales, IA) | [`evaluacion/`](evaluacion/) y [`CLAUDE.md`](CLAUDE.md) |
| Balizas accesibles (alternativa abierta a NaviLens) | [`docs/v2/balizas.md`](docs/v2/balizas.md) · carteles para imprimir en [`entregables/balizas/`](entregables/balizas/) · escáner en https://wh14-ua.github.io/aquapath/#/balizas |
| Investigación del reto y obras reales | [`docs/v2/investigacion-reto-y-obras.md`](docs/v2/investigacion-reto-y-obras.md) |
| Prototipo anterior (datos ficticios) | [`LEEME-legado.md`](LEEME-legado.md), `src/`, `servidor/` |

## Cómo funciona

- **Ciudadano**: «¿A dónde vas?» (texto o voz), «¿Puedo pasar por aquí?» (foto → IA → veredicto para tus necesidades) y «Avisar de un obstáculo». Perfil por necesidades funcionales (silla de ruedas, sin escaleras, paso lento, paso ancho, visión, audición, lectura fácil, ruido, distancia), combinables.
- **Rutas**: Valhalla sobre OpenStreetMap con perfil peatonal accesible; excluye las zonas de obra y los obstáculos confirmados que te afectan. Cada tramo dice su evidencia: comprobado en persona, solo datos del mapa o con avisos sin confirmar. Si no hay camino seguro, lo dice.
- **IA**: Gemini analiza la foto y devuelve barreras con cajas, gravedad, a quién afectan, qué no se puede saber y una recomendación de obra. Las caras y matrículas se difuminan antes de guardar. La IA detecta; el personal confirma.
- **Balizas AquaPath** (`#/balizas`): carteles con un marcador AprilTag que el móvil lee de lejos, sin apuntar, varios a la vez y sin conexión (WebAssembly). La app dice qué es, hacia dónde está y a cuántos metros, y guía con sonido hasta la baliza. El cartel solo lleva un número: el personal cambia el mensaje o desactiva la baliza desde el panel sin reimprimir.
- **Scan en directo** (`#/scan/directo`): la cámara queda abierta y la app entiende la obra mientras la recorres: visión local en el móvil (MediaPipe, sin servicios de Google), IA solo en los fotogramas que aportan algo, hallazgos sin duplicados que llegan solos al panel, cobertura por direcciones y plano del recorrido.
- **Voz en cualquier móvil**: si el móvil no tiene voz en español ni reconocimiento (ROM china de Xiaomi, Huawei), la función `voz` habla y transcribe con Gemini.
- **Control**: avisos ordenados por prioridad, confirmar con medida real, «Qué cambiar en esta obra», itinerarios comprobados, cambios entre inspecciones, exportación GeoJSON, todo en tiempo real.

## Desarrollo

```bash
cd app && npm ci
npm run dev          # web en http://localhost:5173
npm run comprobar    # tipos + pruebas
npm run android:apk  # APK de depuración (Android SDK 36, Java 21)
```

`app/.env.local` lleva la URL y la clave pública de Supabase (ver `app/.env.example`). Las claves privadas viven en los secretos de Supabase, nunca en la app.

Datos: © OpenStreetMap contributors (ODbL), mapas de OpenFreeMap/OpenMapTiles, rutas de Valhalla (FOSSGIS), búsqueda de Photon (komoot). Tipografía Atkinson Hyperlegible Next (Braille Institute, OFL). Hecho con ayuda de herramientas de inteligencia artificial.
