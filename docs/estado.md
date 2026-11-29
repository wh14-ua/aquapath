# Estado de AquaPathFinal

A 28 de noviembre de 2026, tras la IT-10. Marcas como en el [estado de AquaPath](heredado/aquapath/estado.md): **Hecho** (programado y con pruebas automáticas, no probado con personas), **Simulado**, **Falta**, **Sin probar**.

## 1. Qué hay

| Capacidad | Estado | Origen | Iteración |
|---|---|---|---|
| Aviso previo, punto público por cara, rutas por sentido con lectura fácil y voz, «hasta dónde llegar», alto contraste | Hecho | AquaPath | Base |
| Reglas R-00 a R-21 programadas en parte, máquina de estados, declaración nominal, cierre con comprobaciones, escalado | Hecho | AquaPath | Base |
| Persistencia en disco con escritura atómica; reinicio sin reabrir nada | Hecho | AquaPathAlex | IT-02 |
| Núcleo reutilizable sin Node (servidor y navegador) | Hecho | Nuevo | IT-02 |
| Altura, pendiente transversal (R-04) y firme (R-07) en reglas, rutas y preferencias | Hecho | AquaPathAlex (S-07) | IT-03 |
| Plano esquemático con ruta numerada y estado de cada paso | Hecho; sin ver en navegador real | AquaPathAlex | IT-04 |
| Enlace fijo, locución en castellano y valenciano, QR PNG y ficha CSV por cara | Hecho; valenciano sin revisar | AquaPathAlex | IT-05 |
| Foto en los avisos, solo para el personal | Hecho | AquaPathAlex | IT-06 |
| Guardia fuera de horario (60 min) | Hecho; plazos por confirmar | AquaPathAlex | IT-06 |
| Sensor físico de anchura con clave propia y calibración | Hecho en servidor; aparato sin probar | AquaPathAlex | IT-07 |
| Cambio de fase en un toque | Hecho (S-08 reducida) | AquaPathAlex | IT-08 |
| `AquaPath.html` autónomo | Hecho; comprobado en jsdom como `file://`, no en navegadores reales | AquaPathAlex | IT-09 |
| Interfaz a ancho completo con portada, navegación Peatón / Equipo de obra / Paneles y gestión sin PIN | Hecho; **sin revisar en un navegador real** | AquaPathAlex | IT-11 |
| Correcciones de prioridad alta: varios sensores por tramo, sensor de anchura simulado en el HTML, gestión sin PIN solo en local, vistas públicas de Supabase, firmware y `npm ci` por sistema | Hecho; Supabase y firmware sin probar | Revisión | IT-12 |
| Correcciones de prioridad media: modos Aviso/Guía/Rutas, firme estable, giro por punto, aviso sonoro por extremo, voz con peligro, foto reducida, IP tras proxy, borrado a 30 días, UUID, validación estricta del estado | Hecho; foto reducida sin probar en móviles | Revisión | IT-13 |
| Correcciones de prioridad baja: teléfonos `tel:`, título por página, alto contraste global, audio grabado del cierre, icono y 404, propuesta revisada (2.3.1), matriz de pruebas manuales | Hecho; la matriz manual está sin ejecutar | Revisión | IT-14 |
| Accesibilidad (segunda revisión, prioridad alta): saltar al contenido, contraste alto en la cabecera y del sistema, modo Aviso sin filtros, voz con «Detener» y texto visible, foco y `aria-expanded` en formularios | Hecho; sin probar con lectores de pantalla reales | Revisión 2 | IT-15 |
| Accesibilidad (segunda revisión, prioridad media): tarjetas de contacto con el 112 aparte, teléfono y correo separados, límites del canal, voz por niveles, paso a paso, lectura fácil ampliada, estado en palabras, plano con referencias, anuncios resumidos y de reconexión, aviso sonoro con vibración, reserva NaviLens y NFC en carteles, 44 px | Hecho; pictogramas pendientes y sin probar con personas | Revisión 2 | IT-16 |
| Accesibilidad (segunda revisión, prioridad baja): contraste comprobado automáticamente en los dos temas, una operación a la vez en gestión, resumen de errores en los formularios, puntos del plano que se pueden elegir, rótulos del plano legibles | Hecho; sin revisión con lector de pantalla | Revisión 2 | IT-17 |
| Evaluación del jurado (prioridad alta): cruces y vados (R-18, R-19), circuito de avisos con acuse y comprobación, identidad profesional y acta, huellas en el registro, procedencia de las medidas, obras en GeoJSON, plano desde coordenadas, aplicación instalable sin red, placas braille, protocolo de pruebas | Hecho en software; **nada físico instalado, ninguna prueba con personas, acta sin validez oficial** | Jurado | IT-18 a IT-21 |
| Evaluación del jurado (prioridad media): esfuerzo a paso lento, distancia añadida, alumbrado y descansos; hueco para vídeos en LSE; lectura fácil rotulada como borrador y textos exportados para revisar; indicadores en gestión; protocolo de co-diseño | Hecho en software; **sin vídeos LSE, sin pruebas de comprensión, sin acuerdos con entidades** | Jurado | IT-22 a IT-24 |
| Docker, GitHub Pages, `.env.example` | Escrito; **sin probar** (no había Docker) | AquaPathAlex | IT-10 |
| Migración Supabase | Escrita; **sin probar** | AquaPathAlex | IT-10 |
| Sensor de valla con el móvil, aviso sonoro en un segundo móvil | Simulado | AquaPath | Base |
| NaviLens oficial, aviso en casa, apoyo presencial, lengua de signos, pictogramas, mapa geográfico | Falta | - | - |

## 2. Pruebas

`npm test`: **279 pruebas en verde** en tres ejecuciones completas seguidas (DF-99) (Node 20.20.2). Además, `npm run build` y `npm run build:autonomo` (que incluye la comprobación del HTML desde `file://`).

| Archivo | Pruebas | Qué cubre |
|---|---|---|
| `dominio.test.ts` | 62 | Reglas, estados, rutas, publicación, sensores, paneles, datos del paso, cambio de fase |
| `servidor.test.ts` | 55 | API, PIN, avisos, cierres, vigilancia, datos del paso, foto, guardia, cambio de fase |
| `web.test.tsx` | 80 | Pantallas con jsdom contra un servidor real: punto, gestión, carteles, plano, códigos, foto, guardia, fase |
| `almacen.test.ts` | 17 | Archivo de estado y reinicio del servidor |
| `nucleo.test.ts` | 9 | Núcleo sin HTTP ni Node, fotos |
| `sensor-anchura.test.ts` | 7 | Sensor físico: claves, ritmo, calibración, detección, declaración |
| `local.test.ts` | 4 | API local y direcciones con almohadilla |
| `contraste.test.ts` | 37 | Contraste WCAG de los colores en los dos temas |
| `huella.test.ts` | 2 | SHA-256 propio y cadena de huellas del registro |
| `braille.test.ts` | 4 | Transcripción braille de las placas |
| `sw.test.ts` | 2 | Service Worker: aplicación sin red, API nunca desde la caché |

De las 279, 111 son las heredadas de AquaPath. Se han tocado dos: una rellena los campos nuevos de IT-03 en «mide, justifica y valida» y otra cuenta solo los QR de los carteles impresos tras IT-05. Ninguna cambia lo que comprueba. La prueba A-46, que depende de tiempos, falló una vez en una revisión externa (C2-17) y ha pasado en las tres ejecuciones de IT-15; se sigue vigilando. En IT-18 a IT-21: las que validan o reabren llevan cargo e identificador profesional; las que miden en pantalla, quién mide; las que cierran un peligro, quién lo comprobó; el resumen de errores cuenta 7 datos en vez de 5. En IT-17, las del plano lo buscan por su clase, porque en la página de un punto ya no es una imagen sino un grupo con botones. En IT-16, la del formulario de ayuda busca los campos separados de teléfono y correo. En IT-14, la del formulario de ayuda busca «llama al 112» en el párrafo completo, porque el 112 es ahora un enlace. En IT-13, «mide, justifica y valida» busca la nueva nota sobre el giro y la foto no válida se espera con `findByText` porque ahora se procesa de forma asíncrona. En IT-11, las que escriben el PIN esperan primero a que aparezca el formulario, porque ahora la web pregunta antes al servidor si hace falta.

## 3. Sin comprobar

- Navegadores y móviles reales: plano, voz, sensores, foto, `AquaPath.html` en Chrome, Firefox y Safari.
- Lectores de pantalla, herramienta automática de accesibilidad y **personas usuarias**.
- Docker, GitHub Pages y la migración Supabase.
- Firmware con la placa y el sensor físicos.
- Locuciones en valenciano con una persona hablante.
- Impresión de carteles en papel.

## 4. Límites declarados

Heredados: los de [AquaPath](heredado/aquapath/estado.md) (F-29 ya no aplica: el sitio para girar de cada punto se cambia en gestión, IT-13) y los de [AquaPathAlex](heredado/alex/validacion.md). Nuevos: el modo autónomo no comparte estado entre dispositivos (DF-38); como mucho 30 fotos guardadas (DF-51).
