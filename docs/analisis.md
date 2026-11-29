# Análisis comparativo: AquaPath y AquaPathAlex

Escrito el 28/11/2026 antes de empezar la fusión. Los dos proyectos resuelven el mismo reto (desvíos peatonales accesibles durante las obras de agua de la calle Reyes Católicos, en Alicante) con React, TypeScript, Vite y un servidor Node propio. Ninguno de los dos se modifica: **AquaPathFinal** parte de una copia y se cambia solo allí.

## 1. Resumen

| Aspecto | AquaPath | AquaPathAlex |
|---|---|---|
| Código | Dominio puro en `src/dominio/` (tipos, reglas, estados, rutas, publicación, sensor), servidor en TypeScript y siete pantallas | `main.tsx` de 180 líneas muy densas, con motor (`engine.mjs`), paneles y servidor en JavaScript |
| Modelo del paso | Tramo con dos sentidos, instrucciones (corta, detallada y lectura fácil), vallado, señalización, justificaciones, declaración, cierre | Arista dirigida con anchura, altura, pendientes, escalones, giro, firme, excepción y aprobación |
| Reglas normativas | R-00 a R-21 con hallazgos que bloquean o justifican | Una función `standard()` (180 cm, 220 cm, 6 %, 2 %, sin escalones) |
| Estados | Máquina de cinco estados (`pendiente`, `validado`, `sin_verificar`, `caducado`, `cerrado`) y ninguna transición automática a `validado` | `pendiente`, `validado`, `suspendido` y caducidad |
| Rutas | Dijkstra conservador, primero sin excepciones; «hasta dónde puedes llegar», giro en destino, `solo_aviso`, `sin_informacion_vigente` | Dijkstra lexicográfico (excepciones, metros) con preferencias numéricas |
| Preferencias | Anchura, escalones, pendiente, giro, lectura fácil, alto contraste | Anchura, pendiente, giro, **altura**, **pendiente transversal**, escalones |
| Servidor | PIN aleatorio, límite de intentos, SSE, vigilancia periódica, registro de cambios, cabeceras CSP. **Estado en memoria** | Clave de equipo, **persistencia JSON atómica** con revisiones y conflicto 409, validación de fotos por cabecera de archivo |
| Privacidad pública | La publicación no lleva medidas sin validar, ni textos ni contactos | Se ocultan textos y fotos al público |
| Sensores | Móvil en la valla: inclinación, golpe, latido, cola de eventos sin enviar, modo «solo simulación» | **Sensor físico ESP32 + VL53L1X** con clave propia, calibración con tres lecturas estables y retirada por cambio sostenido |
| Cartelería | Paneles A3 por cara con QR, flecha solo si está comprobada, aviso previo de portal | **NaviLens, QR y NFC** por punto y sentido, **locución en castellano y valenciano**, ficha CSV y PNG del QR |
| Mapa | Solo texto | **Plano esquemático SVG** con ruta y pasos retirados, con alternativa textual |
| Avisos | Diez categorías, contacto opcional, plazo de 30 min, escalado, ayuda | **Foto opcional** (200 KB), **guardia fuera de horario** con plazo de 60 min |
| Fases | Aviso urgente por punto | **Cerrar para cambiar de fase** (modo Aviso, Guía y Rutas) |
| Sin servidor | No funciona | **HTML autocontenido** que se abre con doble clic y guarda en el navegador |
| Despliegue | `npm run demo`, certificado propio para HTTPS | **Dockerfile**, `.env.example`, **GitHub Pages**, migración **Supabase** con RLS |
| Pruebas | 111 con `node --test` (dominio, servidor y pantallas con jsdom) | 10 unitarias y guiones de Playwright fuera de `npm test` |
| Documentación | Estado, fallos (30), plan, especificaciones, iteraciones, decisiones, estética | Requisitos, operación de obra, validación, despliegue, diagramas C4, kit físico, pitch |
| Estética | Identidad documentada (colores con contraste calculado, PT Sans, alto contraste) | Estilo propio sin documentar |

## 2. Lo mejor de AquaPath

1. **Dominio separado y puro.** La hora entra como parámetro; se puede probar y reutilizar en el servidor, en el navegador y en un piloto con base de datos.
2. **Reglas con nombre** (R-00…R-21) que explican al personal por qué no puede validar y qué hay que justificar.
3. **Máquina de estados estricta**: medir, validar con declaración nominal (R-17), «sigue igual», caducidad de 28 h, cierre con comprobaciones físicas (R-21) y escalado.
4. **Motor de rutas conservador**: lo desconocido no se da por bueno, dice hasta dónde se puede llegar y nunca deja a quien necesita girar en un fondo de saco.
5. **Instrucciones por sentido** en tres registros (corta, detallada y lectura fácil) y voz.
6. **Seguridad del servidor**: PIN con límite de intentos, comparación en tiempo constante, límite de avisos por IP, CSP, el público no ve textos ni contactos.
7. **Sensor del móvil robusto**: latido, «sin conexión» tras tres latidos perdidos, eventos guardados antes de enviarlos.
8. **Pruebas** de dominio, servidor y pantallas completas en `npm test`.
9. **Método de trabajo** documentado: iteraciones con plantilla, decisiones con identificador, fallos reproducibles.
10. **Estética accesible** con contraste medido y modo de alto contraste.

## 3. Lo mejor de AquaPathAlex

1. **Persistencia** en archivo JSON con escritura atómica: reiniciar no reabre nada.
2. **Modo sin servidor** y HTML autocontenido para el jurado.
3. **Plano esquemático** del desvío.
4. **Paneles NaviLens, QR y NFC** con enlace fijo por cara, locución bilingüe y ficha CSV.
5. **Más datos del paso**: altura como preferencia, pendiente transversal y firme (justo lo que AquaPath tenía pendiente como especificación S-07).
6. **Foto en los avisos** con validación estricta en el servidor.
7. **Guardia fuera de horario** con plazos distintos.
8. **Cambio de fase** en un toque.
9. **Sensor físico de anchura** con firmware, clave por sensor y calibración.
10. **Despliegue**: Docker, GitHub Pages, `.env.example` y migración Supabase con políticas de acceso.
11. **Documentación de campo**: protocolo de operación con referencias al BOE, matriz de validación, kit físico con audio WAV.

## 4. Puntos débiles a no heredar

| Proyecto | Debilidad | Cómo se evita |
|---|---|---|
| AquaPath | Estado en memoria | Persistencia de AquaPathAlex (IT-02) |
| AquaPath | Sin mapa, sin NaviLens, sin valenciano, sin foto | IT-04, IT-05, IT-06 |
| AquaPath | No funciona sin servidor | Modo autónomo (IT-09) |
| AquaPathAlex | El cliente de gestión envía el modelo completo con `PUT`: el servidor solo valida la forma, no las transiciones | Se conservan las acciones por tramo de AquaPath, validadas en el servidor |
| AquaPathAlex | Código monolítico y difícil de revisar | Se reescribe cada pieza en el estilo de AquaPath |
| AquaPathAlex | Sin declaración nominal ni comprobaciones de cierre | Se conservan las de AquaPath |
| AquaPathAlex | Pruebas de navegador que necesitan Playwright aparte | Las nuevas pruebas usan `node --test` y jsdom |

## 5. Base elegida

Se parte de **AquaPath** como esqueleto (arquitectura, dominio, servidor, pantallas, pruebas y estética) y se incorporan, una por iteración, las capacidades de **AquaPathAlex**, reescritas sobre el dominio de AquaPath. Motivo y alternativas en [decisiones](decisiones.md) DF-01.
