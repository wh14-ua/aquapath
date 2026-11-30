# Balizas AprilTag de AquaPath 2: resultados de los experimentos

Generado por `evaluacion/balizas/informe.mjs` a partir de `evaluacion/balizas/resultados/*.json`. **Ninguna cifra está escrita a mano**: todas salen de scripts que se pueden volver a ejecutar. Lo simulado se dice en cada sección.

**Cómo reproducirlo** (desde la raíz del repositorio; Node 22, ffmpeg y Chrome en `/usr/bin/google-chrome`):

```bash
cd evaluacion/balizas && npm ci
npm run experimentos          # todo, en serie: lo de abajo y este informe
# por partes:
node --experimental-transform-types --no-warnings experimentos.mjs   # sintéticos, alcance, falsos positivos, latencia en Node
npm run video                 # vídeo de acercamiento (.y4m fuera del repo) y su medida → resultados/acercamiento.json
npm run navegador             # latencia en Chrome sin cabeza → resultados/latencia-navegador.json
npm run informe               # vuelve a escribir docs/v2/balizas-resultados.md
```

Las escenas usan semillas fijas: el mismo código da las mismas escenas. Código de la app medido: `apriltag-wasm.mjs` (sha256 b5abe6c5ed0f…, modificado 2026-11-30 07:21 UTC), `apriltag.ts` (sha256 d6489f07f812…, modificado 2026-11-30 07:40 UTC), `guia.ts` (sha256 98b750699ba8…, modificado 2026-11-30 07:26 UTC), `geometria.ts` (sha256 43c09b652836…, modificado 2026-11-30 07:24 UTC). Ninguno de los archivos de la app que usan los experimentos ha cambiado después de las medidas. Los tiempos dependen del ordenador (aquí: AMD Ryzen 5 5500U with Radeon Graphics, 12 hilos, Node v22.22.2, Chrome 158.0.8127.88).

## Resumen

- **Alcance máximo de la baliza** (≥ 80 % de lecturas válidas para la app, escena simulada de frente, 1920×1080 y diezmado 1): A4 (16 cm) **18,1 m**, A3 (22 cm) **24,8 m**. A 1280×720: A4 11,9 m, A3 16,3 m.
- **Alcance del QR (zxing-cpp) en las mismas escenas**: QR del mismo lado que el cuadrado negro: A4 4,6 m, A3 6,1 m; el QR real del cartel (36 mm en A4): A4 1,04 m, A3 1,47 m. **Razón baliza/QR** a 1920×1080: A4 4,0× frente al QR del mismo lado y 17,4× frente al QR del cartel; A3 4,0× y 16,8×.
- **A 10 y 15 m** (1920×1080, diezmado 1): A4 100 % y 100 %; A3 100 % y 100 %. A 1280×720: A4 100 % y 0 %; A3 100 % y 100 %.
- **Confusión de número** en todas las escenas sintéticas: 0 de 1902 análisis con algún número que no estaba en la imagen (0 lecturas ajenas válidas para la app).
- **Falsos positivos (vídeos reales de calle, sin balizas)**: 4650 análisis (775 fotogramas × 3 resoluciones × 2 diezmados): 2 detecciones en bruto, 0 válidas para la app y **0 anuncios** con la regla completa de la app.
- **Latencia del detector en Node (WebAssembly, un hilo)**, mediana con 4–6 balizas en la imagen: 1280×720 23,6 ms (diezmado 2) / 88,3 ms (diezmado 1); 1920×1080 55 / 202,8 ms. En Chrome: 1280×720 21,5 / 79,4 ms; 1920×1080 47,8 / 186,5 ms. En un ordenador de sobremesa, no en un móvil.
- **Vídeo de acercamiento** (simulado, 1280×720, de 15 a 1 m hacia una A4): primera detección a 11,4 m (diezmado 1) y primer anuncio de la app (diezmado alterno + 2 lecturas en 1,5 s) a 8,2 m.

## Método

- **Detector**: el de la app, sin copiarlo. Los scripts importan `app/src/lib/balizas/apriltag.ts` (AprilTag 3 compilado a WebAssembly, familia tag36h11, **2 bits corregidos**), `guia.ts` (regla `Seguimiento`) y `geometria.ts` (`medir`, la distancia que dice la app) con el TypeScript de Node 22. Ajustes de `detector.ts`: `sigma 0`, `refinar`, `nitidez 0,25`; cámara supuesta `camaraTipica(ancho, alto, 66)`.
- **Lectura válida para la app**: la que `Seguimiento.valida` acepta (margen ≥ 20 y, si corrige 2 bits, margen ≥ 40). **Anuncio**: 2 lecturas válidas en 1,5 s.
- **Escena (SIMULADA)** (`escena.mjs`): cámara estenopeica con 66° de campo en el lado largo, sin distorsión de lente; el cartel con la maqueta de `cartel.ts` (franja amarilla, baliza con su borde blanco, QR de respaldo de 36 mm × ancho/210; sin textos) en 3D a la distancia y el ángulo pedidos, proyectado con homografía sobre **fotogramas reales** de `evaluacion/videos` (640×360 escalados con ffmpeg), con supermuestreo 2×2 a 4×4, niveles de papel y tinta al azar (blanco 170–230, negro 20–40), desenfoque óptico gaussiano σ = 0,7 px, ruido gaussiano σ = 2 y redondeo a 8 bits. Cada semilla cambia el fondo, la posición (±4 % del encuadre), el giro (±2°), la inclinación y el balanceo (±4°), los niveles y el ruido.
- **Distancia** = distancia de la cámara al centro de la baliza. La estimada es la de la app: `medir()` (traslación de la pose de AprilTag para 1 m × lado real).
- **QR**: la URL de respaldo real (`urlBaliza(123)` de `datos.ts`, corrección M, 29 módulos de lado). Se apunta al QR (queda en el centro de la imagen) y se lee con **zxing-wasm** (zxing-cpp, `tryHarder`) y, como segunda referencia, **jsQR**. (a) QR del mismo lado que el cuadrado negro, en lugar de la baliza; (b) el QR real del cartel.
- **Semillas**: 6 por caso en las tablas (12 en las escenas con varias balizas) y 10 por distancia en la búsqueda de alcance. Con pocas escenas por celda la incertidumbre es grande: «100 %» con 6 escenas es 6 de 6, compatible (intervalo de Clopper-Pearson del 95 %) con una tasa real desde el 54 %; con 10, desde el 69 %. Las tablas sirven para ver dónde cae el rendimiento, no para afinar porcentajes.

## 1. Detección por distancia y tamaño (SIMULADO)

Porcentaje de balizas leídas con el número correcto (diezmado 1 / diezmado 2), de frente y en el centro de la imagen. Entre paréntesis, si difiere, el porcentaje de lecturas válidas para la app.

**1920×1080**

| Tamaño | 1 m | 3 m | 5 m | 10 m | 15 m | 20 m |
|---|---:|---:|---:|---:|---:|---:|
| A5 (11 cm) | 100 % / 100 % | 100 % / 100 % | 100 % / 100 % | 100 % / 100 % | 0 % / 0 % | 0 % / 0 % |
| A4 (16 cm) | 100 % / 100 % | 100 % / 100 % | 100 % / 100 % | 100 % / 100 % | 100 % / 100 % | 0 % / 17 % (válidas 0 %) |
| A3 (22 cm) | 100 % / 100 % | 100 % / 100 % | 100 % / 100 % | 100 % / 100 % | 100 % / 100 % | 100 % / 100 % |
| A2 (32 cm) | 100 % / 100 % | 100 % / 100 % | 100 % / 100 % | 100 % / 100 % | 100 % / 100 % | 100 % / 100 % |

**1280×720**

| Tamaño | 1 m | 3 m | 5 m | 10 m | 15 m | 20 m |
|---|---:|---:|---:|---:|---:|---:|
| A5 (11 cm) | 100 % / 100 % | 100 % / 100 % | 100 % / 100 % | 0 % / 0 % | 0 % / 0 % | 0 % / 0 % |
| A4 (16 cm) | 100 % / 100 % | 100 % / 100 % | 100 % / 100 % | 100 % / 100 % | 0 % / 0 % | 0 % / 0 % |
| A3 (22 cm) | 100 % / 100 % | 100 % / 100 % | 100 % / 100 % | 100 % / 100 % | 100 % / 100 % | 0 % / 0 % |
| A2 (32 cm) | 100 % / 100 % | 100 % / 100 % | 100 % / 100 % | 100 % / 100 % | 100 % / 100 % | 100 % / 100 % |

**Confusión de número**: en 576 análisis de esta rejilla, 0 con algún número que no estaba en la escena.

**QR en las mismas escenas** (lecturas correctas, zxing / jsQR). Px/módulo = tamaño de un módulo del QR en la imagen.

**1920×1080**

| QR | 1 m | 3 m | 5 m | 10 m |
|---|---:|---:|---:|---:|
| (a) mismo lado, A5 (11 cm) | 100 % / 100 % (5,6 px) | 100 % / 67 % (1,9 px) | 0 % / 0 % (1,1 px) | 0 % / 0 % (0,6 px) |
| (a) mismo lado, A4 (16 cm) | 100 % / 100 % (8,2 px) | 100 % / 100 % (2,7 px) | 0 % / 0 % (1,6 px) | 0 % / 0 % (0,8 px) |
| (a) mismo lado, A3 (22 cm) | 100 % / 100 % (11,2 px) | 100 % / 100 % (3,7 px) | 100 % / 83 % (2,2 px) | 0 % / 0 % (1,1 px) |
| (a) mismo lado, A2 (32 cm) | 100 % / 100 % (16,3 px) | 100 % / 100 % (5,4 px) | 100 % / 100 % (3,3 px) | 0 % / 0 % (1,6 px) |
| (b) del cartel, A5 (25 mm) | 0 % / 0 % (1,3 px) | 0 % / 0 % (0,4 px) | 0 % / 0 % (0,3 px) | 0 % / 0 % (0,1 px) |
| (b) del cartel, A4 (36 mm) | 100 % / 50 % (1,8 px) | 0 % / 0 % (0,6 px) | 0 % / 0 % (0,4 px) | 0 % / 0 % (0,2 px) |
| (b) del cartel, A3 (51 mm) | 100 % / 100 % (2,6 px) | 0 % / 0 % (0,9 px) | 0 % / 0 % (0,5 px) | 0 % / 0 % (0,3 px) |
| (b) del cartel, A2 (72 mm) | 100 % / 100 % (3,7 px) | 0 % / 0 % (1,2 px) | 0 % / 0 % (0,7 px) | 0 % / 0 % (0,4 px) |

**1280×720**

| QR | 1 m | 3 m | 5 m | 10 m |
|---|---:|---:|---:|---:|
| (a) mismo lado, A5 (11 cm) | 100 % / 100 % (3,7 px) | 0 % / 0 % (1,3 px) | 0 % / 0 % (0,8 px) | 0 % / 0 % (0,4 px) |
| (a) mismo lado, A4 (16 cm) | 100 % / 100 % (5,4 px) | 100 % / 17 % (1,8 px) | 0 % / 0 % (1,1 px) | 0 % / 0 % (0,5 px) |
| (a) mismo lado, A3 (22 cm) | 100 % / 100 % (7,5 px) | 100 % / 100 % (2,5 px) | 0 % / 0 % (1,5 px) | 0 % / 0 % (0,8 px) |
| (a) mismo lado, A2 (32 cm) | 100 % / 100 % (10,9 px) | 100 % / 100 % (3,6 px) | 100 % / 100 % (2,2 px) | 0 % / 0 % (1,1 px) |
| (b) del cartel, A5 (25 mm) | 0 % / 0 % (0,9 px) | 0 % / 0 % (0,3 px) | 0 % / 0 % (0,2 px) | 0 % / 0 % (0,1 px) |
| (b) del cartel, A4 (36 mm) | 0 % / 0 % (1,2 px) | 0 % / 0 % (0,4 px) | 0 % / 0 % (0,2 px) | 0 % / 0 % (0,1 px) |
| (b) del cartel, A3 (51 mm) | 50 % / 0 % (1,7 px) | 0 % / 0 % (0,6 px) | 0 % / 0 % (0,4 px) | 0 % / 0 % (0,2 px) |
| (b) del cartel, A2 (72 mm) | 100 % / 100 % (2,5 px) | 0 % / 0 % (0,8 px) | 0 % / 0 % (0,5 px) | 0 % / 0 % (0,2 px) |

## 2. Alcance máximo: baliza frente a QR (SIMULADO)

Mayor distancia con ≥ 80 % de lecturas (10 escenas por distancia). baliza: número correcto y lectura válida para la app; QR: texto exacto de la URL. Escalera ×1,5 desde una distancia inicial y 5 pasos de bisección geométrica (precisión ≈ 1,3 %). SIMULADO.

**1920×1080**

| Tamaño | Baliza, diezmado 1 | Baliza, diezmado 2 | QR mismo lado (zxing) | QR del cartel (zxing) | Baliza ÷ QR mismo lado | Baliza ÷ QR del cartel | QR mismo lado (jsQR) | QR del cartel (jsQR) |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| A5 (11 cm) | 12,4 m | 11,9 m | 3,1 m | 0,74 m | 4,0× | 16,7× | 2,8 m | 0,68 m |
| A4 (16 cm) | 18,1 m | 16,4 m | 4,6 m | 1,04 m | 4,0× | 17,4× | 4 m | 0,97 m |
| A3 (22 cm) | 24,8 m | 23,8 m | 6,1 m | 1,47 m | 4,0× | 16,8× | 5,6 m | 1,36 m |
| A2 (32 cm) | 36,3 m | 32,8 m | 9,1 m | 2,1 m | 4,0× | 17,4× | 8 m | 1,95 m |

**1280×720**

| Tamaño | Baliza, diezmado 1 | Baliza, diezmado 2 | QR mismo lado (zxing) | QR del cartel (zxing) | Baliza ÷ QR mismo lado | Baliza ÷ QR del cartel | QR mismo lado (jsQR) | QR del cartel (jsQR) |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| A5 (11 cm) | 8,2 m | 7,8 m | 2,1 m | 0,49 m | 3,8× | 16,6× | 1,92 m | 0,46 m |
| A4 (16 cm) | 11,9 m | 11,8 m | 3,1 m | 0,7 m | 3,9× | 17,1× | 2,7 m | 0,66 m |
| A3 (22 cm) | 16,3 m | 15,7 m | 4,3 m | 0,99 m | 3,8× | 16,5× | 3,9 m | 0,92 m |
| A2 (32 cm) | 23,9 m | 23,6 m | 6,2 m | 1,4 m | 3,9× | 17,1× | 5,4 m | 1,32 m |

En estas escenas, el diezmado 2 alcanza entre el 90 % y el 99 % de la distancia del diezmado 1 (AprilTag 3 busca los cuadriláteros en la imagen reducida pero lee los bits a resolución completa). La baliza llega entre 3,8 y 4 veces más lejos que un QR del mismo lado, y entre 16,5 y 17,4 veces más lejos que el QR que lleva el cartel.

## 3. Ángulo del cartel (SIMULADO, A4)

Giro del cartel sobre su eje vertical respecto a la línea de visión.

**1920×1080** (diezmado 1 / diezmado 2)

| Giro | 3 m | 5 m | 10 m | 15 m |
|---|---:|---:|---:|---:|
| 0° | 100 % / 100 % | 100 % / 100 % | 100 % / 100 % | 100 % / 100 % |
| 30° | 100 % / 100 % | 100 % / 100 % | 100 % / 100 % | 100 % / 67 % |
| 45° | 100 % / 100 % | 100 % / 100 % | 100 % / 100 % | 33 % / 17 % |
| 60° | 100 % / 100 % | 100 % / 100 % | 100 % / 33 % | 17 % / 0 % |
| 70° | 100 % / 100 % | 100 % / 83 % | 33 % / 0 % | 0 % / 0 % |

**1280×720** (diezmado 1 / diezmado 2)

| Giro | 3 m | 5 m | 10 m | 15 m |
|---|---:|---:|---:|---:|
| 0° | 100 % / 100 % | 100 % / 100 % | 100 % / 100 % | 0 % / 0 % |
| 30° | 100 % / 100 % | 100 % / 100 % | 100 % / 67 % | 0 % / 0 % |
| 45° | 100 % / 100 % | 100 % / 100 % | 67 % (válidas 50 %) / 17 % | 0 % / 0 % |
| 60° | 100 % / 100 % | 100 % / 83 % | 17 % / 0 % | 0 % / 0 % |
| 70° | 100 % / 100 % | 67 % (válidas 50 %) / 17 % | 0 % / 0 % | 0 % / 0 % |

QR del mismo lado (A4, 16 cm) a 2 m y 1920×1080, lecturas zxing por giro: 0° 100 % · 30° 100 % · 45° 100 % · 60° 100 % · 70° 0 %.

## 4. Desenfoque de movimiento (SIMULADO, A4)

Núcleo lineal de la longitud indicada en una dirección al azar, sobre toda la imagen (además del desenfoque óptico).

**1920×1080** (diezmado 1 / diezmado 2)

| Desenfoque | 3 m | 5 m | 10 m |
|---|---:|---:|---:|
| sin movimiento | 100 % / 100 % | 100 % / 100 % | 100 % / 100 % |
| 5 px | 100 % / 100 % | 100 % / 100 % | 33 % / 0 % |
| 10 px | 100 % / 100 % | 17 % / 83 % | 0 % / 0 % |
| 20 px | 0 % / 17 % | 0 % / 0 % | 0 % / 0 % |

**1280×720** (diezmado 1 / diezmado 2)

| Desenfoque | 3 m | 5 m | 10 m |
|---|---:|---:|---:|
| sin movimiento | 100 % / 100 % | 100 % / 100 % | 100 % / 100 % |
| 5 px | 100 % / 100 % | 100 % / 100 % | 0 % / 0 % |
| 10 px | 83 % / 83 % | 0 % / 0 % | 0 % / 0 % |
| 20 px | 0 % / 0 % | 0 % / 0 % | 0 % / 0 % |

## 5. Poca luz (SIMULADO, A4)

La escena se pasa a lineal (gamma 2,2), se multiplica por la exposición, el sensor suma ruido gaussiano σ = 6 (niveles lineales de 8 bits) y se vuelve a gamma: el ruido crece en las sombras, como en un móvil.

**1920×1080** (diezmado 1 / diezmado 2)

| Exposición | 3 m | 5 m | 10 m |
|---|---:|---:|---:|
| normal (σ = 2) | 100 % / 100 % | 100 % / 100 % | 100 % / 100 % |
| ×0,25 + σ = 6 | 100 % / 100 % | 100 % / 100 % | 100 % / 33 % |
| ×0,1 + σ = 6 | 33 % / 50 % | 17 % / 17 % | 17 % / 0 % |

**1280×720** (diezmado 1 / diezmado 2)

| Exposición | 3 m | 5 m | 10 m |
|---|---:|---:|---:|
| normal (σ = 2) | 100 % / 100 % | 100 % / 100 % | 100 % / 100 % |
| ×0,25 + σ = 6 | 100 % / 83 % | 100 % / 50 % | 33 % / 17 % |
| ×0,1 + σ = 6 | 50 % / 17 % | 67 % / 0 % | 0 % / 0 % |

## 6. Fuera del centro (SIMULADO, A4)

La persona no apunta: la baliza aparece cerca de una esquina (88 % del ancho y 85 % del alto, o simétricos), mirando a la cámara. Sin distorsión de lente: en una cámara estenopeica lo que está en la esquina se ve algo más grande (factor 1/cos θ), por eso la esquina puede salir igual o mejor que el centro; en un móvil real las esquinas están deformadas y peor enfocadas, así que esta tabla es optimista.

**1920×1080** (diezmado 1 / diezmado 2)

| Posición | 3 m | 5 m | 10 m | 15 m |
|---|---:|---:|---:|---:|
| centro | 100 % / 100 % | 100 % / 100 % | 100 % / 100 % | 100 % / 100 % |
| esquina | 100 % / 100 % | 100 % / 100 % | 100 % / 100 % | 100 % / 100 % |

**1280×720** (diezmado 1 / diezmado 2)

| Posición | 3 m | 5 m | 10 m | 15 m |
|---|---:|---:|---:|---:|
| centro | 100 % / 100 % | 100 % / 100 % | 100 % / 100 % | 0 % / 0 % |
| esquina | 100 % / 100 % | 100 % / 100 % | 100 % / 100 % | 33 % / 17 % |

## 7. Varias balizas a la vez (SIMULADO)

4–6 carteles (A4 o A3, números distintos) en celdas distintas de la imagen, a distancias al azar en el intervalo y girados entre −50° y 50°.

| Resolución | Distancias | Balizas | Leídas d1 | Leídas d2 | Válidas d1 | Números ajenos (d1 + d2) |
|---|---:|---:|---:|---:|---:|---:|
| 1920×1080 | 2–6 m | 60 | 100 % | 100 % | 100 % | 0 |
| 1920×1080 | 6–12 m | 60 | 100 % | 100 % | 100 % | 0 |
| 1280×720 | 2–6 m | 60 | 100 % | 100 % | 100 % | 0 |
| 1280×720 | 6–12 m | 60 | 93 % | 87 % | 93 % | 0 |

## 8. Error de la distancia estimada (SIMULADO)

Error relativo de la distancia que diría la app (`medir()`) frente a la real, en las lecturas conseguidas. Con la cámara exactamente de 66° (la que supone la app):

| Experimento | Resolución | Error absoluto (mediana de las medianas por celda) | Peor p90 de una celda |
|---|---:|---:|---:|
| Distancia × tamaño (§1) | 1920×1080 | 0 % | 1,4 % |
| Distancia × tamaño (§1) | 1280×720 | 0,1 % | 2,1 % |
| Ángulo (§3) | 1920×1080 | 0 % | 1,4 % |
| Ángulo (§3) | 1280×720 | 0,1 % | 1,5 % |
| Desenfoque de movimiento (§4) | 1920×1080 | 0,2 % | 2 % |
| Desenfoque de movimiento (§4) | 1280×720 | 0,1 % | 2,1 % |
| Poca luz (§5) | 1920×1080 | 0,4 % | 1,8 % |
| Poca luz (§5) | 1280×720 | 0,8 % | 2,2 % |
| Fuera del centro (§6) | 1920×1080 | 0 % | 1,4 % |
| Fuera del centro (§6) | 1280×720 | 0,1 % | 2 % |
| Varias a la vez (§7) | 1920×1080 | 0 % | 0,5 % |
| Varias a la vez (§7) | 1280×720 | 0 % | 1,7 % |

Solo lecturas con diezmado 1. El error es tan pequeño porque la cámara simulada es exactamente la que supone la app; en un móvil, lo que manda es su campo de visión real (tabla siguiente).

Si el móvil real no tiene 66° de campo (la app no está calibrada), la distancia se desvía en proporción. A4, 1920×1080, diezmado 1:

| Campo real de la cámara | 3 m | 5 m | 10 m |
|---|---:|---:|---:|
| 60° | -11,1 % | -11,1 % | -11,2 % |
| 66° | 0 % | 0 % | -0,3 % |
| 75° | +18,1 % | +18,1 % | +17,7 % |

## 9. Latencia y recursos (REAL en el ordenador; escenas con balizas SIMULADAS)

Detector de la app en Node v22.22.2 (WebAssembly, un hilo, sin otra carga), AMD Ryzen 5 5500U with Radeon Graphics. 48 medidas por fila (16 imágenes × 3 vueltas, tras calentar). «RGBA»: las mismas imágenes en RGBA (una vez cada una), con la conversión a gris dentro del WebAssembly, como hace la app con un canvas.

| Resolución | Escena | Diezmado | Mediana | p95 | Mínimo | Mediana RGBA | Detecciones/imagen |
|---|---:|---:|---:|---:|---:|---:|---:|
| 1920×1080 | fondo real sin balizas | 1 | 106,5 ms | 123,9 ms | 71 ms | 107,4 ms | 0 |
| 1920×1080 | fondo real sin balizas | 2 | 33,2 ms | 37,8 ms | 25,6 ms | 37 ms | 0 |
| 1920×1080 | fondo real con 4–6 balizas | 1 | 202,8 ms | 243,8 ms | 120,7 ms | 209,4 ms | 4,81 |
| 1920×1080 | fondo real con 4–6 balizas | 2 | 55 ms | 65,5 ms | 39,5 ms | 58,4 ms | 4,75 |
| 1280×720 | fondo real sin balizas | 1 | 49,9 ms | 56,1 ms | 35,3 ms | 51,1 ms | 0 |
| 1280×720 | fondo real sin balizas | 2 | 14,9 ms | 17 ms | 12,8 ms | 16,1 ms | 0 |
| 1280×720 | fondo real con 4–6 balizas | 1 | 88,3 ms | 103,9 ms | 57,2 ms | 89,8 ms | 4,81 |
| 1280×720 | fondo real con 4–6 balizas | 2 | 23,6 ms | 28,4 ms | 19,9 ms | 24,8 ms | 4,63 |

**En Chrome sin cabeza** (158.0.8127.88, el mismo `apriltag-wasm.mjs`, hilo principal de la página, mismas imágenes):

| Resolución | Escena | Diezmado | Mediana | p95 | Mínimo |
|---|---:|---:|---:|---:|---:|
| 1280×720 | fondo real sin balizas | 1 | 46,6 ms | 51,7 ms | 32,7 ms |
| 1280×720 | fondo real sin balizas | 2 | 13,6 ms | 15,7 ms | 11,4 ms |
| 1280×720 | fondo real con 4–6 balizas | 1 | 79,4 ms | 93 ms | 50,7 ms |
| 1280×720 | fondo real con 4–6 balizas | 2 | 21,5 ms | 26 ms | 18 ms |
| 1920×1080 | fondo real sin balizas | 1 | 96,7 ms | 112,4 ms | 68 ms |
| 1920×1080 | fondo real sin balizas | 2 | 30,4 ms | 34,8 ms | 23,8 ms |
| 1920×1080 | fondo real con 4–6 balizas | 1 | 186,5 ms | 222,1 ms | 110,5 ms |
| 1920×1080 | fondo real con 4–6 balizas | 2 | 47,8 ms | 55,5 ms | 35,2 ms |

**Recursos**: `apriltag-wasm.mjs` ocupa 167 KiB (74 KiB con gzip) y lleva dentro el `.wasm` de 141 KiB (66 KiB con gzip). Memoria del WebAssembly tras analizar 1920×1080: 38,4 MiB (en Chrome, tras todas las imágenes de la medida: 55,4 MiB). En un proceso de Node limpio (`memoria.mjs`): RSS 54 MiB antes de cargar el detector, 97 MiB tras crearlo y 137 MiB tras analizar un fotograma de 1920×1080 en gris y en RGBA.

**Carga del ordenador durante la medida** (compartido con otros agentes; se mide para poder leer las cifras): Node: 2,2 de 12 hilos ocupados de media, 1,2 de otros procesos; Chrome: 2,1 ocupados de media, Chrome incluido. Con más carga, las medianas suben.

En un móvil será más lento que en este ordenador: estas cifras no sustituyen a una medida en el teléfono.

## 10. Falsos positivos en vídeo real (REAL)

REAL: todos los fotogramas de los 4 vídeos de calle (640×360, 10 fps; 1280×720 y 1920×1080 son los mismos fotogramas escalados con ffmpeg). Detector de la app con 2 bits corregidos. Regla de anuncio: Seguimiento de guia.ts (válida + 2 lecturas en 1,5 s), con 100 ms por fotograma; «alterno» = diezmado 2 y 1 alternos, como detector.ts.

| Vídeo | Resolución | Fotogramas | Detecciones d1 | Detecciones d2 | Válidas (d1 + d2) | Anuncios (alterno) | Anuncios (solo d1) | Anuncios (solo d2) |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| indep_chicago_acera_cerrada | 640×360 | 175 | 0 | 0 | 0 | 0 | 0 | 0 |
| indep_chicago_acera_cerrada | 1280×720 | 175 | 0 | 0 | 0 | 0 | 0 | 0 |
| indep_chicago_acera_cerrada | 1920×1080 | 175 | 0 | 0 | 0 | 0 | 0 | 0 |
| indep_liubliana_zanja_excavadora | 640×360 | 200 | 0 | 0 | 0 | 0 | 0 | 0 |
| indep_liubliana_zanja_excavadora | 1280×720 | 200 | 0 | 0 | 0 | 0 | 0 | 0 |
| indep_liubliana_zanja_excavadora | 1920×1080 | 200 | 0 | 0 | 0 | 0 | 0 | 0 |
| indep_saintetienne_zanja | 640×360 | 200 | 0 | 0 | 0 | 0 | 0 | 0 |
| indep_saintetienne_zanja | 1280×720 | 200 | 0 | 0 | 0 | 0 | 0 | 0 |
| indep_saintetienne_zanja | 1920×1080 | 200 | 2 | 0 | 0 | 0 | 0 | 0 |
| desarrollo_hof_bismarckstrasse | 640×360 | 200 | 0 | 0 | 0 | 0 | 0 | 0 |
| desarrollo_hof_bismarckstrasse | 1280×720 | 200 | 0 | 0 | 0 | 0 | 0 | 0 |
| desarrollo_hof_bismarckstrasse | 1920×1080 | 200 | 0 | 0 | 0 | 0 | 0 | 0 |

**Total**: 4650 análisis, 2 detecciones en bruto, 0 válidas y 0 anuncios. Detecciones en bruto: nº 283 (indep_saintetienne_zanja, 1920×1080, fotograma 61, 2 bits corregidos, margen 8,7, rechazada por la regla de la app); nº 49 (indep_saintetienne_zanja, 1920×1080, fotograma 157, 2 bits corregidos, margen 25,4, rechazada por la regla de la app). Son solo 4 vídeos (unos 1,3 minutos de calle): no demuestra que no haya falsos positivos en otros lugares (carteles con cuadrículas, rejas, azulejos…).

## 11. Vídeo de acercamiento (SIMULADO, medido con el detector REAL)

Vídeo SIMULADO (renderizador sobre fotogramas reales de desarrollo_hof_bismarckstrasse), medido con el detector REAL de la app en Node. Baliza principal nº 42 (A4, 16 cm); laterales nº 7 (A4, girada 50°, 2,2 m a la izquierda) y nº 311 (A3, girada 45°, 2,6 m a la derecha). 180 fotogramas a 15 fps (1280×720), cámara de 15 a 1 m con vaivén de la mano, rebote del paso y desenfoque de movimiento (exposición 1/60 s). Archivo: `/home/wentaohu/Descargas/aquapath-senales-build/acercamiento.y4m` (no está en el repositorio; se regenera con `npm run video`), con su verdad fotograma a fotograma (`acercamiento-verdad.json`) y lo que leyó el detector en Node en cada fotograma (`acercamiento-node.json`) a su lado.

- Primera detección de la baliza principal: 11,4 m (diezmado 1), 9,5 m (diezmado 2). Primera lectura válida: 8,7 m / 8,7 m.
- Primer anuncio con la regla de la app: 8,2 m (diezmados alternos, como `detector.ts`), 8,2 m (solo diezmado 1), 8,4 m (solo diezmado 2).
- Balizas laterales anunciadas (modo alterno): nº 7 en el fotograma 6, a 7,9 m; nº 311 en el fotograma 7, a 10,8 m. Números ajenos leídos: 0 (d1) y 0 (d2).

| Tramo | Fotogramas | Detección d1 | Detección d2 | Válidas d1 | Válidas d2 | Error de distancia (mediana, d1) | Desenfoque mediano |
|---|---:|---:|---:|---:|---:|---:|---:|
| 15–12 m | 39 | 0 % | 0 % | 0 % | 0 % | — | 3 px |
| 12–9 m | 39 | 5 % | 3 % | 0 % | 0 % | 3,8 % | 2,9 px |
| 9–6 m | 38 | 50 % | 58 % | 50 % | 55 % | 2,2 % | 3,3 px |
| 6–3 m | 39 | 100 % | 100 % | 100 % | 100 % | 0,6 % | 3,3 px |
| 3–1 m | 25 | 96 % | 100 % | 96 % | 100 % | 0,1 % | 4,7 px |

## Qué es simulado y qué no

| Parte | ¿Real o simulada? |
|---|---|
| Detector (AprilTag 3 en WebAssembly), envoltorio `apriltag.ts`, regla `Seguimiento` y `medir()` | **Real**: el código de la app, importado sin copiarlo |
| Lectores de QR (zxing-wasm = zxing-cpp; jsQR) | **Reales** |
| Imágenes con balizas o QR (secciones 1–8 y 11) | **Simuladas**: cartel plano perfecto proyectado sobre fotogramas reales; cámara estenopeica sin distorsión, sin enfoque automático, sin compresión de vídeo, sin HDR ni reducción de ruido del móvil, sin reflejos, sombras, suciedad ni curvatura del papel; desenfoque, ruido y poca luz con modelos sencillos; textos del cartel sin dibujar |
| Fondos | **Reales** (4 vídeos de calle de 640×360; a 1280×720 y 1920×1080 están escalados, con menos detalle fino que una cámara de esa resolución) |
| Falsos positivos (sección 10) | **Reales** (todos los fotogramas de los 4 vídeos; escalados para 1280×720 y 1920×1080) |
| Latencia (sección 9) | **Real** en un ordenador de sobremesa (Node y Chrome); **no** en un móvil |
| Vídeo de acercamiento (sección 11) | **Simulado** (fondo real en movimiento, carteles y cámara simulados) |

Consecuencia: los alcances de este informe son un **techo** para un cartel limpio, bien iluminado y de frente; en la calle real serán menores. Las comparaciones baliza/QR son justas entre sí (misma escena, mismo renderizador), pero tampoco son medidas físicas.

## Qué falta: pruebas físicas con móvil e impresión real (no realizadas)

No se ha hecho ninguna de estas pruebas; ninguna cifra de este informe sale de ellas:

1. Imprimir los carteles A5–A2 (papel mate y brillante) y medir con 2–3 móviles reales (gama baja y alta, Android e iPhone) el alcance a 0°, 30°, 45°, 60° y 70°, de día, a contraluz, de noche con farolas y con lluvia.
2. Medir la latencia y la batería de la app en esos móviles (fotogramas por segundo reales del escáner, temperatura tras 10 minutos).
3. Calibrar el campo de visión de cada móvil (o leerlo del sistema) y medir el error de distancia real con cinta métrica.
4. Recorridos con personas ciegas o con baja visión: tiempo hasta encontrar la baliza, aciertos de dirección y distancia anunciadas, y comparación con el QR.
5. Falsos positivos en más horas de vídeo real de Alicante (fachadas, rejas, azulejos, vallas de obra con logotipos).
6. Durabilidad del cartel en la calle (sol, lluvia, pintadas) y legibilidad tras semanas.

## Comparación con NaviLens

Las cifras de NaviLens salen de [balizas-investigacion.md](balizas-investigacion.md), con su etiqueta. **No es una comparación en igualdad de condiciones**: lo de NaviLens es una medida física (patente) o una afirmación comercial, y lo de AquaPath, una simulación que marca un techo. Hasta que se haga una prueba física con móvil y carteles impresos, la conclusión prudente es esta: el orden de magnitud es el mismo (decenas de veces el tamaño del cartel) y la baliza supera claramente al QR convencional.

| Indicador | NaviLens | Balizas AquaPath | Tipo de dato (AquaPath) |
|---|---|---|---|
| Distancia de lectura de un marcador de 20 cm a 1280×720 | **8,12 m** con luz de día [publicado: patente EP3561729B1, marcador 5×5] | 14,9 m (A4 de 16 cm: 11,9 m, escalado a 20 cm) | SIMULADO, de frente |
| Distancia ÷ lado del marcador | 40,6 (patente) · 98 («5 cm a 16 pies») [comercial] | 74 a 1280×720 · 113 a 1920×1080 | SIMULADO |
| Frente a un QR | «hasta 12 veces más lejos» [comercial; no dice con qué QR] | **4,0×** el QR del mismo lado (zxing-cpp) · **17×** el QR de respaldo del cartel | SIMULADO, mismo renderizador para los dos |
| Ángulo | «160°» [comercial] | Con 1920×1080, al 100 % hasta 60° de giro del cartel a 10 m y hasta 70° a 5 m (es decir, ±70° de giro) | SIMULADO |
| Varios códigos a la vez | Sí [comercial] | Sí: 4–6 balizas por imagen, sin confusiones de número en 1902 análisis | SIMULADO |
| Sin enfocar / en movimiento | Sí [comercial] | Vídeo de acercamiento con vaivén y desenfoque: primer anuncio a 8,2 m de una A4 | SIMULADO, detector real |
| Falsos positivos | Sin datos públicos | **0 anuncios** en 4650 análisis de vídeo real de calle | **REAL** |
| Tiempo por imagen | «1/30 s» [comercial] | 21,5 ms (1280×720, diezmado 2) a 186,5 ms (1920×1080, diezmado 1) en Chrome de escritorio; en móvil, sin medir | **REAL** (escritorio) |
| Sin conexión | La detección sí; el contenido, de su nube [comercial] | Detección local (WebAssembly); el contenido, con copia en el móvil | Comprobado en código y pruebas |
| Coste y licencia | Licencia y códigos de pago (2 gratis) [comercial] | Código abierto (AprilTag BSD-2), sin coste por código | — |


*Pendiente: el constructor rellenará esta sección con las cifras publicadas de NaviLens (con sus fuentes). Este informe no da cifras de NaviLens.*

## Archivos

- Scripts: `evaluacion/balizas/` (`experimentos.mjs`, `escena.mjs`, `trabajador.mjs`, `comun.mjs`, `video-acercamiento.mjs`, `latencia-navegador.mjs`, `informe.mjs`, `memoria.mjs`, `ver-escena.mjs` para mirar escenas sueltas). `app-chrome.mjs` es de otro agente (la app real en Chrome con este vídeo) y no forma parte de estos resultados.
- Resultados en bruto: `evaluacion/balizas/resultados/` (`sinteticos.json`, `alcance.json`, `falsos-positivos.json`, `latencia.json`, `latencia-navegador.json`, `acercamiento.json`).
- Vídeo de acercamiento: `/home/wentaohu/Descargas/aquapath-senales-build/acercamiento.y4m` (fuera del repositorio).
