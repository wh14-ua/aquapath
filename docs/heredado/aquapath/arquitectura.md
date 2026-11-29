# Arquitectura y API actuales

Lo que hay **construido** a 28/11, tras la IT-10. El diseño previsto para el piloto está en [06](../../docs/06-arquitectura-software.md).

## 1. Piezas

```mermaid
flowchart LR
  subgraph Navegador
    PUB["Público: / y /c/:codigo"]
    GES["/gestion, /baliza, /carteles"]
    SON["/aviso/:tramo"]
  end
  subgraph Node["Servidor Node"]
    API["servidor/app.ts"]
    EST[("Estado en memoria")]
    VIG["vigilar() cada 2 s"]
  end
  DOM["src/dominio: funciones puras"]
  PUB -->|consulta cada 3 s y SSE| API
  GES -->|PIN en x-pin| API
  SON -->|consulta cada 3 s| API
  API <--> EST
  VIG --> EST
  API --- DOM
  PUB --- DOM
  GES --- DOM
```

| Ruta | Responsabilidad | Depende de |
|---|---|---|
| [`src/dominio/tipos.ts`](../src/dominio/tipos.ts) | Modelo compartido | Nada |
| [`reglas.ts`](../src/dominio/reglas.ts) | Hallazgos y si se puede validar | `tipos` |
| [`estados.ts`](../src/dominio/estados.ts) | Transiciones de un tramo | `reglas` |
| [`publicacion.ts`](../src/dominio/publicacion.ts) | Qué ve el público y mensaje del cierre | `estados`, `reglas` |
| [`rutas.ts`](../src/dominio/rutas.ts) | Aptitud, rutas y opciones desde un punto | `estados` |
| [`sensor.ts`](../src/dominio/sensor.ts) | Inclinación, golpe y anchura | Nada |
| [`semilla.ts`](../src/dominio/semilla.ts) | Datos ficticios con fechas relativas | `estados` |
| [`servidor/`](../servidor/app.ts) | HTTP, PIN, límites, vigilancia, archivos | dominio |
| [`src/web/`](../src/web/App.tsx) | Pantallas React sin biblioteca de rutas, con cabecera común, [estética](estetica.md) propia y el texto de los avisos en `avisos.ts` | dominio |

El dominio no usa red, reloj ni almacenamiento: la hora entra como parámetro `ahora`.

## 2. Flujo de un cambio

1. Llega una acción de gestión, un mensaje del sensor, un aviso o un ciclo de `vigilar()`.
2. Una función de `estados.ts` devuelve un tramo nuevo.
3. `publicar()` sube `estado.version`, anota en el registro y avisa por SSE.
4. El navegador pide `/api/publicacion`.
5. La ruta se calcula **en el móvil** con las preferencias, que nunca salen de él.

La publicación se genera al pedirla: no se guardan versiones anteriores.

## 3. Modelo

| Tipo | Contenido |
|---|---|
| `Estado` | Obra, puntos, tramos, códigos, avisos, sensores y registro |
| `Tramo` | Dos puntos, distancia, sentidos, medidas, vallado, señalización, excepciones, estado, fechas y cierre |
| `Sentido` | Origen, destino, pendiente e instrucción corta, detallada y en lectura fácil |
| `Codigo` | Cara de panel: código, punto, destino, referencia y flechas comprobadas por tramo |
| `Incidencia` | Punto, tramo opcional, origen, categoría, peligro, texto, contacto, plazo y escalado |
| `Publicacion` | Vista pública: sin borradores, texto ni contacto |

En `Medidas`, `null` es «no medido» y `'no_aplica'` es una respuesta anotada.

## 4. Estados de un tramo

```mermaid
stateDiagram-v2
  pendiente --> validado: validar
  validado --> validado: sigue igual
  caducado --> validado: sigue igual
  validado --> caducado: vence la vigencia
  validado --> pendiente: medir
  caducado --> pendiente: medir
  sin_verificar --> pendiente: medir
  validado --> sin_verificar: evento o aviso
  pendiente --> sin_verificar: evento o aviso
  caducado --> sin_verificar: evento o aviso
  validado --> cerrado: cerrar
  pendiente --> cerrado: cerrar
  sin_verificar --> cerrado: cerrar
  caducado --> cerrado: cerrar
  cerrado --> pendiente: reabrir
```

- Solo `validado` con `validoHasta` en el futuro entra en rutas.
- Validar exige una medición posterior al último aviso y de hace menos de 28 horas, y declaración con nombre.
- Al validar, la fecha de revisión es la de la medición y la vigencia cuenta desde ella. «Sigue igual» cuenta desde que se pulsa.
- Validar y «sigue igual» exigen que el sensor del tramo, si lo tiene, esté armado y con señal.
- Reabrir borra la fecha de medición: hay que medir otra vez.
- Marcar como revisado el aviso de un cierre sin asegurar reinicia su plazo.
- Todo aviso vence a los 30 minutos y queda escalado; solo si indica peligro retira pasos. El de un cierre sin asegurar nace ya escalado.
- Un evento anterior a la última medición no cambia el estado.

| Motivo | Lo produce |
|---|---|
| `sensor_valla` | Vuelco, golpe o movimiento |
| `sensor_sin_conexion` | Tres latidos perdidos |
| `paso_estrechado`, `anchura_no_fiable` | Sensor de anchura simulado |
| `aviso_personal` | «Marcar sin comprobar» |
| `aviso_urgente` | «Aviso urgente» en un tramo o en un punto |
| `aviso_peligro_vencido` | Aviso de peligro fuera de plazo; sin tramo elegido, en todos los del punto |
| `manual` | Cierre |

## 5. Motor de rutas

1. Un arco dirigido por cada sentido.
2. Fuera lo no validado o caducado.
3. Fuera lo que incumple una preferencia o carece del dato.
4. Dijkstra solo sin excepciones; si no hay camino, con ellas.
5. Respuesta: `ruta`, `sin_alternativa` (con `hasta`: punto seguro que más acerca y recorrido hasta él), `sin_informacion_vigente` (solo faltaría camino por caducidad) o `solo_aviso` (aviso urgente en el punto y ninguna salida validada).

Para quien necesita girar, un punto solo vale si tiene `espacioGiro` o desde él se llega, sin volver atrás, a otro que lo tenga. El `espacioGiro` de cada tramo se publica pero el motor no lo usa.

## 6. API

JSON. Cuerpo máximo de 20 000 caracteres. Los errores son `{ "error": "texto" }`.

### Pública

| Método y ruta | Cuerpo | Respuesta |
|---|---|---|
| `GET /api/publicacion` | - | `{ publicacion, ahora }` |
| `GET /api/eventos` | - | SSE con `{ version }` |
| `GET /api/aviso/:tramo` | - | `{ nombre, cortado, mensaje }` |
| `POST /api/reportes` | `{ nodo, categoria, tramo?, peligro?, texto?, contacto? }` | 201 `{ id }` |

Al público solo llegan los avisos abiertos de peatones y sensores.

`texto` se recorta a 500 caracteres y `contacto` a 100. Categorías: `valla`, `obstaculo`, `zanja`, `resbaladizo`, `senal`, `iluminacion`, `desvio`, `informacion`, `ayuda`, `otro`. Máximo 10 por minuto y dirección de red.

### Gestión

Todas llevan la cabecera `x-pin`, salvo `acceso`.

| Método y ruta | Cuerpo | Respuesta |
|---|---|---|
| `POST /api/gestion/acceso` | `{ pin }` | `{ ok }` |
| `GET /api/gestion/estado` | - | `{ estado, ahora, latidoS }` |
| `POST /api/gestion/tramos/:id/:accion` | Según la acción | `{ tramo }` |
| `POST /api/gestion/puntos/:id/aviso-urgente` | - | `{ tramos }` |
| `POST /api/gestion/incidencias/:id/resolver` | `{ resolucion? }` | `{ ok }` |
| `POST /api/gestion/sensor` | `{ tramo, tipo, antiguedadS?, deteccion? }` | `{ armado, estado }` |
| `POST /api/gestion/reiniciar` | - | `{ ok }` |

| Acción | Cuerpo | Permitida desde |
|---|---|---|
| `medir` | `{ medidas, pendientes: [ida, vuelta] }` | Todo menos `cerrado` |
| `validar` | `{ justificaciones: [{ regla, motivo, alternativa, aprobadoPor }], declaracion: { segura, quien }, medidoEn? }` | `pendiente` |
| `sigue-igual` | - | `validado`, `caducado` |
| `sin-verificar`, `aviso-urgente` | - | Cualquiera; en `cerrado` no cambia nada |
| `cerrar` | - | Cualquiera; repetirlo borra las comprobaciones |
| `confirmar-cierre` | `{ puntoConGiro, pavimentoAdvertencia, accesoViviendas, avisoSonoro }` | `cerrado` |
| `reabrir` | - | `cerrado` |

Tipos del sensor: `armar`, `desarmar`, `retirar`, `latido`, `vuelco`, `golpe`, `movimiento`, `estrechamiento`, `anchura_no_fiable`. El mensaje es una versión reducida del de [07](../../docs/07-integracion-fisico-digital.md) §7, sin firma, arranque ni secuencia. Solo `armar` pone un sensor en un tramo.

- `deteccion: true` en `armar` declara que el aparato recibe datos de movimiento; sin ello el sensor figura como solo de simulación.
- `antiguedadS` son los segundos que el evento ha esperado sin enviarse, de 0 a 7 días.
- Un evento repetido no crea otro aviso mientras haya uno abierto igual y posterior a la última medición.
- `confirmar-cierre` admite todavía `cruceAlternativo`, que se guarda y no se usa. El `mensaje` de `/api/aviso` es siempre el de paso cortado.

En `medir`, anchuras y alturas deben ser mayores que 0, los escalones enteros desde 0 y las pendientes de -100 a 100; no se admite `no_aplica` en vallado ni señalización. La longitud del vallado es la del tramo.

Si `validar` lleva `medidoEn` y no es el de la última medición, se rechaza. `aviso-urgente`, en un punto o en un tramo, crea una tarea con plazo.

| Código | Cuándo |
|---|---|
| 400 | Cuerpo no válido, falta un dato, valor o antigüedad imposible, o tipo desconocido |
| 401 | PIN incorrecto |
| 404 | Ruta, tramo o aviso inexistente |
| 409 | Transición no permitida, medición de 28 horas o más o distinta de la que se envía, falta la declaración o sensor en mantenimiento o sin señal |
| 413 | Cuerpo demasiado grande |
| 429 | Más de 20 PIN erróneos o 10 avisos en un minuto |
| 500 | Error no previsto |

## 7. Parámetros

| Valor | Hoy | Dónde |
|---|---|---|
| Vigencia de una revisión | 28 h | `VALIDEZ_HORAS` |
| Plazo de cualquier aviso y margen para asegurar un cierre | 30 min | `plazoMin` |
| Latido esperado | 10 s | `AQUAPATH_LATIDO_S` |
| Envío del latido simulado y reintento de eventos | 3 s | `Sensor.tsx` |
| Espera antes de tomar el reposo | 1,5 s | `Sensor.tsx` |
| Sin lecturas: no se arma o deja de dar señal | 5 s | `Sensor.tsx` |
| Vigilancia | 2 s | `main.ts` |
| Consulta pública y de gestión | 3 s y 2 s | `api.ts`, `Gestion.tsx` |
| Espera máxima de una petición | 6 s | `api.ts` |
| Edad a partir de la cual una copia figura sin confirmar | 10 s, o al volver a la pestaña | `api.ts` |
| Registro y avisos conservados | 200 y 300; no se descarta un aviso con el plazo sin vencer, y entre los escalados salen al final los de peligro y ayuda | `app.ts` |
| PIN | Aleatorio de 6 cifras | `AQUAPATH_PIN` |
| Puertos | 3000 y 3443 | `PORT`, `PORT_HTTPS` |

En el navegador: `aquapath.preferencias`, `aquapath.publicacion` y `aquapath.eventos`, los del sensor sin enviar (permanentes), y `aquapath.pin` (de la pestaña).

## 8. Seguridad y privacidad

| Hay | Falta para un piloto |
|---|---|
| PIN con límite de intentos y comparación de tiempo constante | Cuentas y roles |
| El público no recibe texto, contacto ni borradores | Consentimiento, plazos de borrado y revisión jurídica |
| Cabeceras `nosniff`, `no-referrer` y política de contenido; archivos limitados a `dist/` | HTTPS con certificado reconocido: por HTTP el PIN viaja sin cifrar |
| Preferencias solo en el móvil | Credencial propia del sensor y mensajes firmados |
| Registro de cambios en memoria | Registro permanente con autor real |

El servidor escucha en la red local. Usarlo solo en redes de confianza y no exponerlo a internet tal como está.
