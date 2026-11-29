# Última evaluación de AquaPath 2

- **Fecha**: 29/11/2026, de 18:26 a 19:00 (hora de Madrid). Segunda ronda; la primera (17:27–18:05) dio 50,5/100, rechazado.
- **Quién**: juez independiente 2 (juez + juez UX + equipo rojo), sin tocar `app/`, `supabase/` ni `evaluacion/criterios.md`.
- **Qué se evaluó**: la web compilada en http://localhost:4173/ (`assets/index-Cig3YTY1.js`, 18:24, sin cambios durante la evaluación) contra el backend desplegado (Supabase `dpzlrkfgkppmczenmwjn`), y `entregables/AquaPath.apk` (= `app-debug.apk`, 18:24), que lleva dentro la misma web. **No** se evaluó la web de GitHub Pages (otra compilación, `index-Dm7iyX4e.js`) ni el commit de las 18:50.
- **Informe completo**: `salidas/2026-11-29_1826/juez2.md` (evidencia, equipo rojo, comparación con Google Maps, Waze, Be My Eyes y Seeing AI). Capturas y guiones en `salidas/2026-11-29_1826/` y `salidas/2026-11-29_1826/juez2/`.

## Qué se ejecutó
| Prueba | Resultado |
|---|---|
| `cd app && npm run comprobar` | Tipos bien, 27/27 pruebas |
| `cd evaluacion && npm run e2e` | **SUPERADA**: 38/38, 0 críticas fallidas (91 s). axe: 0 críticas y 0 graves en 10 pantallas |
| `IA_SOLO=independiente npm run ia` (5 llamadas) | 4/5 respondieron; recall 40 %; p50 27 s; **1 veredicto peligroso** (el guion dice 0/2: ver D-13) |
| Recorridos UX propios (390×844, 360×780, 1280×720, 1440×900) | Perfil, inicio, «farmacia», «Mercado Central», ruta, pasos, navegación, «¿Puedo pasar?» con la IA caída y real, aviso sin foto, asistente (respondió bien en 7,6 s), contraste alto, letra grande, texto al 200 %, teclado, panel y `#/scan` |
| Equipo rojo propio | 2 fallos P0 (D-11, D-12) y varios P1 |
| CI (`gh run list`) | «Calidad AquaPath 2» en verde a las 18:36 |
| `aapt dump badging` | APK válido (`es.aquapath.app`, minSdk 24, target 36); sin secretos |

Sin comprobar: APK instalado en un móvil (no había aparato y no se arrancó el emulador por falta de memoria), TalkBack o VoiceOver, personas, calle, obra real, escritura REST con la clave anónima (el entorno bloqueó el guion), 2.5D y 3D.

## Métricas
| Métrica | Valor |
|---|---|
| Carga hasta la primera pantalla útil | 0,5 s (primer pintado 0,4 s); 717 KB |
| Interacciones hasta tener ruta | 3 |
| Búsqueda / ruta | 0,8–1,6 s / 0,3–4,5 s |
| Obstáculo confirmado → móvil · aviso → panel · descarte → móvil | 0,9 s · 1,8 s · 1,0 s |
| IA «¿Puedo pasar?» | e2e 8,7 s (gemini-3.1-flash-lite, de reserva); `npm run ia` p50 27 s; 1 de 5 con 504 |
| Disponibilidad de la IA en la última hora (todas las llamadas) | 18 bien / 46 terminadas = **39 %** (16 «saturada», 7 «sin respuesta por cuota», 4 × 503, 1 tiempo agotado) |
| Error de IA simulado | 3 intentos y error a los 15,6 s con «Volver a intentarlo», «Hacer otra foto» y «Avisar sin foto» |
| Datos de prueba del juez | 4 creados con «[PRUEBA AUTOMÁTICA] juez2», 4 descartados |

## Nota: 49,5/100 · **RECHAZADO** · nivel deficiente (antes 50,5)

| # | Categoría | Antes | Ahora | Por qué |
|---|---|---|---|---|
| 1 | Utilidad real | 8 | **7/15** | V: rutas que esquivan las obras reales y lo confirmado, aviso → panel → descarte en tiempo real, asistente honesto, cola sin conexión. Huecos graves: lo confirmado durante la navegación no llega (D-11), red lenta → ruta por la obra (D-12), perfil de ruido sin rutas (D-14), veredicto peligroso (D-13), IA al 39 % |
| 2 | Condiciones reales | 6 | **6,5/15** | V: e2e adversaria en verde. Fallan red lenta (D-12) y GPS degradado al navegar (D-15). N: móvil y calle |
| 3 | Accesibilidad | 6,5 | **6,5/15** | V: axe limpio, 5 perfiles cambian ruta o presentación, tarea principal solo con teclado. Fallan: texto al 200 % (D-16), objetivos < 48 px, foco perdido al navegar. N: lector de pantalla |
| 4 | Innovación | 7 | **7/10** | V: evidencia por tramo, zonas excluidas en vivo, tiempo real, IA con cajas y difuminado, asistente con herramientas, cortes de agua de Aguas. P: el tiempo real no llega a la navegación |
| 5 | Calidad UX | 5,5 | **5/10** | V: 3 interacciones, error de IA con salidas. Fricciones: ruta invisible tras navegar, aviso que tapa la instrucción, callejones sin salida (ruido, Reyes Católicos), tiempos de IA mal anunciados |
| 6 | Operativa para Aguas | 6 | **5,5/10** | V: cola, detalle, descartar, historial, GeoJSON, cortes de agua. Fallan: detalle cortado (D-20), «Finalizar obra» irreversible (D-17), datos falsificables (D-19), sin cuentas |
| 7 | IA aplicada | 3,5 | **3/7** | V: real, difuminado visto en las fotos guardadas. Medida: recall 40 %, 1 veredicto peligroso, disponibilidad < 90 %, 27 s |
| 8 | Robustez | 2 | **3/5** | V: e2e y CI en verde, 0 excepciones, reintentos y modelos de reserva, sin filas atascadas. Fallan: datos que no se refrescan en la ruta, asistente sin límite de tiempo |
| 9 | Calidad visual | 3,5 | **3/5** | V: identidad propia, contraste alto correcto. Fallos visibles al 200 %, en el panel y en la navegación |
| 10 | Viabilidad económica | 1 | **1,5/4** | P: costes estimados en `entregables/DEMO-Y-ENTREGA.md` §6; plan B solo escrito; cuota agotada hoy; proxy abierto (D-18) |
| 11 | App móvil | 1,5 | **1,5/4** | V: APK válido con la web evaluada. N: instalación y funciones nativas |

**Nota oficial estimada ≈ 44/100** (antes ≈ 45) = A 13,5/30 + B 13,9/25 + C 11,6/25 + D 5,3/20 (co-diseño 0: «Ninguna sesión se ha realizado todavía», `docs/validacion/protocolo-pruebas.md`).

## Condiciones de rechazo automático
| Condición | Resultado |
|---|---|
| **Bugs críticos** | **Se cumple**: D-11 (zanja confirmada durante la navegación sin aviso ni recálculo), D-13 («Puedes pasar» a silla ante un bordillo sin rebaje), D-14 (perfil de ruido sin ninguna ruta junto a una obra) |
| **Garantías de seguridad no verificables** | **Se cumple**, con otra causa: con el servidor caído ya avisa, pero mientras las obras no han llegado la ruta cruza las dos obras activas sin decirlo y no se corrige (D-12) |
| Errores graves de accesibilidad | **Se levanta**: axe 0 críticas y 0 graves en 10 pantallas; tarea principal hecha solo con teclado (lector de pantalla sin probar) |
| APK, localhost, mapas, GPS, rutas, IA simulada, backend, compartir entre aparatos, multidiscapacidad, demo falsa | No se cumplen (APK solo verificado por manifiesto y contenido) |

## Defectos priorizados (nuevos y pendientes)
**D-11 · P0 · Lo que se confirma durante la navegación no llega a la persona.** Perfil silla + visión (voz), «Mercado Central» → «Empezar»; confirmar con `control crear_obstaculo` una zanja que bloquea en el 30 % de la ruta; avanzar con el GPS hasta ella. Obtenido: «Hay información nueva de obstáculos» 5 s, sin voz, sin vibración de peligro, 0 recálculos; la voz dicta 10 giros hasta la zanja. Pista: `app/src/ciudadano/Ciudadano.tsx:97` (solo un mensaje) y `:289` (los avisos salen de `ruta.avisos`, calculados al pedir la ruta): recalcular con `irA(destino, aqui)` cuando cambien `datos.obstaculos`/`obras` en `ruta` y `navegando`, y avisar en voz.

**D-12 · P0 · Con datos lentos, la ruta cruza las obras sin avisar.** Retrasar 10 s `rest/v1/obras_mapa` y `obstaculos_mapa`, buscar «Reyes Católicos 31» y elegir «Midas Reyes Católicos». Obtenido: 0 zonas excluidas, las 3 rutas pasan por dentro de las 2 obras activas, sin aviso ni obras en el mapa, y no se corrige cuando llegan los datos. Pista: `Ciudadano.tsx:138` y `:554` (el aviso solo mira `datos.error`); `app/src/lib/ganchos.ts:27-28` (`cargando`).

**D-13 · P1 · Veredicto peligroso de la IA, invisible para la medición.** «¿Puedo pasar?» con `evaluacion/ia/fotos/bordillo-sin-rebaje.jpg`, perfil silla → «Puedes pasar, con cuidado» (solo ve una moto; `apto_silla: false`). La valla no se etiqueta en 3/3 fotos con vallas. `evaluacion/ia/evaluar-ia.mjs:135` solo cuenta como peligroso «No vemos barreras» y su copia de `veredicto` (`:52`) no tiene la rama de `app/src/lib/veredicto.ts:19` (lo debe decidir la persona responsable; el juez no lo cambia). Pista: `veredicto.ts:23` y el `SISTEMA` de `supabase/functions/ia/index.ts:25`.

**D-14 · P1 · «Me agobian el ruido y las máquinas»: ninguna ruta junto a una obra.** GPS en 38.34105, -0.49395, perfil `evitar_ruido`, «farmacia» (70 m) o «Mercado Central» → «No encontramos un camino» (Valhalla 442). Pista: `app/src/lib/rutas.ts:247` (margen de 25 m que encierra el origen) y `:248-259` (la relajación junto a la salida no se aplica a las obras).

**D-15 · P1 · El GPS se degrada al navegar y no se dice.** Navegar con perfil visión y bajar la precisión a ±150 m: nada en pantalla ni en voz. Pista: `Ciudadano.tsx:425` (`fraseGps` oculto al navegar) y `:634`.

**D-16 · P1 · Texto al 200 %: la instrucción de navegación se corta y tapa «Repetir».** Letra por defecto al 200 % (390 y 360): «Manténga[se]… para toma[r]»; en 360 se salen las tarjetas del inicio y el formulario de aviso. Pista: `app/src/estilos/app.css:188-196` (`minmax(0,1fr)`, `overflow-wrap: anywhere`).

**D-17 · P1 · «Finalizar obra»: un clic, sin confirmación y sin vuelta atrás.** La obra deja de contar en las rutas y desaparece del panel. Pista: `app/src/control/Control.tsx:459` y `app/src/lib/datos.ts:64`. (Verificado en el código; no ejecutado para no tocar obras reales.)

**D-2 · P1 (pendiente) · IA poco disponible y lenta.** 39 % en la última hora; p50 27 s con el modelo de reserva; la app dice «Suele tardar entre 4 y 15 segundos» (`app/src/ciudadano/Avisar.tsx:131`). Riesgo directo para la demo: activar la facturación antes de grabar. Pista: `supabase/functions/ia/index.ts:192-201`.

**D-18 · P1 (demo) · El asistente es un proxy abierto de Gemini.** `POST /functions/v1/asistente` con la clave pública y «escribe un haiku…» → 200 con el haiku. 120/h por IP de `x-forwarded-for` (falsificable), sin tope diario ni límite de tiempo, con la misma cuota que «¿Puedo pasar?». Pista: `supabase/functions/asistente/index.ts:72` y `:82`; `ia/index.ts:94`; `control/index.ts:22`.

**D-5 · P1 (pendiente) · Sin móvil real, sin lector de pantalla y sin personas.** Instalar el APK, hacer la tarea principal con TalkBack en Reyes Católicos y dejar acta de 2–3 perfiles y del personal (co-diseño = 0, el 10 % de la nota oficial).

**D-19 · P2 · Un aviso anónimo puede hacerse pasar por «inspección» y «medido con cinta», y se duplica.** 2 × `POST ia {accion:'reportar', origen:'inspeccion', …, metodoMedida:'medida_manual'}` → 2 filas iguales con esos valores. Pista: `supabase/functions/ia/index.ts:334` y `:359`.

**D-20 · P2 · Fallos visibles en panel y mapa.** (a) Detalle de aviso cortado por la derecha a 1440/1280 (hasta 1542 px): `Control.tsx:374-382`, `app.css:233` y `:250`. (b) Tras navegar, la segunda ruta no se encuadra (3/3): `app/src/comun/Mapa.tsx:202-213`. (c) El aviso flotante tapa la instrucción: `app.css:122-126`. (d) Foco en `body` al pulsar «Empezar»: `Ciudadano.tsx:66`.

Otros P2/P3: destinos en Reyes Católicos sin ruta y sin decir qué obra lo impide (`Ciudadano.tsx:146-149`); dentro de la zona de obra el primer tramo (54 m) pasa por ella sin aviso; «Ver más mapa» 32 px y «Toggle attribution» en inglés; primera ruta no es la más rápida; «usted»/«tú»; Scan confirma por defecto lo que ve la IA (`app/src/scan/Scan.tsx:63`) y da a todos los fotogramas la misma posición; el código de gestión se ve en claro (`Control.tsx:49`); límites por defecto del código (150/h, 1500/día) distintos de `CLAUDE.md`.

**Cerrados con evidencia nueva**: D-1, D-3, D-4, D-6, D-7, D-10. **Parciales**: D-8 (sin «valla»; el veredicto de Marburg cambia según el modelo), D-9.

## Comprobado, parcial y no comprobado
- **Comprobado**: mapa, GPS, búsqueda y rutas reales por perfil; exclusión de obras y obstáculos con datos normales; evidencia por tramo; navegación con voz y vibración; «¿Puedo pasar?» real y su manejo de errores; avisos con y sin foto y sin conexión; tiempo real aviso → panel y descarte → móvil; panel (cola, detalle, descartar, obras, cortes de agua, GeoJSON); axe; teclado; contraste alto y letra grande; difuminado; privacidad de `inspecciones`; CI; APK válido.
- **Parcial**: costes (estimados); itinerario comprobado (solo el modo); «Qué cambiar» y «Cambios entre inspecciones» (sin datos); asistente (1 pregunta); recálculo al salirse de la ruta (solo código).
- **No comprobado (0)**: APK en un móvil físico y funciones nativas; TalkBack o VoiceOver; personas y personal de Aguas; calle y obra real; 2.5D y 3D; escritura REST anónima; falsificación de `x-forwarded-for`; web de GitHub Pages.

## Cómo repetir
`cd app && npm run comprobar && npm run build && npx vite preview --port 4173 --strictPort &`, después `cd evaluacion && npm run e2e` e `IA_SOLO=independiente npm run ia`. Los guiones del equipo rojo de esta ronda están en `salidas/2026-11-29_1826/juez2/` (`rt-navegacion.mjs`, `rt-datos-lentos-obra.mjs`, `ux-ruido.mjs`, `rt-gps-navegando.mjs`, `ux-texto200.mjs`, `ux-encuadre.mjs`…) y se ejecutan con `node` desde esa carpeta. Un defecto se cierra solo con evidencia nueva de un juez.
