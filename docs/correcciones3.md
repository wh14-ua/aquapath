# Correcciones y mejoras propuestas por el jurado

Documento de seguimiento de la evaluación desde la perspectiva del jurado, realizada el 29 de noviembre de 2026 y recogida en [evaluacion-jurado.md](./evaluacion-jurado.md).

Las propuestas se centran en las brechas que más afectan a la accesibilidad real, la seguridad, la viabilidad y la evidencia del proyecto. No se ha modificado código. Las capacidades simuladas o pendientes de autorización no deben presentarse como disponibles.

## Revisión de coherencia y estado

Contraste con la propuesta y el código en [IT-18](iterations/it-18-cruces.md#coherencia-de-correcciones3md-y-evaluacion-juradomd). Las correcciones son coherentes, con cuatro matices: **C3-07** (la última publicación ya se guarda en el móvil; falta que la aplicación abra sin red), **C3-08** (no se puede garantizar que terceros consuman el GeoJSON ni inventar coordenadas), **C3-09** (pedir el DNI choca con la minimización de datos; sin firma cualificada no hay fehaciencia) y **C3-11** (cita el art. 30 de la Orden para el alumbrado, que trata de pasamanos).

| Hallazgos | Estado |
|---|---|
| C3-05, C3-07 | Aplicados en software (falta campo o móvil real) |
| C3-03, C3-04, C3-08, C3-09 | Aplicados en parte (ver cada uno) |
| C3-01, C3-02 | Preparados; lo físico y las sesiones con personas siguen pendientes |
| C3-11 | Aplicado en software (falta medir en la calle) |
| C3-06, C3-10, C3-12 | Aplicados en parte; vídeos LSE, pruebas de comprensión y acuerdos siguen pendientes |

## Resumen de prioridades

| ID | Prioridad | Mejora |
|---|---|---|
| C3-01 | Alta | Completar y probar la orientación física sin móvil |
| C3-02 | Alta | Validar recorridos y pantallas con personas usuarias y personal |
| C3-03 | Alta | Sustituir el caso ficticio por datos medidos y facilitar la preparación de otras obras |
| C3-04 | Alta | Definir y probar la recepción y resolución de incidencias de extremo a extremo |
| C3-05 | Alta | Representar y validar las condiciones de cruces y vados |
| C3-07 | Alta | Resiliencia sin red en exteriores: PWA instalable y modo fuera de línea |
| C3-08 | Alta | Interoperabilidad cartográfica: exportación e importación en formato GeoJSON |
| C3-09 | Alta | Trazabilidad legal, responsabilidad civil y acta digital de seguridad de obra |
| C3-06 | Media | Validar lectura fácil, pictogramas e idiomas antes de presentarlos como accesibles |
| C3-10 | Media | Soporte en Lengua de Signos Española (LSE) y optimización para sordoceguera |
| C3-11 | Media | Modelar fatiga motora, distancia adicional acumulada, áreas de descanso y alumbrado |
| C3-12 | Media | Protocolo de co-diseño con el tejido asociativo de Alicante y cuadro de mando de KPIs |

## Prioridad alta

### C3-01. Completar la orientación física para quien no usa un móvil

> **Estado tras IT-18 a IT-21:** Aplicada en parte (IT-21): transcripción braille de cada placa (borrador para revisar con la ONCE), tabla de instalado, simulado y pendiente, y lista del prototipo físico mínimo en el [kit](../kit/README.md). **Fabricar e instalar las piezas y probarlas no se puede hacer en software: sigue pendiente.**

> **Estado inicial:** Pendiente de instalación y prueba física. Los carteles reservan espacios para NaviLens y NFC, pero no incorporan los dispositivos; la placa táctil y braille falta y el aviso sonoro actual es una simulación en móvil.

- **Criterio afectado:** orientación autónoma, variedad de canales y seguridad en la calle.
- **Mejora propuesta:** preparar un prototipo físico de panel y recorrido que no dependa de QR, teléfono, conexión ni visión. Incluir información táctil y braille, referencias coherentes en cada decisión y una alternativa visual para las alertas sonoras. Activar NaviLens o NFC solo con autorización y etiquetas funcionales; evaluar un aviso sonoro independiente si forma parte del piloto.
- **Comprobación de aceptación:**
  - Una persona puede identificar el inicio, seguir la señalización y reconocer el final sin escanear un código.
  - La indicación se entiende en ambos sentidos y no depende únicamente de un color o una flecha sin referencia.
  - Se prueba la continuidad del recorrido y la detección de vallas y obstáculos en una maqueta o ubicación controlada.
  - El material distingue claramente lo instalado, lo simulado y lo pendiente.
- **Relación:** el espacio reservado en carteles ya se documentó en C2-25; esta mejora pide pasar de la reserva gráfica a un piloto físico validado.
- **Referencias:** [evaluación J-01](./evaluacion-jurado.md#j-01-la-promesa-la-calle-guía-sin-móvil-todavía-no-se-demuestra), [propuesta §3 y §5](./AquaPath_propuesta_final.md), [Carteles.tsx](../src/web/paginas/Carteles.tsx), [AvisoSonoro.tsx](../src/web/paginas/AvisoSonoro.tsx).

### C3-02. Realizar pruebas de uso con personas y personal

> **Estado tras IT-18 a IT-21:** Preparada (IT-21): [protocolo de pruebas](validacion/protocolo-pruebas.md) con tareas, consentimiento, seguridad, apoyos e indicadores. **Ninguna sesión realizada; la plantilla de resultados está vacía.**

> **Estado inicial:** Pendiente. Las pruebas automáticas están en verde, pero no sustituyen las pruebas de campo; la matriz manual de dispositivos y asistencia tecnológica sigue sin resultados.

- **Criterio afectado:** validación de la propuesta y accesibilidad para distintas capacidades.
- **Mejora propuesta:** organizar pruebas moderadas, seguras y consentidas de tareas completas, desde encontrar información previa hasta recorrer un desvío y comunicar un peligro. Incluir perfiles diversos y personal que participaría en la instalación o respuesta; acordar las necesidades de participación y apoyos con las propias personas.
- **Comprobación de aceptación:**
  - La matriz registra fecha, dispositivo, navegador, asistencia tecnológica, perfil funcional comunicado voluntariamente, tareas, resultado, dificultades y cambios derivados.
  - Se mide si la persona completa cada tarea sin ayuda, dónde se desorienta y si identifica correctamente una situación de peligro.
  - Se prueba la web con teclado y lectores de pantalla reales, además de móvil, 320 px CSS y ampliación/zoom al 200 %.
  - Se documentan resultados observados; no se afirma que la solución está validada si la sesión no se ha realizado.
- **Relación:** completa los pendientes de validación de C2-05, C2-14 y C2-21 de [correcciones2](./correcciones2.md); no es un sustituto de sus comprobaciones técnicas.
- **Referencias:** [evaluación J-02](./evaluacion-jurado.md#j-02-no-hay-todavía-resultados-de-validación-con-personas), [pruebas y demo §4](./pruebas-y-demo.md), [propuesta §9](./AquaPath_propuesta_final.md).

### C3-03. Preparar una obra real y mostrar cómo se configuraría una segunda

> **Estado tras IT-18 a IT-21:** Aplicada en parte (IT-20): procedencia de cada medida («Medidas ficticias de demostración» junto a cada paso, quién midió en el registro y el acta) e importación de otra obra en GeoJSON sin tocar el código, con un [ejemplo](ejemplos/obra-ejemplo.geojson). El levantamiento de un recorrido real sigue pendiente (necesita autorización y medición en la calle).

> **Estado inicial:** La demo está precargada para una única obra y sus medidas son ficticias. La preparación de una red nueva no está disponible como flujo completo desde la aplicación.

- **Criterio afectado:** planificación antes del inicio, aplicación a una obra real y posibilidad de reutilizar la solución.
- **Mejora propuesta:** realizar un levantamiento controlado de un recorrido real con autorización, registrar quién midió cada dato y cuándo, y diferenciar con claridad dato medido, declarado, pendiente y caducado. Definir un flujo mínimo para crear o importar nodos, tramos, sentidos y paneles de otra obra, sin cambiar el código fuente.
- **Comprobación de aceptación:**
  - La demo deja de presentar medidas ficticias como datos del lugar; toda medida visible indica su procedencia y vigencia.
  - Una persona responsable puede preparar un segundo recorrido mediante configuración o importación documentada, sin editar el código.
  - Se comprueba el itinerario en ambos sentidos y se identifica qué datos faltan antes de recomendar un trayecto.
  - Si la creación de otra obra queda fuera del alcance del prototipo, se declara como limitación y se muestra el procedimiento de piloto previsto.
- **Referencias:** [evaluación J-03](./evaluacion-jurado.md#j-03-el-caso-concreto-usa-un-grafo-fijo-y-medidas-ficticias), [semilla.ts](../src/dominio/semilla.ts), [Plano.tsx](../src/web/Plano.tsx), [propuesta §12](./AquaPath_propuesta_final.md).

### C3-04. Cerrar el circuito de una incidencia y asignar responsables

> **Estado tras IT-18 a IT-21:** Aplicada en software (IT-19): acuse de recibo, asignación, escalado sin acuse, retirada por peligro y cierre con quien lo comprobó; circuito y responsables en [operación](operacion.md). El canal real de la entidad sigue **simulado** y los responsables y plazos son de demostración.

> **Estado inicial:** El registro y la gestión de avisos se pueden demostrar, pero el reenvío institucional y la respuesta en la calle no están integrados. Los plazos y la guardia están pendientes de confirmación.

- **Criterio afectado:** reacción ante cambios, seguridad y viabilidad operativa.
- **Mejora propuesta:** acordar con la entidad un procedimiento para recibir, confirmar, asignar, escalar y cerrar un aviso. Especificar quién decide la retirada preventiva de una ruta, quién acude al punto y quién verifica la reapertura. Integrar un canal real únicamente tras obtener autorización; antes, hacer un simulacro claramente identificado como tal.
- **Comprobación de aceptación:**
  - Un aviso de prueba llega al responsable designado y queda constancia de recepción.
  - Se conoce el paso de escalado si nadie confirma el aviso dentro del plazo acordado.
  - El cambio de estado público se vincula a una verificación y a una persona responsable, no solo al registro digital.
  - El teléfono, el horario, la guardia y los tiempos publicados están confirmados; si no, se presentan como datos de demo o propuesta.
- **Referencias:** [evaluación J-04](./evaluacion-jurado.md#j-04-la-respuesta-a-una-incidencia-no-es-todavía-extremo-a-extremo), [operación](./operacion.md), [pruebas y demo §3](./pruebas-y-demo.md), [Gestion.tsx](../src/web/paginas/Gestion.tsx).

### C3-05. Incorporar las condiciones críticas de cruces y vados al itinerario

> **Estado tras IT-18 a IT-21:** Aplicada (IT-18): rebajes por extremo, pavimento táctil, semáforo y cruce provisional; R-18 y R-19 del diseño original; preferencias de rebaje y semáforo sonoro; pruebas de cruce accesible, no accesible e incompleto. **Falta validar en campo una transición real de acera a acera.**

> **Estado inicial:** El modelo distingue si un tramo es un cruce y almacena medidas generales, pero no representa explícitamente varias condiciones que determinan la continuidad entre aceras.

- **Criterio afectado:** seguridad de personas con movilidad reducida y orientación de personas ciegas o con baja visión.
- **Mejora propuesta:** definir, con personas usuarias y personal técnico, qué datos mínimos se necesitan para evaluar cada cruce: por ejemplo, existencia y estado del vado/rebaje, continuidad táctil, geometría y anchura útil, refugio cuando corresponda, señal peatonal y estado del firme. Incorporar solo los campos pertinentes al itinerario y a la normativa aplicable.
- **Comprobación de aceptación:**
  - La información de cruce se puede registrar por sentido o conexión cuando no sea simétrica.
  - Un dato crítico desconocido no se interpreta como una condición accesible: la ruta se bloquea o se advierte según la regla definida.
  - Hay pruebas de un cruce accesible, uno no accesible y uno con datos incompletos; el resultado es comprensible para la persona usuaria.
  - Se valida en campo al menos una transición completa de una acera a otra antes de recomendarla como accesible.
- **Referencias:** [evaluación J-05](./evaluacion-jurado.md#j-05-el-modelo-de-paso-no-representa-suficientemente-los-cruces-y-vados), [tipos.ts](../src/dominio/tipos.ts), [reglas.ts](../src/dominio/reglas.ts), [semilla.ts](../src/dominio/semilla.ts).

### C3-07. Resiliencia sin red en exteriores: PWA instalable y modo fuera de línea persistente

> **Estado tras IT-18 a IT-21:** Aplicada (IT-21): manifiesto, iconos y Service Worker que guarda la aplicación (no la API); sin red, el último dato se rotula como no confirmado. Solo con HTTPS o en `localhost`. Sin probar en un móvil real con modo avión.

> **Estado inicial:** La aplicación depende de una conexión activa para el polling cada 3 segundos. Si la conexión se pierde en la calle y la pestaña se cierra o se refresca, la interfaz no se puede recuperar. No hay `manifest.json` ni Service Worker.

- **Criterio afectado:** Continuidad en movilidad, seguridad física y resiliencia tecnológica.
- **Mejora propuesta:** Configurar la aplicación como Progressive Web App (PWA) instalable. Registrar un Service Worker con estrategia de caché que almacene el bundle estático y la última respuesta válida de la API de publicación en el almacenamiento local. Al abrir la app sin red, mostrar de forma prominente: «Modo fuera de línea: último recorrido confirmado a las [HH:MM]», permitiendo seguir navegando los pasos sin depender de cobertura.
- **Comprobación de aceptación:**
  - La aplicación es instalable en dispositivos móviles desde el navegador.
  - Al activar el modo avión en el móvil y abrir la app, la pantalla de punto carga y muestra el último recorrido guardado con una advertencia visible de vigencia.
  - La síntesis de voz (`speechSynthesis`) y la lectura paso a paso siguen funcionando sin red con los datos locales previamente sincronizados.
- **Relación:** Evoluciona la gestión de microcortes de red de C2-08 y C2-23 hacia una solución de arquitectura PWA robusta.
- **Referencias:** [evaluación J-08](./evaluacion-jurado.md#j-08-ausencia-de-resiliencia-sin-red-en-exteriores-la-aplicación-no-funciona-como-pwa-ni-garantiza-persistencia-offline), [api.ts](../src/web/api.ts), [arquitectura.md](./arquitectura.md).

### C3-08. Interoperabilidad cartográfica: exportación e importación en formato GeoJSON georreferenciado

> **Estado tras IT-18 a IT-21:** Aplicada en parte (IT-20): importar y exportar en GeoJSON (WGS84) y plano dibujado desde la geometría. La demo no lleva coordenadas: no hay medidas reales y no se inventan. Que otras aplicaciones lo usen depende de ellas.

> **Estado inicial:** Los tramos y nodos usan identificadores sintéticos y coordenadas SVG fijas en `Plano.tsx` específicas para la calle Reyes Católicos. No hay coordenadas geográficas reales (latitud/longitud).

- **Criterio afectado:** Escalabilidad de la solución, integración con sistemas de Aguas de Alicante y apertura de datos.
- **Mejora propuesta:** Extender el modelo de datos de nodos y tramos con geometrías GeoJSON estándar (LineString para tramos, Point para nodos y carteles) en coordenadas WGS84 (EPSG:4326). Proporcionar una vía para importar desvíos desde capas GIS corporativas (ESRI / QGIS) y exportar el estado de los pasos peatonales para su consumo por aplicaciones de guiado accesible de terceros (Google Maps, Lazarillo, BlindSquare).
- **Comprobación de aceptación:**
  - El sistema permite cargar un archivo `.geojson` con una red peatonal real y generar automáticamente los nodos y tramos del motor de cálculo de rutas.
  - Se puede exportar el estado actual de los desvíos (aptos, cortados, sin comprobar) en un fichero GeoJSON estándar con atributos de accesibilidad normalizados.
  - El plano esquemático o mapa interactivo puede renderizar dinámicamente cualquier geometría cargada sin requerir dibujar código SVG ad-hoc en el frontend.
- **Relación:** Complementa a C3-03 para permitir dar de alta obras reales sin modificar el código fuente.
- **Referencias:** [evaluación J-10](./evaluacion-jurado.md#j-10-aislamiento-tecnológico-falta-de-interoperabilidad-con-sistemas-gis-corporativos-y-estándares-abiertos-geojson--gtfs-pathways), [semilla.ts](../src/dominio/semilla.ts), [Plano.tsx](../src/web/Plano.tsx).

### C3-09. Trazabilidad jurídica, responsabilidad civil y acta digital de seguridad de obra

> **Estado tras IT-18 a IT-21:** Aplicada en parte (IT-19): validar y reabrir piden nombre, cargo e identificador profesional (**no el DNI**), acta HTML descargable y registro con huellas encadenadas. Sin firma electrónica cualificada ni revisión jurídica **no tiene validez oficial**; el reparto de responsabilidades lo deben fijar la entidad y su asesoría.

> **Estado inicial:** El panel de gestión registra auditoría simple en memoria/JSON (`quien`, `que`, `cuando`), pero no formaliza la responsabilidad profesional ni genera un acta válida ante inspecciones o reclamaciones de responsabilidad patrimonial.

- **Criterio afectado:** Viabilidad jurídica, prevención de riesgos laborales y cumplimiento legal.
- **Mejora propuesta:** Diseñar el procedimiento y la plantilla digital de «Acta de Comprobación y Apertura de Desvío Accesible» conforme a las exigencias de la Orden TMA/851/2021. Vincular cada validación técnica al técnico responsable identificado (nombre, DNI/número de colegiado del coordinador de seguridad y salud), con marca de tiempo fehaciente y exportación en documento inmutable para el libro de incidencias de la obra.
- **Comprobación de aceptación:**
  - La acción de «Validar» o «Reabrir» un tramo requiere consignar la identidad profesional del responsable facultativo que efectuó la medición física.
  - El sistema permite emitir y descargar un acta con el registro detallado de las cotas medidas (anchura libre, pendientes, estado del vado), fecha y hora exacta, para archivo en el plan de seguridad de la obra.
  - La documentación operativa delimita con claridad la responsabilidad de la entidad de aguas, la empresa contratista y el personal de vía pública.
- **Relación:** Refuerza la gestión operativa de C3-04 con el marco normativo y de responsabilidad civil indispensable para el despliegue real.
- **Referencias:** [evaluación J-12](./evaluacion-jurado.md#j-12-trazabilidad-jurídica-responsabilidad-civil-y-cadena-de-custodia-del-acta-de-seguridad-de-obra), [operacion.md](./operacion.md), [Gestion.tsx](../src/web/paginas/Gestion.tsx).

## Prioridad media

### C3-06. Validar comprensión, pictogramas y contenidos en cada idioma

> **Estado tras IT-22 a IT-24:** Aplicada en parte (IT-23): la lectura fácil se rotula «borrador, sin validar con personas»; `npm run textos` saca a [textos-para-revisar.csv](validacion/textos-para-revisar.csv) las 44 frases a revisar (instrucciones, limitaciones, estados, locuciones en valenciano y placas). **No se añaden pictogramas** sin licencia ni pruebas de reconocimiento (DF-138). Las pruebas de comprensión siguen pendientes.

> **Estado inicial:** Existe lectura fácil y navegación paso a paso, pero los pictogramas siguen pendientes y los textos no se han probado con personas. El valenciano de las locuciones está identificado como borrador.

- **Criterio afectado:** comprensión, autonomía y coherencia entre los canales.
- **Mejora propuesta:** probar instrucciones, estados, avisos y pictogramas con personas con distintas necesidades de comprensión. Acompañar cada pictograma con texto claro, evitar que el significado dependa solo del símbolo y revisar el vocabulario de la calle. Revisar el valenciano con una persona hablante antes de usarlo en un panel o una locución. La selección de idioma en toda la web debe decidirse según el alcance del piloto; no se considera un requisito ya confirmado por el reto.
- **Comprobación de aceptación:**
  - Las personas participantes comprenden sin explicación previa qué deben hacer, hacia dónde ir y cuándo no continuar.
  - Se registran interpretaciones equivocadas y se corrigen antes de desplegar los pictogramas.
  - Las versiones en castellano y valenciano, si se publican, son revisadas y mantienen el mismo significado y nivel de lectura.
  - Las pruebas y revisiones quedan documentadas; no se etiqueta un texto como «lectura fácil validada» antes de probarlo.
- **Relación:** complementa el trabajo parcial de lectura fácil y pictogramas pendientes recogido en C2-21; la interfaz bilingüe de C2-06 sigue siendo una decisión de alcance aplazada.
- **Referencias:** [evaluación J-06](./evaluacion-jurado.md#j-06-la-propuesta-accesible-para-diversidad-cognitiva-sigue-pendiente-de-validación), [facil.ts](../src/web/facil.ts), [paneles.ts](../src/dominio/paneles.ts), [correcciones2](./correcciones2.md).

### C3-10. Canales en Lengua de Signos Española (LSE) y optimización para sordoceguera

> **Estado tras IT-22 a IT-24:** Aplicada en parte (IT-23): hueco para vídeos en LSE con controles nativos y subtítulos en el aviso previo, el peligro y el paso cortado, configurables por obra y servidos desde la propia web; la demo dice que faltan. Símbolos decorativos ocultos para la línea braille. **Grabar los vídeos con intérpretes y personas sordas y probar con línea braille sigue pendiente.**

> **Estado inicial:** La información multimedia se limita a síntesis de voz y texto. No hay vídeos signados ni adaptación específica para personas con sordoceguera usuarias de pantallas táctiles braille.

- **Criterio afectado:** Accesibilidad sensorial completa y variedad de canales de comunicación.
- **Mejora propuesta:** Producir e integrar vídeos breves en Lengua de Signos Española (LSE) para el aviso previo de portal y los mensajes críticos de paso cortado y peligro, alojados localmente o mediante reproductores accesibles con subtitulado simultáneo. Estructurar el DOM semántico y regiones `aria-live` para asegurar una experiencia táctil fluida con terminales braille Bluetooth, eliminando elementos decorativos interpuestos.
- **Comprobación de aceptación:**
  - En la vista pública de punto y en el aviso previo existen botones accesibles para visualizar la explicación signada en LSE del desvío y sus peligros.
  - Los vídeos cuentan con controles de reproducción accesibles (reproducir, pausar, subtítulos) y funcionan correctamente en dispositivos móviles.
  - Una persona con sordoceguera puede recorrer la ruta mediante lector de pantalla conectado a una línea braille sin bloqueos ni saltos desorientadores en el foco.
- **Relación:** Amplía los avisos sensoriales introducidos en C2-20 al colectivo de personas sordas signantes y personas con sordoceguera.
- **Referencias:** [evaluación J-07](./evaluacion-jurado.md#j-07-falta-de-soporte-para-personas-sordas-signantes-lse-y-sordoceguera), [Punto.tsx](../src/web/paginas/Punto.tsx), [AvisoSonoro.tsx](../src/web/paginas/AvisoSonoro.tsx).

### C3-11. Modelar fatiga motora, distancia adicional acumulada, áreas de descanso y alumbrado

> **Estado tras IT-22 a IT-24:** Aplicada (IT-22): minutos a paso lento (40 m/min), metros de más respecto al camino más corto sin cortes (no «la acera habitual», que no está en el modelo; DF-135), alumbrado y descanso medidos por tramo, «Evitar pasos sin alumbrado», «Necesito parar cada…» (avisa, no excluye; DF-137) y aviso de noche. Medir alumbrado y bancos en la calle sigue pendiente.

> **Estado inicial:** El sistema informa únicamente de la distancia métrica del itinerario («120 metros»), sin estimar el sobreesfuerzo del desvío ni registrar áreas de asiento o iluminación nocturna.

- **Criterio afectado:** Movilidad reducida, personas mayores y seguridad física nocturna.
- **Mejora propuesta:** Incorporar en la evaluación de rutas el cálculo de la distancia adicional respecto al camino directo y una estimación de tiempo a ritmo pausado (40 m/min). Registrar en el modelo de tramo si dispone de alumbrado público adecuado para obras nocturnas (conforme a la Orden TMA/851/2021) y si existen bancos o áreas de parada accesibles durante el desvío.
- **Comprobación de aceptación:**
  - La pantalla de ruta indica el sobreesfuerzo: «Desvío de 140 m (+60 m respecto a la acera habitual, aprox. 4 minutos a paso lento)».
  - El filtro de preferencias permite marcar «Evitar tramos sin iluminación nocturna» o «Necesito áreas de descanso/asientos cada 100 m».
  - Si un desvío carece de iluminación en horario nocturno, el sistema muestra una advertencia de precaución destacada.
- **Relación:** Complementa el motor de preferencias de [rutas.ts](../src/dominio/rutas.ts) y las mejoras de accesibilidad cognitiva/motora de C2-28.
- **Referencias:** [evaluación J-09](./evaluacion-jurado.md#j-09-omisión-de-factores-de-esfuerzo-físico-acumulado-fatiga-motora-áreas-de-descanso-e-iluminación-ambiental), [rutas.ts](../src/dominio/rutas.ts), [tipos.ts](../src/dominio/tipos.ts).

### C3-12. Protocolo formal de co-diseño con el tejido asociativo de Alicante y cuadro de mando de KPIs

> **Estado tras IT-22 a IT-24:** Aplicada en parte (IT-24): indicadores operativos calculados en gestión, rotulados como datos de la demo; protocolo de co-diseño con calendario, principios éticos e informe de aportaciones **vacío**. **No hay acuerdos con ninguna entidad.**

> **Estado inicial:** La documentación alude a la participación de usuarios como un deseo o tarea pendiente, sin acuerdos formalizados, metodología definida ni métricas de impacto.

- **Criterio afectado:** Validación con usuarios, metodología participativa y demostración de impacto social.
- **Mejora propuesta:** Formalizar un protocolo de testeo participativo con las asociaciones representativas de Alicante (ONCE Alicante, COCEMFE Alicante, APANAH, asociaciones de mayores). Definir un cuadro de mando con indicadores clave de rendimiento (KPIs) para evaluar la eficacia del piloto en campo: porcentaje de trayectos completados sin pérdida, tiempo medio de detección y resolución de avisos de peligro, grado de satisfacción y reducción de llamadas de queja al servicio de aguas.
- **Comprobación de aceptación:**
  - Existe un documento de protocolo de pruebas con calendario, perfiles de ensayo, criterios éticos y consentimiento informado.
  - Se define una tabla de KPIs con línea base (situación actual de obras sin AquaPath) y metas cuantitativas para el piloto.
  - La documentación del proyecto incluye un informe resumen de las aportaciones y ajustes derivados del diálogo con las entidades.
- **Relación:** Estructura y aporta rigor metodológico al trabajo de campo exigido en C3-02.
- **Referencias:** [evaluación J-11](./evaluacion-jurado.md#j-11-alianzas-con-el-tejido-asociativo-de-la-discapacidad-de-alicante-y-cuadro-de-mando-con-kpis-no-formalizados), [pruebas-y-demo.md](./pruebas-y-demo.md), [propuesta §9](./AquaPath_propuesta_final.md).

## Orden recomendado para el piloto

1. Acordar con la entidad el emplazamiento, los responsables, el protocolo de incidencias (C3-04) y el acta de seguridad jurídica (C3-09).
2. Formalizar el acuerdo de co-diseño con asociaciones locales de Alicante y fijar el cuadro de mando de KPIs (C3-12).
3. Levantar las medidas de un recorrido real georreferenciado en GeoJSON (C3-03, C3-08), incluyendo cruces, vados (C3-05), alumbrado y zonas de descanso (C3-11).
4. Preparar el soporte físico accesible sin móvil (C3-01) y configurar la aplicación web como PWA con modo fuera de línea persistente (C3-07).
5. Incorporar canales en LSE (C3-10) y validar pictogramas, comprensión y lecturas en cada idioma (C3-06).
6. Ejecutar las pruebas de uso con personas diversas y personal técnico (C3-02), registrando métricas de impacto y corrigiendo las barreras identificadas.
7. Presentar al jurado y a la ciudadanía los resultados del piloto con una distinción honesta y transparente entre lo funcional comprobado, lo simulado y lo pendiente de despliegue municipal.

