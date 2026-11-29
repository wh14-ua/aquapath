# AquaPath · Propuesta final

**Itinerarios peatonales accesibles durante las obras de Aguas de Alicante**

Reto 1, Accesibilidad urbana · I Hackathon de Tecnologías Accesibles e Inclusivas · Versión 2.3, 28 de noviembre de 2026 · Revisión 2.3.1 en AquaPathFinal: calendario con fechas completas, tecnología del prototipo y lo pendiente de terceros rotulado (correcciones C-12, C-13 y C-33)

> La calle guía sin móvil. El móvil la adapta a lo que necesitas.

## 1. Resumen

Una obra de agua puede cortar una acera de un día para otro. Quien va en silla de ruedas, no ve, no oye, se desorienta o lleva un carrito necesita saber **antes de llegar** si puede pasar, **cómo seguir** el desvío y **a quién avisar** si algo falla.

AquaPath une señalización física, información en el móvil y un procedimiento de obra, en tres niveles:

| Nivel | Dónde se usa | Qué aporta |
|---|---|---|
| **1. Base** | Todas las obras, también las urgentes | Aviso previo, kit de señalización en los dos sentidos y un código en cada panel que abre información actualizada |
| **2. Rutas** | Grandes obras o calles con varios desvíos | Mapa de tramos medidos y rutas según lo que cada persona necesita |
| **3. Detección** | Opcional, en puntos críticos | Un sensor en la valla avisa si se mueve o cae. En pasarelas y estrechamientos se prueba además un sensor que avisa si el paso se estrecha |

El nivel 1 funciona solo. Los otros se añaden donde compensan su coste.

## 2. Principios

1. **La señal física va primero.** Lo digital amplía la información, no la sustituye.
2. **Describimos el paso, no a las personas.** Anchura, altura, escalones, pendiente, firme y espacio de giro. Nunca se pregunta por un diagnóstico.
3. **Lo desconocido no se da por bueno.** Un tramo sin medir, sin revisar o con sospecha de cambio no se recomienda.
4. **El sensor avisa; una persona confirma.** Ningún dato automático abre un paso.
5. **Toda información lleva fecha.** "Revisado hoy a las 9:00".
6. **Si no hay alternativa, se dice** y se ofrece ayuda. Nunca se inventa una ruta.
7. **Los paneles se reutilizan.** El código es fijo y su contenido cambia sin reimprimir.

## 3. La experiencia de la persona

| Momento | Sin móvil | Con móvil (código o web, sin registro) |
|---|---|---|
| **Antes de salir** | Cartel en portales; aviso a asociaciones y personas de apoyo | Página de obras de la zona |
| **Al llegar** | Panel con símbolo, flecha y frase corta; valla continua; placa en relieve y braille | Voz, texto, lectura fácil y pictogramas: hasta dónde se puede llegar |
| **Durante** | Un panel en cada decisión y al final, en cada sentido | Instrucción y ruta según las preferencias guardadas en el móvil |
| **Si algo falla** | Teléfono en el panel; personal de obra | Aviso o petición de ayuda en un toque, con texto o foto |

### El ejemplo del portal

Una persona en silla de ruedas va hacia su casa. Llegar a su portal puede ser posible y, justo después, haber un paso que no le sirve. Por eso cada código informa por tramos:

> "Hasta el portal 24: paso de 120 cm, menos de los 180 cm que pide la norma. Hay sitio para dar la vuelta junto al portal. **Si vas más lejos del 24, no entres: cruza aquí a la acera de enfrente.** Después del 24 hay una pasarela de 100 cm sin sitio para girar. Revisado hoy a las 9:00."

En lectura fácil: "¿Vas al número 24 o antes? Sigue. ¿Vas más lejos? No sigas. Cruza aquí." *(Medidas ficticias.)*

El panel y el texto cambian según **el sentido** en que se camina.

El texto de voz se ofrece en la web. La app de NaviLens lee un aviso fijo y enlaza con ella. Además del código NaviLens hay QR y NFC. La ayuda no es un servicio de emergencias: en una emergencia, 112.

### Sin móvil, de noche y en fin de semana

Actualizar la web no avisa a quien no lleva móvil. Por eso, cuando un paso se corta:

1. **Cierre antes del punto sin retorno (obligatorio).** La valla continua se coloca donde todavía se puede dar la vuelta, con pavimento de botones de advertencia delante y sin dejar viviendas sin acceso. Se comprueba antes de que el personal abandone la zona.
2. **Aviso sonoro en el cierre.** Un aparato a batería con mensajes grabados, que funciona sin móvil ni conexión, con pulsador y volumen reducido de noche. Dice "Paso cortado por obras. Dé la vuelta" y solo indica por dónde cruzar si esa alternativa está comprobada. Si falla, la valla sigue protegiendo.
3. **Aviso en casa.** Quien lo pida recibe una llamada al teléfono fijo o una visita cuando una obra afecte a su portal. No se pregunta por la discapacidad. Proponemos avisar también a entidades como ONCE.
4. **Apoyo presencial.** Si el cierre afecta a una persona apuntada, la guardia envía personal u ofrece acompañamiento. Falta que Aguas de Alicante confirme que puede asumirlo.

En una urgencia, por este orden: cerrar y asegurar, colocar el aviso sonoro, publicar en la web y avisar a las personas apuntadas.

**Límite:** una persona ciega y en silla de ruedas, sin móvil y sin estar apuntada, que llegue de noche a un cierre urgente encontrará una barrera segura y quizá la indicación para rodearla. No podemos garantizar que complete el recorrido sin ayuda.

## 4. El trabajo en la obra

### Tres formas de publicar

| Modo | Cuándo | Qué ve el público |
|---|---|---|
| **Aviso** | Urgencias. Meta: publicarlo en menos de 5 minutos | "Hay una obra. Este paso no está comprobado", y cómo pedir ayuda |
| **Guía** | Tramos medidos y validados | Instrucciones por punto y sentido, y hasta dónde llegar |
| **Rutas** | Grandes obras | Además, rutas según preferencias |

### Ciclo

1. **Planificar:** partir de la orden de trabajo de Aguas de Alicante, elegir plantilla (acera cortada, paso a la otra acera, pasarela, paso por calzada protegida) y anotar la autorización municipal.
2. **Montar y medir:** vallas, paneles y códigos para los dos sentidos; medidas y fotos. Una segunda persona comprueba que cada código está donde debe.
3. **Validar y publicar:** el programa señala lo que falta o no cumple. El responsable de la actuación declara que el paso es seguro y accesible, valida y publica. El técnico supervisa y puede retirar un tramo.
4. **Revisar:** antes de abrir, durante los trabajos, en cada cambio, tras viento o lluvia, ante avisos y antes de abandonar la zona; como mínimo a diario en las zonas sensibles y en cada turno en obras con gran afección. "Sigue igual" con un toque, o "ha cambiado" y se vuelve a medir.
5. **Cambiar de fase:** primero se publica el cierre y el aviso "obra cambiando", después se mueven las vallas, se mide y se vuelve a publicar.
6. **Noches y fines de semana:** la guardia 24 horas de Aguas de Alicante recibe los avisos y puede publicar, confirmar o cerrar.

AquaPath no crea un registro paralelo: parte de la orden de trabajo y envía los avisos al canal que la entidad ya usa. En la demo, esa conexión es simulada.

Si la revisión caduca, la web dice desde cuándo no se revisa y deja de recomendar el tramo.

## 5. En la calle

| Elemento | Detalle |
|---|---|
| Vallas | Continuas, estables y detectables con bastón; 90 cm o más, bases fuera del paso y color contrastado |
| Señal luminosa o de advertencia | Al inicio, al final y cada 50 m; de noche, balizas luminosas de obra, de luz fija |
| Paneles | Fondo amarillo de obra y reflectante, alto contraste, piezas intercambiables, castellano y valenciano |
| Placa baja | Flecha en relieve, braille y teléfono central |
| Franja táctil provisional | Donde haya paso alternativo que seguir |
| Solapa "Recorrido cambiado" | La abre el personal cuando algo falla |
| Sensor de valla (opcional) | Detecta golpe, caída o desplazamiento; solo puede retirar un tramo |
| Sensor de anchura (en prueba) | En pasarelas y estrechamientos; solo puede retirar un tramo |
| Cierre antes del punto sin retorno (obligatorio) | Valla donde aún se puede girar y pavimento de botones delante |
| Aviso sonoro de cierre | Mensaje grabado, a batería y con pulsador, en todos los cierres, también los urgentes |
| Botón de audio y ayuda (deseable) | Para obras medias y grandes, sin necesidad de móvil |

### Tramos y sensor de anchura

La calle se divide en **tramos**. Las pasarelas y los estrechamientos marcan sus límites, con panel y código en el último punto donde se puede dar la vuelta. Así una persona en silla de ruedas sabe si puede pasar y hasta dónde.

En esos puntos críticos probaremos un **sensor de distancia** que vigila el espacio libre:

1. Una persona mide la anchura con cinta y el tramo se valida. Con el paso despejado, el sensor guarda su lectura como referencia.
2. Si durante varios segundos la lectura se aparta de la referencia, porque el paso se estrecha o se mueve la valla de enfrente, o si deja de ser válida, el tramo se retira. Punto de partida a calibrar: 10 cm y 10 segundos.
3. La web indica hasta dónde se puede llegar y el responsable recibe el aviso.
4. El tramo vuelve cuando una persona lo mide y se valida de nuevo.

**La anchura que ve el público es siempre la medida por una persona.** El sensor nunca declara que se puede pasar. Mide una sola línea, así que no ve estrechamientos en otros puntos, ni el espacio de giro, la pendiente o los escalones. Sin móvil, por sí solo no cambia nada en la calle: la solapa o el cierre los pone el personal.

## 6. Reglas y rutas

- El programa compara cada tramo con la [Orden TMA/851/2021](https://www.boe.es/buscar/act.php?id=BOE-A-2021-13488): entre otras, anchura de 180 cm, altura de 220 cm, pendiente longitudinal del 6 % y transversal del 2 %, sin escalones aislados.
- Un incumplimiento solo se admite de forma **excepcional**, con motivo, alternativa y aprobación (arts. 2.3 y 39.1), validada por los servicios municipales, el responsable de la vía o el coordinador de seguridad cuando proceda. **El valor real se muestra a la persona antes de la ruta.**
- **Si no se puede garantizar un paso seguro y accesible, se cierra** y se ofrece una alternativa.
- Se atienden las [condiciones municipales](https://www.alicante.es/sites/default/files/documentos/202403/bop-condiciones-generales-tr-fico-n-58-22-3-2024.pdf) para ocupar la vía: itinerarios protegidos y accesibles, aviso anticipado, señalización de obra reflectante y luces de noche.
- El motor usa solo tramos validados y al día, descarta los que no cumplen lo que la persona pide o carecen del dato, prefiere los que no tienen excepciones y elige el más corto.

**Tecnología:** web accesible en React y TypeScript, rutas con Dijkstra y un plano esquemático accesible en SVG, sin escala porque el plano recibido no la tiene. El prototipo usa un servidor propio con el estado guardado en disco y funciona también sin servidor, en un solo archivo; Supabase/PostgreSQL queda para el piloto. Un mapa con Leaflet y OpenStreetMap se añadirá cuando haya coordenadas medidas. Sin app propia, sin IA y sin cámaras.

## 7. Accesibilidad

| Necesidad | En la calle | En el móvil |
|---|---|---|
| Sin visión o baja visión | Valla, franja, relieve, braille, contraste, aviso sonoro en los cierres | Voz, lector de pantalla, referencias físicas |
| Silla de ruedas, andador, carrito | Aviso antes del último punto de retorno; sensor de anchura en puntos críticos (en prueba) | Filtro por anchura, escalones, pendiente y giro |
| Personas sordas | Todo aviso es visible | Texto y pictogramas; vídeos en lengua de signos (deseable) |
| Dificultades de comprensión | Una flecha, un pictograma, mismo color | Lectura fácil, un paso cada vez |
| Personas mayores sin móvil | Paneles grandes, cartel en portal | Teléfono; llamada o visita si la piden |
| Sensibilidad sensorial | Sin destellos ni audio continuo | Aviso anticipado de cambios |
| No poder usar las manos o hablar | Nada obligatorio que pulsar; personal de obra | Control por voz, mensajes |

**Diseñado para combinaciones de capacidades, comprobado sobre un modelo y pendiente de validar con personas.** Ningún canal cubre todo: en parte de los casos, sobre todo sin móvil o sin poder usar las manos, hace falta apoyo humano, y lo prevemos. El modelo y sus huecos están en la documentación.

## 8. Quién detecta, comunica y resuelve

| Situación | Detecta | Comunica | Resuelve |
|---|---|---|---|
| Valla movida o caída, o paso estrechado | Sensor, personal o peatón | El sistema avisa al responsable o a la guardia | Personal propio o contratista |
| La obra cambia de fase | Encargado | Publica el cierre antes de mover vallas | Equipo de obra |
| Obra urgente | Personal que atiende la incidencia o guardia | Cierra, coloca el aviso sonoro, publica y avisa a las personas apuntadas | Responsable de la actuación |
| Cierre que afecta a una persona apuntada | Responsable o guardia | Llamada al fijo o visita | Guardia: personal o acompañamiento (por confirmar) |
| Aviso ciudadano | Peatón | Se muestra en el punto, llega al responsable y al canal de la entidad | Responsable o guardia |
| Sin respuesta en plazo | Sistema | Escala a Aguas de Alicante | Coordinación de la obra |

Objetivos nuestros, sin confirmar: responder en 30 minutos en horario de obra y en 60 fuera de él. Un aviso de peligro que nadie revise en plazo retira el tramo.

## 9. Validación

| Prueba | Qué se mide |
|---|---|
| Cartel y página antes de salir | Se entiende que hay obra y qué cambia |
| Recorrido con la señal habitual y con nuestro kit, alternando el orden | Errores, ayudas y tiempo |
| Mismo recorrido en el otro sentido | Errores de lado o dirección |
| Entender el panel en 5 segundos (5 personas o más) | "¿Por dónde vas?" |
| Problema del portal | ¿Se entiende hasta dónde llegar? |
| Aviso urgente | Minutos y dudas |
| Mover una valla | Tiempo hasta el aviso y falsas alarmas |
| Cierre y aviso sonoro, con una persona ciega si quiere participar | Si se detiene a tiempo, encuentra el pulsador y entiende el mensaje |
| Sensor de anchura frente a cinta métrica, al sol y a la sombra (si se construye) | Diferencias, falsas alarmas y estrechamientos no detectados |
| Motor de rutas | Nunca propone un tramo cerrado o sin verificar |

Participarán la persona co-diseñadora del equipo y, si lo confirman, personas de las entidades presentes en el evento. Se pide consentimiento, se usan vallas simuladas y se anota cada cambio.

## 10. Viabilidad

- **Coste por obra:** paneles y vallas amortizados, códigos y licencias, avisos sonoros, horas de montaje, revisión, atención, llamadas y visitas, mantenimiento, alojamiento y, si hay sensores, equipos y conectividad. **Cifras por calcular.**
- Datos disponibles: códigos QR accesibles de NaviLens, 2 gratis y planes desde 7,99 €/mes sin impuestos (usarlos para señalizar requiere autorización escrita); componentes de un sensor de laboratorio entre 46 y 137 € (sin contrastar; falta comprobar si incluye el sensor de anchura).
- **Piloto propuesto:** un mes en 1 obra grande y 3 acometidas.
- **Implantación:** incluir AquaPath en pliegos u órdenes de trabajo.
- Reutilizable en otras obras en la vía pública.

## 11. Límites y riesgos

| Límite o riesgo | Qué hacemos |
|---|---|
| La señal impresa tarda más en cambiar que la web | Solapa, plazos, escalado y personal; lo declaramos |
| Personas sin móvil que no están apuntadas | Cierre seguro y aviso sonoro; declaramos que pueden necesitar ayuda |
| El aviso sonoro molesta, falla o no se encuentra | Pulsador, volumen reducido y revisión de batería; probarlo con personas |
| Datos de la lista de aviso en casa | Solo contacto y consentimiento, acceso restringido; pendiente de revisión jurídica |
| Carga de trabajo en obra | Plantillas, modo aviso y "sigue igual"; medir el tiempo |
| El sensor de valla no detecta suelos resbaladizos ni zanjas, y el de anchura solo ve lo que cruza su línea | Revisión con lista de comprobación y avisos ciudadanos |
| El sensor de anchura falla con sol, suciedad o personas paradas | Solo retira tramos; probarlo al aire libre y medir las falsas alarmas |
| Códigos tapados o suplantados | Dominio impreso, NFC bloqueado y revisión |
| Sin conexión | Nada se presenta como vigente; queda la señal física |
| NaviLens no disponible para obra | QR, NFC y teléfono |
| Privacidad | Preferencias solo en el móvil; sin cámaras ni seguimiento propio |
| Responsabilidad | La mantiene quien ejecuta y supervisa la obra; pendiente de revisión jurídica |

No guiamos por toda la ciudad, no sustituimos al bastón, al perro guía ni a una persona, y no certificamos el cumplimiento legal.

## 12. Qué enseñaremos

Un recorrido a escala real con vallas simuladas, paneles impresos y la web:

1. Antes de llegar: cartel y página de obras.
2. Seguir el desvío sin móvil.
3. Leer el código, cambiar la anchura de la silla y ver cómo cambia la ruta.
4. Una persona avisa de un obstáculo.
5. Alguien mueve la valla: la alerta llega, el tramo se retira y, sin alternativa, se dice y se da contacto. Suena el aviso del cierre.
6. Publicar un aviso urgente.
7. Resultados de las pruebas, coste y piloto.

El sensor de valla es un móvil sujeto a la valla y el aviso sonoro se simula con un segundo móvil. El sensor de anchura se enseña solo si el recorrido completo ya funciona; si no, se presenta como diseño. Las funciones simuladas se rotulan.

### Caso concreto

Obra de renovación de la red de saneamiento en la **calle Reyes Católicos**, entre Óscar Esplá y Portugal, con otra zona de afección a la red de abastecimiento (fase 6, noviembre de 2026), según el plano facilitado por Aguas de Alicante. Los cruces serán los puntos, cada acera sus tramos y un edificio de la Seguridad Social el destino de ejemplo. El plano está sin escala y no indica anchuras ni rebajes: se medirán en la calle, sin entrar en la obra, o se usarán medidas ficticias señaladas como tales.

Las fotos recibidas muestran carteles de papel pegados a las vallas, que solo informan por la vista: es la señalización con la que queremos comparar nuestro kit.

### Calendario

**Plan:** viernes 27 de noviembre de 2026, mentorías, primeras piezas y prueba en papel · sábado 28 de noviembre, recorrido completo · domingo 29 de noviembre, pruebas, correcciones y vídeo · **lunes 30 de noviembre a las 13:00, entrega** · **martes 1 de diciembre de 2026 a las 10:00, pitch**.

## 13. Pendiente de confirmar

Mientras no se confirme, todo lo de esta lista se presenta en la demo y en el pitch como **propuesta para el piloto, sujeta a validación institucional**.

- Medidas del caso de Reyes Católicos y permiso para mostrar el plano y las fotos.
- Si hay unas medidas mínimas por debajo de las cuales se cierra siempre.
- Si se puede conectar con la herramienta de órdenes de trabajo y fijar sensores a vallas y pasarelas.
- NaviLens: autorización escrita para señalizar y orientar, licencia y número de códigos.
- Si Aguas de Alicante puede asumir la lista de aviso en casa y el apoyo presencial.
- Si la persona co-diseñadora y ONCE ven útil el aviso sonoro y cómo lo localizarían.
- Pesos de los criterios de la entidad y cifras de obras (proceden de sus diapositivas).
- Personas disponibles para las pruebas y duración del pitch.
