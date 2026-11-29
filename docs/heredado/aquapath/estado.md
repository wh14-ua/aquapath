# Estado y trazabilidad

Contraste entre la [propuesta 2.3](../../AquaPath_propuesta_final.md) y el prototipo, a 28 de noviembre de 2026.

| Marca | Significado |
|---|---|
| **Hecho** | Programado. Que esté hecho no significa que esté probado con personas o en móviles reales |
| **Parcial** | Existe una parte; se dice qué falta |
| **Simulado** | Se representa con otro medio y debe rotularse |
| **Falta** | No está programado |
| **Físico** | Se resuelve fuera del software: maqueta, impresión o procedimiento |

La columna **Ref.** apunta a un [fallo](fallos.md) (F), una [especificación](especificaciones.md) (S) o una [decisión](decisiones.md) (DEC).

## 1. Trazabilidad

### Niveles y principios (§1 y §2)

| Propuesta | Estado | Qué hay y qué falta | Ref. |
|---|---|---|---|
| Nivel 1, base | Parcial | Aviso previo, paneles con QR en los dos sentidos y punto público. Faltan las flechas | F-13 |
| Nivel 2, rutas | Hecho | Dijkstra sobre seis tramos de ejemplo | - |
| Nivel 3, detección | Simulado | Valla: móvil o botones. Anchura: botón; la lógica de umbrales está probada pero ninguna pantalla la usa | - |
| P1. La señal física va primero | Físico | Falta montar y maquetar a tamaño real | - |
| P2. Describir el paso | Parcial | Anchura, escalones, pendiente y giro (dato fijo por punto). Faltan altura como preferencia y firme | S-07, F-29 |
| P3. Lo desconocido no se da por bueno | Hecho | En el motor y en las comprobaciones de vallado | - |
| P4. El sensor avisa, una persona confirma | Hecho | Ninguna transición automática llega a «validado» | - |
| P5. Toda información lleva fecha | Hecho | Punto y aviso previo fechan la revisión con la hora de la medición o del «sigue igual» | - |
| P6. Sin alternativa, se dice | Hecho | Con teléfono; con necesidad de giro no ofrece fondos de saco | - |
| P7. Paneles reutilizables | Parcial | El código es fijo; la flecha se imprime solo si está comprobada, y aún no hay ninguna | F-13 |

### Experiencia de la persona (§3)

| Propuesta | Estado | Qué hay y qué falta | Ref. |
|---|---|---|---|
| Cartel en portales y página de obras | Hecho | `/gestion/carteles` y `/` | - |
| Aviso a asociaciones y personas de apoyo | Falta | Solo organizativo por ahora | DEC-09 |
| Panel con símbolo, flecha y frase | Parcial | Letra para leer a 2 m en A3, condición fija y referencia; flechas por rellenar, sin valenciano y sin imprimir en papel | F-13, S-06 |
| Placa en relieve y braille | Físico | No se imprime desde la web | - |
| Voz y texto | Hecho | Voz del navegador, sin probar en móviles | - |
| Lectura fácil | Parcial | Solo las instrucciones de paso; borrador sin validar | S-06 |
| Pictogramas | Falta | Hay que comprobar la licencia si son de ARASAAC | S-06 |
| Instrucción según preferencias | Hecho | Anchura, escalones, giro y pendiente máxima del 6 %, por confirmar. Se guardan solo en el móvil | DEC-13 |
| Hasta dónde se puede llegar | Hecho | Punto seguro que más acerca, con metros, avisos y pasos | S-05 |
| Ejemplo del portal | Parcial | Se dice hasta dónde llegar; no hay portales intermedios dentro de un tramo | S-05 |
| Instrucciones por sentido | Hecho | Texto y pendiente | - |
| Código NaviLens y NFC | Falta | Solo QR. NaviLens depende de autorización escrita | DEC-08 |
| Aviso o ayuda en un toque | Parcial | Son dos toques como mínimo: abrir y enviar | - |
| Con texto o foto | Parcial | Texto sí; **foto no** | DEC-07 |
| «No es un servicio de emergencias, 112» | Hecho | En el formulario | - |

### Sin móvil, de noche y en fin de semana (§3)

| Propuesta | Estado | Qué hay y qué falta | Ref. |
|---|---|---|---|
| Cierre antes del punto sin retorno | Parcial | Cuatro comprobaciones con escalado; una por tramo y no por sentido | S-04 |
| Aviso sonoro | Simulado | Segundo móvil. Solo dice que el paso está cortado; falta un aviso por extremo para indicar el cruce. Sin volumen nocturno | S-04 |
| Aviso en casa | Falta | Diseñado en [06](../../docs/06-arquitectura-software.md) §3 | DEC-09 |
| Apoyo presencial | Falta | Pendiente de que la entidad confirme | DEC-09 |

### Trabajo en la obra (§4)

| Propuesta | Estado | Qué hay y qué falta | Ref. |
|---|---|---|---|
| Modo Aviso (menos de 5 min) | Hecho | Un botón por punto, con confirmación. Falta cronometrarlo y no crea obras nuevas | S-02 |
| Modos Guía y Rutas | Parcial | No hay modo de publicación; siempre calcula rutas | S-02 |
| Partir de la orden de trabajo | Simulado | Datos precargados; no se crea ninguna obra | DEC-01 |
| Plantillas y autorización municipal | Falta | - | Piloto |
| Fotos y comprobación por una segunda persona | Falta | Hacerlo en papel en la demo | Piloto |
| El programa señala lo que falta o no cumple | Parcial | Reglas R-00 a R-03, R-05, R-09 a R-13, R-17 y R-20, y cierre R-21. Rechaza cifras imposibles | S-07 |
| El responsable declara y valida | Parcial | Declara con nombre al validar; un solo PIN y sin comprobar quién es | Piloto |
| El técnico retira un tramo | Parcial | «Marcar sin comprobar», sin rol propio | Piloto |
| «Sigue igual» con un toque | Hecho | Exige el sensor al día; sin foto ni prueba de presencia | Piloto |
| Cambio de fase | Falta | Se puede imitar cerrando, midiendo y validando | S-08 |
| Guardia 24 h | Falta | Mismo acceso que todo el personal | Piloto |
| Enviar avisos al canal de la entidad | Simulado | Solo un rótulo | DEC-01 |
| La revisión caducada deja de recomendarse | Hecho | Vigencia fija de 28 h | - |

### En la calle, reglas y tecnología (§5 y §6)

| Propuesta | Estado | Qué hay y qué falta | Ref. |
|---|---|---|---|
| Vallas, franja, luces, placa y solapa | Físico | Maqueta pendiente | - |
| Botón de audio y ayuda (deseable) | Falta | Solo diseñado | - |
| Tramos y sensor de anchura | Parcial | Sin referencia guardada ni lectura real | - |
| Anchura 180, altura 220, pendiente 6 %, sin escalones | Hecho | - | - |
| Pendiente transversal 2 % | Falta | No hay dato en el modelo | S-07 |
| Excepción con motivo, alternativa y aprobación | Parcial | La alternativa se muestra como «sin comprobar»; sin campo de validación municipal | S-05 |
| Valor real antes de la ruta | Hecho | - | - |
| Cerrar si no es seguro | Hecho | El formulario de validar ofrece cerrar | - |
| Motor: válidos, al día, sin excepciones primero y más corto | Hecho | - | - |
| React y TypeScript | Hecho | - | - |
| Supabase/PostgreSQL | Falta | Servidor Node con estado en memoria | DEC-01 |
| Mapa con Leaflet (opcional) | Falta | Se usa lista | - |

### Accesibilidad, comunicación y validación (§7 a §10)

| Propuesta | Estado | Qué hay y qué falta |
|---|---|---|
| Lector de pantalla | Sin comprobar | HTML semántico y regiones vivas; no probado |
| Alto contraste | Parcial | Se activa desde un punto; las demás páginas no lo aplican al abrirse |
| «Un paso cada vez» | Falta | Se muestra la lista completa |
| Vídeos en lengua de signos (deseable) | Falta | - |
| Aviso anticipado de cambios | Falta | - |
| Escalado por falta de respuesta | Parcial | Todos los avisos escalan, pero solo se marcan: no notifica. Plazo único de 30 min, sin el de 60 fuera de horario |
| Plan de validación (§9) | Falta | [Protocolos](pruebas-y-demo.md) |
| Coste por obra (§10) | Parcial | [Borrador](entrega/coste.md) con supuestos; sin presupuestos ni tiempos medidos |

## 2. Lo que sí se puede enseñar hoy

- Cambiar la anchura cambia la ruta, y con 140 cm declara que no hay alternativa.
- Un tramo sin medir, caducado, avisado o cerrado no entra en ninguna ruta.
- Un vuelco simulado retira el tramo y crea un aviso; recuperarlo exige medir y validar.
- Un peatón avisa y gestión lo recibe, sin que su texto ni su contacto se publiquen.
- Un aviso de peligro que nadie revisa retira el paso; sin paso elegido, todos los del punto.
- Quien necesita girar no recibe como alcanzable un fondo de saco.
- Un aviso sin revisar se ve antes de la ruta, se oye y sale en el aviso previo.
- El sensor no dice «Armado» si el servidor no lo confirma ni, salvo en el modo de simulación rotulado, sin datos de movimiento.
- Un evento del sensor detectado sin red llega al volver, con la página abierta.
- Un peligro avisado quita el verde del paso mientras nadie lo revisa.
- Sin respuesta del servidor no se pueden imprimir carteles.
- Cada sentido tiene su instrucción.

## 3. Frases que todavía no conviene decir

| No decir | Decir |
|---|---|
| «Funciona en la calle» | «Demostración con medidas ficticias» |
| «Está probado con personas» o «es accesible» | «Diseñado para combinaciones de capacidades, pendiente de validar con personas» |
| «Los paneles llevan flecha» | «Hay caras en los dos sentidos; las flechas se comprueban en el sitio» |
| «El aviso sonoro indica por dónde cruzar» | «Dice que el paso está cortado; indicar el cruce necesita un aviso en cada extremo» |
| «Se envía texto o foto» | «Se envía texto», salvo que se haga la foto |
| «Usa NaviLens» | «Aquí iría NaviLens, pendiente de autorización escrita» |
| «El sensor mide la anchura» | «El sensor de anchura está en diseño; aquí se simula» |
| «Usa Supabase» | «El prototipo usa un servidor propio; Supabase es la propuesta para el piloto» |
| «Cuesta tanto por obra» | «Estimamos tanto con supuestos que faltan por medir» |
| «Se avisa a la coordinación si nadie responde» | «El aviso queda marcado como fuera de plazo; la notificación está pendiente» |
| «Avisa a la guardia» | «La notificación está simulada en el panel» |
| «El sensor vigila el paso» | «El sensor es una simulación con un móvil, sin probar en aparatos reales» |
| «La pendiente máxima está validada» | «Se puede pedir un máximo del 6 %, valor por confirmar» |
| «Las rutas usan el giro que se mide en la calle» | «Usan un dato fijo de cada punto» (F-29) |
