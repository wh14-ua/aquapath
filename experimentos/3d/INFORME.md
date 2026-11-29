# PoC "AquaPath Scan 3D": vídeo de calle en obras → 3D/2.5D solo con CPU (29-11-2026)

**Pregunta:** ¿se puede convertir un vídeo/fotos de móvil de una obra en vía pública en una representación 3D útil
para un inspector de accesibilidad, sin GPU? **Respuesta corta:** la reconstrucción funciona (40/40 imágenes, error
0,47 px, ~10 min en CPU), pero **todavía no sirve para medir**: no hay escala métrica y el suelo, la acera y las
balizas/vallas (lo que le importa al inspector) salen incompletos. **Recomendación: mantener como experimental.**

## Material (detalle y licencias en `FUENTES.md`)
Vídeo CC BY 4.0 de Wikimedia Commons "Baustelle an der Hofer Bismarckstraße" (Hof, Alemania; autor PantheraLeo1359531):
calle con obra, balizas rojiblancas, vallas de obra, excavadora y acera, grabado desde la luna trasera de un autobús
(la cámara retrocede; no es una captura a pie). Derivado 1080p (30 MB), segundos 20–40 a 2 fps → **40 fotogramas
1920x1080** (`resultados/entrada_fotogramas.jpg`).

## Qué se probó
1. **COLMAP 4.3.0.dev0 en Docker** (`colmap/colmap:20261109.9263`), solo CPU: `feature_extractor` + `exhaustive_matcher`
   + `mapper` → **funcionó a la primera**. Ojo: en COLMAP 4.x las opciones son `--FeatureExtraction.use_gpu 0` y
   `--FeatureMatching.use_gpu 0` (las antiguas `--SiftExtraction.*`/`--SiftMatching.*` ya no existen).
2. **Densa en CPU:** `patch_match_stereo` de COLMAP exige CUDA; se usó **OpenMVS** `DensifyPointCloud` (Docker
   `openmvs/openmvs-ubuntu`) sobre la salida de `image_undistorter` → **funcionó**.
3. Spaces de HF (VGGT/MASt3R): **no probados**, porque COLMAP funcionó (así no se suben a terceros imágenes con
   personas y matrículas). Exportación y vistas: `postproceso.py` (pycolmap 4.2.1, trimesh, matplotlib; en `.venv/`).

## Resultados (AMD Ryzen 5 5500U, 6 hilos, sin GPU)
| Etapa | Tiempo de pared | Resultado |
|---|---|---|
| Fotogramas (ffmpeg) | 10,4 s | 40 imágenes |
| SIFT (CPU) | 48,1 s | 13.528 rasgos/imagen de media; pico ~3,6 GB de RAM |
| Emparejado exhaustivo (780 pares) | 96,6 s | |
| Mapper incremental (SfM) | 49,9 s | **40/40 registradas; 10.663 puntos 3D**; 52.312 observaciones |
| Calidad | — | **error de reproyección medio 0,475 px** (mediana 0,33); track medio 4,9; f estimada 1648 px |
| Undistort + InterfaceCOLMAP | 4,7 s | |
| Densa OpenMVS (a 960x540) | 385,6 s | **145.493 puntos** (pico 2,6 GB de RAM) |
| Exportación + vistas | 3,8 s | PLY/GLB ≤300k puntos (densa 2,2 MB; dispersa 0,16 MB) |
| **Total** | **≈10 min** (3,4 min el disperso) | + descarga única de imágenes Docker: 4,0 GB (177 s + 57 s) |
| Prueba con carpeta de 30 fotos (solo disperso) | 2,3 min | 30/30 registradas, 7.148 puntos, 0,476 px |

En `resultados/`: `nube_{densa,dispersa}.{ply,glb}` (cámaras = puntos rojos en el GLB), `preview_densa_{planta,
perspectiva,alturas_2_5d}.png` (la última es el mapa 2.5D), `preview_dispersa_*.png`, `metricas.json`, `tiempos.txt`, `logs/`.
![planta](resultados/preview_densa_planta.png) ![perspectiva](resultados/preview_densa_perspectiva.png)

**Lectura honesta:** la geometría es coherente (calle recta, trayectoria limpia, fachadas como planos verticales) y las
**fachadas del lado opuesto** (textura y buen paralaje) salen bien; el **asfalto/acera** (poca textura, ángulo rasante) y
los **elementos finos** (balizas, malla de vallas) salen a trozos: el mapa 2.5D lo dominan las fachadas y no permite medir.

## Escala métrica: NO la hay
Con una sola cámara, SfM reconstruye "salvo escala": las unidades son arbitrarias (trayectoria = 11,35 unidades).
Intentamos una escala aproximada suponiendo la cámara a ~2 m sobre el plano del suelo (RANSAC) y sale **inverosímil**
(≈43 m/unidad, es decir, el autobús a ~90 km/h; con otro subconjunto de "suelo", 16–25 m/unidad), porque el suelo
apenas se reconstruye. Formas fiables de obtener escala:
- **Marcador ArUco/AprilTag** de tamaño conocido (p. ej. 20 cm, en A4) en el suelo: OpenCV detecta las esquinas en ≥3
  imágenes, se triangulan con las poses de COLMAP y escala = 0,20 m / lado triangulado (~1 %); da también suelo y vertical.
- **Referencia conocida:** panel de valla de obra estándar (p. ej. 3,50 x 2,00 m) o una cota tomada con cinta (ancho
  de acera en un punto): escala = real / medida en la nube (~2–5 %, según lo bien que se marquen los extremos).
- **ARCore (Android) / ARKit + LiDAR (iPhone Pro):** las poses visual-inerciales ya vienen en metros; se alinea la
  trayectoria SfM con la de AR (Umeyama) o se usa su profundidad. Es lo más cómodo para el inspector (el GPS, ±3–5 m, no sirve).

## Limitaciones
- Sin escala ni vertical fiables no se puede comprobar, p. ej., el ancho libre mínimo de 1,80 m (Orden TMA/851/2021).
- Coste: ~10 min de CPU y ~3,6 GB de RAM por escaneo de 40 imágenes; Docker ocupa 7,6 GB en disco (COLMAP 5,9 GB,
  incluye CUDA). Para el disperso, `pycolmap` (pip, CPU, ~135 MB) es más ligero. Captura no representativa (autobús).
- **Privacidad:** en los fotogramas salen personas y matrículas → difuminar caras y matrículas antes de guardarlos.
  Subirlos a un Space público de HF los envía a terceros (HF y el dueño del Space), sin contrato de encargado del
  tratamiento (RGPD) ni garantía de borrado: solo vale para demos con material público.

## Recomendación: **mantener como experimental** (ni incorporar ya ni descartar)
Para producción haría falta: (1) un protocolo de captura a pie (20–40 s, pasada lateral, móvil a ~1,3 m) con **ArUco**
o, mejor, con **ARCore/ARKit (+LiDAR)**, para tener escala y vertical métricas; (2) **GPU bajo demanda** (p. ej. RunPod)
con COLMAP CUDA (SIFT + `patch_match_stereo`; OpenMVS es AGPL-3.0) o GLOMAP, o un feed-forward (VGGT/MASt3R) **autoalojado**, para
bajar a ~1 min por escaneo; (3) validar contra cinta métrica en ≥10 obras reales (objetivo ≤2–3 cm en anchos);
(4) herramientas de medida (plano de la acera, ancho libre entre valla y fachada, escalones, pendientes); (5) difuminado
de caras/matrículas y proceso en infraestructura propia (UE); (6) un visor GLB en la app (three.js).

## Reproducir
```bash
cd experimentos/3d && python3 -m venv .venv && .venv/bin/pip install pycolmap numpy scipy matplotlib trimesh plyfile
docker pull colmap/colmap:20261109.9263 && docker pull openmvs/openmvs-ubuntu:latest
curl -A "AquaPathScan3D-PoC/0.1" -o datos/hof_bismarckstrasse_1080p.webm "<URL 1080p de FUENTES.md>"
INICIO=20 DURACION=20 FPS=2 HILOS=6 DENSA=1 ./reconstruir.sh datos/hof_bismarckstrasse_1080p.webm trabajo
DENSA=0 ./reconstruir.sh /ruta/carpeta_fotos trabajo_fotos   # también acepta una carpeta de fotos
```
