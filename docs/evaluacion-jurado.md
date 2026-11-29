# Evaluación de AquaPath desde la perspectiva del jurado

Revisión realizada el 29 de noviembre de 2026, contrastando el reto de Accesibilidad Urbana con la propuesta, el prototipo actual y su documentación.

Esta evaluación analiza el encaje y la fuerza de la demostración, no sustituye una auditoría de accesibilidad ni una validación con personas usuarias. No se ha modificado código.

## Veredicto breve

AquaPath tiene un **buen encaje con el reto**: aborda el antes, el durante y el cambio de una obra; combina rutas, señalización, incidencias y operación; además, incorpora una postura de seguridad prudente cuando faltan datos. Su principal debilidad como candidatura no es el volumen de código, sino la distancia entre la solución integral descrita y lo que se ha podido probar en la calle.

Hoy es defendible como **prototipo funcional de gestión y comunicación para un caso simulado**, no como itinerario físico accesible ya desplegado ni como servicio operativo de Aguas de Alicante. El proyecto reconoce varios de estos límites; conviene destacarlos antes de que el jurado los interprete como capacidades disponibles.

## Lectura orientativa de los criterios

| Criterio del reto | Impresión desde el material revisado | Motivo |
|---|---|---|
| Accesibilidad para distintas capacidades y variedad de canales | **Visión amplia; materialización física y validación insuficientes** | La web ofrece varias preferencias y formatos, pero faltan componentes físicos esenciales, soporte LSE/sordoceguera y pruebas con personas. |
| Seguridad y claridad del itinerario | **Buen diseño conservador; falta comprobar el itinerario real** | Los tramos no verificados no se recomiendan, pero los datos de la demo son ficticios y faltan cruces/vados, iluminación nocturna y métricas de fatiga. |
| Viabilidad y mantenimiento | **Flujo operativo pensado; operación real sin integrar** | Hay gestión, persistencia y auditoría local, pero no conexión real con órdenes de trabajo, guardia, GIS municipal o soporte offline PWA. |
| Adaptación a urgencias y cambios | **Uno de los puntos más fuertes del prototipo** | Hay aviso urgente, retirada preventiva, caducidad y cambio de fase; la respuesta física, la trazabilidad legal y la notificación externa siguen siendo manuales o simuladas. |
| Validación con usuarios y personal | **Principal brecha de evidencia** | Las pruebas automáticas verifican software; faltan alianzas formales con asociaciones de Alicante, KPIs de impacto y matriz de campo con usuarios reales. |

## Hallazgos priorizados

### J-01 · La promesa «la calle guía sin móvil» todavía no se demuestra

- **Criterio afectado:** variedad de canales, autonomía y seguridad.
- **Evidencia:** los carteles imprimen texto, flecha y QR, pero reservan el espacio NaviLens sin código oficial y marcan una zona NFC sin etiqueta activa. El propio panel indica que la placa en relieve y braille falta y va aparte. La propuesta describe franja táctil provisional, braille y aviso sonoro físico a batería, pero la demo del sonido usa un segundo móvil y la baliza se rotula como simulada.
- **Por qué importa al jurado:** para una persona ciega sin móvil o para alguien que no pueda usar códigos, la capa digital no resuelve la orientación. Una señal visual con QR tampoco cubre por sí sola necesidades auditivas, cognitivas o táctiles.
- **Siguiente paso:** presentar una maqueta física completa y comprobable: continuidad y detección de vallas, señal táctil, placa táctil/braille, indicación por sentido y alternativa visible para personas sordas. Si no se puede fabricar todo, mostrar explícitamente qué elementos son solo diseño y qué parte se probó.
- **Referencias:** [propuesta §3 y §5](./AquaPath_propuesta_final.md), [Carteles.tsx](../src/web/paginas/Carteles.tsx), [AvisoSonoro.tsx](../src/web/paginas/AvisoSonoro.tsx), [estado](./estado.md).

### J-02 · No hay todavía resultados de validación con personas

- **Criterio afectado:** diseño desde necesidades reales y validación de la propuesta.
- **Evidencia:** la matriz de pruebas de móviles y lectores de pantalla está vacía; el apartado de participación dice que acudirá la persona co-diseñadora y, si confirman, otras personas. Las 244 pruebas automáticas cubren comportamiento de dominio, API y pantallas con jsdom, y los 37 casos de contraste analizan pares de colores; no miden comprensión, orientación, esfuerzo ni éxito en un recorrido real.
- **Por qué importa al jurado:** el reto pide comprobar la experiencia y valorar la validación con usuarios y personal. Decir que una interfaz es accesible no demuestra que una persona encuentre el panel, entienda «hasta dónde llegar» o se recupere de un cambio.
- **Siguiente paso:** hacer al menos una prueba moderada y segura con perfiles diversos y personal de obra. Registrar tareas, éxito sin ayuda, errores de dirección, tiempo, puntos de duda y citas autorizadas. Si no es posible antes del pitch, mostrar la matriz como pendiente y no atribuir resultados inexistentes.
- **Referencias:** [pruebas y demo §4](./pruebas-y-demo.md), [propuesta §9](./AquaPath_propuesta_final.md), [estado §3](./estado.md).

### J-03 · El caso concreto usa un grafo fijo y medidas ficticias

- **Criterio afectado:** planificación antes de la obra, aplicación a caso real y escalabilidad.
- **Evidencia:** el estado inicial define una sola obra, seis tramos, seis nodos y diez caras de panel en [semilla.ts](../src/dominio/semilla.ts). El plano usa posiciones dibujadas a mano para esos identificadores en [Plano.tsx](../src/web/Plano.tsx), y la propia propuesta dice que las anchuras y rebajes no vienen en el plano y son ficticios o quedan por medir. La gestión permite operar esos datos, pero el flujo disponible no crea una obra nueva ni incorpora una red de tramos configurable desde cero.
- **Por qué importa al jurado:** se demuestra el motor sobre una red pequeña predefinida, no todavía la planificación de una intervención real ni que otra obra pueda prepararse sin cambiar el código.
- **Siguiente paso:** separar claramente la demo del caso real y mostrar el proceso mínimo de alta: importar o dibujar nodos y tramos, adjuntar mediciones/fotos de campo, asignar códigos por cara y revisar la ruta en los dos sentidos. Para la demo actual, marcar cada cifra como ficticia en la pantalla y el guion.
- **Referencias:** [semilla.ts](../src/dominio/semilla.ts), [Plano.tsx](../src/web/Plano.tsx), [propuesta §12](./AquaPath_propuesta_final.md), [API](./arquitectura.md).

### J-04 · La respuesta a una incidencia no es todavía extremo a extremo

- **Criterio afectado:** gestión de cambios, responsabilidad y viabilidad operativa.
- **Evidencia:** el prototipo registra avisos y los presenta en la gestión, pero el reenvío al canal de la entidad se muestra como simulado. La documentación de operación aclara que la herramienta no llama ni acude al punto y que el equipo debe colocar el cierre físico. El plazo de 30/60 minutos y la guardia dependen de confirmación institucional.
- **Por qué importa al jurado:** detectar y registrar un obstáculo no garantiza que alguien lo reciba, confirme, llegue a la calle y resuelva el riesgo. En una emergencia el tiempo y la asignación de responsabilidades son parte de la solución.
- **Siguiente paso:** enseñar un diagrama o simulación explícita de la cadena completa: quién recibe el aviso, quién acusa recibo, cómo se escala si no hay respuesta, quién actualiza la web y quién verifica físicamente. Nombrar cada integración inexistente como propuesta de piloto, no como función ya activa.
- **Referencias:** [operación](./operacion.md), [pruebas y demo §3](./pruebas-y-demo.md), [Gestion.tsx](../src/web/paginas/Gestion.tsx), [propuesta §8 y §13](./AquaPath_propuesta_final.md).

### J-05 · El modelo de paso no representa suficientemente los cruces y vados

- **Criterio afectado:** seguridad y planificación de itinerarios para movilidad reducida y discapacidad visual.
- **Evidencia:** el modelo registra anchura, altura, pendientes, firme, escalones, espacio de giro y si un tramo es cruce (`esCruce`). No hay campos específicos para rebaje/vado, continuidad del itinerario táctil, anchura y geometría del cruce, refugio, semáforo peatonal o estado de la superficie de cruce. Las instrucciones de la semilla sí mencionan pasos de peatones, pero ese detalle no se mide como condición que el motor pueda validar.
- **Por qué importa al jurado:** un tramo puede tener buena anchura y pendiente en la acera, pero la conexión al cruce ser impracticable o peligrosa. El motor podría considerar una ruta apta con información incompleta sobre ese punto crítico.
- **Siguiente paso:** modelar los atributos de cruce/vado que determinan la continuidad del itinerario, hacer que los datos desconocidos bloqueen o adviertan la ruta cuando sean necesarios y validar una transición real de acera a acera.
- **Referencias:** [tipos.ts](../src/dominio/tipos.ts), [reglas.ts](../src/dominio/reglas.ts), [semilla.ts](../src/dominio/semilla.ts); contraste con los apartados 3.1 y 3.3 del reto recibido.

### J-06 · La propuesta accesible para diversidad cognitiva sigue pendiente de validación

- **Criterio afectado:** comprensión para distintas personas y no creación de nuevas barreras.
- **Evidencia:** hay lectura fácil y navegación paso a paso, pero los pictogramas están declarados pendientes, la interfaz no ofrece selección de idioma y no hay resultados de pruebas de comprensión. La guía y lectura fácil se basan en textos redactados por el equipo.
- **Por qué importa al jurado:** el soporte de una opción en la interfaz no demuestra que el contenido sea realmente fácil de comprender, consistente entre cartel, web y obra, o útil para personas con distintos niveles de lectura.
- **Siguiente paso:** probar las instrucciones con personas con dificultades de comprensión y con personas mayores; comprobar reconocimiento de pictogramas y comprensión sin explicación previa. Revisar el valenciano con una persona hablante antes de presentarlo como canal listo.
- **Referencias:** [facil.ts](../src/web/facil.ts), [paneles.ts](../src/dominio/paneles.ts), [estado §3](./estado.md), [propuesta §7](./AquaPath_propuesta_final.md).

### J-07 · Falta de soporte para personas sordas signantes (LSE) y sordoceguera

- **Criterio afectado:** variedad de canales y accesibilidad sensorial integral.
- **Evidencia:** la aplicación y la cartelería ofrecen texto escrito, locución por síntesis de voz (`speechSynthesis`) y opciones de lectura fácil textual. No existe contenido en Lengua de Signos Española (LSE) ni en formato vídeo accesible para los avisos de inicio de obra ni para las alertas de peligro. Además, para personas con sordoceguera que utilizan líneas braille digitales conectadas por Bluetooth, la interfaz incluye elementos dinámicos que no están optimizados para lectura táctil secuencial sin distracciones visuales.
- **Por qué importa al jurado:** para muchas personas sordas signantes cuya lengua materna o primaria es la LSE, el español escrito constituye una segunda lengua que puede presentar importantes barreras de comprensión en momentos de estrés urbano. Decir que una solución cubre la discapacidad auditiva ofreciendo únicamente texto ignora la realidad cultural y lingüística de la comunidad sorda.
- **Siguiente paso:** incluir enlaces o ventanas modales ligeras con vídeos breves signados en LSE con subtítulos para los mensajes críticos de desvío y corte; asegurar compatibilidad y marcado semántico ARIA para navegación fluida mediante dispositivos de visualización braille en tiempo real.
- **Referencias:** [propuesta §3 y §7](./AquaPath_propuesta_final.md), [Punto.tsx](../src/web/paginas/Punto.tsx), [AvisoSonoro.tsx](../src/web/paginas/AvisoSonoro.tsx).

### J-08 · Ausencia de resiliencia sin red en exteriores: la aplicación no funciona como PWA ni garantiza persistencia offline

- **Criterio afectado:** seguridad, autonomía tecnológica y continuidad en movilidad.
- **Evidencia:** aunque el hook `usePublicacion` implementa una tolerancia a fallos temporales de red y existe una versión autónoma (`dist-autonomo/AquaPath.html`), la aplicación web desplegada carece de configuración como Progressive Web App (PWA): no dispone de `manifest.json`, ni de Service Worker con estrategia de caché (`Cache-first` o `Stale-while-revalidate`), ni permite la instalación en el móvil del usuario. Si un peatón en silla de ruedas o con discapacidad visual pierde la cobertura entre edificios altos o zanjas y se cierra involuntariamente la pestaña, no puede volver a abrir el último recorrido comprobado.
- **Por qué importa al jurado:** en la vía pública, precisamente en zonas de obras con maquinaria pesada y zanjas profundas, la cobertura móvil suele ser errática o nula. Un servicio crítico para la movilidad segura de personas vulnerables no puede depender exclusivamente de una conexión de red ininterrumpida cada 3 segundos.
- **Siguiente paso:** dotar a la web de manifiesto de aplicación web y Service Worker que almacene en caché la shell de la aplicación y la última respuesta de tramos confirmada; si la red desaparece, la app debe seguir abriendo y mostrando claramente: «Modo fuera de línea: mostrando la última ruta confirmada a las [HH:MM]».
- **Referencias:** [api.ts](../src/web/api.ts), [arquitectura.md](./arquitectura.md), [propuesta §4](./AquaPath_propuesta_final.md).

### J-09 · Omisión de factores de esfuerzo físico acumulado, fatiga motora, áreas de descanso e iluminación ambiental

- **Criterio afectado:** movilidad reducida, personas mayores y seguridad física.
- **Evidencia:** el algoritmo de cálculo de rutas analiza anchura mínima, altura y pendientes máximas por tramo, pero no computa la longitud total acumulada del desvío frente al itinerario habitual, ni contempla la existencia de bancos o zonas de parada/descanso en el trayecto alternativo. Tampoco se evalúan ni registran las condiciones de iluminación artificial nocturna o el sobrecalentamiento por exposición solar directa en verano (relevante en Alicante).
- **Por qué importa al jurado:** para una persona mayor con andador, una persona con prótesis o alguien con fatiga crónica o patologías cardiorrespiratorias, un desvío alternativo de 300 metros con pendientes del 2 % puede ser físicamente inviable si no cuenta con ningún punto de descanso intermedio. De noche, un tramo con suelo irregular pero sin iluminación suficiente multiplica exponencialmente el riesgo de caídas graves.
- **Siguiente paso:** ampliar el modelo de tramo y las preferencias para incluir: 1) estimación de distancia añadida y tiempo estimado a marcha pausada; 2) indicador de puntos de descanso o asientos accesibles en el desvío; 3) condición de alumbrado nocturno suficiente y reflectantes de seguridad conforme al art. 30 de la Orden TMA/851/2021.
- **Referencias:** [rutas.ts](../src/dominio/rutas.ts), [tipos.ts](../src/dominio/tipos.ts), [reglas.ts](../src/dominio/reglas.ts).

### J-10 · Aislamiento tecnológico: falta de interoperabilidad con sistemas GIS corporativos y estándares abiertos (GeoJSON / GTFS-Pathways)

- **Criterio afectado:** viabilidad, integración operativa en Aguas de Alicante y escalabilidad territorial.
- **Evidencia:** los tramos, nodos y carteles están codificados con identificadores manuales y coordenadas SVG ficticias dibujadas a mano en `Plano.tsx`. No se dispone de georreferenciación en coordenadas reales (WGS84 / ETRS89 UTM), ni de puntos de entrada/salida que permitan interoperar con los sistemas de información geográfica (GIS) de Aguas de Alicante (ESRI ArcGIS, QGIS) ni con plataformas de navegación accesible de terceros (Google Maps, Lazarillo, BlindSquare) o estándares de transporte peatonal (GeoJSON, GTFS-Pathways).
- **Por qué importa al jurado:** Aguas de Alicante y el Ayuntamiento de Alicante ya gestionan su cartografía de redes y tráfico sobre plataformas GIS estructuradas. Una solución que requiera redibujar a mano un SVG para cada nueva obra de la ciudad no será viable económicamente ni escalable operativamente para el departamento técnico.
- **Siguiente paso:** dotar al dominio de un esquema de datos georreferenciado exportable e importable en GeoJSON estándar; separar el motor de cálculo de rutas del dibujo esquemático para que pueda admitir cualquier red peatonal exportada desde el GIS municipal.
- **Referencias:** [Plano.tsx](../src/web/Plano.tsx), [semilla.ts](../src/dominio/semilla.ts), [arquitectura.md](./arquitectura.md).

### J-11 · Alianzas con el tejido asociativo de la discapacidad de Alicante y cuadro de mando con KPIs no formalizados

- **Criterio afectado:** validación con usuarios, anclaje social y medición de impacto.
- **Evidencia:** el documento menciona de forma genérica la intención de invitar a personas y entidades locales, pero no acredita acuerdos, protocolos de prueba, cartas de interés ni convenios marco de colaboración con las organizaciones alicantinas de referencia en accesibilidad (ONCE Delegación de Alicante, COCEMFE Alicante, APANAH, Federación de Sordos FESORD CV, AFANAS, Plataforma de Mayores de Alicante). Asimismo, la propuesta carece de un cuadro formal de indicadores clave de rendimiento (KPIs) con metas cuantitativas.
- **Por qué importa al jurado:** en un certamen sobre tecnologías accesibles, el jurado premia proyectos construidos «con» las personas con discapacidad y no solo «para» ellas. Sin alianzas territoriales formalizadas ni métricas de impacto verificables (p. ej., reducción del tiempo de desvío no guiado, porcentaje de trayectos autónomos completados con éxito, tasa de resolución de incidencias en <30 min), la propuesta corre el riesgo de ser considerada un ejercicio puramente académico.
- **Siguiente paso:** diseñar un protocolo formal de co-diseño y testeo con las asociaciones representativas de Alicante; definir un cuadro de mando de impacto con KPIs de accesibilidad, seguridad y satisfacción ciudadana para la fase de pilotaje.
- **Referencias:** [propuesta §9](./AquaPath_propuesta_final.md), [pruebas-y-demo.md](./pruebas-y-demo.md), [operacion.md](./operacion.md).

### J-12 · Trazabilidad jurídica, responsabilidad civil y cadena de custodia del acta de seguridad de obra

- **Criterio afectado:** viabilidad jurídica, prevención de riesgos laborales y asignación de responsabilidades.
- **Evidencia:** la interfaz de gestión permite que cualquier persona con acceso al PIN modifique el estado de un tramo a «validado», «cerrado» o «sin comprobar». Sin embargo, no existe registro de firma electrónica del técnico competente, número de colegiado del coordinador de seguridad y salud, ni vinculación con el libro de incidencias oficial de la obra ni con la póliza de responsabilidad civil de Aguas de Alicante o la contrata.
- **Por qué importa al jurado:** si un ciudadano con discapacidad sufre una caída o atrapamiento en un desvío que la aplicación pública certificaba como «validado» y «accesible», se derivarán responsabilidades civiles y penales directas. La dirección de la empresa de aguas nunca autorizará el uso público de un software que no garantice una estricta cadena de custodia de las declaraciones técnicas.
- **Siguiente paso:** documentar e incorporar en el procedimiento de gestión un modelo formal de «Acta digital de comprobación de accesibilidad», vinculada a la orden de trabajo, con identificación inequívoca del responsable facultativo y registro inmutable de auditoría para respaldo pericial ante cualquier reclamación.
- **Referencias:** [Gestion.tsx](../src/web/paginas/Gestion.tsx), [operacion.md](./operacion.md), [propuesta §8 y §12](./AquaPath_propuesta_final.md).

## Fortalezas que conviene poner en primer plano

- El prototipo no transforma automáticamente una lectura de sensor en permiso para pasar: los sensores pueden retirar un tramo, no validarlo.
- Los datos desconocidos, tramos caducados y cambios de fase se tratan de forma conservadora.
- La propuesta abarca información previa, señalización, experiencia en el punto, incidencias y operación, en vez de limitarse a un mapa o una app.
- Se distinguen las capacidades implementadas, simuladas y pendientes de terceros; esa honestidad aumenta la credibilidad si se conserva en el pitch.
- La versión actual pasa `npm test` (244/244), `npm run build` y `npm run build:autonomo`. Es una evidencia de estabilidad técnica del prototipo, no una prueba de accesibilidad en uso real.
- Estricta alineación reglamentaria de origen con la Orden TMA/851/2021 sobre condiciones básicas de accesibilidad en espacios públicos urbanizados.
- Máximo respeto a la privacidad: se describe el itinerario físico (anchura, pendiente, escalones), no a la persona ni sus diagnósticos médicos.

## Recomendación para preparar la defensa

1. Abrir con una necesidad concreta y un recorrido accesible sin móvil; no empezar por la arquitectura ni el sensor.
2. Demostrar una tarea completa: anticipar una obra, encontrar el inicio, elegir ruta, detectar un problema y mostrar quién lo resolverá.
3. En cada paso decir qué es **funcional**, qué es **simulado** y qué necesita **acuerdo o instalación**.
4. Llevar evidencia directa de personas y personal; si aún no existe, presentarla como el siguiente hito del piloto junto a convenios asociativos en curso (ONCE, COCEMFE, APANAH).
5. Cerrar con un piloto acotado, sus responsables, componentes físicos mínimos y métricas de éxito (KPIs); no prometer universalidad ni operación 24/7 sin confirmación.
6. Presentar la hoja de ruta técnica clara: transición a PWA con modo fuera de línea garantizado e interoperabilidad cartográfica GeoJSON para integración con el GIS municipal.
