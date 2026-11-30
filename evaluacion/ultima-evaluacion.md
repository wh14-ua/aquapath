# Última evaluación de AquaPath 2

- **Fecha**: 30/11/2026, de 00:55 a 01:25 (hora de Madrid). Es la quinta ronda, de verificación de lo corregido tras la cuarta. Las anteriores: la cuarta (00:07) dio 63/100 sin rechazo; la tercera, 59 (rechazada por la §7.3); la segunda, 49,5, y la primera, 50,5, también rechazadas.
- **Quién**: juez independiente 5 (juez + juez UX + equipo rojo). No ha tocado `app/` ni `supabase/`. Los criterios no han cambiado.
- **Qué se evaluó**:
  - La web compilada en http://localhost:4173/ (`assets/index-B9bbS7om.js`, compilada a las 00:51), que no cambió durante la evaluación.
  - El APK 2.0.0 (código 2), sha256 `4a2178af…35f1`: el mismo en `app-debug.apk`, `entregables/AquaPath.apk`, la página de descarga (descargado) y el emulador. Lleva la misma web.
  - El backend desplegado: `ia` v13, `fuentes` v1, `control` v2. En `privado.ajustes` no hay claves `limite_escaneo_*` (rigen los valores del código).
  - La compilación 6 de iPhone (ejecución 46325790975, desde 32d95ec).
- **Informe completo**: `salidas/2026-11-30_0056/juez5.md`, con guiones, capturas y registros en esa carpeta (`e2e/`, `escaner/`, `juez5/`).

## Qué se ejecutó
| Prueba | Resultado |
|---|---|
| `cd app && npm run comprobar` | Tipos sin errores y **110/110** pruebas (código 0) |
| `cd evaluacion && npm run e2e` | **SUPERADA 38/38** en 84 s. axe 0/0 en 10 pantallas. 3 interacciones hasta la ruta; ruta a 132 m del obstáculo; obstáculo → móvil 0,8 s; aviso → panel 1,9 s |
| `node escaner.mjs` Saint-Étienne + Liubliana (≈140 s cada uno) + adversos `sinred` y `cola` | E1–E3, E5 (fase A), E6–E8 y E10 cumplen; E4 y E9 en parte. Sin rechazo del §7.3 |
| `IA_SOLO=independiente npm run ia` | Recall 100 %, 0/2 peligrosos, privacidad 3/3, p50 5,5 s (`ia/resultados-2026-11-30_0111.md`) |
| Equipo rojo (`salidas/2026-11-30_0056/juez5/`) | Cola del escáner (almacén lleno, carrera, rechazo 400), cola ciudadana (429 con red, 400, 400 repetido), evidencia ajena, cortes de agua con Aguas y `fuentes` caídos |
| Juez UX | Escáner a 390, a 360 con texto grande y contraste alto y al 200 %; atajo, teclado, perfil y 360 px al 200 % en la app ciudadana |
| APK en el emulador | Arranque en frío 1,21 s, mapa, GPS y obra |
| iPhone | Compilación 6 **VALID** (23:59:21Z), interna. El simulador de la 6 seguía en marcha a las 01:17: sin capturas nuevas |

Sin comprobar: móvil físico (Android o iPhone), batería, TalkBack y VoiceOver, personas usuarias, la calle y una obra real; esta vez, en el APK, IA, cámara y escáner; la pantalla del aviso a 360 px al 200 %.

## Escáner en directo: métricas medidas (vídeos independientes, Chrome sin GPU)
| | Saint-Étienne | Liubliana |
|---|---|---|
| Cámara: avance mínimo por cada 5 s | 4,65 s | 4,89 s |
| fps de la visión local (p50, CPU) | 1,99 | 2,84 |
| Primera barrera | 6,7 s | 6,2 s |
| Latencia de la IA p50/p90 · respondidos | 4,3/4,9 s · 24/24 | 4,3/5,0 s · 24/24 |
| Fotogramas como máximo en 60 s | 10 | 10 |
| Coste por minuto (cota inferior · app) | 0,025 · 0,036 $ | 0,024 · 0,036 $ |
| Precisión · exhaustividad | 12/12 · 4/4 | 9/9 · 3/3 |
| Duplicados en la fase A · entradas nuevas en la 2.ª mitad | 0 · 0 | 0 · 1 (no duplicada) |
| Misma barrera y categoría en el panel (fase B) | zanja 2, tubos 2 | zanja 2, maquinaria 2, señalización 2 |
| Juntadas por el servidor (radio de 20 m) | 4 | 0 |
| Llegada al panel | 7/7 | 9/9 en 124–983 ms |
| Tarea larga máx. · % del tiempo | 349 ms · 24,7 % | 342 ms · 24,7 % |

## Nota: **65/100 · sin rechazo** · nivel «Suficiente» (antes 63)
| # | Categoría | Antes | Ahora | Por qué |
|---|---|---|---|---|
| 1 | Utilidad real | 10,5 | **11/15** | D-29 (escáner), D-30 y D-31 cerrados. Queda un aviso que se pierde sin decirlo en un caso límite (D-29b). Sin calle |
| 2 | Condiciones reales | 7,5 | **7,5/15** | e2e 38/38 con la sección adversaria. Solo emulador |
| 3 | Accesibilidad | 7,5 | **7,5/15** | Objetivos a 48 px y axe 0/0 (22 pantallas). Nuevo: el buscador roba el foco (WCAG 3.2.1) y el atajo no lo arregla (D-34). Sin lector de pantalla |
| 4 | Innovación | 8,5 | **8,5/10** | Sin cambios |
| 5 | Calidad UX | 6,5 | **7/10** | D-23c, plurales, «..» y tú corregidos. Fallos: teclado en el buscador, «se reintentará» que no se cumple |
| 6 | Operativa para Aguas | 6 | **6,5/10** | Evidencia solo cerca y reciente; cortes de agua en el panel; el servidor junta a 16 m. Quedan duplicados cuando la nueva «dice más» (D-26) |
| 7 | IA aplicada | 5,5 | **5,5/7** | Recall 100 %, 0 peligrosos, 53/53 respuestas, precisión 21/21. Etiquetas sin revisión humana |
| 8 | Robustez | 3,5 | **4/5** | Un solo reenvío, reintento cada minuto, almacén lleno con reintento real, CI en verde. Quedan D-29b y el recorte de la cola a 30 |
| 9 | Calidad visual | 3,5 | **3,5/5** | Fallos pequeños |
| 10 | Viabilidad económica | 2 | **2/4** | Coste medido; plan B solo escrito |
| 11 | App móvil | 2 | **2/4** | APK instalado = entregado, abre y pinta el mapa (emulador). iPhone: VALID e interno |

**Nota oficial estimada ≈ 58,5/100** = A 18,5/30 + B 19,2/25 + C 13,8/25 + D 7,0/20 (co-diseño 0).

## Condiciones de rechazo
- Ninguna de la sección 4 ni del §7.3.
- Duplicados: como mucho 2 entradas por barrera y categoría (umbral 3), y en la fase A ninguno.
- Datos que no llegan: todo lo que cumplía la regla llegó; con el almacén lleno, una carrera o un rechazo, la app nunca dijo «en el panel» de algo que no estaba.

## iPhone
- **I1 parcial**: compilación 6 firmada con «Apple Distribution», subida, **VALID** y en el grupo interno; no hay enlace público.
- **I2 no verificado**: sin iPhone físico; no hay capturas del simulador de la 6.
- **I3 en parte**: la página y §9 dicen que la prueba es interna, pero el guion (`entregables/DEMO-Y-ENTREGA.md:105`) dice «APK e iPhone (TestFlight) ya instalables desde una página pública» (D-33).

## Defectos priorizados (detalle y reproducción en el informe)
1. **D-29b · P1 (caso límite) · Un aviso guardado que el servidor rechaza por segunda vez en la sesión se borra sin decir nada.** El texto del aviso es el mismo, el estado no cambia y no se vuelve a mostrar. `app/src/lib/ganchos.ts:104-107`, `app/src/ciudadano/Ciudadano.tsx:80-82`. Relacionados: la cola se recorta a 30 en silencio (`app/src/lib/datos.ts:254`); en el escáner, lo rechazado dice «se reintentará» y no se reintenta (`app/src/scan/EnDirecto.tsx:317`, `app/src/lib/escaneo.ts:187`).
2. **D-34 · P2 · El buscador roba el foco** (WCAG 3.2.1): desde la carga, Tab ×17 hasta el campo, el foco salta al título «Escribe o di a dónde vas» y lo escrito se pierde; hacen falta 5 Mayúsculas+Tab para volver. El atajo «Ir a la búsqueda» no es la primera parada (la app enfoca el `h1` al cargar) y deja el foco en el título. `app/src/ciudadano/Ciudadano.tsx:637`, `:123`, `:567`, `:682`.
3. **D-26 · P2 (parcial) · Duplicados cuando el aviso nuevo «dice más»** (una necesidad más): Liubliana, 3 pares en la fase B. `supabase/functions/ia/reglas.ts:180`.
4. **D-27 · P2 · iPhone sin verificar** en un aparato.
5. **D-5 · P1 (pendiente) · Sin móvil real, sin lector de pantalla y sin personas** (co-diseño 0).
6. **D-33 · P3 · Guion de la presentación**: el iPhone no se instala «desde una página pública»; `:78` habla aún de la compilación 2.
7. **P3**:
    - Dos `summary` de 44 px («Ver todos los pasos», «Lo que la foto no permite saber»).
    - Escáner: selector «Obra» cortado a 360 px con texto grande; HUD sin texto grande; etiqueta de la visión local cortada; «IA: IA no disponible»; «barrera(s)»; avisos tras «Terminar» fuera del resumen; promesa de «3 céntimos por minuto como mucho» (la app estima 3,6).
    - Cola: un 2.º «online» durante un reenvío no se repite (espera al minuto); el escáner sigue diciendo «Guardado en el móvil» de lo ya enviado hasta vaciar la cola.
    - D-28: 400 por IP y día y 2.400 en total; la hora se gasta aunque rechace el tope diario.
    - Un análisis sin posición vale como evidencia en cualquier punto durante 15 min.
    - Pantalla de necesidades a 360 px al 200 %: botones hasta 379 px.

**Cerrados con evidencia nueva**:
- D-29 en el escáner (almacén lleno, carrera, rechazo) y la primera notificación del rechazo en la app ciudadana.
- D-23c (429 con red: lo dice bien y reintenta solo a los 45 s).
- D-30 (a 2,7 km, sin foto ni confianza; a 60 m, con ellas).
- D-31 (cortes en el panel; `fuentes` como reserva; aviso si fallan los dos).
- D-32 (salvo los dos `summary`).
- P3: plurales, «..», instrucciones de tú, dos reenvíos a la vez.

## Cómo repetir
1. `cd app && npm run comprobar && npm run build && npx vite preview --port 4173 --strictPort &`
2. `cd evaluacion && npm run e2e` y `IA_SOLO=independiente npm run ia`.
3. Escáner: `ADVERSOS=sinred,cola node escaner.mjs videos/indep_saintetienne_zanja.y4m videos/indep_liubliana_zanja_excavadora.y4m` (los `.y4m` se generan solos desde el `.mp4`).
4. Equipo rojo y UX (un Chrome a la vez): `salidas/2026-11-30_0056/juez5/cadena.sh`, `ux5b.mjs`, `ux5c.mjs`, `ux5d.mjs` y `rt-evidencia-ajena5.mjs <id de inspección> <lat> <lon>`.
5. Un defecto solo se cierra con evidencia nueva de un juez.
