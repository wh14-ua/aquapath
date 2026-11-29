# AquaPath

Movilidad accesible ante obras en Alicante: rutas por calles reales que evitan las barreras que afectan a cada persona, IA que detecta obstáculos en una foto y un panel para que Aguas de Alicante decida qué cambiar en la calle. Hackathon de Tecnologías Accesibles e Inclusivas, Alicante 2026, reto de Aguas de Alicante.

| Para | Dónde |
|---|---|
| Instalar la app Android | [`entregables/AquaPath.apk`](entregables/AquaPath.apk) · instrucciones y guion de la demo en [`entregables/DEMO-Y-ENTREGA.md`](entregables/DEMO-Y-ENTREGA.md) |
| Código de la app (ciudadano, Scan, Control) | [`app/`](app/) — React + MapLibre + Capacitor |
| Backend | [`supabase/`](supabase/) — PostgreSQL/PostGIS, funciones `ia`, `asistente` y `control` |
| Evaluación (jueces, pruebas reales, IA) | [`evaluacion/`](evaluacion/) y [`CLAUDE.md`](CLAUDE.md) |
| Investigación del reto y obras reales | [`docs/v2/investigacion-reto-y-obras.md`](docs/v2/investigacion-reto-y-obras.md) |
| Prototipo anterior (datos ficticios) | [`LEEME-legado.md`](LEEME-legado.md), `src/`, `servidor/` |

## Cómo funciona

- **Ciudadano**: «¿A dónde vas?» (texto o voz), «¿Puedo pasar por aquí?» (foto → IA → veredicto para tus necesidades) y «Avisar de un obstáculo». Perfil por necesidades funcionales (silla de ruedas, sin escaleras, paso lento, paso ancho, visión, audición, lectura fácil, ruido, distancia), combinables.
- **Rutas**: Valhalla sobre OpenStreetMap con perfil peatonal accesible; excluye las zonas de obra y los obstáculos confirmados que te afectan. Cada tramo dice su evidencia: comprobado en persona, solo datos del mapa o con avisos sin confirmar. Si no hay camino seguro, lo dice.
- **IA**: Gemini analiza la foto y devuelve barreras con cajas, gravedad, a quién afectan, qué no se puede saber y una recomendación de obra. Las caras y matrículas se difuminan antes de guardar. La IA detecta; el personal confirma.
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
