# Última evaluación de AquaPath 2

- **Fecha**: 30/11/2026, de 00:07 a 00:45 (hora de Madrid). Es la cuarta ronda. Las anteriores: la tercera (29/11, 20:15) dio 59/100 y la rechazó la §7.3; la segunda, 49,5, y la primera, 50,5, también rechazadas.
- **Quién**: juez independiente 4 (juez + juez UX + equipo rojo). No ha tocado `app/` ni `supabase/`. Los criterios no han cambiado desde la ronda 3.
- **Qué se evaluó**:
  - La web compilada en http://localhost:4173/ (`assets/index-D2iHvjdf.js`, compilada a las 00:03 desde 9ebdbb9), que no cambió durante la evaluación.
  - El APK 2.0.0 (código 2), sha256 `92d4d6f5…`. Es el mismo archivo en `app-debug.apk`, en `entregables/AquaPath.apk` y en la página de descarga (descargado y comprobado). Lleva esa misma web y se probó en el emulador de Android 15.
  - El backend desplegado.
  - La compilación 5 de iPhone (ejecución 46321327787, sobre fa41003).
  - **No evaluados**: fcaf023 (visión local por CPU en iOS) y c46680c (documentos).
- **Informe completo**: `salidas/2026-11-30_0010/juez4.md`, con los guiones y las capturas en esa misma carpeta (`e2e/`, `e2e-2/`, `escaner/`, `juez4/`).

## Qué se ejecutó
| Prueba | Resultado |
|---|---|
| `cd app && npm run comprobar` | Tipos sin errores y 106/106 pruebas |
| `cd evaluacion && npm run e2e` (dos veces) | **SUPERADA 38/38** en las dos. axe: 0/0 en 10 pantallas. 3 interacciones hasta la ruta; la ruta pasa a 132 m del obstáculo; el tiempo real llega al móvil en 0,29 s |
| `node escaner.mjs` con 4 vídeos independientes | Chicago, Liubliana, Tampere y **Saint-Étienne**: este es nuevo, lo eligió el juez a las 00:10 y está en `videos/FUENTES.md`. Unos 139 s cada uno, más 5 pruebas adversas |
| `IA_SOLO=independiente npm run ia` | 5/5: recall 100 %, 0 veredictos peligrosos, privacidad 3/3, p50 4,8 s |
| Equipo rojo (`salidas/2026-11-30_0010/juez4/`) | Probados: D-22 con red lenta (4/4 bien), la cola con 429, 500 y 400, el mapa sin contexto WebGL y sin WebGL, sin GPS con obra y sin ella, la evidencia ajena, y la cola del escáner sin almacenamiento y con una carrera |
| APK en el emulador | Arranque en 0,77 s, mapa, GPS, ruta en 2,3 s, foto → IA en 7,5 s, escáner con la cámara emulada (visión local en GPU) y PSS de 133 MB |
| iPhone | Compilación 5 **VALID** (23:09:42Z) y en el grupo interno. En el simulador, el inicio sale con el aviso de mapa no disponible; el escáner y el panel, en blanco |

Sin comprobar:
- un móvil físico (Android o iPhone);
- batería;
- TalkBack y VoiceOver;
- personas usuarias;
- la calle y una obra real.

## Escáner en directo: métricas medidas (vídeos independientes, Chrome sin GPU)
| | Chicago | Liubliana | Tampere | Saint-Étienne |
|---|---|---|---|---|
| Cámara: avance mínimo por cada 5 s | 4,93 s | 4,74 s | 4,95 s | 4,73 s |
| fps de la visión local (p50, CPU) | 1,98 | 2,92 | 2,70 | 2,73 |
| Primera barrera | 7,3 s | 6,5 s | 5,9 s | 6,7 s |
| Latencia de la IA p50/p90 | 3,8/4,7 s | 4,4/5,0 s | 4,2/4,9 s | 4,2/4,7 s |
| Respondidos | 24/24 | 24/24 | 24/24 | 24/24 |
| Fotogramas como máximo en 60 s | 10 | 10 | 10 | 11 |
| Coste por minuto (cota inferior · estimación de la app) | 0,023 · 0,039 $ | 0,024 · 0,036 $ | 0,025 · 0,039 $ | 0,025 · 0,036 $ |
| Precisión | 12/14 | 10/10 | 10/10 | 10/10 |
| Exhaustividad de lo evidente | 3/3 | 3/3 | 2/2 | 4/4 |
| Duplicados en la fase A · entradas nuevas en la 2.ª mitad | 0 · 0 | 0 · 0 | 0 · 2 | 0 · 0 |
| Llegada al panel | 11/11 en 77–244 ms | 8/8 en 81–501 ms | 8/8 en 113–436 ms | 7/7 en 115–336 ms |
| 429 en `reportar` | 0 | 0 | 0 | 0 |
| Tarea larga máx. · % del tiempo | 327 ms · 24,9 % | 341 ms · 24,7 % | 306 ms · 24,9 % | 294 ms · 24,8 % |

Veredicto por comprobación:
- **Cumplen** E1, E2, E3, E7, E8 y E10.
- **E6** cumple, salvo con el almacenamiento del móvil roto (D-29).
- **Cumplen en parte**:
  - E4: 8 de 12 movimientos del GPS con análisis en 15 s o menos.
  - E5: 2 entradas nuevas en Tampere.
  - E9: ya sin tirones, pero quedan botones de 44 px y textos cortados con texto grande.
- **No verificados**: batería y fps en un móvil real.

## Nota: **63/100 · sin rechazo** · nivel «Suficiente» (antes 59, rechazado)
| # | Categoría | Antes | Ahora | Por qué |
|---|---|---|---|---|
| 1 | Utilidad real | 9,5 | **10,5/15** | Ciclo completo; D-22, D-23a/b y D-25 cerrados. Huecos: D-29 y D-31. Sin calle |
| 2 | Condiciones reales | 7 | **7,5/15** | e2e 38/38 dos veces, con la sección adversaria. Solo emulador |
| 3 | Accesibilidad | 7 | **7,5/15** | axe 0/0 (22 pantallas), teclado, instrucción al 200 % sin cortes. Objetivos de 21–44 px. Sin lector de pantalla |
| 4 | Innovación | 8 | **8,5/10** | Escáner híbrido sin tirones, medido con 4 vídeos reales |
| 5 | Calidad UX | 6 | **6,5/10** | Los estados del escáner dicen la verdad. Fallos: «Sin conexión» con un 429, 11 tabulaciones hasta el buscador, P3 |
| 6 | Operativa para Aguas | 6 | **6/10** | Escáner → panel sin 429. Fallos: evidencia ajena (D-30), radio de 10 m en el servidor, cortes de agua (D-31) |
| 7 | IA aplicada | 5,5 | **5,5/7** | Recall 100 %, 0 peligrosos, 105/105 disponibles, precisión del escáner 86–100 %. Etiquetas sin revisión humana |
| 8 | Robustez | 3 | **3,5/5** | CI y e2e en verde; la cola resiste 429/5xx. Pérdidas silenciosas en casos límite |
| 9 | Calidad visual | 3,5 | **3,5/5** | Fallos pequeños |
| 10 | Viabilidad económica | 2 | **2/4** | Coste medido; plan B solo escrito |
| 11 | App móvil | 2 | **2/4** | APK verificado en el emulador. iPhone: VALID e interno, sin aparato |

**Nota oficial estimada ≈ 57/100** = A 18/30 + B 18,75/25 + C 13,4/25 + D 6,7/20 (co-diseño 0).

## Condiciones de rechazo
- **§7.3 «Datos que no llegan al panel»: no aplicada.** Sin red, el escáner ya dice «Guardado en el móvil», y con 429 la cola se conserva. Solo se ha conseguido que diga «ya está en el panel» de algo que no ha llegado **con el almacenamiento del móvil roto** (D-29, P1).
- **§7.3 «Duplicados continuos»: en el límite, no aplicada.** En la fase A (GPS fijo, protocolo de E5), 0 duplicados. En la fase B de Liubliana, la misma zanja dejó 3 entradas: una a 0 m, otra en el mismo punto tras un giro simulado de 90° y otra a 24 m (D-26).
- Las demás condiciones de la sección 4 y del §7.3 no se cumplen.

## iPhone
- **I1 parcial**: compilación 5 firmada, **VALID** y en el grupo interno; no hay enlace público, y la página lo dice.
- **I2 no verificado**: no hay iPhone físico. En el simulador, el escáner y el panel salen en blanco, y la compilación 5 no lleva fcaf023.
- **I3 cumple**.

## Defectos priorizados (detalle y reproducción en el informe)
1. **D-29 · P1 · Avisos que se pierden en silencio, y el escáner los da por «en el panel».** Pasa con el almacenamiento lleno, con un 4xx al reenviar o con la cola recortada a 30. `app/src/scan/EnDirecto.tsx:307-313`; `app/src/lib/datos.ts:253-256`, `:266-267` y `:293`.
2. **D-30 · P2 · Evidencia ajena.** Con el id público de cualquier inspección de la última hora se puede poner un aviso en cualquier sitio, con la foto y la confianza de la IA de esa inspección, y usar la bolsa de 120/h. `supabase/functions/ia/index.ts:404-418`.
3. **D-26 · P2 · Ruido en el panel**, en el límite del rechazo. El servidor sigue con 10 m y crea una entrada nueva si la nueva «dice más»; además, la misma cosa sale con dos categorías. `supabase/functions/ia/reglas.ts:133` y `:177`; `app/src/lib/escaneo.ts:118-129`.
4. **D-27 · P2 · iPhone sin verificar.** En el simulador, escáner y panel en blanco. `.github/workflows/ios.yml:119-127`.
5. **D-31 · P2 · Los cortes de agua de Aguas no cargan por CORS (web y APK), y la app lo calla.** `app/src/lib/fuentes.ts:21`, `app/src/ciudadano/Ciudadano.tsx:85`, `app/src/control/Control.tsx:152`.
6. **D-23c · P2 · Con la red puesta, un 429/5xx dice «Sin conexión…» y no reintenta hasta el siguiente evento «online».** `app/src/ciudadano/Avisar.tsx:105-107` y `:225`; `app/src/lib/ganchos.ts:99-107`.
7. **D-28 · P2 (parcial) · Cupo diario del escaneo**: 900 por IP y 2.000 en total; tres IP agotan el de todos. `supabase/functions/ia/index.ts:336-340`.
8. **D-32 · P2 · Objetivos táctiles de menos de 48 px**: «Ver más mapa» 32 px, enlaces de 21 px, pestañas y botones de la hoja de 44 px (`app/src/scan/escaner.css:206`).
9. **D-5 · P1 (pendiente) · Sin móvil real, sin lector de pantalla y sin personas** (co-diseño 0).
10. **P3**:
    - Escáner:
      - «1 barreras» (`EnDirecto.tsx:693`).
      - «..» (`:372`).
      - Selector «Obra» y HUD sin texto grande (`escaner.css:116`).
      - Etiqueta de la visión local cortada.
      - Lo aproximado no se ve en la lista.
      - Avisos que llegan tras «Terminar» y no salen en el resumen.
    - Mapa caído: el aviso se oculta al navegar (`app/src/comun/Mapa.tsx:269`).
    - Accesibilidad:
      - 11 tabulaciones hasta el buscador.
      - Foco en `body`.
      - El aviso a 360 px y al 200 % se sale 3 px.
    - Otros:
      - «usted» y «tú» (`app/src/lib/rutas.ts:46-61`).
      - Código de gestión en claro (`app/src/control/Control.tsx:104`).
      - Dos reenvíos de la cola a la vez.

**Cerrados con evidencia nueva**:
- D-21 (el caso de la ronda 3).
- D-22 (5/5).
- D-23a y D-23b.
- D-24 (E9).
- D-25.
- D-16 (la instrucción al 200 %).
- Mapa sin WebGL o sin contexto (aviso; ruta y navegación siguen).

**Parciales**: D-26 y D-28.

## Cómo repetir
1. `cd app && npm run comprobar && npm run build && npx vite preview --port 4173 --strictPort &`
2. `cd evaluacion && npm run e2e` y `IA_SOLO=independiente npm run ia`.
3. El escáner, con los cuatro vídeos:
   ```bash
   node escaner.mjs videos/indep_chicago_acera_cerrada.y4m videos/indep_liubliana_zanja_excavadora.y4m <tampere.y4m> <saintetienne.y4m>
   ```
   - Los `.y4m` se generan con `ffmpeg -i <mp4> -pix_fmt yuv420p -f yuv4mpegpipe <y4m>`.
   - El mp4 de Tampere está en `salidas/2026-11-29_2015/`; el de Saint-Étienne, en `videos/`.
   - Las pruebas adversas: `ESCANER_MODOS=adversario ADVERSOS=xss,singps,sinred,429,cola node escaner.mjs`.
4. Equipo rojo: `node salidas/2026-11-30_0010/juez4/rt-cola-limites.mjs`, `rt-evidencia-ajena.mjs <id>`, `reeval/rt-cola-429.mjs`, `reeval/rt-mapa-contexto.mjs` y `rt-obstaculo-ruta.mjs 2 lento`.
5. Ojo:
   - Cada vídeo real crea unas 7–11 entradas en el panel; el guion las descarta, ahora también las que llegan tras «Terminar».
   - Un defecto solo se cierra con evidencia nueva de un juez.
