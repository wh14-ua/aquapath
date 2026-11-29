# Última evaluación de AquaPath 2

- **Fecha**: 29/11/2026, de 20:15 a 21:05 (hora de Madrid). Tercera ronda. La segunda (18:26–19:00) dio 49,5/100 y la primera 50,5/100; las dos fueron rechazadas.
- **Quién**: juez independiente 3 (juez + juez UX + equipo rojo), sin tocar `app/` ni `supabase/`. Los criterios obligatorios del escáner en directo y de iPhone (`criterios.md` §7) los añadió el juez **antes de medir**, a petición escrita del usuario (commit `8f21c58`).
- **Qué se evaluó**:
  - La web compilada en http://localhost:4173/ (`assets/index-BAMmY8Mz.js`, 20:10), sin cambios durante la evaluación.
  - `entregables/AquaPath.apk` (sha256 `9ec9c853…`). Es el mismo que publica la página de descarga e incluye esa misma web; se instaló y probó en el emulador de Android 15.
  - El backend desplegado.
  - La compilación 3 de iPhone (ejecución 46299746259).
  - Los commits posteriores (52559c2, fa8e824, 1d47a3b) **no** se han evaluado.
- **Informe completo**: `salidas/2026-11-29_2015/juez3.md`. Guiones y capturas en `salidas/2026-11-29_2015/` (`e2e/`, `escaner/`, `escaner-cola/`, `juez3/`).

## Qué se ejecutó
| Prueba | Resultado |
|---|---|
| `cd app && npm run comprobar` | Tipos sin errores y 95/95 pruebas |
| `cd evaluacion && npm run e2e` | **FALLO CRÍTICO** 37/38: un obstáculo confirmado y la nueva ruta pasa a 0,0 m. Al repetir `movil`, 15/15 (132 m). axe: 0/0 en 10 pantallas |
| Reproducción del fallo (`juez3/rt-obstaculo-ruta.mjs`) | Normal y rápida 6/6 bien. **Con la recarga lenta (4 s), 2/2 mal**: la ruta pedida durante la recarga cruza la zanja y se corrige a los ~3 s (D-22) |
| `node escaner.mjs` (nuevo, del juez) | Chicago, Liubliana y Tampere (este último nunca lo vio quien construye), 139 s cada uno, más 6 pruebas adversas con la IA simulada |
| `IA_SOLO=independiente npm run ia` | 5/5, recall 100 %, 0 veredictos peligrosos, privacidad 3/3, p50 4,5 s |
| APK en el emulador | Arranque en 1,2 s, mapa, GPS, ruta (2,7 s), foto → IA (7,9 s) y escáner con la cámara y la brújula emuladas |
| Guiones del juez 2, repetidos | D-11, D-12, D-13, D-14, D-15, D-17, D-18, D-20 cerrados; D-16 parcial; teclado bien |
| Equipo rojo nuevo | `voz` y `escanear` validan tamaños y acciones; REST anónima sin escritura (401); sin XSS; fotograma sin barreras = nada guardado |

Sin comprobar: un móvil físico (Android o iPhone), batería, TalkBack o VoiceOver, personas, calle y obra real.

## Escáner en directo: métricas medidas (vídeos independientes, Chrome sin GPU)
| | Chicago | Liubliana | Tampere |
|---|---|---|---|
| fps de la visión local (p50) | 2,97 (CPU; 0,5 con GPU los primeros 15 s) | 2,99 | 2,97 |
| Latencia de la IA p50/p90 | 4,1/5,0 s | 4,3/5,3 s | 4,5/5,5 s |
| Respondidos | 23/23 | 23/23 | 23/23 |
| Fotogramas por minuto | 10 | 10 | 10 |
| Coste por minuto (cota inferior · estimación de la app) | 0,021 · 0,034 $ | 0,023 · 0,034 $ | 0,022 · 0,034 $ |
| Precisión | 11/11 | 9/9 | 8/8 |
| Exhaustividad de lo evidente | 2/3 en la fase A, 3/3 en total | 3/3 | 2/2 |
| Duplicados en el panel (GPS fijo) | 0; 1 entrada nueva en la 2.ª mitad | 0; 1 | 0; 0 |
| Llegada al panel | 10/10 en 0,08–0,52 s | 9/9 en 0,11–0,43 s | 4/9: **5 con 429** (30/h por IP) |
| Cámara (avance mín. por cada 5 s) · tarea larga máx. | 4,83 s · 3,8 s | 4,82 s · 3,8 s | 4,95 s · 3,9 s |

E1, E2, E3, E5, E8 y E10 cumplen. E4 cumple en parte. E6 y E7 son parciales. **E9 no cumple**: tareas largas de 3,8–3,9 s y 36 % del hilo principal. Batería y fps en un móvil real: no verificados.

## Nota: 59,5 → **59/100 · RECHAZADO** · nivel deficiente (antes 49,5)
| # | Categoría | Antes | Ahora | Por qué |
|---|---|---|---|---|
| 1 | Utilidad real | 7 | **9,5/15** | D-11, D-12, D-13 y D-14 cerrados; escáner hasta el panel. Huecos: D-22 y D-23 |
| 2 | Condiciones reales | 6,5 | **7/15** | La adversaria en verde, pero la e2e completa da FALLO CRÍTICO intermitente; solo emulador |
| 3 | Accesibilidad | 6,5 | **7/15** | axe 0/0 (22 pantallas), teclado y foco bien; 200 % con desplazamiento; objetivos de menos de 48 px; sin lector de pantalla |
| 4 | Innovación | 7 | **8/10** | Escáner híbrido medido con vídeos reales; tiempo real también navegando |
| 5 | Calidad UX | 5 | **6/10** | Aviso y encuadre arreglados; el escáner dice cosas que no son ciertas sin red y sin GPS, y da tirones al arrancar |
| 6 | Operativa para Aguas | 5,5 | **6/10** | Finalizar con confirmación y reabrir; panel completo; tope de 30/h para el escáner sin código |
| 7 | IA aplicada | 3 | **5,5/7** | Recall 100 %, 0 peligrosos, privacidad 3/3, 100 % disponible en la sesión, p50 4,5 s; etiquetas no revisadas por personas |
| 8 | Robustez | 3 | **3/5** | CI en verde; e2e intermitente; la cola de avisos se pierde con 429/500 |
| 9 | Calidad visual | 3 | **3,5/5** | HUD profesional; fallos pequeños |
| 10 | Viabilidad económica | 1,5 | **2/4** | Coste del escáner medido; plan B solo escrito |
| 11 | App móvil | 1,5 | **2/4** | APK verificado en el emulador, función por función; sin móvil físico. iPhone: solo la compilación |

**Nota oficial estimada ≈ 53,5/100** (antes ≈ 44) = A 16,5/30 + B 17,8/25 + C 12,9/25 + D 6,3/20 (co-diseño 0).

## Condiciones de rechazo
- **§7.3 «Datos que no llegan al panel»: se cumple.** Sin red, el escáner muestra «En el panel» y «1 ya están en el panel» para un hallazgo que solo está en el móvil (y que después se pierde si el servidor responde 429).
- Bugs críticos y garantías de seguridad: **en el límite, no aplicadas**. D-22 dio FALLO CRÍTICO en la e2e, pero la app se corrige sola en ~3 s.
- Las demás (APK, localhost, mapas, GPS, rutas, IA, backend, compartición, multidiscapacidad, accesibilidad, demo falsa, y en el escáner: cámara, análisis, detecciones, duplicados, inventadas): **no se cumplen**.

## iPhone
- **I1 parcial**: compilación 3 firmada, subida y **VALID** a las 19:18:53Z, en el grupo interno; no hay enlace público (la página lo dice).
- **I2 no verificado**: en el simulador, el mapa sale en blanco y las capturas del escáner y del panel muestran el diálogo «Open in AquaPath?».
- **I3 cumple**.

## Defectos priorizados (detalle y reproducción en el informe)
1. **D-21 · P1 · Sin red, el escáner dice «En el panel» de lo que solo está en el móvil (rechazo).** `app/src/scan/EnDirecto.tsx:244-245`, `:625`, `:725`.
2. **D-22 · P1 · La ruta pedida durante la recarga que sigue a un aviso en tiempo real ignora el obstáculo recién confirmado** (se corrige en ~3 s). `app/src/ciudadano/Ciudadano.tsx:274-282`, `app/src/lib/ganchos.ts:72-77`.
3. **D-23 · P1 · Avisos que se pierden.** (a) La cola sin conexión se vacía si al volver la red el servidor responde 429/500: `app/src/lib/datos.ts:282-283`. (b) El escáner sin código choca con el límite de 30/h por IP (`supabase/functions/ia/index.ts:400`) y manda una barrera por llamada (`EnDirecto.tsx:238-243`).
4. **D-25 · P1 · Sin GPS no envía nada y dice «Pendiente de una segunda vista».** `EnDirecto.tsx:230`, `:56`, `:258-260`.
5. **D-24 · P2 · Tirones al arrancar sin GPU rápida** (3,8 s y luego ~0,9 s cada 1,5 s durante ~13 s). `EnDirecto.tsx:501`, `:488`; `app/src/lib/vision.ts:41`.
6. **D-26 · P2 · Ruido en el panel**: la misma barrera vuelve a entrar cada ~12 m y sale con dos categorías. `app/src/lib/escaneo.ts:104-108`, `supabase/functions/ia/reglas.ts:133`.
7. **D-16 · P2 (parcial) · Al 200 %, la instrucción necesita desplazamiento y parte palabras.** `app/src/estilos/app.css:191-206`.
8. **D-27 · P2 · iPhone sin verificar** (mapa en blanco y diálogo en las capturas). `.github/workflows/ios.yml:116-126`.
9. **D-28 · P2 · Cupo de `escanear`**: 600/h por IP y 2.000 al día en total; una IP agota el de todos en ~3,3 h. `supabase/functions/ia/index.ts:337-338`.
10. **D-5 · P1 (pendiente) · Sin móvil real, sin lector de pantalla y sin personas** (co-diseño 0).

P3: selector «Obra» cortado (`EnDirecto.tsx:598`), «≈204,000 $/min» al empezar (`:582`), «1 barreras» (`:634`), «..» (`:323`), botones de 44 px (`escaner.css:206`), HUD sin texto grande (`escaner.css:116`), «usted» y «tú» mezclados, código de gestión en claro (`Control.tsx:104`), APK versión 1.0.

**Cerrados con evidencia nueva**: D-2, D-11, D-12, D-13, D-14, D-15, D-17 (código e interfaz), D-18, D-20. **Parciales**: D-16, D-19 (el origen ya no se falsifica; los duplicados no se han repetido).

## Cómo repetir
1. `cd app && npm run comprobar && npm run build && npx vite preview --port 4173 --strictPort &`
2. `cd evaluacion && npm run e2e`, `IA_SOLO=independiente npm run ia` y `node escaner.mjs`. Para el tercer vídeo: `node escaner.mjs videos/… <tampere.y4m>`, con la orden de `FUENTES.md` aplicada a «Tram Worksite in Hämeenkatu, Tampere», segundos 26–46. Las pruebas adversas, sin coste: `ESCANER_MODOS=adversario ADVERSOS=xss,singps,sinred,429,cola node escaner.mjs`.
3. Ojo: cada ejecución real del escáner crea unas 10 entradas en el panel (luego las descarta) y gasta del límite de 30 avisos/h por IP. Con más de dos vídeos seguidos aparecen los 429 de D-23b.
4. Un defecto solo se cierra con evidencia nueva de un juez.
