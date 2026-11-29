# Última evaluación de AquaPath 2

- **Fecha**: 29/11/2026, de 17:27 a 18:05 (hora de Madrid). Primera evaluación con la infraestructura de `evaluacion/`.
- **Quién**: agente evaluador independiente (no ha tocado `app/` ni `supabase/`), con `evaluacion/criterios.md`.
- **Qué se evaluó**: la web compilada servida en http://localhost:4173/ (`vite preview`) contra el backend desplegado (Supabase `dpzlrkfgkppmczenmwjn`). Compilación de la e2e completa: `assets/index-DBFxn0yK.js`; repetición de la IA: `index-B5qY6IRU.js`. APK: `app-debug.apk` de 18,6 MB (17:43), **anterior** a la web evaluada y sin instalar en ningún aparato (no había ninguno conectado).
- **Aviso**: el producto cambió mientras se evaluaba (la web se recompiló al menos tres veces y el modelo de IA pasó de `gemini-3-flash-preview` a `gemini-3.5-flash`). Esto es una foto fija: lo arreglado después de las 18:05 está **sin verificar**.

## Qué se ejecutó
| Prueba | Resultado | Evidencia |
|---|---|---|
| `cd app && npm run comprobar` | Tipos bien y 24/24 pruebas | 18:03 |
| `cd evaluacion && npm run e2e` (todas las secciones) | **FALLO CRÍTICO**: 32/38 bien, 3 críticas fallidas | `salidas/2026-11-29_1750/` (19 capturas, `metricas.json`, `axe.json`) |
| Repetición solo de la IA (`E2E_SECCIONES=ia`) | 17:56 inválida (se recompiló la web en mitad de la prueba y la función no respondió en 90 s); 18:00 **bien** | `salidas/2026-11-29_1756/`, `salidas/2026-11-29_1800/` |
| `cd evaluacion && npm run ia` | 12 llamadas (8 + 4 completando), **6 fallidas por saturación del modelo** | `ia/resultados-2026-11-29_1742.md` y `.json` |
| Tiempo real con un cliente anónimo (guion aparte) | El `INSERT` llega; el paso a `rechazado` **no** llega | 17:36 |
| Lectura pública de `inspecciones` (última hora, todas las llamadas) | 12 bien, 16 con error, 5 atascadas en «analizando» | 17:59 |
| `aapt dump badging` del APK | `es.aquapath.app`, minSdk 24, targetSdk 36, permisos de ubicación, cámara, micrófono y vibración | 17:10 |

Sin comprobar: móvil real en la calle, TalkBack, funciones nativas del APK (voz, vibración, reconocimiento de voz, cámara), pantalla `#/scan`, registro de obras e itinerarios en el panel, perfiles distintos de silla de ruedas en ruta real, y cualquier prueba con personas.

## Métricas (e2e de las 17:50 salvo que se indique)
| Métrica | Valor |
|---|---|
| Carga hasta la primera pantalla útil | 0,7 s (primer pintado 0,6 s); 716 KB transferidos |
| Búsqueda «Mercado Central» (Photon) / ruta (Valhalla, coste `wheelchair`) | 0,8 s / 1,2 s; 26 min y 1,6 km, 28 pasos |
| Interacciones hasta tener ruta | 3 (tocar el buscador, escribir, elegir el resultado) |
| Obstáculo confirmado en mitad de la ruta | La ruta nueva pasa a 132 m y dice «Evitamos: zanja»; llega al móvil en 0,8 s sin recargar |
| Aviso ciudadano → panel del personal | Envío 0,8 s; llega al panel en 1,9 s sin recargar |
| Descarte en el panel → móvil | **50 s** (recarga periódica de 60 s, no tiempo real) |
| IA «¿Puedo pasar?» (18:00) | 12,4 s en total (6,0 s del modelo `gemini-3.5-flash`); a las 17:50, 2 de 2 intentos con error 503 |
| Disponibilidad de la IA en la última hora (todas las llamadas) | 12 de 33 inspecciones terminadas (36 %); 16 errores (429 y 503) y 5 atascadas en «analizando» |
| Compilación `app/dist` | 29 MB, de los que 26,8 MB son el WASM de ONNX Runtime (carga diferida); JS principal 1,9 MB (518 KB con gzip) |
| Consola | 0 excepciones; solo errores de red de la IA (502) |

## Accesibilidad automática (axe-core 4.14, WCAG 2.2 A y AA, 10 pantallas)
- Pantallas ciudadanas (perfil, inicio, ruta, navegación, «¿Puedo pasar?», aviso): **0 violaciones**.
- Panel del personal: **4 graves** — `aria-hidden-focus` en `08-control-panel`, `11-control-detalle` y `12-control-obra` (el contenedor del mapa tiene `aria-hidden="true"` y dentro hay elementos enfocables) y `list` en `08-control-panel` (un `<p>` dentro de un `<ul>`).
- Inspeccionando el DOM, el mismo problema de foco está en **todas** las pantallas con mapa: `canvas.maplibregl-canvas` con `tabindex=0`, un `summary` y 3 enlaces de atribución dentro del contenedor oculto.
- Objetivos táctiles por debajo de 48 px: «Ver más mapa» (354×32), «Cambiar» (78×44), enlaces «Inspeccionar» y «Panel de gestión» del inicio (21 px de alto, por debajo de los 24 px de WCAG 2.5.8 salvo la excepción de enlace en línea) y pestañas del panel (44 px).

## IA (`ia/resultados-2026-11-29_1742.md`; modelo `gemini-3-flash-preview`; etiquetas puestas por un agente, no por personas)
| Métrica | Valor |
|---|---|
| Llamadas | 12, de las que 6 fallaron (saturación 429 y 503) |
| Fotos evaluadas | 6 de 11: 5 de desarrollo y 1 independiente. Sin evaluar: estrechamiento, escalones, maquinaria, negativa con personas y noche |
| Recall de categorías esperadas | 50 % (2/4). Falla «valla» en las 2 fotos con vallas: describe la consecuencia («estrechamiento») y no la valla |
| Fotos con barreras en las que detecta alguna | 4/4 |
| Veredictos peligrosos para silla de ruedas | 0/2 (zanja y bordillo sin rebaje → «No pases por aquí») |
| Negativas | 1 evaluada (Rambla de Alicante): 0 falsos positivos graves, 2 avisos leves |
| Categorías prohibidas | 0 |
| Privacidad (caja con caras o matrículas visibles) | 2/2 |
| Latencia | Cliente p50 5,1 s, p95 6,7 s; modelo p50 4,0 s |
| Revisión de etiquetas | El vado con podotáctil pasó de negativa a **ambigua** tras ampliar la foto (la IA dijo «bordillo sin rebaje, bloquea, 95 %»; el bordillo parece conservar altura). Con la etiqueta original habría sido una falsa alarma |

Con 6 fotos es una prueba de humo. Hay que repetirla con `gemini-3.5-flash` (el modelo actual) y completar las 5 fotos que faltan.

## Fallos de la e2e (17:50)
1. **Crítico** · Con el servidor caído, la vista de ruta no avisa de que no tiene en cuenta obras ni obstáculos (captura `16-servidor-caido.png`).
2. **Crítico** · La IA respondió 502 («El modelo de visión ha fallado (503)») en el primer intento y al repetir 45 s después; tras el error no hay botón para reintentar (`06-pasar-error-ia.png`). A las 18:00 funcionó.
3. **Crítico** · axe grave en el panel (`aria-hidden-focus` y `list`).
4. El descarte no llega en tiempo real al móvil (50 s).

## Nota inicial: 50,5/100 · **RECHAZADO** (se cumplen condiciones de rechazo automático) · nivel deficiente

| # | Categoría | Nota | Evidencia (V verificado · P parcial · N no verificado) |
|---|---|---|---|
| 1 | Utilidad real | 8/15 | V: ruta real que esquiva obras activas y un obstáculo confirmado; aviso ciudadano → panel → descarte; obras reales de la previsión municipal y cortes de agua de Aguas en el panel. P: «¿Puedo pasar?» falla a menudo y su veredicto se contradice (ver D-8); solo se probó la ruta del perfil de silla. N: avisos de proximidad y recálculo al salirse de la ruta (el GPS de la prueba está quieto) |
| 2 | Funcionamiento en condiciones reales | 6/15 | V: sin GPS, GPS impreciso, sin red, subida enorme y servidor caído (con un fallo crítico). N: móvil real, calle, obra real. IA disponible el 36 % de la última hora |
| 3 | Accesibilidad | 6,5/15 | V: 9 necesidades combinables; la de silla cambia el coste a `wheelchair`; pantallas ciudadanas sin violaciones axe; textos grandes y claros. Fallos: foco en elementos ocultos en todas las pantallas con mapa y 4 graves de axe en el panel; objetivos de 21 a 32 px. N: TalkBack o VoiceOver, texto al 200 %, contraste alto |
| 4 | Innovación tecnológica | 7/10 | V: evidencia por tramo (0 % comprobado, sin inflar), zonas excluidas en vivo, tiempo real ciudadanía ↔ personal, IA con cajas y difuminado. P: visión 2.5D en el móvil (ONNX) sin evaluar |
| 5 | Calidad UX | 5,5/10 | V: 3 interacciones hasta tener ruta, como Google Maps; instrucción grande; resultado de la IA claro y con cajas numeradas. Fallos: callejón sin salida tras un error de la IA, mensaje técnico «(503)», la propia posición queda bajo la hoja inferior, la primera ruta no es la más rápida (26 min frente a 24), mezcla de «usted» y «tú» |
| 6 | Utilidad operativa para Aguas | 6/10 | V: entrar con código, lista por prioridad, detalle editable, descartar, obras con su fuente, GeoJSON válido, cortes de agua programados. Falta: cuentas o roles por persona (un código compartido y el nombre escrito a mano). N: validado con personal |
| 7 | IA aplicada | 3,5/7 | V: modelo real, medido, 0 veredictos peligrosos, privacidad 2/2, difuminado visible en la foto guardada y aviso de «propuesta». Por debajo: disponibilidad < 90 %, recall del 50 %, modelo cambiado durante la evaluación y etiquetas sin revisar por personas |
| 8 | Robustez y fiabilidad | 2/5 | V: sin excepciones, XSS escapado, textos recortados en el servidor, 400 ante subida enorme, 401 ante código erróneo. Fallos: saturación del modelo, peticiones sin límite de tiempo (filas atascadas), aviso ausente con el servidor caído. N: CI (creada, sin ejecutar) |
| 9 | Calidad visual | 3,5/5 | V: sistema visual propio y coherente (Atkinson Hyperlegible, rayado de obra en el mapa, tarjetas limpias). Fallos: aviso flotante de GPS con el texto cortado por la píldora; el panel es correcto pero genérico |
| 10 | Viabilidad económica | 1/4 | N: sin cifras de coste de la v2; depende de servidores públicos gratuitos (Valhalla, Photon, OpenFreeMap) y de una cuota de Gemini que ya se satura, sin plan B |
| 11 | Calidad de la app móvil | 1,5/4 | P: el APK compila y su manifiesto es válido, pero es anterior a la web evaluada. N: instalación y funciones nativas en un móvil real |

**Condiciones de rechazo automático**

| Condición | Resultado |
|---|---|
| Garantías de seguridad no verificables | **Se cumple**: ruta sin aviso con el servidor caído (D-1) |
| Errores graves de accesibilidad | **Se cumple**: axe grave en el panel y foco en elementos ocultos en todas las pantallas con mapa (D-4) |
| Bugs críticos | **Se cumple en parte**: «¿Puedo pasar?» falla en el 64 % de las llamadas de la última hora, sin salida en la interfaz (D-2 y D-3) |
| Resto: APK, localhost, mapas, GPS, rutas, IA simulada, backend caído, compartir entre aparatos, multidiscapacidad, demo falsa | No se cumplen (APK solo verificado por manifiesto) |

**Nota oficial estimada: ≈ 45/100** = A 14,5/30 + B 13,5/25 (14 de 26 internos) + C 11,2/25 (13 de 29) + D 6,0/20 (UX y visual 9 de 15; **co-diseño 0**: no hay ninguna prueba documentada con personas ni con personal de Aguas).

## 10 defectos priorizados
**D-1 · P0 · Con el servidor caído, la ruta se presenta sin avisar de que no esquiva obras ni obstáculos.** Reproducir: bloquear `*.supabase.co` (o sin datos), buscar «Mercado Central» y elegir el resultado: la ruta sale normal, sin aviso, y el inicio sigue diciendo «Ruta por calles reales, evitando obras». Esperado: un aviso en la propia tarjeta de la ruta («No hemos podido cargar las obras ni los obstáculos: esta ruta no los evita») y voz si está activada. Pista: `app/src/ciudadano/Ciudadano.tsx:469` (el error solo se ve en «Cerca de ti») y la sección de ruta a partir de la `:540`; `app/src/lib/ganchos.ts` (`datos.error`). Comprobación: `e2e.mjs`, «Seguridad: con el servidor caído…».

**D-2 · P1 · La IA falla mucho y se queda colgada.** En la última hora, 16 errores 429 y 503 y 5 peticiones que nunca terminan (siguen en «analizando»). Reproducir: `npm run ia` o «¿Puedo pasar?» varias veces seguidas. Pista: `supabase/functions/ia/index.ts:183` (`fetch` a Gemini sin `AbortSignal.timeout`, así que la función puede morir antes de actualizar la fila); el respaldo a otros modelos ante 429 y 503 está en el código local (`:200`-`:207`) pero no estaba desplegado a las 17:52; añadir reintento con espera y pagar cuota.

**D-3 · P1 · Tras un error de la IA no hay salida.** Reproducir: «¿Puedo pasar?» → foto → error 502: solo se ve la foto y «El modelo de visión ha fallado (503).»; no hay «Reintentar», «Hacer otra foto» ni «Avisar sin foto»; hay que cerrar y empezar de nuevo. Pista: `app/src/ciudadano/Avisar.tsx:137` (los botones solo aparecen si hay `resultado`) y `:191` (mensaje técnico tal cual).

**D-4 · P1 · Elementos enfocables dentro del mapa oculto a los lectores de pantalla.** Reproducir: tabular en cualquier pantalla con mapa: el foco cae en el lienzo (`tabindex=0`) y en los enlaces de atribución, y el lector de pantalla no anuncia nada. axe lo marca como grave en el panel. Pista: `app/src/comun/Mapa.tsx:225` (`aria-hidden="true"` en el contenedor de MapLibre): poner `tabindex=-1` en el lienzo, mostrar la atribución fuera del contenedor oculto o quitar `aria-hidden` y dar al mapa un nombre accesible. Además, `app/src/control/Control.tsx:214` tiene un `<p>` dentro de un `<ul>`.

**D-5 · P1 · Sin prueba en un móvil real ni con personas.** El APK es anterior a la web evaluada y nadie lo ha instalado. No hay sesiones documentadas con personas usuarias ni con personal (co-diseño = 0, el 20 % de la nota oficial, la mitad del criterio). Reproducir: `ls -la app/android/app/build/outputs/apk/debug/` frente a `app/dist`. Hacer: `npm run android:apk`, instalarlo, recorrer la tarea principal con TalkBack en la obra real y dejar acta de al menos 2 o 3 perfiles y del personal (fecha, perfil, tareas, hallazgos y cambios).

**D-6 · P2 · Los descartes no llegan en tiempo real.** Un aviso descartado sigue en el mapa de la ciudadanía hasta 60 s. Causa verificada: la política RLS oculta los `rechazado` (`supabase/migrations/20261129170000_aquapath_v2.sql:115`) y Realtime no envía a clientes anónimos un cambio que deja de ser visible. Reproducir: e2e, «El descarte llega al móvil…». Arreglo: permitir leer los rechazados y filtrarlos en las vistas, o emitir un aviso por Broadcast desde `control`.

**D-7 · P2 · Privacidad: la posición de quien hace la foto es pública.** `inspecciones` se lee sin autenticar con `posicion`, hora y foto (21 filas con posición). Reproducir: `GET /rest/v1/inspecciones?select=posicion,creado,foto_path` con la clave anónima. Pista: política «inspecciones visibles» (`…_aquapath_v2.sql:116`). Arreglo: no exponer la tabla, o exponer solo una vista sin posición o con posición redondeada.

**D-8 · P2 · Veredicto de la IA contradictorio y poco estable.** La foto de Marburg (pasillo entre vallas) da a las 18:00 «No pases por aquí: valla de obra» aunque la propia IA dice `pasoLibre: sí` y marca el pasillo como «se pasa con dificultad» (captura `salidas/2026-11-29_1800/06-pasar-resultado.png`); a las 17:42, con `gemini-3-flash-preview`, la misma foto daba «Puedes pasar, con cuidado» (`ia/resultados-2026-11-29_1742.md`). Además no etiqueta «valla» cuando las vallas delimitan el paso (0 de 2). Pista: `veredicto()` en `app/src/ciudadano/Avisar.tsx` (cualquier «bloquea» da «No pases» aunque haya paso) y el `SISTEMA` de `supabase/functions/ia/index.ts:23` (definir «bloquea» respecto al itinerario de la foto y pedir la valla además de su consecuencia).

**D-9 · P2 · Objetivos táctiles pequeños.** «Ver más mapa» mide 32 px de alto; «Inspeccionar» y «Panel de gestión» en el inicio, 21 px; las pestañas del panel, 44 px; «Cambiar», 44 px. Reproducir: `metricas.json` → `objetivos_tactiles`. Pista: `app/src/ciudadano/Ciudadano.tsx:439` y `:486` y `app/src/estilos/app.css`.

**D-10 · P2 · Lo importante queda tapado o cortado.** En el inicio, la propia posición queda en el borde de la hoja inferior: el centrado no compensa la hoja (`app/src/comun/Mapa.tsx:220`, `easeTo` sin `padding`). El aviso flotante sin GPS corta el texto con la forma de píldora («in permiso de…», captura `13-gps-denegado.png`; `.aviso-flotante` con `border-radius: 999px` en `app/src/estilos/app.css:122`).

Otros (P3): la primera ruta propuesta no es la más rápida; las instrucciones de Valhalla usan «usted» y el resto de la app «tú»; la e2e no cubre `#/scan` ni el registro de obras.

## Cómo repetir
`cd app && npm run comprobar && npm run build && npx vite preview --port 4173 --strictPort &` y después `cd evaluacion && npm ci && npm run e2e`. La IA, con `npm run ia` (11 llamadas; o `IA_COMPLETAR=ia/resultados-….json` para repetir solo las que fallaron). Para cerrar un defecto, una nueva evaluación del juez (`.claude/agents/juez.md`) con evidencia.
