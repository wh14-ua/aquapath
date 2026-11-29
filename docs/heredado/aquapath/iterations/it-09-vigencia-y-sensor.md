# IT-09 · Vigencia, sensor y cierres fiables

| Estado | Ventana | Roles | Depende de |
|---|---|---|---|
| Hecha el 28/11, **sin revisión de otra persona** | Sábado 28/11 por la tarde, antes de [IT-05](it-05-campo.md) | A, B y D | [IT-06](it-06-gestion-y-vigencia.md) |

## Objetivo

Que ningún paso figure como revisado o vigilado sin estarlo, y que ningún aviso se pierda.

## De dónde sale

Revisión de las iteraciones 00 a 06 sobre el commit `faac867` (28/11).

| Comprobado | Resultado |
|---|---|
| `npm test` | 84 de 84 en verde |
| Tipos y construcción de la web | Sin errores |
| Cambios que declaran IT-00 a IT-06 | Presentes en el código leído |
| Carteles en PDF con una flecha de muestra en cada panel, también con T-03 cortado | 11 páginas, una por panel. Solo se contaron las páginas |
| Fallos nuevos | 14: [F-16 a F-29](../fallos.md). Esta iteración recoge F-16 a F-20 y lo que queda de F-05; el resto, [IT-10](it-10-pantallas-y-carteles.md) |
| Móviles reales, papel y personas | Sin probar |

Pendiente de iteraciones anteriores, que no se repite aquí:

| Qué | Dónde |
|---|---|
| Flechas de los paneles | [IT-04](it-04-pantallas-y-senal.md) |
| Revisión de otra persona | IT-03, IT-04 e IT-06 |
| Confirmar DEC-03 y DEC-06 | [Decisiones](../decisiones.md) |
| Pruebas físicas | [IT-05](it-05-campo.md) |

## Decisiones

| Decisión | Aprobada el 28/11, al empezar |
|---|---|
| [DEC-10](../decisiones.md): fecha de revisión al validar | La de la medición. Con 28 h o más, medir otra vez |
| [DEC-11](../decisiones.md): cruce en el aviso sonoro mientras haya un solo aviso por tramo | No se anuncia: siempre «Dé la vuelta» hasta [S-04](../especificaciones.md#s-04-cierre-por-sentido) |
| [DEC-12](../decisiones.md): sensor sin datos de movimiento | No queda armado. Modo aparte «solo simulación», visible también en gestión |

## Tareas

| Orden | Tarea | Fallo | Archivos | Tam. | Prueba |
|---|---|---|---|---|---|
| 1 | TA-31 Fechar la validación con la medición | [F-16](../fallos.md#f-16), alta | `estados.ts` | P | A-39 |
| 2 | TA-32 «Sigue igual» respeta el sensor | [F-17](../fallos.md#f-17), alta | `app.ts` | P | A-40 |
| 3 | TA-33 Armado solo con detección | [F-18](../fallos.md#f-18), alta | `Sensor.tsx`, `tipos.ts`, `app.ts`, `Gestion.tsx` | M | A-41 |
| 4 | TA-34 Reenviar los avisos del sensor | [F-19](../fallos.md#f-19), alta | `Sensor.tsx`, `app.ts` | M | A-42 |
| 5 | TA-36 Quitar el cruce del aviso sonoro | [F-05](../fallos.md#f-05), alta | `publicacion.ts`, `Gestion.tsx` | P | A-44 |
| 6 | TA-35 Agrupar avisos y no borrar los abiertos | [F-20](../fallos.md#f-20), media | `app.ts` | P | A-43 |

## Pasos

### TA-31

1. En `validar`, rechazar si han pasado 28 h o más desde `medidoEn`, pidiendo medir de nuevo.
2. `revisadoEn = medidoEn` y `validoHasta = medidoEn + VALIDEZ_HORAS`.
3. «Sigue igual» no cambia: sigue contando desde que se pulsa.

### TA-32

Sacar la comprobación del sensor que hoy está dentro de `validar` y usarla también en `sigue-igual`.

### TA-33

1. «Armar» espera una lectura válida (unos 5 s), toma el reposo y solo entonces envía `armar`.
2. Sin lectura: «NO armado: este aparato no da datos».
3. Botón aparte «Armar solo para simular». El servidor lo guarda y gestión muestra «armado, sin detección».
4. A-30 arma en un navegador simulado, que no da movimiento: usar el modo de simulación o enviarle lecturas.

### TA-34

1. Guardar en el móvil cada evento no enviado, con su tramo y su hora.
2. Reintentar en cada latido enviando `antiguedadS`, que la API ya admite, y mostrar cuántos quedan.
3. En el servidor, rechazar con 400 una antigüedad negativa, no numérica o de más de 7 días.

### TA-36

1. `mensajeDeCierre` devuelve siempre el mensaje sin cruce.
2. Quitar de gestión el selector «Cruce que se puede ofrecer» y su explicación.
3. Cambiar las pruebas que hoy esperan «cruzar»: A-21 (dominio y pantalla) y «cerrar, asegurar y escuchar el mensaje correcto», y repasar A-26.
4. Actualizar [estado](../estado.md) §3 y la demo: ya no hace falta «dejar Ninguno».

### TA-35

1. Si ya hay un aviso abierto de sensor para ese tramo y tipo, no crear otro.
2. Al pasar de 300, descartar primero los resueltos; nunca uno abierto con plazo sin vencer.

## Pruebas

Escribirlas primero y verlas fallar. Definidas en [pruebas](../pruebas-y-demo.md) §2.

| Id | Comprueba |
|---|---|
| A-39 | Medición de hace más de 28 h no se valida; una de hace 10 h conserva su fecha |
| A-40 | «Sigue igual» con sensor en mantenimiento da 409 |
| A-41 | Sin datos de movimiento no dice «Armado» |
| A-42 | Un golpe detectado sin red retira el tramo al volver |
| A-43 | Dos vuelcos, un aviso; tras medir, otro; un peligro abierto sobrevive con la lista llena |
| A-44 | Con el cierre asegurado y un cruce validado, el aviso no menciona cruzar |

## Comprobación a mano

| Hacer | Ver |
|---|---|
| Medir un tramo, validarlo | La fecha de revisión es la de la medición |
| Sensor en mantenimiento y «Sigue igual» | Mensaje que pide armar o quitar el sensor |
| Armar desde un ordenador sin sensor | «NO armado» y la opción de simular |
| Cortar la red del sensor, golpear y recuperarla, sin cerrar la página | Tramo retirado y aviso en gestión |
| Dejar la valla tumbada un minuto | Un solo aviso |
| Cerrar T-04 y asegurar | «Paso cortado por obras. Dé la vuelta.» |

## Comprobado

| Qué | Resultado |
|---|---|
| Pruebas nuevas o cambiadas, antes de programar | Fallaban: 13 al empezar y 1 añadida después |
| Todas las pruebas al terminar | 91 de 91 en verde |
| Tipos y construcción | Sin errores |
| [Guion de la demo](../pruebas-y-demo.md) §6 y vuelta a validar T-04 | Completo en un navegador simulado |
| Sensor con lecturas simuladas: golpe sin red, corte de datos y recuperación | Correcto en un navegador simulado; sin datos, el servidor lo dio por desconectado unos 27 s después de decirlo la pantalla |
| Sensor y gestión | Vistos en capturas de Chrome sin ventana |
| Móviles reales, lector de pantalla y personas | **Sin probar** |

## Queda abierto

| Asunto | Dónde sigue |
|---|---|
| No se sabe si un móvil real sigue dando lecturas estando quieto. Si dejara de hacerlo, el sensor dejaría de dar señal y el paso se retiraría | M-06 en [IT-05](it-05-campo.md) |
| Armado solo para simular también permite validar y «sigue igual», para poder recuperar la demo | Quitarlo antes de un piloto |
| Los eventos sin enviar se guardan en el móvil y solo salen con la página del sensor abierta. Con un PIN antiguo se quedan en la cola | [F-23](../fallos.md#f-23), [IT-10](it-10-pantallas-y-carteles.md) |
| Mientras un aviso de sensor siga abierto y no se mida el tramo, repetir el evento no vuelve a sonar en gestión | Aceptado |
| El dato del cruce se conserva y la API lo admite, pero no se pide ni se usa | [S-04](../especificaciones.md#s-04-cierre-por-sentido) |

## Terminada cuando

- [x] DEC-10 a DEC-12 decididas.
- [x] A-39 a A-44 en verde, junto con las anteriores.
- [x] `npm run build` sin errores.
- [x] [Guion de la demo](../pruebas-y-demo.md) §6 completo (en navegador simulado).
- [x] [API](../arquitectura.md), [fallos](../fallos.md) y [estado](../estado.md) actualizados.
- [ ] Probado por otra persona.
- [x] Commit `764b1f3`.

## Registro

| Tarea | Commit | Pruebas | Desviaciones |
|---|---|---|---|
| TA-31 | `764b1f3` | A-39 | El formulario de validar dice con qué fecha se publicará |
| TA-32 | `764b1f3` | A-40 | Ninguna |
| TA-33 | `764b1f3` | A-41 | Si las lecturas se cortan con el sensor armado, lo dice y deja de dar señal. Un sensor armado sin declarar detección figura sin ella |
| TA-34 | `764b1f3` | A-42 | La respuesta de error de la web conserva el código, para descartar solo los eventos que el servidor no admite |
| TA-36 | `764b1f3` | A-44 | A-26 y la parte del cruce de A-21 quedan sustituidas por A-44 |
| TA-35 | `764b1f3` | A-43 | Tras medir el tramo, el mismo evento vuelve a avisar |
