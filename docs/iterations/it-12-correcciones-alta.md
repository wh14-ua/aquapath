# IT-12 · Correcciones de prioridad alta

| Estado | Depende de |
|---|---|
| Hecha | IT-11 |

## Objetivo

Aplicar los hallazgos de prioridad alta de [correcciones](../correcciones.md) (C-01, C-02, C-03, C-15, C-16, C-17), tras comprobar que el documento es coherente con la [propuesta final](../AquaPath_propuesta_final.md).

## Coherencia entre `correcciones.md` y la propuesta

`docs/AquaPath_propuesta_final.md` es idéntica a `reto1/AquaPath_propuesta_final.md` (versión 2.3). Cada hallazgo que cita la propuesta se ha contrastado con ella:

| Hallazgo | Lo que dice la propuesta | Veredicto |
|---|---|---|
| C-17 | §1: «En pasarelas y estrechamientos se prueba **además** un sensor que avisa si el paso se estrecha»; §5 los lista por separado | Coherente: valla y anchura deben poder convivir en un tramo |
| C-16 | §12: «El sensor de anchura se enseña solo si el recorrido completo ya funciona» | Coherente: el HTML autónomo es el respaldo de la demo y debe poder enseñarlo |
| C-03 | No trata el acceso a gestión; §8 asigna validar, publicar y cerrar al responsable y a la guardia | Coherente en el fondo, pero **choca con DF-57** (gestión sin PIN, pedido en IT-11). Se resuelve con DF-63 |
| C-02 | §11: «Códigos tapados o suplantados»; no trata el sensor por red | Coherente con el espíritu; TLS en el ESP32 no se puede probar sin el aparato |
| C-07 | §2 incluye el **firme** entre lo que se describe; §7 filtra por «anchura, escalones, pendiente y giro» | Coherente con §2; la propia propuesta no es uniforme |
| C-08 | §3: el aviso sonoro «solo indica por dónde cruzar si esa alternativa está comprobada» | Coherente: hoy nunca lo indica (DEC-11) |
| C-19 | §3: aviso «con texto o foto» | Coherente |
| C-23 | §4: tres formas de publicar, Aviso, Guía y Rutas | Coherente: DF-09 se apartó de la propuesta |
| C-24 | §5 pide castellano y valenciano en los **paneles**; §7 no menciona idiomas en la web | **Inexacto**: la propuesta no exige una web bilingüe, solo paneles. Las locuciones de IT-05 ya son bilingües. Sigue siendo una mejora razonable |
| C-33 | §6: «mapa opcional con Leaflet y OpenStreetMap» | Coherente |
| C-12 | §12: fechas sin mes | Coherente |
| C-01, C-05, C-06, C-25 | §6: Supabase/PostgreSQL | Coherentes; la migración es de referencia (DF-45) |
| Cabecera del documento | Dice que se revisó `docs/AquaPath_propuesta_final.md` | Correcto: existe en `docs/` |

## Tareas

| Orden | Hallazgo | Cambio | Prueba |
|---|---|---|---|
| 1 | C-17 | `estado.sensores` indexado por **identificador de sensor**, con `tramo`; el de valla conserva el identificador del tramo. Validar exige que **todos** los sensores del tramo estén armados y con señal | `sensor-anchura.test.ts`, `nucleo.test.ts` |
| 2 | C-16 | Modo autónomo con un sensor de anchura simulado en T-04 y dos acciones de simulación (paso libre y armar; estrechamiento sostenido) | `local.test.ts`, comprobación del HTML |
| 3 | C-03 | Sin `AQUAPATH_PIN`, la gestión solo se abre desde el propio ordenador; desde la red se rechaza y se explica cómo activarla | `servidor.test.ts` |
| 4 | C-01 | Vistas `sentidos_publicos` (con pendiente solo si está validado), `excepciones` en `tramos_publicos` y `avisos_publicos` | Revisión (sin PostgreSQL) |
| 5 | C-02 | Identificador del firmware igual que en el servidor; documentar que HTTP solo vale en una red aislada | Revisión (sin placa) |
| 6 | C-15 | README y despliegue: `node_modules` no se copia entre sistemas; `npm ci` o `npm rebuild esbuild` | - |
| 7 | - | Marcar los hallazgos aplicados en `correcciones.md` | - |

## Terminada cuando

- [x] Pruebas en verde, `npm run build` y `npm run build:autonomo` correctos.
- [x] `correcciones.md` indica qué se ha aplicado y qué no.

## Registro

| Tarea | Resultado | Desviaciones |
|---|---|---|
| C-17 | `Sensor.tramo`, `tramoDeSensor` y `sensoresDelTramo` en `src/dominio/sensor.ts`; el sensor físico se guarda con su propio identificador; vigilancia, reinicio y validación recorren todos los sensores del tramo; gestión muestra cada uno | La prueba heredada A-41 busca ahora «Sensor de valla: armado…»: con dos sensores, la ficha dice de qué tipo es. `normalizar()` convierte los estados guardados con el modelo anterior |
| C-16 | `simularAnchura` en el núcleo y `…/simular` solo con `simulacion: true` (modo autónomo); botones en gestión | La serie se inyecta de una vez porque en modo autónomo la obra se reconstruye en cada petición y las lecturas no se conservan entre ellas |
| C-03 | `exigirPin` rechaza con 403 lo que no llega de loopback si no hay PIN; `/api/acceso` devuelve `bloqueada` y la web lo explica; `AQUAPATH_GESTION_ABIERTA` | El sensor de valla en un segundo móvil necesita ahora `AQUAPATH_PIN` o `AQUAPATH_GESTION_ABIERTA=1`: está en README, despliegue y `.env.example` |
| C-01 (+C-05) | Vistas `tramos_efectivos` (privada), `tramos_publicos` con `excepciones`, `sentidos_publicos` y `avisos_publicos` | **Sin probar**: no hay PostgreSQL ni PGlite en el equipo |
| C-02 | `validIdentifier()` del firmware igual que el servidor; README con la advertencia de HTTP y la revocación | TLS no implementado (DF-68). Sin compilar: no hay Arduino CLI |
| C-15 | README y despliegue | - |
| Documentos | `correcciones.md` con estado por hallazgo y resumen; arquitectura, README, despliegue, `.env.example` | - |
| Pruebas | 163/163 (5 nuevas: convivencia de sensores, conversión de estados antiguos, sensor simulado, gestión desde la red y simulación ausente en el servidor). `npm run build` y `npm run build:autonomo` correctos; la comprobación del HTML arma el sensor simulado | La prueba de acceso desde la red levanta un servidor en la IP del equipo; sin interfaz de red se omite |
