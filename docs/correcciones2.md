# Correcciones y mejoras de accesibilidad adicionales

Revisión realizada el 28 de noviembre de 2026 sobre la versión de la aplicación posterior a IT-12, IT-13 y IT-14.

No se ha modificado código ni datos.

## Resultado de la revisión

- `npm run build`: correcto.
- `npm run build:autonomo`: correcto; comprobó aviso previo, punto público, gestión sin PIN, sensor de anchura simulado y cierre.
- Una ejecución completa de `npm test` obtuvo 189 aprobadas y 1 fallida.
- La prueba fallida fue `A-46: sin red, no hay carteles que imprimir`.
- Esa misma prueba pasó al ejecutarse sola. Debe repetirse varias veces y estabilizarse antes de considerar la suite definitivamente verde.

El proyecto ya incorpora varias mejoras útiles: alto contraste en el punto público, enlaces `tel:`, título dinámico, confirmaciones en acciones críticas, locución con avisos de peligro, foto comprimida y plano complementado con texto. Las siguientes mejoras son las siguientes de mayor impacto.

## Estado de aplicación

| Hallazgos | Estado |
|---|---|
| C2-01 a C2-04, C2-19 | Aplicados en [IT-15](iterations/it-15-accesibilidad-alta.md) |
| C2-05, C2-07 a C2-13, C2-20 a C2-25, C2-28 | Aplicados en [IT-16](iterations/it-16-accesibilidad-media.md) (C2-05 y C2-21 en parte) |
| C2-06 | Aplazado (DF-101) |
| C2-14 a C2-18, C2-26, C2-27 | Aplicados en [IT-17](iterations/it-17-accesibilidad-baja.md) (C2-14 en parte: falta la revisión con lector de pantalla) |

Coherencia con la propuesta revisada en [IT-15](iterations/it-15-accesibilidad-alta.md#coherencia-entre-correcciones2md-y-la-propuesta): **C2-28** (paso a paso) lo promete la propuesta (§7, «un paso cada vez») y debería subir de prioridad; **C2-20** propone un indicador parpadeante que choca con «sin destellos» (§7), así que se hará fijo.

## Prioridad alta

### C2-01. Falta un enlace para saltar al contenido principal

> **Estado:** Aplicada en IT-15: «Saltar al contenido principal» es el primer elemento y mueve el foco al contenido sin cambiar la dirección (DF-93).

- **Dónde:** `src/web/App.tsx`, `src/web/Cabecera.tsx`.
- **Problema:** la navegación se repite en todas las páginas y no existe un enlace visible al recibir foco para pasar directamente al `main`.
- **Impacto:** personas con teclado, lectores de pantalla y control mediante conmutadores tienen que recorrer siempre la cabecera.
- **Corrección:** añadir como primer elemento de la página un enlace «Saltar al contenido principal», enlazarlo con un `id="contenido"` del `main` y comprobar que el foco se mueve al destino.

### C2-02. El alto contraste no tiene un control uniforme ni opciones ampliadas

> **Estado:** Aplicada en IT-15: botón «Contraste alto» en la cabecera de todas las páginas, guardado en el navegador; sin elección sigue `prefers-contrast: more`; estilos para `forced-colors: active` (DF-94, DF-95). Falta la revisión visual de C2-14.

- **Dónde:** `src/web/paginas/Punto.tsx`, `src/web/App.tsx`, `src/web/estilos.css`.
- **Problema:** la opción aparece solamente dentro de «Lo que necesito» de la página de punto. Desde la portada, gestión o carteles no hay un interruptor visible. También faltan adaptaciones a `prefers-contrast` y `forced-colors`.
- **Impacto:** una persona puede activar el modo en un punto concreto, pero no lo encuentra ni puede gestionarlo de forma consistente desde todas las pantallas.
- **Corrección:** colocar un control de contraste accesible y persistente en la cabecera o en una preferencia global con texto claro («Contraste alto»). Respetar `prefers-contrast: more` y probar `forced-colors: active` sin convertir estados o instrucciones en una dependencia del color.

### C2-03. El modo Aviso incluye controles que no están disponibles

> **Estado:** Aplicada en IT-15: en modo Aviso y en cambio de fase, «Lo que necesito» explica que no hay recorrido comprobado y solo ofrece lectura fácil (DF-96).

- **Dónde:** `src/web/paginas/Punto.tsx`, `src/dominio/rutas.ts`, `src/web/paginas/Gestion.tsx`.
- **Problema:** en modo Aviso, `calcularRuta()` devuelve siempre `solo_aviso`, pero `Preferencias` sigue mostrando anchura, altura, pendientes, firme, giro y lectura fácil.
- **Impacto:** la persona puede seleccionar datos que no cambian el resultado ni se usan en esa página.
- **Corrección:** en modo Aviso ocultar el filtro de rutas y mostrar solo las opciones lectora, contraste y una explicación: «Esta obra no publica un recorrido comprobado».

### C2-04. El modo de voz necesita controles de parada y una alternativa visible

> **Estado:** Aplicada en IT-15: «Escuchar» / «Repetir» y «Detener»; texto de la locución bajo «Texto de lo que se escucha»; sin voz, mensaje junto al botón en lugar de `alert()`; la voz se corta al salir de la página (DF-97).

- **Dónde:** `src/web/paginas/Punto.tsx`, `src/web/api.ts`.
- **Problema:** «Escuchar» usa `speechSynthesis`, pero no ofrece detener, pausar, repetir ni progreso. Si el navegador no tiene voz, se muestra un `alert()` bloqueante.
- **Impacto:** la reproducción puede resultar muy larga o difícil de interrumpir; las personas sordas o con baja tolerancia a la voz no tienen una alternativa durante la conversación.
- **Corrección:** añadir «Detener» y «Repetir», mantener el texto completo visible y sustituir el `alert()` por un mensaje cercano al botón. Permitir cancelar una locución anterior antes de reproducir otra y declarar el idioma de la voz.

### C2-19. Gestión de foco y atributos `aria-expanded` y `aria-controls` en subformularios interactivos

> **Estado:** Aplicada en IT-15: `aria-expanded` y `aria-controls` en «Ha cambiado: medir», «Validar», «Avisar de un problema» y «Pedir ayuda»; el foco va al título del formulario y vuelve al botón al cancelar (DF-98). «Cambio de fase» y «Aviso urgente» son `<details>`, que ya lo anuncian.

- **Dónde:** `src/web/paginas/Gestion.tsx` (botones «Ha cambiado: medir», «Validar», «Cambio de fase», «Aviso urgente»), `src/web/paginas/Punto.tsx` (botones «Avisar de un problema», «Pedir ayuda»).
- **Problema:** al pulsar «Ha cambiado: medir» o «Validar» en la ficha de un tramo (`Gestion.tsx`), se monta condicionalmente un subformulario (`Medir` o `Validar`) en el DOM, pero el foco del teclado permanece en el botón pulsado o se pierde. Además, los botones no informan a las tecnologías de asistencia de que despliegan una sección secundaria (faltan `aria-expanded="false|true"` y `aria-controls="[id-del-subformulario]"`). En `Punto.tsx`, los botones de «Avisar de un problema» y «Pedir ayuda» tampoco comunican si el formulario ya está visible o no.
- **Impacto:** una persona que navega exclusivamente con teclado o lector de pantalla no recibe confirmación de que ha aparecido un formulario bajo el botón ni puede acceder directamente al primer campo sin tener que tabular a través de elementos intermedios. En tablets de obra en exteriores o con guantes, la ausencia de foco automático dificulta saber si la pulsación surtió efecto.
- **Corrección:**
  1. Añadir `aria-expanded={abierto === 'medir'}` (o `'validar'`) y asociar `aria-controls` en cada botón disparador.
  2. Tras montar el subformulario, desplazar automáticamente el foco al primer campo interactivo o al encabezado del subformulario con `tabIndex={-1}`.
  3. Al cancelar o guardar el subformulario, devolver el foco al botón que originó la apertura para no desorientar al usuario.

## Prioridad media

### C2-05. Falta reflujo real y amplificación específica de texto

> **Estado:** Aplicada en parte en IT-16: los textos largos se parten y las rejillas no imponen anchos mayores que la pantalla (DF-100). La prueba a 320 px, al 200 % y con texto ampliado sigue en la matriz manual.

- **Dónde:** `src/web/estilos.css`, `src/web/Plano.tsx`, `src/web/paginas/Carteles.tsx`.
- **Problema:** hay responsive con dos columnas y controles altos, pero no se ha probado explícitamente con zoom de texto al 200 %, texto ampliado por el sistema o viewport estrecho. Algunas medidas como el texto SVG, los estilos de panel e impresión usan píxeles o centímetros fijos.
- **Impacto:** la línea de texto puede crecer fuera de su contenedor y el plano puede volverse difícil de usar en móvil o con un navegador de texto grande.
- **Corrección:** probar 320 px CSS de ancho, zoom del 200 % y ampliación solo de texto. Sustituir truncamientos o valores fijos problemáticos por unidades relativas; hacer que el plano conserve una descripción textual completa.

### C2-06. No existe selector de idioma en la aplicación pública

> **Estado:** **Aplazada** en IT-16 (DF-101), como C-24: la propuesta pide paneles bilingües, no la web.

- **Dónde:** `src/web/App.tsx`, `src/web/paginas/Carteles.tsx`, `src/dominio/paneles.ts`.
- **Problema:** el código contiene una locución valenciana como borrador y un `textarea lang="ca-valencia"`, pero no hay un cambio de idioma para la aplicación. El documento HTML y toda la interfaz están fijados a español.
- **Impacto:** una persona usuaria de valenciano debe contar con una traducción externa o pedir apoyo humano aunque el proyecto contempla paneles bilingües.
- **Corrección:** definir el alcance mínimo del bilingüismo y añadir una opción «Español / Valencià» con persistencia local. Revisar traducción, tono y abreviaturas con una persona hablante antes de sacar la opción de borrador.

### C2-07. El resumen de la ruta puede resultar excesivamente largo al escucharlo

> **Estado:** Aplicada en IT-16: «Qué escuchar» con recorrido completo, solo el siguiente paso, o peligros y vigencia (DF-102).

- **Dónde:** `src/web/paginas/Punto.tsx`, función `resumirParaVoz()`.
- **Problema:** una sola locución puede combinar vigencia, avisos, excepciones, recorrido completo, peligros y teléfono.
- **Impacto:** puede saturar a personas con dificultades de comprensión, memoria o atención y obligarlas a esperar para llegar a una instrucción básica.
- **Corrección:** permitir tres niveles: «solo siguiente paso», «recorrido completo» y «peligros y vigencia». Mantener lectura fácil como alternativa visual, no como sustitución de toda la ruta.

### C2-08. Las actualizaciones periódicas pueden saturar regiones live

> **Estado:** Aplicada en IT-16: sin `aria-live` sobre pantallas enteras; una región por página anuncia un resumen cuando cambia (DF-103).

- **Dónde:** `src/web/paginas/Punto.tsx`, `src/web/paginas/Gestion.tsx`, `src/web/api.ts`.
- **Problema:** hay regiones `aria-live` alrededor del recorrido, avisos y gestión, mientras los datos públicos y de gestión se consultan cada 2–3 segundos.
- **Impacto:** cambios pequeños o repeticiones pueden generar anuncios innecesarios o frecuentes, especialmente en lectores de pantalla.
- **Corrección:** separar estados de carga y contenido estable. Usar live regions solo para cambios nuevos o relevantes, no para el DOM completo; comprobar el número de avisos, cierre o paso cambiado antes de anunciar.

### C2-09. El campo combinado de teléfono o correo dificulta el teclado móvil

> **Estado:** Aplicada en IT-16: teléfono (`type="tel"`) y correo (`type="email"`) separados (DF-104).

- **Dónde:** `src/web/paginas/Punto.tsx`, formulario de aviso.
- **Problema:** el contacto acepta una cadena libre sin `type`, `inputMode` o campos separados.
- **Impacto:** en móvil puede aparecer un teclado genérico y ser fácil confundir teléfono y correo.
- **Corrección:** usar dos campos opcionales: teléfono con `type="tel"` y `inputMode="tel"`, y correo con `type="email"` y `inputMode="email"`. Mantener el texto explícito sobre qué canal puede usar la entidad y cuándo conviene dejar contacto.

### C2-10. El formulario de avisos no explica suficientemente los límites del canal

> **Estado:** Aplicada en IT-16: recuadro fijo con «no es emergencia», plazo, 112 y teléfono de la obra, y que no hace falta dejar datos para señalar un peligro (DF-105).

- **Dónde:** `src/web/paginas/Punto.tsx`.
- **Problema:** el formulario diferencia emergencia y ayuda, pero no muestra claramente cuándo llegará una respuesta ni qué hacer si no se puede esperar.
- **Impacto:** una persona puede asumir que el aviso es una atención inmediata.
- **Corrección:** mostrar una advertencia breve y persistente con plazo, que no sustituye a 112, y una acción directa para llamar al teléfono de obra. Evitar pedir datos personales si solo se necesita señalizar el peligro.

### C2-11. No hay una opción explícita de reducir estímulos

> **Estado:** Aplicada en IT-16: `prefers-reduced-motion`; el pitido sigue apagado por defecto y el botón se llama «Avisos con sonido» (DF-106).

- **Dónde:** `src/web/estilos.css`, `src/web/paginas/Gestion.tsx`.
- **Problema:** no se usa `prefers-reduced-motion` ni hay una preferencia de interfaz sin pitidos, movimiento, destellos o contenido dinámico. La gestión puede activar un pitido y el plano no tiene animaciones, pero no existe una preferencia preventiva.
- **Impacto:** personas con sensibilidad sensorial pueden recibir audio o cambios visuales inesperados al usar gestión.
- **Corrección:** respetar `prefers-reduced-motion`, silenciar el pitido por defecto y ofrecer «Avisos visuales» / «Avisos sonoros» como elección explícita.

### C2-12. Los indicadores de estado deberían incluir siempre una palabra además del patrón

> **Estado:** Aplicada en IT-16: cada paso de «Desde aquí» dice «Estado: …» en palabras (DF-107).

- **Dónde:** `src/web/estilos.css`, `src/web/Plano.tsx`, `src/web/paginas/Punto.tsx`.
- **Problema:** el plano ya usa trazo continuo, discontinuo y cruz; la web usa texto y bordes. En controles comprimidos o impresos todavía puede dependerse visualmente del color o de bordes no etiquetados.
- **Impacto:** dificultar la interpretación a personas con ceguera parcial, daltonismo o impresión monocroma.
- **Corrección:** mantener siempre etiquetas visibles «validado», «sin comprobar», «caducado» y «cerrado»; evitar que el color verde, amarillo o rojo sea la única diferencia.

### C2-13. Falta información de orientación y límites en el plano

> **Estado:** Aplicada en IT-16: bajo el plano, cómo leerlo y la referencia física de cada punto; sin norte ni escala, que el esquema no tiene (DF-108).

- **Dónde:** `src/web/Plano.tsx`.
- **Problema:** el plano indica situación, recorrido y calles, pero no incorpora orientación magnética, norte, escala humana ni instrucciones concretas de qué mirar al llegar al siguiente cruce.
- **Impacto:** una persona con baja visión o desorientación puede entender el SVG sin saber cómo trasladarlo a la calle.
- **Corrección:** añadir una referencia física por punto —por ejemplo «pared, esquina o sentido de tráfico—, mantener la descripción textual y evitar presentar el esquema como un mapa navegable real.

### C2-20. Accesibilidad sensorial para personas sordas o con hipoacusia: avisos hápticos, visuales y canal de texto alternativo

> **Estado:** Aplicada en IT-16: vibración y recuadro «PASO CORTADO» **fijo**, no parpadeante, por la propuesta (§7, «sin destellos»); tarjeta para pedir ayuda por escrito (DF-109, DF-112).

- **Dónde:** `src/web/paginas/AvisoSonoro.tsx`, `src/web/paginas/Punto.tsx`.
- **Problema:** `AvisoSonoro.tsx` está diseñado como baliza sonora de aviso ante un corte de calle («Pulsa para escuchar»). Sin embargo, una persona sorda o con pérdida auditiva severa que abra la página ante una valla cerrada solo encuentra un botón de audio y un párrafo de texto plano; no se activa ninguna respuesta táctil/háptica (`navigator.vibrate`) ni existe un indicador visual prominente de advertencia (como un marco o señal luminosa de alto contraste). Además, en `Punto.tsx`, el único canal de asistencia inmediata ofrecido en caso de duda es una llamada de voz (`tel:`), dejando desasistidas a personas sordas que no pueden comunicarse oralmente por teléfono.
- **Impacto:** las personas sordas o con sordoceguera parcial no reciben el aviso sensorial de corte si no están mirando fijamente la pantalla y quedan excluidas del canal de asistencia en tiempo real.
- **Corrección:**
  1. En `AvisoSonoro.tsx`, invocar la Vibration API (`navigator.vibrate([200, 100, 200])`) al pulsar para escuchar o al detectar el estado cortado, proporcionando confirmación física en el dispositivo móvil.
  2. Añadir un distintivo visual parpadeante o de alto contraste con icono de peligro de obra, respetando estrictamente `prefers-reduced-motion: reduce`.
  3. En `Punto.tsx`, ofrecer junto al teléfono de obra una vía de contacto por texto accesible (canal de mensajería, SMS o indicación expresa de atención presencial del personal en el punto).

### C2-21. Modo «Lectura fácil» integral: simplificación de justificaciones normativas, motivos de corte y advertencias

> **Estado:** Aplicada en parte en IT-16: lectura fácil en «Antes de empezar», en los motivos y en la portada (DF-110). Pictogramas pendientes (S-06) y textos por validar con personas.

- **Dónde:** `src/web/paginas/Punto.tsx`, `src/web/paginas/Obras.tsx`, `src/dominio/rutas.ts`.
- **Problema:** la casilla «Lectura fácil» en `Punto.tsx` únicamente altera la frase del paso del recorrido (`instruccion.lecturaFacil`). Sin embargo, los avisos previos («Antes de empezar»), las excepciones técnicas reglamentarias (citas a la Orden TMA/851/2021, porcentajes de pendiente del 2 % o 6 %, o radios de giro), las causas de exclusión en «Desde aquí» y los avisos de vigencia siguen redactados con jerga técnica o formal. Además, en la portada `Obras.tsx` no existe la opción de lectura fácil.
- **Impacto:** personas con discapacidad intelectual, dificultades de comprensión lectora, deterioro cognitivo leve o personas mayores se encuentran con tecnicismos que anulan la ventaja de tener pasos simplificados.
- **Corrección:**
  1. Extender `lecturaFacil` a las advertencias previas (p. ej., «El suelo tiene baches o escalones» en lugar de descripciones de pendiente o firme irregular) y a los motivos de paso no recomendado («Paso muy estrecho para una silla de ruedas»).
  2. Añadir el modo de lectura fácil en la portada `Obras.tsx` para simplificar la descripción general de la obra y el resumen del estado de los tramos.
  3. Acompañar los conceptos clave con apoyos gráficos o iconos universales normalizados.

### C2-22. Tamaño de objetivos táctiles (Target Size WCAG 2.5.5 / 2.5.8) y espaciado en dispositivos móviles

> **Estado:** Aplicada en IT-16: 44 px mínimos en botones, enlaces-botón, desplegables, casillas y navegación, y 8 px entre controles (DF-111).

- **Dónde:** `src/web/estilos.css`, `src/web/paginas/Sensor.tsx`, `src/web/paginas/Gestion.tsx`, `src/web/Cabecera.tsx`.
- **Problema:** en pantallas estrechas de móvil, varios grupos de botones (como la simulación de eventos en `Sensor.tsx`, los botones de navegación secundaria en `Gestion.tsx` y los filtros de selección) se agrupan con alturas o márgenes reducidos que quedan por debajo del tamaño de objetivo recomendado por WCAG 2.5.8 (mínimo 24×24 px con espaciado) y WCAG 2.5.5 (44×44 px o 48×48 px recomendado en movilidad).
- **Impacto:** personas con temblores motores (párkinson, secuelas de ictus, parálisis cerebral), personas de edad avanzada o trabajadores con guantes de seguridad a pie de obra pulsan con frecuencia el botón adyacente por error.
- **Corrección:**
  1. Definir en `estilos.css` un área mínima de contacto táctil de `min-height: 2.75rem` (44 px) y `min-width: 2.75rem` para cualquier botón, enlace interactivo o casilla de verificación.
  2. Garantizar una separación mínima de al menos `0.5rem` (8 px) entre bordes de controles adyacentes para evitar activaciones accidentales.

### C2-23. Anuncios audibles y accesibles de pérdida y recuperación de conectividad

> **Estado:** Aplicada en IT-16: con datos confirmados, «sin conexión» solo tras dos fallos seguidos; «Conexión restablecida» se anuncia y se ve (DF-103).

- **Dónde:** `src/web/api.ts`, `src/web/paginas/Punto.tsx`, `src/web/paginas/Obras.tsx`.
- **Problema:** el hook `usePublicacion` consulta al servidor cada 3 segundos. Si una petición puntual falla por pérdida temporal de cobertura en la calle, se monta un `<p className="alerta" role="alert">Sin conexión...`. Al recuperarse en el siguiente ciclo, la alerta se desmonta silenciosamente sin que el usuario de lector de pantalla sepa si los datos que escucha vuelven a estar confirmados. Además, si la señal oscila constantemente, la alternancia rápida de alertas interrumpe la lectura fluida del recorrido.
- **Impacto:** genera desconcierto y desconfianza en personas ciegas que caminan por la calle escuchando la síntesis de voz, sin saber si el desvío es seguro en ese instante.
- **Corrección:**
  1. Requerir al menos 2 o 3 peticiones consecutivas fallidas antes de declarar el estado de «sin conexión», filtrando microcortes transitorios.
  2. Al restablecerse la conexión, emitir un anuncio en una región `aria-live="polite"`: «Conexión restablecida. Recorridos confirmados a las [HH:MM]».

### C2-24. Diferenciación visual y tarjetas de acción inmediata: Emergencia (112), Asistencia presencial y Aviso no urgente

> **Estado:** Aplicada en IT-16: tarjetas de emergencia (112), personal de obra y aviso no urgente (DF-112).

- **Dónde:** `src/web/paginas/Punto.tsx`, `src/web/paginas/Obras.tsx`.
- **Problema:** en la zona inferior de la consulta de punto público, el texto agrupa en un mismo párrafo corrido el teléfono de la obra y el de emergencias: *«Si necesitas ayuda, llama al [teléfono] o pregunta al personal de obra. En una emergencia, [112].»*. En momentos de peligro, caída o bloqueo de una persona en la obra, un texto corrido exige lectura atenta y análisis visual para encontrar el número adecuado.
- **Impacto:** riesgo de llamar al teléfono de la obra ante un accidente grave en lugar de a emergencias (112), o de saturar el 112 para consultar una duda sobre el desvío peatonal.
- **Corrección:**
  1. Reestructurar el pie en tarjetas de acción rápida diferenciadas:
     - Botón prioritario rojo de emergencia: «Emergencia médica o peligro inminente: 112».
     - Botón de asistencia directa de obra: «Personal de obra en la calle: [teléfono]».
     - Botón de reporte de incidencia no urgente: «Avisar de un desperfecto o queja».
  2. Asignar iconos claros y contrastados para cada tipo de acción.

### C2-25. Señalética accesible en cartelería física: reserva para etiquetas NaviLens y zona de interacción NFC

> **Estado:** Aplicada en IT-16: cada cartel reserva el recuadro del código NaviLens y marca la zona NFC; no se imprime ningún código NaviLens sin autorización (DF-113).

- **Dónde:** `src/web/paginas/Carteles.tsx`, `src/dominio/paneles.ts`.
- **Problema:** la pantalla de cartelería se titula «Códigos NaviLens, QR y NFC» y permite descargar la ficha CSV con los enlaces de cada cara, pero en la plantilla física del cartel (`PanelDePunto`) únicamente se dibuja un código QR ordinario. Para una persona con discapacidad visual que camina por la calle guiándose con la aplicación NaviLens, un código QR convencional no es detectable a larga distancia ni en ángulo; requiere saber exactamente dónde está ubicado el cartel y enfocarlo a menos de 50 cm.
- **Impacto:** los carteles físicos impresos en A3 no son localizables ni leíbles de forma autónoma por personas ciegas en el entorno urbano real.
- **Corrección:**
  1. Incluir en la maquetación de impresión de `PanelDePunto` el espacio normalizado para el marcador NaviLens correspondiente al código de la cara (o en su defecto un recuadro con dimensiones, contraste y posición estandarizada según normativa de accesibilidad física).
  2. Indicar con el pictograma táctil universal la zona de lectura por proximidad NFC para quienes aproximen el terminal sin enfocar con la cámara.

## Prioridad baja

### C2-14. Revisar tipografía en alto contraste y modo oscuro

> **Estado:** Aplicada en parte en IT-17: prueba automática del contraste de 18 pares de colores en los dos temas (`pruebas/contraste.test.ts`), enlaces visitados y foco sobre el amarillo de obra (DF-115). Falta la revisión con teclado y lector de pantalla reales.

- El modo manual negro/amarillo tiene buen contraste conceptual, pero hay que comprobar sombras, enlaces visitados, bordes, iconos SVG, estados de foco y textos pequeños sobre amarillo de obra.
- Ejecutar una revisión visual con `contraste=true`, navegación con teclado y un lector de pantalla.

### C2-15. Añadir estado de carga accesible en operaciones

> **Estado:** Aplicada en IT-17 en gestión: una operación a la vez y «Aplicando…» anunciado (DF-116). El formulario de aviso ya desactivaba «Enviar» mientras envía.

- Algunas acciones muestran un `role=status`, pero no bloquean dos veces ni anuncian que una petición está en curso.
- Los botones críticos pueden aceptar varios pulsos antes de recibir la respuesta.
- Añadir estados «Enviando…», «Guardando…» o «Aplicando…», deshabilitar temporalmente y permitir reintento sin ambigüedad.

### C2-16. Reforzar estados de error de campos

> **Estado:** Aplicada en IT-17: «Validar» y el acceso con PIN muestran un resumen de errores con enlaces, `aria-invalid` y `aria-describedby` (DF-117).

- Las validaciones nativas muestran mensajes del navegador, pero no todos los campos tienen asociación semántica clara ni un resumen de errores al principio del formulario.
- Añadir `aria-invalid`, `aria-describedby`, enlace al primer campo erróneo y resumen con los campos pendientes.

### C2-17. La suite automática necesita estabilización antes de declararse verde

> **Estado:** Aplicada en IT-17: la preparación de cada prueba de pantalla reintenta hasta tres veces (DF-118); suite en verde en tres ejecuciones completas seguidas en IT-15, IT-16 e IT-17.

- **Dónde:** `pruebas/web.test.tsx`, hooks `beforeEach`, montaje real con servidor HTTP.
- **Problema:** una ejecución completa obtuvo `fetch failed` en `A-46: sin red` dentro de `beforeEach`, mientras la ejecución aislada pasó.
- **Impacto:** el estado documentado puede quedar engañoso si el fallo es realmente temporal o si el servidor se cierra demasiado pronto.
- **Corrección:** aislar mejor puertos y hooks, esperar a que el servidor esté preparado, comprobar que no se reutiliza un `fetchReal` cerrado y ejecutar la suite varias veces antes de actualizar el contador verde.

### C2-18. La documentación de estado puede diferir de una ejecución

> **Estado:** Aplicada desde IT-15 (DF-99): el contador solo se actualiza tras tres ejecuciones completas seguidas.

- **Dónde:** `docs/estado.md`.
- **Problema:** afirma «190 pruebas en verde», pero la revisión encontró una ejecución completa con 189 aprobadas y 1 fallida. La prueba aislada pasó después.
- **Impacto:** no se puede considerar estable el estado de verde hasta repetir toda la suite sin fallos.
- **Corrección:** actualizar el estado solo después de varias ejecuciones completas seguidas y anotar la repetición aislada de la prueba problemática.

### C2-26. Contraste cromático y legibilidad de rótulos en el plano esquemático SVG

> **Estado:** Aplicada en IT-17: sin opacidad, 15 px, negrita y contorno del color de fondo (DF-119).

- **Dónde:** `src/web/Plano.tsx`, `src/web/estilos.css`.
- **Problema:** en `src/web/estilos.css`, el rótulo `.plano-calle-nombre` tiene `opacity: 0.75` y un tamaño de fuente de 13 px. Sobre el fondo grisáceo de la calzada (`--fondo`), la opacidad reduce el contraste por debajo de la relación 4.5:1 exigida por WCAG 2.1 AA para texto de cuerpo normal. En pantallas móviles bajo luz solar directa o en exteriores, el nombre de las calles del plano apenas resulta legible para personas con agudeza visual reducida.
- **Impacto:** personas con baja visión, cataratas o fatiga visual pierden las referencias espaciales del dibujo esquemático.
- **Corrección:** eliminar la opacidad reducida (`opacity: 1`), elevar el tamaño de fuente a al menos 14–15 px y añadir un contorno de contraste mediante `paint-order: stroke fill` con borde claro u oscuro según el tema.

### C2-27. Navegabilidad por teclado e interactividad bidireccional en los nodos del plano esquemático

> **Estado:** Aplicada en IT-17: en la página de un punto, los puntos del plano son botones «Ir a …» con teclado y zona de 44 px; el plano pasa a `role="group"` para que se anuncien (DF-120).

- **Dónde:** `src/web/Plano.tsx`, `src/web/paginas/Punto.tsx`.
- **Problema:** el plano es actualmente un SVG estático con una descripción textual general (`aria-label`). Los círculos de los nodos (`plano-nodo`) no tienen `tabIndex={0}`, ni roles accesibles, ni responden a pulsación de ratón o teclado para seleccionar el destino del viaje. Un usuario con ratón o pantalla táctil que intente pulsar directamente en el mapa sobre un punto no obtiene respuesta, obligándole a usar el selector `<select>` inferior.
- **Impacto:** falta de equivalencia funcional y frustración para usuarios acostumbrados a interactuar directamente con elementos cartográficos o esquemas gráficos.
- **Corrección:** convertir los nodos del SVG en elementos enfocables (`tabIndex={0}`, `role="button"` o enlaces semánticos con etiqueta `aria-label="Ir a [Nombre del nodo]"`) que sincronicen el estado del destino con el resto de la página al ser activados con clic o tecla Intro.

### C2-28. Modo de visualización guiado «Paso a paso» para reducir la sobrecarga cognitiva

> **Estado:** Aplicada en IT-16 (subida de prioridad, propuesta §7): preferencia «Paso a paso» con «Paso anterior» y «Paso siguiente» (DF-114).

- **Dónde:** `src/web/paginas/Punto.tsx`, `src/dominio/rutas.ts`.
- **Problema:** cuando se calcula una ruta de 3 o más pasos, la interfaz muestra la lista completa simultáneamente (`<ol className="pasos">`). Para personas con deterioro cognitivo, dificultades de procesamiento visual, trastorno del espectro autista o personas desorientadas en la calle, enfrentarse a una secuencia de pasos larga genera estrés y desorientación.
- **Impacto:** riesgo de confusión o abandono del recorrido durante el trayecto al no recordar en qué punto de la secuencia se encuentran.
- **Corrección:** incorporar una modalidad opcional de guiado «Paso a paso» (activable mediante un botón o dentro de preferencias de accesibilidad) que muestre únicamente el paso actual en tamaño grande, con botones accesibles «Paso anterior» y «Siguiente paso», reduciendo al mínimo los elementos distractores en pantalla.

## Resumen recomendado

Ordenar las mejoras por impacto y colectivo beneficiado:

1. **Navegación y foco accesible (C2-01, C2-19):** incorporar enlace para saltar al contenido principal y gestionar el foco y atributos `aria-expanded`/`aria-controls` en acordeones y subformularios.
2. **Homogeneización sensorial y visual (C2-02, C2-11, C2-20):** control unificado de alto contraste en cabecera, modo de reducción de estímulos sensoriales y retroalimentación háptica/visual para personas sordas en cierres de vía.
3. **Control y claridad en modos especiales (C2-03, C2-04, C2-07, C2-28):** ocultar filtros irrelevantes en modo Aviso, controles completos de reproducción de voz y opción de navegación «Paso a paso» para personas con dificultades cognitivas.
4. **Claridad en situaciones de urgencia y contacto (C2-09, C2-10, C2-24):** separar campos de contacto, tarjeta diferenciada para el 112 y personal de obra, y evitar saturación en regiones live durante microcortes de red (C2-08, C2-23).
5. **Lenguaje inclusivo y lectura fácil (C2-06, C2-21):** ampliar la lectura fácil a justificaciones normativas y avisos de portada, y revisar la locución en valenciano antes de activar el selector bilingüe.
6. **Ergonomía táctil y señalética física (C2-05, C2-22, C2-25):** asegurar áreas mínimas de contacto táctil de 44×44 px en móviles e incorporar reserva gráfica para etiquetas NaviLens y NFC en carteles impresos.
7. **Perfeccionamiento del plano esquemático (C2-12, C2-13, C2-26, C2-27):** mejorar el contraste tipográfico sobre pavimento, enriquecer la orientación y permitir la interacción táctil y por teclado en los nodos.
8. **Calidad y estabilidad técnica (C2-14, C2-15, C2-16, C2-17, C2-18):** estabilizar la prueba A-46 en la suite automática antes de actualizar el contador verde en la documentación.
