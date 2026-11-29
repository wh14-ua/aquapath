# Decisiones de la fusión

Registro de todas las decisiones tomadas al fusionar AquaPath y AquaPathAlex en AquaPathFinal. Identificador `DF-NN` para no confundirlas con las `DEC-NN` heredadas de AquaPath (en [heredado/aquapath/decisiones.md](heredado/aquapath/decisiones.md)), que siguen vigentes salvo que una DF diga lo contrario.

Cada fila indica cuándo se tomó (iteración), qué se decidió, por qué y qué alternativa se descartó. Las decisiones que surgen durante la implementación se añaden al final de la tabla de su iteración.

## Generales (antes de empezar)

| Id | Decisión | Motivo | Alternativa descartada |
|---|---|---|---|
| DF-01 | La base es **AquaPath**: su arquitectura, dominio, servidor, pantallas, pruebas y estética. De AquaPathAlex se incorporan capacidades, reescritas sobre ese dominio | Dominio puro y probado (111 pruebas), reglas normativas con nombre, máquina de estados estricta. El código de AquaPathAlex es compacto pero monolítico y el servidor acepta el modelo completo del cliente | Partir de AquaPathAlex: obligaría a reescribir reglas, estados y rutas y se perderían las pruebas |
| DF-02 | No se modifica ningún archivo de `AquaPath/` ni de `AquaPathAlex/`. Se copian archivos a `AquaPathFinal/` y se cambian allí | Petición expresa | - |
| DF-03 | Se conservan los identificadores de AquaPath: nodos `N-…`, tramos `T-01`…`T-06`, caras `C-0001`…`C-0010` y reglas `R-NN` | Las pruebas, la documentación heredada y los carteles los usan | Los identificadores de AquaPathAlex (`entrada-ida`, `portal`…) |
| DF-04 | Se conservan el PIN de gestión (`AQUAPATH_PIN`), el puerto 3000 y HTTPS opcional en 3443 de AquaPath | Ya probado y con límite de intentos | La clave de equipo de AquaPathAlex (`AQUAPATH_STAFF_KEY`) |
| DF-05 | La documentación de los dos proyectos se copia sin cambios a `docs/heredado/aquapath/` y `docs/heredado/alex/` como referencia histórica. Los documentos vigentes son los de `docs/` | Trazabilidad sin reescribirla. Algunos enlaces de lo heredado apuntan a carpetas de la raíz que no están en este proyecto | Reescribir toda la documentación heredada |
| DF-06 | Pruebas con `node --test`, `expect` y jsdom, como AquaPath. Los guiones de Playwright de AquaPathAlex no se portan | `npm test` debe bastar, sin instalar navegadores | Añadir Playwright como dependencia |
| DF-07 | Se copia `node_modules` de AquaPath en lugar de ejecutar `npm install` | AquaPath documenta que `npm install` se colgó; no se añaden dependencias nuevas | Instalar desde cero |
| DF-08 | Código en el estilo de AquaPath: TypeScript estricto, nombres en castellano, sin punto y coma, funciones puras en el dominio | Coherencia | El estilo compacto de AquaPathAlex |
| DF-09 | No se portan los modos «Aviso / Guía / Rutas» de AquaPathAlex | AquaPath ya muestra siempre recorrido y «Desde aquí», y su aviso urgente por punto cubre el modo Aviso. Un tercer mecanismo confundiría | Portar los tres modos |
| DF-10 | No se porta la vigencia de 8 horas en horario nocturno de AquaPathAlex | AquaPath fija 28 h y la fecha de revisión es la de la medición (DEC-10). Cambiarla exige acuerdo con la entidad | Vigencia variable |

## IT-02 · Núcleo y persistencia

| Id | Decisión | Motivo | Alternativa descartada |
|---|---|---|---|
| DF-11 | Las operaciones del servidor se sacan de `servidor/app.ts` a un **núcleo** (`src/nucleo/`) sin dependencias de Node. El servidor queda como capa HTTP | Permite usar las mismas operaciones en el modo autónomo del navegador (IT-09) y probarlas sin HTTP | Duplicar la lógica en el navegador |
| DF-12 | Persistencia en **archivo JSON con escritura atómica** (temporal + `rename`), como AquaPathAlex. Ruta en `AQUAPATH_ESTADO`, por defecto `datos/estado.json`. Sin variable y en pruebas, en memoria | Reiniciar el servidor no debe reabrir ni olvidar nada. Sin base de datos externa | Supabase ahora (DEC-01 lo aplaza al piloto) |
| DF-13 | Si el archivo de estado está corrupto o no es válido, el servidor **no arranca** y lo dice | Arrancar con la semilla reabriría pasos cerrados | Arrancar con la semilla |
| DF-49 | La escritura del estado es **síncrona** | Los cambios se guardan en el mismo orden en que ocurren y no hay escrituras cruzadas; el estado ocupa pocos KB | Escritura asíncrona con cola, como AquaPathAlex |
| DF-50 | `AQUAPATH_ESTADO=memoria` mantiene el comportamiento original (sin disco) | Útil para ensayar la demo sin dejar rastro | - |
| DF-14 | Al cargar un estado guardado, los sensores armados pasan a «sin conexión» y sus tramos a «sin comprobar» hasta que llegue señal | Durante la parada nadie vigilaba (igual que AquaPathAlex con su sensor) | Mantenerlos armados |

## IT-03 · Datos del paso (S-07)

| Id | Decisión | Motivo | Alternativa descartada |
|---|---|---|---|
| DF-15 | Se añaden **pendiente transversal** (R-04, más del 2 % se justifica) y **firme** (R-07, `estable`, `irregular` o `deslizante`; solo `estable` permite validar) | Son los datos de AquaPathAlex que la especificación S-07 de AquaPath pedía, con su numeración | Numeración nueva |
| DF-16 | El resalte (R-06) no se implementa | Ninguno de los dos proyectos lo medía y no hay valores de campo | - |
| DF-17 | Preferencias nuevas como **listas cerradas**, igual que las de AquaPath: altura mínima (no lo necesito, 210, 220 cm) y pendiente transversal máxima (no lo necesito, 2 %) | Más fácil que un número libre y coherente con la pantalla existente | Campos numéricos libres de AquaPathAlex |
| DF-18 | `alturaLibreCm`, `pendienteTransversalPct` y `firme` se publican solo si el tramo está validado o caducado | Regla heredada: el público nunca recibe medidas sin validar | - |

## IT-04 · Plano

| Id | Decisión | Motivo | Alternativa descartada |
|---|---|---|---|
| DF-19 | Plano **esquemático propio sin escala** en SVG, con la posición de cada nodo en el componente | Como AquaPathAlex: el plano recibido no tiene escala y no hay permiso para reproducirlo | Mapa geográfico con Leaflet (sin coordenadas medidas) |
| DF-48 | Si la red publicada no coincide con la del esquema (nodos o tramos sin posición), el plano no se dibuja | Un plano que no corresponde a la obra confunde más que ninguno | Dibujar solo lo conocido |
| DF-20 | El plano es complementario: lleva `role="img"` con descripción y la información completa sigue en texto. El estado se distingue por trazo (continuo, discontinuo, cruz), no solo por color | Accesibilidad: la ruta en texto es la principal | - |

## IT-05 · Paneles NaviLens, QR y NFC

| Id | Decisión | Motivo | Alternativa descartada |
|---|---|---|---|
| DF-21 | Cada cara `C-NNNN` tiene **un enlace fijo** `<base>/c/C-NNNN` que sirve igual para QR, NFC y NaviLens | Una sola URL por panel y sentido, como recomiendan los dos proyectos | El parámetro `?panel=` de AquaPathAlex |
| DF-22 | La **locución en castellano y valenciano** se genera en el dominio a partir del nodo y del destino de la cara, y no describe el estado del paso | Lo impreso o grabado no puede afirmar que un paso esté libre (regla 5 de las especificaciones) | Locución con el estado |
| DF-23 | El valenciano es un **borrador** que debe revisar una persona hablante | Ninguno de los dos equipos lo ha validado | - |
| DF-24 | No se reutilizan los códigos NaviLens emitidos por AquaPathAlex | Apuntan a la web privada de ese proyecto | - |
| DF-25 | La ficha CSV lleva BOM UTF-8 y comillas en todos los campos | Se abre bien en hojas de cálculo en castellano | - |

## IT-06 · Avisos con foto y guardia

| Id | Decisión | Motivo | Alternativa descartada |
|---|---|---|---|
| DF-26 | **Foto opcional** en los avisos: PNG, JPEG o WebP de 200 KB como máximo, comprobada por su cabecera binaria en el servidor | Lo pedía la propuesta («texto o foto»). La validación estricta es de AquaPathAlex | No admitir fotos (recomendación de DEC-07) |
| DF-27 | La foto solo la ve el personal y **se borra al marcar el aviso como revisado**. El formulario pide no fotografiar personas ni matrículas | Minimiza datos personales mientras no haya revisión jurídica | Conservarla |
| DF-28 | El límite de cuerpo sube a 300 000 caracteres solo en `POST /api/reportes`; el resto sigue en 20 000 | La foto en base64 ocupa unos 270 000 | Subir el límite general |
| DF-51 | Se conservan como mucho **30 fotos** a la vez; al llegar otra, se borran las de los avisos más antiguos | El estado se guarda en un archivo JSON y cada foto ocupa hasta 270 KB | Rechazar el aviso o la foto |
| DF-29 | **Guardia fuera de horario**: un interruptor en gestión. Con él activo, los avisos nuevos tienen 60 minutos de plazo en lugar de 30, y el público ve el horario de guardia | Plazos de AquaPathAlex y de la propuesta, por confirmar con la entidad | Horario automático por reloj |

## IT-07 · Sensor físico de anchura

| Id | Decisión | Motivo | Alternativa descartada |
|---|---|---|---|
| DF-30 | Los sensores físicos se declaran en `AQUAPATH_SENSORES` (JSON `{ id: { clave, tramo } }`) y envían `POST /api/sensores/:id/lectura` con la cabecera `x-sensor-clave` | Clave propia por aparato y comparación en tiempo constante, como AquaPathAlex | Usar el PIN de gestión en el aparato |
| DF-31 | Cada lectura válida o nula cuenta como **latido** del sensor del tramo. La pérdida de señal la detecta la vigilancia existente (tres latidos perdidos) | Reutiliza el mecanismo probado de AquaPath | El temporizador propio de AquaPathAlex |
| DF-32 | El **armado** desde gestión exige tramo validado y tres lecturas recientes que no difieran más de 5 cm; la referencia es su mediana | Calibración de AquaPathAlex | Referencia escrita a mano |
| DF-33 | La detección usa `evaluarAnchura` del dominio de AquaPath: 10 cm durante 10 s, tanto de estrechamiento como de lectura no fiable | Ya estaba probada | `widthTrigger` de AquaPathAlex |
| DF-34 | La anchura publicada sigue siendo la medida por una persona; el sensor solo retira | Principio P4 de los dos proyectos | - |
| DF-52 | Tras disparar, el sensor físico queda **en mantenimiento** | No repite avisos cada segundo y, como en AquaPathAlex, hay que inspeccionar y volver a calibrar antes de validar | Dejarlo armado y deduplicar avisos |
| DF-53 | Un tramo tiene como mucho un sensor: el físico y el del móvil comparten `estado.sensores[tramo]` | Modelo heredado de AquaPath; un segundo sensor en el mismo tramo exigiría cambiarlo | Lista de sensores por tramo |
| DF-35 | El firmware se copia y se adapta a la nueva ruta, cabecera y puerto | El aparato debe hablar con este servidor | - |

## IT-08 · Cambio de fase

| Id | Decisión | Motivo | Alternativa descartada |
|---|---|---|---|
| DF-36 | Versión reducida de S-08: «Empezar cambio de fase» marca todos los tramos no cerrados como sin comprobar (motivo `cambio_fase`), pone los sensores en mantenimiento y publica «Obra cambiando» | Es lo que hacía el botón de AquaPathAlex con las garantías de AquaPath | Fases con borrador y versiones (S-08 completa, para el piloto) |
| DF-37 | Mientras dura, el público solo recibe `solo_aviso` y el teléfono. «Terminar cambio de fase» solo quita el aviso general: cada tramo sigue necesitando medir y validar | Ninguna acción automática valida | Revalidar al terminar |

## IT-09 · Modo autónomo

| Id | Decisión | Motivo | Alternativa descartada |
|---|---|---|---|
| DF-38 | El modo autónomo se elige **al construir** (`npm run build:autonomo`), nunca al detectar que falta el servidor | Si la web conectada perdiera el servidor y pasara a datos locales, enseñaría información falsa como vigente | Detección automática como AquaPathAlex |
| DF-39 | En modo autónomo el núcleo corre en el navegador y guarda en `localStorage`; el PIN es `000000` y se muestra en la pantalla de acceso | Es una demo en un solo navegador, sin nada que proteger | Sin PIN |
| DF-40 | En modo autónomo las direcciones usan `#/c/C-0001`, porque `file://` no admite rutas | Abrir con doble clic | - |
| DF-41 | La salida es un único `AquaPath.html` con JS, CSS y fuentes dentro | Igual que AquaPathAlex: se entrega en el ZIP | Carpeta `dist` |
| DF-42 | Todas las páginas del modo autónomo llevan un rótulo «Modo local: los cambios solo se ven en este navegador» | Que nadie lo confunda con datos compartidos | - |
| DF-54 | El JS va en un `<script>` **clásico**, comprobado con `vm.Script` al construir | Funciona desde `file://` en cualquier navegador, como en AquaPathAlex | Script de módulo en línea |
| DF-55 | Copias del estado con JSON, no con `structuredClone` | El estado es JSON puro y así funciona en más entornos (jsdom no tiene `structuredClone`) | `structuredClone` |
| DF-56 | En modo autónomo la obra se reconstruye desde `localStorage` en cada petición | Varias pestañas del mismo navegador (gestión, sensor, punto) comparten estado sin pisarse | Una instancia por pestaña |

## IT-10 · Despliegue y entrega

| Id | Decisión | Motivo | Alternativa descartada |
|---|---|---|---|
| DF-43 | `Dockerfile` con dos etapas y `tsx` para ejecutar el servidor TypeScript, con el estado en un volumen `/data` | Despliegue de AquaPathAlex con el servidor de AquaPath | Compilar el servidor a JS |
| DF-44 | El workflow de GitHub Pages publica el **modo autónomo** | Pages no ejecuta Node; el modo conectado mostraría «sin conexión» | Publicar el modo conectado |
| DF-45 | La migración Supabase se adapta al modelo fusionado y se marca **sin probar** | Referencia para el piloto (DEC-01) | Copiar la de AquaPathAlex tal cual, que describe otro modelo |
| DF-46 | Del kit se copia el audio `aviso-cierre.wav` (dice el mismo `MENSAJE_CORTADO`). Los QR se generan con `npm run kit -- <dirección>` | Los QR y paneles de AquaPathAlex usan otras direcciones e identificadores | Copiar todo el kit |
| DF-47 | No se copian el pitch ni sus capturas | Muestran la interfaz anterior | - |

## IT-11 · Interfaz a ancho completo y sin PIN

Decisiones tomadas tras la revisión del resultado de IT-10, a petición del usuario.

| Id | Decisión | Motivo | Alternativa descartada |
|---|---|---|---|
| DF-57 | **Gestión sin PIN por defecto.** `AQUAPATH_PIN` sigue existiendo y, si se define, vuelve a exigirlo | Petición expresa. Sin PIN, cualquiera en la red puede cambiar la obra: para una red no confiable o un piloto, definir `AQUAPATH_PIN` (se dice en la terminal y en el despliegue) | Borrar el PIN del código: dejaría sin protección cualquier despliegue en red |
| DF-58 | La web pregunta al servidor con `GET /api/acceso` si hace falta PIN, sin contar como intento fallido | Entrar directamente sin probar un PIN vacío, que llenaría el límite de 20 intentos por minuto | Probar con un PIN vacío |
| DF-59 | El modo autónomo no pide PIN | Coherencia con DF-57; no hay nada que proteger | Mantener `000000` |
| DF-60 | Navegación **Peatón / Equipo de obra / Paneles** en la cabecera azul con ola, como enlaces con `aria-current` | Formato de AquaPathAlex y la cabecera de AquaPath, que se pidió conservar. Son direcciones, no botones de estado: se pueden abrir en otra pestaña y compartir | Botones con `aria-pressed` como AquaPathAlex |
| DF-61 | **Portada** degradada de AquaPathAlex, pero en el azul de marca de AquaPath; tarjetas con esquinas de 20 px | Aspecto pedido, sin perder el contraste medido ni el alto contraste | Copiar los colores verde azulado de AquaPathAlex |
| DF-62 | Contenido a **todo el ancho** del navegador con márgenes laterales, en dos columnas desde 60 rem | Petición expresa. Las dos columnas evitan líneas de texto demasiado largas en pantallas anchas | Ancho máximo de 1 248 px como AquaPathAlex |

## IT-12 · Correcciones de prioridad alta

A partir de [correcciones](correcciones.md).

| Id | Decisión | Motivo | Alternativa descartada |
|---|---|---|---|
| DF-63 | Sustituye en parte a DF-57: **sin `AQUAPATH_PIN`, la gestión solo se abre desde el propio ordenador** (loopback). Desde otro aparato se rechaza con un mensaje que explica cómo activarla. `AQUAPATH_GESTION_ABIERTA=1` la abre a la red a sabiendas | C-03: sin PIN, cualquiera en la misma Wi-Fi podía cerrar o reabrir pasos. Se conserva lo pedido en IT-11 (no escribir PIN en el ordenador de la demo) | Volver a exigir PIN siempre; dejarla abierta a la red |
| DF-64 | Sustituye a DF-53: **varios sensores por tramo**. `estado.sensores` se indexa por identificador de sensor con su `tramo`; el de valla usa como identificador el del tramo, así los estados guardados siguen valiendo | C-17 y §1 de la propuesta: valla y anchura conviven en pasarelas | Un sensor por tramo y tipo como clave compuesta |
| DF-65 | Validar o «sigue igual» exige que **todos** los sensores del tramo estén armados y con señal | Ningún riesgo vigilado puede quedar sin vigilancia al dar el paso por revisado | Solo el primero |
| DF-66 | El modo autónomo trae un sensor de anchura **simulado** (`anchura-sim`, T-04) con dos acciones que inyectan una serie de lecturas: «paso libre y armar» y «estrechamiento sostenido». Solo existen en modo autónomo | C-16: en el HTML no hay aparato que envíe lecturas cada segundo ni memoria entre peticiones | Simular con temporizadores en la página |
| DF-67 | Supabase: el público lee sentidos, excepciones y avisos solo a través de vistas (`sentidos_publicos`, `tramos_publicos.excepciones`, `avisos_publicos`) con el estado efectivo calculado una vez (incluye C-05) | C-01: con RLS y sin política, `sentidos` era ilegible; las vistas no exponen datos personales ni medidas sin validar | Políticas sobre las tablas |
| DF-68 | Firmware: identificadores en minúsculas, cifras y guiones, como el servidor. El cifrado TLS en el ESP32 **no** se implementa: sin placa no se puede probar; se documenta que HTTP solo vale en una red aislada y que la clave se revoca cambiándola en `AQUAPATH_SENSORES` | C-02 | Escribir código TLS sin probarlo |
| DF-69 | `node_modules` no se reparte: cada sistema ejecuta `npm ci`. DF-07 solo valía para preparar el proyecto en este equipo | C-15: el binario de esbuild es de Linux | Añadir binarios de todas las plataformas |

## IT-13 · Correcciones de prioridad media

| Id | Decisión | Motivo | Alternativa descartada |
|---|---|---|---|
| DF-70 | `esEstadoValido` comprueba cada entidad: dos sentidos por tramo entre sus nodos, con las tres instrucciones; fechas ISO o nulas; cierre; campos de obra e incidencias | C-04: un estado a medias cargaba y fallaba después en pantalla | Biblioteca de esquemas (añadiría una dependencia) |
| DF-71 | Identificadores de aviso en formato **UUID v4** generado con `getRandomValues` | C-25: la columna de Supabase es `uuid`; `randomUUID` no existe en todos los contextos del navegador | Cambiar la columna a `text` |
| DF-72 | Preferencia **«Solo firme estable»** (`soloFirmeEstable`); sin dato, excluye | C-07 y §2 de la propuesta. R-07 ya bloquea validar un firme no estable, pero un estado antiguo puede no tener el dato | - |
| DF-73 | El sitio para dar la vuelta de cada **punto** se puede cambiar en gestión, con registro; las rutas lo usan al momento. El dato del tramo sigue siendo informativo. Retira el límite F-29 | C-20 | Deducirlo de los tramos |
| DF-74 | Sustituye a DF-09: vuelven los **modos Aviso, Guía y Rutas** (§4 de la propuesta). Aviso: solo «hay una obra» y teléfono. Guía: instrucciones por punto y sentido y hasta dónde llegar, sin rutas según preferencias. Rutas: todo. La semilla empieza en Rutas | C-23: coherencia con la propuesta | Cambiar la propuesta |
| DF-75 | Sustituye a DEC-11: **aviso sonoro por extremo** en `/aviso/:tramo/:nodo`. Dice «Paso cortado por obras. Dé la vuelta» y, solo si desde ese extremo hay un recorrido validado **sin excepciones** hasta el otro, su primera instrucción. `/aviso/:tramo` sigue sin indicar nada | C-08 y §3 de la propuesta: «solo indica por dónde cruzar si esa alternativa está comprobada» | Indicar también recorridos con excepciones |
| DF-76 | La voz añade «Atención: aviso de peligro sin revisar en este paso» tras cada paso afectado | C-18 | - |
| DF-77 | La foto se reduce en el navegador (lado mayor de 1 280 px, JPEG de calidad 0,8 a 0,4) hasta caber en 200 KB; el límite del servidor no cambia | C-19: las fotos de un móvil pesan varios MB | Subir el límite del servidor |
| DF-78 | Un tramo pendiente sin medición no ofrece «Validar»: la acción principal es «Ha cambiado: medir» | C-21 | Mostrar «Validar» desactivado |
| DF-79 | «Cerrar paso» y «Marcar sin comprobar» piden confirmación | C-22 | Deshacer |
| DF-80 | `AQUAPATH_PROXIES` (lista de IP de confianza): si la petición llega de una de ellas, la IP del cliente es la última de `X-Forwarded-For` que no sea un proxy | C-09: tras un proxy todos compartían límite | Confiar siempre en `X-Forwarded-For` (falsificable) |
| DF-81 | A los **30 días** de resolverse un aviso se borran su texto, contacto y foto (quedan categoría, lugar y fechas). Plazo provisional hasta la revisión jurídica | C-10 y §11 de la propuesta | Conservarlos |
| DF-82 | C-06 y C-24 se aplazan (ver IT-13) | Exceden el prototipo y C-24 no lo exige la propuesta | - |

## IT-14 · Correcciones de prioridad baja

| Id | Decisión | Motivo | Alternativa descartada |
|---|---|---|---|
| DF-83 | Los teléfonos en pantalla son enlaces `tel:` (solo con las cifras); los carteles impresos los dejan como texto | C-26: marcar con un toque | - |
| DF-84 | `document.title` = «página · AquaPath», también en modo autónomo | C-27, WCAG 2.4.2 | - |
| DF-85 | El alto contraste guardado se aplica desde `App`, en cualquier página | C-32 | Repetir el efecto en cada página |
| DF-86 | En «Pedir ayuda» el contacto sigue siendo **opcional** pero se recomienda y se avisa de que sin él solo se puede ir al punto | C-28. Exigirlo impediría pedir ayuda a quien no quiere dar datos | Hacerlo obligatorio |
| DF-87 | `public/audio/aviso-cierre.wav` se reproduce cuando el mensaje es exactamente el grabado; si indica un recorrido, o el audio falla, se usa la voz del navegador. En modo autónomo no se incluye (más de 270 KB en base64) | C-29 | Incluirlo en el HTML |
| DF-88 | `public/favicon.svg` propio (sin el logotipo de la entidad); el servidor responde 404 a un archivo con extensión que no existe, y la página solo a las rutas de la aplicación | C-30 | - |
| DF-89 | `reiniciar()` vacía las lecturas de los sensores de anchura | C-34 | - |
| DF-90 | La copia de la propuesta en `docs/` se corrige (revisión 2.3.1: calendario con mes y año, plano esquemático, lo pendiente de terceros rotulado). El original de `reto1/` no se toca | C-12, C-13, C-33 | Corregir el original |
| DF-91 | `datos/estado.json` **no se borra**: es el estado de las pruebas del usuario. «Reiniciar demo» lo devuelve a la semilla y lo guarda; el ZIP no lo incluye | C-35. Borrar datos del usuario sin preguntar | Borrarlo |
| DF-92 | Gestión lleva además el distintivo «Entorno de simulación · Datos de prueba» | C-11 | - |

## IT-15 · Accesibilidad: prioridad alta de correcciones2

| Id | Decisión | Motivo | Alternativa descartada |
|---|---|---|---|
| DF-93 | El enlace para saltar al contenido mueve el foco con JavaScript y no cambia la dirección | En modo autónomo la almohadilla es la ruta (DF-40): `#contenido` llevaría a «Página no encontrada» | `href="#contenido"` sin más |
| DF-94 | **Contraste alto** pasa a la cabecera (todas las páginas) y se guarda aparte, en `aquapath.contraste`; sale de «Lo que necesito». Sin elección guardada, sigue `prefers-contrast: more`. Se lee aún la preferencia antigua | C2-02: un solo control, siempre a mano | Dos controles sincronizados |
| DF-95 | Con `forced-colors: active` (contraste del sistema), bordes, estados y trazos del plano usan los colores del sistema y no desaparecen | C2-02 | - |
| DF-96 | En modo Aviso y en cambio de fase, «Lo que necesito» solo dice que no hay recorrido comprobado y ofrece lectura fácil | C2-03 y §4 de la propuesta | Desactivar los controles |
| DF-97 | La voz tiene «Escuchar», «Detener» y «Repetir», y su texto está visible bajo «Texto de lo que se escucha». Sin voz en el navegador, un mensaje junto al botón | C2-04 y §7 («sin audio continuo») | `alert()` |
| DF-98 | Los botones que despliegan un formulario llevan `aria-expanded` y `aria-controls`; al abrirse, el foco va al título del formulario; al cancelar, vuelve al botón | C2-19 | Foco al primer campo (en «Validar» puede haber antes avisos que leer) |
| DF-99 | Una iteración solo se da por verde con **tres ejecuciones completas seguidas** de `npm test` | C2-17 y C2-18 | Una ejecución |

## IT-16 · Accesibilidad: prioridad media de correcciones2

| Id | Decisión | Motivo | Alternativa descartada |
|---|---|---|---|
| DF-100 | Reflujo: `overflow-wrap: anywhere` en textos largos (direcciones, nombres) y rejillas con `min(…, 100%)`. Las medidas en cm de la impresión se mantienen: son las del cartel A3 | C2-05 | Unidades relativas también al imprimir |
| DF-101 | C2-06 se aplaza, como C-24 (DF-82) | La propuesta pide paneles bilingües; la web necesita una persona hablante | - |
| DF-102 | «Qué escuchar» con tres niveles; por defecto, el recorrido completo, como antes | C2-07 | Cambiar el comportamiento por defecto |
| DF-103 | Las regiones `aria-live` dejan de envolver pantallas enteras: una región por página anuncia un **resumen** (recorrido, número de avisos) solo cuando cambia. Con datos confirmados, se declara «sin conexión» tras **dos fallos seguidos**, reintentando al segundo; sin datos confirmados, al primero. Al volver la red se anuncia «Conexión restablecida» | C2-08 y C2-23 | Esperar tres fallos (retrasa demasiado el aviso) |
| DF-104 | Teléfono y correo en dos campos; se envían juntos en `contacto`, sin cambiar la API | C2-09 | Cambiar la API |
| DF-105 | El formulario muestra siempre: no es urgente, plazo de revisión (30 o 60 min, por confirmar), 112 y teléfono de la obra | C2-10 | - |
| DF-106 | El pitido de gestión sigue apagado por defecto y se rotula «Avisos con sonido» / «Avisos solo visuales» | C2-11 | - |
| DF-107 | Cada opción de «Desde aquí» lleva «Estado: …» en palabras | C2-12 | - |
| DF-108 | Bajo el plano, lista de puntos con su referencia física y una nota de orientación (Óscar Esplá a la izquierda, Portugal a la derecha). Sin norte ni escala: el esquema no los tiene | C2-13 | Dibujar un norte inventado |
| DF-109 | El aviso sonoro vibra (`navigator.vibrate`) al cargar cortado y al pulsar, y muestra un recuadro de advertencia **fijo**, sin parpadeo | C2-20 y §7 de la propuesta («sin destellos») | Indicador parpadeante |
| DF-110 | Lectura fácil con frases propias para cada regla (R-01 a R-05) y cada motivo de exclusión; casilla de lectura fácil también en la portada | C2-21 | Simplificar con reglas automáticas |
| DF-111 | Mínimo de 44 × 44 px en botones, enlaces-botón, casillas y navegación, y 8 px entre controles | C2-22, WCAG 2.5.5 y 2.5.8 | - |
| DF-112 | Tres tarjetas de contacto: «Emergencia o peligro inminente: 112», «Personal de obra» y «Aviso no urgente» (lleva al formulario) | C2-24 y C2-20 | Botones rojos grandes para todo (compiten con el recorrido) |
| DF-113 | Cada cartel reserva un recuadro «Código NaviLens (pendiente de autorización)» y una zona «NFC: acerca el móvil aquí». No se imprime ningún código NaviLens falso | C2-25 y §13 de la propuesta | Generar marcadores parecidos a NaviLens |
| DF-114 | «Paso a paso» es una preferencia guardada; muestra un paso grande con «Paso anterior» y «Paso siguiente», y la voz «siguiente paso» lee el que se ve | C2-28 y §7 de la propuesta | Activarlo por defecto |

## IT-17 · Accesibilidad: prioridad baja de correcciones2

| Id | Decisión | Motivo | Alternativa descartada |
|---|---|---|---|
| DF-115 | Una prueba lee los colores de `estilos.css` y comprueba el contraste WCAG de cada par usado (texto 4,5:1; contornos y foco 3:1) en el tema normal y en el de contraste alto | C2-14: que un color nuevo no rompa el contraste sin que nadie lo note | Revisión solo a ojo |
| DF-116 | En gestión, mientras una operación está en curso se anuncia «Aplicando…» y se ignoran otras pulsaciones | C2-15: un doble toque con guantes no debe cerrar y reabrir | Desactivar cada botón por separado |
| DF-117 | Los formularios con campos obligatorios validan antes de enviar: resumen de errores enfocado, con enlaces a cada campo, `aria-invalid` y `aria-describedby` | C2-16 | Mensajes del navegador |
| DF-118 | `beforeEach` de las pruebas de pantalla reintenta el reinicio hasta tres veces | C2-17: el fallo observado fue un `fetch failed` en la preparación, no en lo que se prueba | Aumentar tiempos de espera |
| DF-119 | Rótulos del plano sin opacidad, a 15 px y con contorno del color de fondo | C2-26 | - |
| DF-120 | Solo en la página de un punto, cada punto del plano distinto del actual es un botón «Ir a …»; el desplegable sigue siendo la vía principal | C2-27 | Plano interactivo también en la portada (no tiene destino) |

## IT-18 a IT-21 · Prioridad alta de correcciones3 (evaluación del jurado)

| Id | Decisión | Motivo | Alternativa descartada |
|---|---|---|---|
| DF-121 | Los cruces usan las reglas **R-18** y **R-19** del diseño original (`reto1/docs/03-normativa-y-reglas.md`), con la severidad prevista allí: R-18 bloquea, R-19 justifica | C3-05; no inventar numeración | Reglas nuevas |
| DF-122 | Los rebajes se guardan **por extremo** y la aptitud se calcula **por sentido** | C3-05: un cruce puede tener rebaje en una acera y no en la otra | Un solo dato por cruce |
| DF-123 | Preferencias «Necesito rebajes en los cruces» y «Necesito semáforo con sonido»; lo desconocido excluye | Principio 3 de la propuesta | Deducirlo de la anchura |
| DF-124 | Un aviso pasa por **recibido** y **asignado**; si nadie acusa recibo en plazo, se escala. Resolver un aviso de peligro exige quién lo comprobó | C3-04 | Solo «resuelto» |
| DF-125 | Validar y reabrir piden nombre, cargo e **identificador profesional**; **nunca el DNI** | C3-09 con minimización de datos (RGPD art. 5.1.c) | Pedir el DNI como dice C3-09 |
| DF-126 | El acta es un HTML descargable rotulado «propuesta de modelo, sin validez jurídica sin firma electrónica ni revisión» | C3-09; la Orden no define un acta y no hay firma cualificada | Presentarla como documento oficial |
| DF-127 | La auditoría lleva **huellas SHA-256 encadenadas**, calculadas sin dependencias para que el núcleo siga funcionando en el navegador | Integridad comprobable; no es sellado de tiempo | Firma con claves (necesita gestión de claves) |
| DF-128 | Cada medición guarda quién midió; la obra indica si sus datos son ficticios y cada paso lo dice | C3-03 | Solo el rótulo general |
| DF-129 | Importar una obra en **GeoJSON** crea todo **pendiente y sin medir**; sustituye la obra actual | C3-03 y C3-08; nada importado se recomienda sin validar | Importar como validado |
| DF-130 | La demo de Reyes Católicos **no** lleva coordenadas: no hay medidas reales y no se inventan. El ejemplo importable es una obra ficticia rotulada | C3-08 | Coordenadas aproximadas |
| DF-131 | El plano se dibuja desde la geometría si la hay; si no, con el esquema de Reyes Católicos | C3-08 | Solo esquema |
| DF-132 | Service Worker solo para la aplicación; la API siempre a la red. Sin red se muestra el último dato guardado como **no confirmado** | C3-07 y propuesta §11 | Guardar la API en caché (la presentaría como vigente) |
| DF-133 | Transcripción braille en **signografía española de grado 1**, rotulada como borrador para revisar con la ONCE | C3-01 | Braille sin revisar presentado como listo |
| DF-134 | El protocolo de pruebas con personas se entrega con la plantilla de resultados **vacía** | C3-02: no atribuir resultados inexistentes | - |

## IT-22 a IT-24 · Prioridad media de correcciones3

| Id | Decisión | Motivo | Alternativa descartada |
|---|---|---|---|
| DF-135 | La distancia añadida se compara con el camino más corto de la red **sin cortes ni preferencias**, y se rotula así | La acera habitual no está en el modelo (la ocupa la obra); inventar su longitud sería engañoso | «Respecto a la acera habitual», como pedía C3-11 |
| DF-136 | `alumbrado` y `descanso` se miden por tramo pero **no** entran en R-00; excluyen o avisan solo a quien los pide | Son información para la persona, no condición normativa para abrir el paso | Exigirlos para validar |
| DF-137 | «Necesito parar cada 100 m» **avisa** del tramo más largo sin sitio para parar; no excluye | Depende del recorrido completo, no de cada tramo; Dijkstra por tramos no lo puede garantizar | Excluir tramos largos |
| DF-138 | No se añaden pictogramas: la lectura fácil se rotula como borrador y sus textos se exportan para revisar | C3-06: un pictograma sin licencia confirmada ni prueba de reconocimiento puede ser una barrera nueva | Pictogramas propios sin probar |
| DF-139 | Vídeos en LSE configurables por obra y servidos desde la propia web, con subtítulos; la demo **no** los tiene y lo dice | C3-10: no se graba ni se inventa un vídeo signado sin intérpretes ni comunidad sorda | Avatar signante automático |
| DF-140 | Los indicadores se calculan del estado y se rotulan como datos de la demo; los de personas solo salen de las sesiones | C3-12: no presentar como impacto lo que es una simulación | Metas inventadas |
