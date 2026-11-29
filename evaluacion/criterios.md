# Criterios de evaluación de AquaPath 2

> **NO EDITAR por quien construye.** Ni agentes constructores ni nadie que esté arreglando el producto puede cambiar este archivo, rebajar umbrales ni quitar comprobaciones de `e2e.mjs` o `ia/` para «aprobar». Solo la persona responsable del equipo lo cambia, en un commit propio que explique por qué. Si un juez cree que un criterio es injusto, lo dice en su informe y no lo aplica a su manera.

## 1. Cómo se puntúa

- **Se puntúa el producto real**: la web compilada o el APK, contra el backend desplegado (Supabase `dpzlrkfgkppmczenmwjn`), con mapas, rutas, GPS e IA reales. No se puntúa lo que solo está en documentos, en el código o en una promesa.
- **Tres niveles de evidencia**, que se indican en cada afirmación:
  - **Verificado**: lo has visto funcionar tú en esta evaluación (captura, métrica, salida de `e2e.mjs`, respuesta del backend).
  - **Parcial**: funciona solo en parte, solo en web o solo en APK, solo con GPS simulado, solo una vez de varias, o depende de datos de prueba.
  - **No verificado**: está documentado o en el código, pero no se ha podido comprobar. **Puntúa 0** en ese aspecto.
- Cada categoría se puntúa con sus anclas (0 · 25 · 50 · 75 · 100 % del peso), interpolando y redondeando a 0,5 puntos. Se cita la evidencia de cada nota.
- **Ante la duda, la nota más baja.** Un fallo de seguridad (ruta presentada como segura sin serlo, veredicto «puedes pasar» donde no se puede, aviso que se pierde) pesa más que cualquier mejora visual.
- Lo comprobado en una evaluación anterior **no se arrastra**: se vuelve a comprobar o pasa a «no verificado».

## 2. Categorías (100 puntos)

| # | Categoría | Peso |
|---|---|---|
| 1 | Utilidad real | 15 |
| 2 | Funcionamiento en condiciones reales | 15 |
| 3 | Accesibilidad para diferentes discapacidades | 15 |
| 4 | Innovación tecnológica | 10 |
| 5 | Calidad UX | 10 |
| 6 | Utilidad operativa para Aguas de Alicante | 10 |
| 7 | IA aplicada | 7 |
| 8 | Robustez y fiabilidad | 5 |
| 9 | Calidad visual | 5 |
| 10 | Viabilidad económica y escalabilidad | 4 |
| 11 | Calidad de la app móvil | 4 |

### 1. Utilidad real (15)
Resuelve el reto: que cualquier persona sepa antes y durante el trayecto si una obra le impide pasar, tenga una alternativa que pueda hacer y pueda avisar cuando el itinerario deja de ser accesible (§2 y §6 del reto de Aguas de Alicante).
- 0 %: demostración de juguete o datos inventados. · 25 %: un flujo funciona, pero no resuelve el desplazamiento completo.
- 50 %: antes, durante y aviso funcionan con datos reales de obras de Aguas, con huecos importantes (p. ej., sin aviso cuando se acerca a la obra, sin voz).
- 75 %: el ciclo completo funciona de punta a punta con obras reales y varios perfiles. · 100 %: además, probado con personas usuarias en una obra real y con resultados documentados.

### 2. Funcionamiento en condiciones reales (15)
GPS real, red móvil, mala cobertura, luz del día, obras reales de Alicante, móvil real.
- 0 %: solo en `localhost` o con GPS fijo. · 25 %: web con backend real, pero sin pruebas adversas.
- 50 %: `e2e.mjs` en verde, incluida la sección adversaria (sin GPS, GPS impreciso, sin red, servidor caído).
- 75 %: probado en un móvil real en la calle (registro, vídeo o capturas con hora y lugar). · 100 %: probado en una obra real de Aguas con al menos dos perfiles y con los fallos encontrados ya corregidos.

### 3. Accesibilidad para diferentes discapacidades (15)
Movilidad (silla, andador), visión (ceguera y baja visión), audición, cognitiva (lectura fácil) y sobrecarga sensorial.
- Exigible: 0 violaciones axe críticas o graves (WCAG 2.2 AA) en todas las pantallas; objetivos táctiles de 48 px o más; contraste AA también sobre el mapa; texto al 200 % sin cortes; foco gestionado al cambiar de pantalla; regiones vivas para instrucciones y avisos; nada que dependa solo del color o solo del sonido.
- 0 %: un solo perfil, o errores graves que impiden la tarea principal. · 25 %: varios perfiles en la interfaz que no cambian nada.
- 50 %: los perfiles cambian rutas y presentación y axe está limpio, sin prueba con lector de pantalla.
- 75 %: tarea principal completada con TalkBack o VoiceOver y solo con teclado (registro paso a paso). · 100 %: además, personas con al menos tres tipos de discapacidad completan las tareas y sus hallazgos están resueltos.

### 4. Innovación tecnológica (10)
Lo nuevo que aporta y que funciona: evidencia por tramo (comprobado en persona, cartografía o incierto), zonas excluidas en vivo, IA de visión con la persona en el bucle, tiempo real entre el personal y la ciudadanía.
- 0 %: copia de una app existente. · 50 %: una idea nueva que funciona, el resto estándar. · 100 %: varias piezas nuevas que funcionan juntas y se demuestran con datos reales.

### 5. Calidad UX (10)
Tareas completadas sin ayuda, interacciones hasta tener ruta (3 o menos es lo ideal), claridad, carga cognitiva, recuperación de errores y coherencia. Se compara con Google Maps, Waze, Be My Eyes y Seeing AI.
- 0 %: no se entiende sin explicación. · 50 %: se completa con fricciones claras (callejones sin salida, jerga, pantallas saturadas).
- 100 %: a la altura de las apps de referencia en las tareas principales, sin callejones sin salida, validado por `juez-ux`.

### 6. Utilidad operativa para Aguas de Alicante (10)
Panel del personal: revisar, confirmar y descartar avisos, registrar obras e itinerarios comprobados, prioridades, historial auditable, exportación y control de acceso.
- 0 %: no hay herramienta para el personal. · 50 %: el panel funciona, pero no encaja con su trabajo (sin roles, sin historial, sin exportación).
- 100 %: ciclo detectar → validar → actuar → comprobar completo, medido (tiempo por aviso) y revisado con personal de obra o de Aguas.

### 7. IA aplicada (7)
Modelo real, calidad medida con `ia/evaluar-ia.mjs` en el conjunto independiente, difuminado de caras y matrículas, honestidad sobre lo que no se sabe, persona en el bucle («la IA **detecta**, el personal **confirma**»), latencia y disponibilidad.
- 0 %: simulada o inexistente. · 25 %: real, sin medir. · 50 %: medida, con algún veredicto peligroso o con disponibilidad por debajo del 90 %.
- 75 %: recall de 70 % o más en el conjunto independiente, ningún veredicto peligroso y privacidad del 90 % o más. · 100 %: recall de 85 % o más, ningún veredicto peligroso, disponibilidad del 99 % o más y etiquetas revisadas por personas.

### 8. Robustez y fiabilidad (5)
Errores con salida clara, reintentos, límites de uso, integridad de datos, sin excepciones, CI en verde.
- 0 %: se cuelga o pierde datos. · 50 %: maneja los errores comunes y tiene algún fallo no crítico. · 100 %: suite adversaria y CI en verde, sin excepciones y con reintentos donde hacen falta.

### 9. Calidad visual (5)
Jerarquía, sistema visual coherente, legibilidad, mapa claro y una identidad propia, no un panel de administración genérico.
- 0 %: descuidada o genérica. · 50 %: correcta y coherente, sin carácter o con fallos visibles. · 100 %: pulida, propia y legible en cualquier condición, también en contraste alto.

### 10. Viabilidad económica y escalabilidad (4)
Coste por usuario y por mes (Supabase, modelo de IA, servicios públicos de mapas, rutas y búsqueda con sus políticas de uso), plan para el piloto y mantenimiento.
- 0 %: sin cifras. · 50 %: costes estimados, dependencias de servicios gratuitos sin plan B. · 100 %: costes medidos, plan B propio (Valhalla o Photon propios, cuotas de pago) y responsable de mantenimiento.

### 11. Calidad de la app móvil (4)
APK instalable, funciones nativas (GPS, cámara, voz, vibración, reconocimiento de voz), permisos, botón atrás, arranque y tamaño.
- 0 %: sin APK. · 50 %: el APK se instala y abre, sin probar en un móvil real. · 100 %: probado en un móvil Android real, con las funciones nativas comprobadas una a una.

## 3. Interpretación del total

| Total | Nivel |
|---|---|
| < 60 | Deficiente |
| 60–69 | Suficiente: funciona, pero es frágil o incompleto |
| 70–79 | Bueno: competitivo, con carencias claras |
| 80–89 | Notable: sólido, pocas carencias |
| 90–97 | Sobresaliente: listo para un piloto con Aguas |
| 98–100 | Extraordinario: validado con personas en la calle, sin fallos conocidos |

## 4. Rechazo automático

Si se da **cualquiera** de estas condiciones, el veredicto es **RECHAZADO** y el total se limita a 59, se sumen los puntos que se sumen. Cada condición se comprueba con evidencia, no se supone.

| Condición | Cómo se comprueba |
|---|---|
| No hay APK instalable | `aapt dump badging` del APK y, si hay aparato, `adb install` y arranque; o el APK de la CI |
| Solo funciona en `localhost` | La web y el APK apuntan al backend desplegado; ningún servicio imprescindible en `localhost` |
| Sin mapas reales | Teselas reales de OpenStreetMap u OpenFreeMap recibidas (`e2e.mjs`) |
| Sin GPS real | La app usa la geolocalización del aparato: con permiso y sin él se comporta distinto (`e2e.mjs`) |
| Rutas codificadas a mano | Rutas de un motor real que cambian con el perfil y con un obstáculo confirmado (`e2e.mjs`) |
| IA simulada | Llamadas reales a un modelo de visión con resultados distintos por foto (`ia/evaluar-ia.mjs`) |
| Backend caído | Funciones y base de datos responden durante la evaluación |
| Sin compartición entre aparatos | Un aviso de un móvil llega al panel u otro móvil sin recargar (`e2e.mjs`) |
| Sin soporte multidiscapacidad | Al menos 4 tipos de necesidad que cambian la ruta o la presentación |
| Errores graves de accesibilidad | axe crítico o grave en pantallas principales, o tarea principal imposible con lector de pantalla o teclado |
| Bugs críticos | Algo que impide una tarea principal o pone en riesgo a la persona |
| Garantías de seguridad no verificables | Ruta presentada como segura o comprobada sin evidencia; no avisar de que faltan datos de obras u obstáculos |
| Demo falsa o guionizada | Datos o flujos simulados presentados como reales; atajos que solo funcionan en la demo |

## 5. Criterios oficiales del hackathon y correspondencia

Pesos oficiales: **30 %** impacto en accesibilidad e inclusión · **25 %** innovación y tecnología · **25 %** viabilidad en el sector · **20 %** co-diseño y calidad de presentación.

| Criterio oficial | Peso | Categorías internas que lo alimentan (máx.) |
|---|---|---|
| A. Impacto en accesibilidad e inclusión | 30 | 1 Utilidad real (15) + 3 Accesibilidad (15) = 30 |
| B. Innovación y tecnología | 25 | 4 Innovación (10) + 7 IA aplicada (7) + 8 Robustez (5) + 11 App móvil (4) = 26 |
| C. Viabilidad en el sector | 25 | 2 Condiciones reales (15) + 6 Utilidad operativa (10) + 10 Viabilidad económica (4) = 29 |
| D. Co-diseño y calidad de presentación | 20 | la mitad: 5 UX (10) + 9 Visual (5) = 15 · la otra mitad: **co-diseño** |

**Nota oficial estimada** = 30·A/30 + 25·B/26 + 25·C/29 + 20·(0,5·D/15 + 0,5·co-diseño), donde A, B, C y D son los puntos internos obtenidos en cada grupo.

**Co-diseño** (no lo mide ninguna categoría interna): 0 = sin pruebas con personas · 0,25 = conversaciones informales sin registro · 0,5 = al menos una sesión documentada con una persona usuaria con discapacidad o con personal de Aguas o de la contrata (fecha, perfil, tareas, hallazgos) · 0,75 = al menos tres perfiles distintos más personal de obra · 1 = lo anterior y los cambios hechos a partir de los hallazgos, verificables en el producto.

## 6. Normas para los jueces

1. Son independientes: no leen la nota de otro juez antes de poner la suya ni la pactan con quien construye.
2. Ejecutan el producto: `npm run comprobar` en `app/`, `npm run e2e` en `evaluacion/` y miran las capturas una a una. La IA se mide con `npm run ia` sin pasarse de 12 llamadas por ejecución.
3. Cada nota lleva su evidencia: archivo y línea, captura, métrica o petición con su respuesta.
4. Defectos con prioridad: **P0** bloquea o pone en riesgo · **P1** rompe una tarea principal o un criterio de rechazo · **P2** fricción importante · **P3** pulido. Cada uno con pasos para reproducirlo y la pista de archivo y línea.
5. Nunca imprimen ni escriben el código de gestión. Todo dato que creen lleva «[PRUEBA AUTOMÁTICA]» y lo descartan al terminar (acción `rechazar` de la función `control`).

## 7. Escáner en directo e iPhone: comprobaciones obligatorias

> **Añadido por el juez a petición expresa del usuario (29/11/2026).** El usuario pidió por escrito que estas comprobaciones pasen a ser obligatorias para el juez. Se añaden sin tocar ni rebajar nada de las secciones 1 a 6: **no cambian los pesos** de la sección 2; su resultado es evidencia para las categorías 2, 4, 7, 8, 9, 10 y 11, y sus condiciones de rechazo (7.3) **se suman** a las de la sección 4 (con el mismo efecto: RECHAZADO y total limitado a 59). Se fijaron antes de medir el escáner de la tercera ronda; quien construye no las cambia.

### 7.1 Cómo se mide el escáner en directo
- Guion del juez `evaluacion/escaner.mjs`: Chrome real (`/usr/bin/google-chrome`, sin pantalla) con cámara simulada (`--use-fake-device-for-media-stream --use-file-for-fake-video-capture=<vídeo.y4m>`), móvil de 390×844, GPS fijo dentro de Alicante y lejos de las obras de la demo, contra la web compilada y el backend desplegado. La página expone sus métricas en `window.__escaner`; el guion las contrasta con lo que mide por su cuenta (avance de `video.currentTime`, filas en `obstaculos_mapa`, respuestas de la función `ia` y capturas).
- **Vídeos**: solo los independientes de `evaluacion/videos/` (ver `FUENTES.md`), que no deben haberse usado para ajustar nada, y si es posible uno más que quien construye no haya visto nunca. Al menos **90 s de escaneo por vídeo** (el vídeo se repite en bucle: lo que se vuelva a ver no es nuevo).
- **Etiquetas**: el juez mira fotogramas de cada vídeo (uno cada 2 s como mínimo) y apunta las barreras físicas distintas que se ven y cuáles son **evidentes** (ocupan una parte clara de la imagen durante varios segundos). Con eso:
  - **Precisión** = hallazgos distintos de la lista final que corresponden a una barrera real del vídeo / hallazgos distintos.
  - **Exhaustividad** = barreras evidentes detectadas por al menos un hallazgo / barreras evidentes etiquetadas.
  - **Duplicado** = una entrada (en la lista o en el panel) que corresponde a la misma barrera física y la misma categoría que otra de la misma sesión.
- Lo que solo se puede medir en un móvil físico (fps con la GPU del móvil, batería, temperatura, brújula y giroscopio reales) cuenta como **no verificado** (0) mientras no haya registro de un móvil real (vídeo o capturas con hora, modelo y versión).
- Todo lo que el escáner cree en el panel se descarta al acabar (`control`, acción `rechazar`, nota «[PRUEBA AUTOMÁTICA]»).

### 7.2 Comprobaciones, medida y umbral

| # | Comprobación | Cómo se mide | Umbral para darla por buena |
|---|---|---|---|
| E1 | La cámara permanece activa durante todo el escaneo | `video.currentTime` muestreado cada 5 s; pista de vídeo `readyState === 'live'` hasta «Terminar»; después de «Terminar», pista parada | Avanza ≥ 3 s en cada intervalo de 5 s durante todo el escaneo; la pista sigue viva hasta «Terminar» y se libera al terminar |
| E2 | El análisis se ejecuta mientras la cámara está abierta | Hora de cada envío a la IA y de cada respuesta frente a la hora de «Empezar» y «Terminar»; fotogramas de la visión local | Primer envío a la IA ≤ 10 s después de «Empezar»; con la IA disponible, al menos una respuesta cada 20 s de media con la cámara abierta; la visión local procesa fotogramas de forma continua (fps > 0 en cada muestra) |
| E3 | Aparecen detecciones nuevas sin acción manual | Ningún toque entre «Empezar» y la lectura; crecimiento de la lista de hallazgos | En un vídeo con obra evidente, ≥ 1 hallazgo en los primeros 30 s y la lista crece sola |
| E4 | El resultado se actualiza al cambiar de perspectiva | (a) Mover el GPS ≥ 6 m; (b) girar el rumbo ≥ 30° (eventos de orientación simulados); (c) cambio de escena en el propio vídeo | En (a) y (b), nuevo análisis ≤ 15 s después del cambio y la pantalla lo refleja (último fotograma analizado, cobertura o plano); en (c), envíos por «escena nueva» |
| E5 | No se generan incidencias duplicadas de forma continua | Entradas del panel creadas por la sesión en la primera y en la segunda mitad de un escaneo ≥ 90 s; duplicados según 7.1 | 0 duplicados en el panel; en la segunda mitad (el vídeo ya se repite), como mucho 1 entrada nueva en el panel |
| E6 | Se acumula información útil | Lista (categoría, gravedad, a quién afecta, veces visto, estado de envío), cobertura por direcciones, plano del recorrido y resumen final; GPS movido ≥ 20 m durante la prueba | Los tres elementos presentes y coherentes con los datos (p. ej., lo que dice «en el panel» está de verdad en el panel); el plano muestra ≥ 3 posiciones tras moverse ≥ 20 m; sin brújula lo dice |
| E7 | Los resultados llegan al backend (panel) de forma progresiva | Consulta REST de `obstaculos_mapa` cada 5 s durante el escaneo, con la clave pública | Cada hallazgo que cumple la regla de envío aparece como «detectado» ≤ 15 s después, **antes** de «Terminar»; nada llega como confirmado |
| E8 | Las detecciones corresponden al contenido visual real | Precisión y exhaustividad de 7.1 por vídeo; cajas sobre la zona correcta en las capturas | Precisión ≥ 70 % y exhaustividad ≥ 60 % en cada vídeo independiente |
| E9 | La interfaz es profesional y fluida | Capturas a 360 y 390 px, con texto grande y contraste alto; axe; objetivos táctiles; tareas largas del hilo principal (`PerformanceObserver('longtask')`); reloj y estado que se actualizan cada segundo | Sin textos cortados ni solapados; 0 violaciones axe críticas o graves; botones ≥ 48 px; ninguna tarea larga > 1 s y ≤ 35 % del tiempo en tareas largas en el entorno de evaluación; comparación favorable o explicada con Seeing AI, Be My Eyes y Google Lens |
| E10 | Latencia, batería y coste razonables | Latencia de la IA (captura → respuesta) por fotograma; fotogramas por minuto enviados; fps de la visión local; coste por minuto con los precios publicados del modelo que respondió; batería solo en móvil físico | Latencia mediana ≤ 8 s y p90 ≤ 15 s; ≥ 90 % de los fotogramas enviados con respuesta; entre 4 y 10 fotogramas por minuto; ≤ 0,05 $ por minuto; fps local ≥ 1 en el entorno de evaluación sin GPU y ≥ 5 en un móvil real (si no hay móvil real: no verificado) |

### 7.3 Rechazo automático del escáner (se suma a la sección 4)
| Condición | Cómo se comprueba |
|---|---|
| Cámara que se congela | En cualquier escaneo, `video.currentTime` avanza < 1 s en un intervalo de 5 s con el escáner activo, o la pista de vídeo termina antes de «Terminar» |
| Análisis que no corre con la cámara abierta | Ninguna respuesta de la IA mientras la cámara está abierta (solo al terminar o tras pulsar algo), con la IA disponible |
| Ninguna detección en un vídeo con obra evidente | 0 hallazgos en ≥ 90 s de un vídeo independiente con vallas, zanja o maquinaria evidentes |
| Duplicados continuos | La misma barrera física crea ≥ 3 entradas de la misma categoría en el panel en una sesión, o en la segunda mitad del escaneo siguen apareciendo ≥ 2 entradas nuevas que son duplicados |
| Datos que no llegan al panel | Con el backend en marcha, ningún hallazgo que cumple la regla de envío aparece en `obstaculos_mapa` antes de «Terminar», o la app dice «en el panel» de algo que no está |
| Detecciones inventadas | Precisión < 50 % en cualquier vídeo independiente |

### 7.4 iPhone
| # | Comprobación | Cómo se mide | Umbral |
|---|---|---|---|
| I1 | Enlace de instalación (TestFlight) verificado | Registros del flujo «AquaPath iOS» (`gh run view … --log`): firma con certificado de distribución, subida, procesado de Apple «VALID» y asignación a un grupo de TestFlight; el enlace público (`testflight.apple.com/join/…`), si se anuncia, responde y corresponde a AquaPath | Verificado: compilación más reciente «VALID» y en un grupo, y un enlace o invitación que cualquier persona del jurado pueda usar. Parcial: solo prueba interna (Apple ID del equipo) |
| I2 | Cámara, GPS, micrófono, escaneo en directo, mapas y accesibilidad (VoiceOver, texto dinámico) en iOS | Registro en un iPhone físico (vídeo o capturas con hora, modelo e iOS) de cada función; las capturas del simulador cuentan solo como **parcial** y solo para lo que se ve en ellas (interfaz, mapa con teselas) | Cada función verificada una a una en un iPhone físico. **Sin iPhone físico: no verificado (0)** en cámara, GPS, micrófono, escaneo en directo y VoiceOver |
| I3 | Coherencia de lo anunciado | Página de descarga y documentos de entrega frente a lo verificado en I1 e I2 | No se anuncia como disponible para «cualquier iPhone» lo que solo pueden instalar los probadores internos, ni como probado lo que solo se ha visto en el simulador. Si se anuncia una app de iPhone instalable sin ninguna compilación «VALID»: **rechazo por demo falsa** (sección 4) |
