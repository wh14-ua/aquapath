# Fallos del prototipo

Revisión del 28 de noviembre de 2026 sobre el commit `67a928f`. En esa revisión las 50 pruebas pasaban y ninguna cubría estos casos. El mismo día se corrigieron F-01, F-02 y F-04, y F-05 en parte (IT-03), y después F-03, F-06, F-09 y F-13 (IT-04). Al preparar la IT-05 aparecieron F-14 y F-15, medidos sobre los carteles en PDF y corregidos. La IT-06 corrigió F-07, F-08, F-10, F-11 y F-12, y dejó abierto en parte F-05.

La revisión de las iteraciones 00 a 06 sobre el commit `faac867`, también el 28/11, añadió F-16 a F-29. Las 84 pruebas pasaban y ninguna cubría estos casos. Se repartieron entre [IT-09](iterations/it-09-vigencia-y-sensor.md) e [IT-10](iterations/it-10-pantallas-y-carteles.md). La IT-09 corrigió el mismo día F-16 a F-20 y cerró F-05, y la IT-10, F-21 a F-28. **F-29 queda como límite declarado.** Al redactar el protocolo apareció F-30, corregido el mismo día.

**Cómo se comprobó:** F-01 a F-12 se reprodujeron ejecutando el código con scripts temporales (dominio, servidor y pantallas en un navegador simulado), que no se han guardado en el repositorio. F-13 se ha visto leyendo el código. F-16 a F-29 se reprodujeron igual, con scripts temporales contra el servidor y en un navegador simulado; lo visto solo en el código se indica. Nada se ha probado en móviles reales.

**Gravedad.** Alta: puede llevar a una persona a un paso que no le sirve, dejar sin vigilancia un paso o contradecir en la demo una promesa central. Media: corregir antes de presentarlo como cumplido.

| Id | Fallo | Gravedad | Prueba nueva | Estado |
|---|---|---|---|---|
| [F-01](#f-01) | Ofrece como alcanzable un punto donde no se puede dar la vuelta | Alta | A-22 | Corregido |
| [F-02](#f-02) | Un aviso de peligro sin paso elegido nunca retira nada | Alta | A-23 | Corregido |
| [F-03](#f-03) | No muestra avisos sin revisar que están más adelante en la ruta | Alta | A-24 | Corregido |
| [F-04](#f-04) | Marcar la valla como inestable no impide validar | Alta | A-25 | Corregido |
| [F-05](#f-05) | El aviso sonoro puede anunciar un cruce que no está allí | Alta | A-44 | Corregido: sin cruce hasta S-04 |
| [F-06](#f-06) | Sin conexión sigue diciendo «Puedes seguir hacia» | Alta | A-27 | Corregido |
| [F-07](#f-07) | La copia guardada se muestra como vigente antes de confirmarla | Media | A-28 | Corregido |
| [F-08](#f-08) | El aviso previo no comprueba la caducidad ni da fecha | Media | A-29 | Corregido |
| [F-09](#f-09) | El sensor dice «Armado» aunque el servidor no lo sepa | Alta | A-30 | Corregido |
| [F-10](#f-10) | Se puede validar con el sensor en mantenimiento | Media | A-31 | Corregido |
| [F-11](#f-11) | Acepta medidas imposibles y pierde los decimales con coma | Media | A-32 | Corregido |
| [F-12](#f-12) | Un cierre sin asegurar no escala | Media | A-33 | Corregido |
| [F-13](#f-13) | Todos los paneles impresos llevan la misma flecha | Alta | A-34 | Corregido; faltan las flechas |
| [F-14](#f-14) | Los carteles se imprimían con letra mucho menor de la exigida | Alta | Medida en PDF | Corregido; falta en papel |
| [F-15](#f-15) | Solo la primera hoja impresa iba rotulada como demostración | Media | A-38 | Corregido |
| [F-16](#f-16) | Validar una medición antigua la fecha como recién revisada | Alta | A-39 | Corregido |
| [F-17](#f-17) | «Sigue igual» renueva un tramo con el sensor en mantenimiento | Alta | A-40 | Corregido |
| [F-18](#f-18) | El sensor queda «Armado» sin datos de movimiento | Alta | A-41 | Corregido |
| [F-19](#f-19) | Un golpe detectado durante un corte de red se pierde | Alta | A-42 | Corregido |
| [F-20](#f-20) | Los avisos repetidos se acumulan y pueden borrar uno de peligro abierto | Media | A-43 | Corregido |
| [F-21](#f-21) | No se puede teclear la dirección de los carteles | Media | A-45 | Corregido |
| [F-22](#f-22) | Se imprimen carteles con datos sin confirmar | Media | A-46 | Corregido |
| [F-23](#f-23) | Un PIN antiguo en el sensor bloquea el acceso | Media | A-47 | Corregido |
| [F-24](#f-24) | El aviso «Sin conexión» de gestión no desaparece | Media | A-48 | Corregido |
| [F-25](#f-25) | Una copia envejecida sigue como vigente con la pantalla abierta | Media | A-49 | Corregido |
| [F-26](#f-26) | Un recorrido con peligro avisado sale en verde | Media | A-50 | Corregido |
| [F-27](#f-27) | El formulario de aviso o ayuda se abre sin llevar el foco | Media | A-51 | Corregido |
| [F-28](#f-28) | No hay control para la preferencia de pendiente | Media | A-52 | Corregido |
| [F-29](#f-29) | El sitio para girar medido no influye en las rutas | Media | - | **Límite declarado** |
| [F-30](#f-30) | Los avisos del sensor y los de peatones sin peligro no tienen plazo ni escalan | Media | A-53 | Corregido |

## F-01

> **Corregido (IT-03).** Quien necesita girar solo recibe como válido un punto con sitio para girar, o desde el que llegue a otro sin volver atrás. Lo que sigue describe el fallo original.

**Puntos alcanzables sin sitio para girar.** [`rutas.ts`](../src/dominio/rutas.ts), cálculo de `alcanzables` al final de `calcularRuta`.

- **Reproducir:** cerrar T-02 y T-03; en `C-0001`, anchura 90 cm y «Necesito sitio para dar la vuelta», destino Seguridad Social.
- **Pasa:** «Puedes llegar hasta: Churruca, acera A», mientras la lista «Desde aquí» dice que no se siga porque no hay sitio para dar la vuelta.
- **Debe:** no ofrecer ese punto. Es el caso del portal de la propuesta.
- **Causa:** el recorrido de puntos alcanzables ignora `necesitaGiro`. `opcionesDesde` solo mira un tramo más allá, así que dos fondos de saco seguidos pasarían como aptos.
- **Arreglo:** con `necesitaGiro`, un punto solo vale si tiene `espacioGiro` o desde él se llega, sin volver atrás, a uno que lo tenga. Usar la misma función en `alcanzables`, `opcionesDesde` y la comprobación del destino, que hoy además devuelve la lista vacía.

## F-02

> **Corregido (IT-03, DEC-02).** Sin paso elegido se retiran todos los del punto, y el formulario lo avisa. Puede causar cierres innecesarios: medirlos. Lo que sigue describe el fallo original.

**Peligro sin tramo.** [`app.ts`](../servidor/app.ts) solo retira si `i.peligro && i.tramo`, y el formulario deja por defecto «En este punto».

- **Reproducir:** avisar de una zanja con «Hay peligro» sin cambiar «¿En qué paso?» y dejar pasar el plazo.
- **Pasa:** se marca «escalado» y los seis tramos siguen validados.
- **Debe:** «Un aviso de peligro que nadie revise en plazo retira el tramo» (§8 de la propuesta).
- **Arreglo recomendado:** sin tramo, retirar todos los que tocan ese punto (DEC-02).

## F-03

> **Corregido (IT-04).** Se muestran antes de la ruta los avisos de todo el recorrido, con el paso al que afectan, se leen en voz y figuran en el aviso previo. Lo que sigue describe el fallo original.

**Avisos fuera de la vista.** [`Punto.tsx`](../src/web/paginas/Punto.tsx) solo filtraba los avisos del punto actual y sus tramos vecinos. [`Obras.tsx`](../src/web/paginas/Obras.tsx) no usaba `avisosSinRevisar`.

- **Reproducir:** avisar de peligro en T-04 y abrir `C-0001`.
- **Pasa:** la ruta pasa por T-04 y no se menciona.
- **Debe:** verse antes de la ruta cualquier aviso sin revisar que le afecte ([06](../../docs/06-arquitectura-software.md) §4).
- **Arreglo:** unir los avisos de los tramos y puntos de `resultado.pasos`, indicar en qué paso está cada uno, leerlos en la voz y listarlos en el aviso previo.

## F-04

> **Corregido (IT-03).** R-09, R-11 y R-12 bloquean, con una casilla por condición. Lo que sigue describe el fallo original.

**Comprobaciones sin efecto.** [`reglas.ts`](../src/dominio/reglas.ts) solo miraba altura y señales del vallado.

- **Reproducir:** medir un tramo sin marcar «Valla estable, detectable, sin aristas, con bases fuera y contraste», y validar.
- **Pasa:** valida. El README declara sin programar R-09, R-11 y R-12, pero la pantalla pide el dato y da a entender que cuenta.
- **Arreglo:** añadir las tres como `bloquea` y separar la casilla en una por requisito. Los datos de ejemplo ya las cumplen.

## F-05

> **Corregido (IT-09, DEC-11).** El aviso sonoro ya no indica por dónde cruzar: dice «Paso cortado por obras. Dé la vuelta». La indicación volverá cuando haya un aviso por extremo ([S-04](especificaciones.md#s-04-cierre-por-sentido)).
>
> Lo que sigue describe el fallo original y el arreglo parcial de la IT-03.

**Cruce equivocado.** [`publicacion.ts`](../src/dominio/publicacion.ts) comprobaba que el cruce esté validado, no que toque el cierre. [`Gestion.tsx`](../src/web/paginas/Gestion.tsx) ofrecía todos los cruces.

- **Reproducir:** cerrar T-06 (Pintor Aparicio a Portugal) y elegir T-03 (cruce en Churruca).
- **Pasa:** «Puede cruzar en esta esquina».
- **Además:** hay un solo aviso por tramo, y un cierre se oye desde dos extremos. El mensaje con cruce solo puede ser cierto en uno.
- **Arreglo:** mínimo, exigir que el cruce comparta un punto con el tramo cerrado; correcto, [S-04](especificaciones.md#s-04-cierre-por-sentido).
- **Por decidir:** hoy se anuncia el cruce aunque el cierre esté sin asegurar (DEC-04).

## F-06

> **Corregido (IT-04).** Sin conexión la lista dice «Sin confirmar» y no marca ningún paso como apto; los «No sigas» se mantienen. Lo que sigue describe el fallo original.

**Sin conexión, la lista no cambia.** [`Punto.tsx`](../src/web/paginas/Punto.tsx).

- **Reproducir:** abrir un punto y cortar la red.
- **Pasa:** arriba avisa y el recorrido dice «sin confirmar», pero «Desde aquí» mantiene «Puedes seguir hacia» en verde.
- **Debe:** «Sin conexión: nada se presenta como vigente» (§11).
- **Arreglo:** pasar `sinConexion` a la lista, cambiar el texto a «Último dato conocido» y quitar el estilo de apto. Revisar también lo que lee la voz.

## F-07

> **Corregido (IT-06).** Hasta que el servidor contesta, la copia se muestra como sin confirmar, también en voz. Lo que sigue describe el fallo original.

**Copia sin confirmar.** [`api.ts`](../src/web/api.ts) arrancaba con la copia guardada y `sinConexion = false`.

- **Reproducir:** visitar un punto y volver con una red que no contesta.
- **Pasa:** recorrido normal sin ningún aviso hasta que la petición caduca (6 s).
- **Arreglo:** un tercer estado, «comprobando», tratado como sin confirmar hasta la primera respuesta.

## F-08

> **Corregido (IT-06).** El aviso previo calcula la caducidad con la hora actual, no afirma nada sin confirmar y fecha cada línea. Lo que sigue describe el fallo original.

**Aviso previo desfasado.** [`Obras.tsx`](../src/web/paginas/Obras.tsx) usaba `t.estado` en lugar de `estadoEfectivo(t, ahora)`.

- **Reproducir:** abrir `/` sin conexión con una copia cuya vigencia ha pasado.
- **Pasa:** avisa de que puede no estar al día, pero sigue listando pasos como revisados «con limitaciones».
- **Además:** no muestra ninguna fecha de revisión (principio 5).
- **Arreglo:** usar el estado efectivo, no afirmar nada positivo sin conexión y fechar cada línea.

## F-09

> **Corregido (IT-04).** Solo dice «Armado» si el servidor lo confirma; avisa si deja de tenerlo, si pierde la comunicación o si no puede desarmar. Lo que sigue describe el fallo original.

**Armado sin armar.** [`Sensor.tsx`](../src/web/paginas/Sensor.tsx): `enviar` absorbía el error y `armar` marcaba «Armado» igualmente.

- **Reproducir:** armar sin que llegue la petición (sin red o con el servidor parado).
- **Pasa:** la pantalla dice «Armado»; el servidor no tiene sensor, ignora los latidos y nunca detectará su pérdida.
- **Arreglo:** que `enviar` devuelva si funcionó; marcar armado solo entonces, y mostrar el estado que confirma el servidor.

## F-10

> **Corregido (IT-06).** No se valida con el sensor en mantenimiento o sin señal. Quitarlo del tramo es una acción aparte y solo «armar» lo vuelve a poner (DEC-03). Lo que sigue describe el fallo original.

**Mantenimiento.** [`app.ts`](../servidor/app.ts) solo bloqueaba la validación si el sensor está armado y sin conexión.

- **Reproducir:** desarmar el sensor de un tramo, medir y validar.
- **Pasa:** valida. Basta desarmar para saltarse el bloqueo por falta de señal. Además, en mantenimiento los eventos siguen retirando el tramo ([`app.ts`](../servidor/app.ts)).
- **Debe:** no validar con el sensor en mantenimiento ([07](../../docs/07-integracion-fisico-digital.md) §5).
- **Arreglo recomendado:** bloquear si el tramo tiene sensor y no está armado y con señal; acción aparte para quitar el sensor del tramo. Mantener que los eventos retiren, que es lo prudente (DEC-03).

## F-11

> **Corregido (IT-06).** El servidor rechaza valores imposibles y «no aplica» en vallado y señalización; se admite la coma decimal. Lo que sigue describe el fallo original.

**Medidas sin límites.** [`app.ts`](../servidor/app.ts) y [`Gestion.tsx`](../src/web/paginas/Gestion.tsx).

- **Reproducir:** anchura 0, altura 0 y −1 escalones con una justificación escrita; o pendiente «1,5».
- **Pasa:** lo primero se puede validar. Lo segundo se convierte en «sin medir» y solo se nota al validar. Por la API, `vallado` y `senalizacion` con valor `no_aplica` evitan R-10, R-13 y R-20.
- **Arreglo:** rechazar en el servidor valores fuera de rango (anchuras y alturas mayores que 0, escalones enteros desde 0), aceptar la coma en los campos de un solo número y no admitir `no_aplica` en vallado y señalización mientras no haya una justificación. Los rangos no son mínimos de accesibilidad.

## F-12

> **Corregido (IT-06).** Un cierre sin asegurar durante 30 minutos crea un aviso escalado, que se resuelve al asegurarlo o reabrirlo. Lo que sigue describe el fallo original.

**Cierre olvidado.** La vigilancia de [`app.ts`](../servidor/app.ts) no miraba los cierres.

- **Reproducir:** cerrar un tramo y no confirmar nada.
- **Pasa:** horas después no hay ningún aviso. La prueba A-20 solo comprueba la mitad.
- **Debe:** quedar sin asegurar **y escalar** ([09](../../docs/09-plan-de-desarrollo.md) §7).
- **Arreglo:** guardar cuándo se cerró; pasado un plazo sin asegurar, crear un aviso de origen `sistema` y escalarlo.

## F-13

> **Corregido en el programa (IT-04).** La flecha solo se imprime si se ha comprobado para el paso que indica ese panel. **Todavía no hay ninguna rellena:** los paneles salen sin flecha hasta completar la [tabla](iterations/it-04-pantallas-y-senal.md). Lo que sigue describe el fallo original.

**Flecha fija.** [`Carteles.tsx`](../src/web/paginas/Carteles.tsx) imprimía `➜` en todos los paneles.

- **Consecuencia:** quien siga la señal sin móvil irá a la derecha aunque deba seguir recto, girar o no pasar. La señal física va primero.
- **Además:** la frase se calcula al imprimir, sin condición fija del tramo, y la referencia «1-n» está escrita en el código.
- **Arreglo:** dirección por cara de panel ([S-01](especificaciones.md#s-01-códigos-y-paneles-en-los-dos-sentidos)); sin dirección definida, no imprimir flecha.

## F-14

> **Corregido (IT-05).** Los carteles se imprimen en A3: indicación con mayúscula de 2,9 cm medida en el PDF, destino de 1,4 cm y teléfono de 0,7 cm según los estilos, y código de 8 cm. **Falta comprobarlo en papel.**

**Letra pequeña.** [`estilos.css`](../src/web/estilos.css) no fijaba tamaños de impresión.

- **Pasaba:** mayúscula de unos 0,8 cm en la indicación y 0,33 cm en el teléfono.
- **Debe:** según la distancia, 2,8 cm a 2 m, 1,4 cm a 1 m y 0,7 cm a 0,5 m ([Orden TMA/851/2021](https://www.boe.es/buscar/act.php?id=BOE-A-2021-13488), art. 41.2.b, consultado el 28/11). El artículo no dice qué altura de la letra se mide; tomamos la de las mayúsculas.
- **Consecuencia que queda:** con este tamaño no cabe una segunda lengua en la misma hoja ([S-06](especificaciones.md#s-06-valenciano-lectura-fácil-y-pictogramas)).

## F-15

> **Corregido (IT-05).** Cada hoja lleva el rótulo. Lo que sigue describe el fallo original.

**Hojas sin rótulo.** El aviso «Demostración: medidas ficticias» salía solo en la primera página impresa: un panel suelto podía tomarse por real.

## F-16

> **Corregido (IT-09).** La revisión lleva la fecha de la medición y vence 28 horas después de ella; con 28 horas o más no se valida (DEC-10). Lo que sigue describe el fallo original.

**Fecha de revisión que no es.** `validar` en [`estados.ts`](../src/dominio/estados.ts) pone `revisadoEn` y la vigencia a partir de la hora de validar y no mira la antigüedad de la medición.

- **Reproducir:** medir T-04 y validar 72 horas después.
- **Pasa:** el público ve «Revisado» con la hora actual y el paso vale 28 horas más, sin que nadie haya vuelto a la calle.
- **Debe:** toda información lleva su fecha (principio 5) y la revisión caducada deja de recomendarse.
- **Arreglo:** fechar con la medición y rechazar la que tenga 28 horas o más (DEC-10).

## F-17

> **Corregido (IT-09).** «Sigue igual» exige el sensor armado y con señal, igual que validar. Un sensor armado solo para simular cuenta como armado. Lo que sigue describe el fallo original.

**Atajo al bloqueo del sensor.** [`app.ts`](../servidor/app.ts) solo mira el sensor en `validar`, no en `sigue-igual`.

- **Reproducir:** armar el sensor de T-04, ponerlo en mantenimiento, dejar caducar el tramo y pulsar «Sigue igual».
- **Pasa:** vuelve a `validado` otras 28 horas, sin sensor.
- **Debe:** no revalidar con el sensor en mantenimiento ([F-10](#f-10), DEC-03).
- **Arreglo:** la misma comprobación en las dos acciones.

## F-18

> **Corregido (IT-09).** Solo queda armado con lecturas; si se cortan, lo dice y deja de dar señal. El modo de simulación va rotulado en el móvil y en gestión (DEC-12). **Sin probar en móviles.** Lo que sigue describe el fallo original.

**Armado sin detectar.** [`Sensor.tsx`](../src/web/paginas/Sensor.tsx) arma aunque no llegue ningún dato de movimiento: sin permiso, por HTTP o en un aparato sin sensor.

- **Reproducir:** armar en un navegador sin datos de movimiento.
- **Pasa:** «Armado», y gestión muestra «Sensor: armado». Solo la línea «Movimiento» dice que no hay datos. Los latidos continúan, así que nada retira el tramo.
- **Además (visto en el código):** si la primera lectura tarda más de 1,5 segundos, nunca se toma el reposo y no detecta nada.
- **Arreglo:** armar solo con una lectura válida; modo de simulación aparte y rotulado (DEC-12).

## F-19

> **Corregido (IT-09).** Cada evento se guarda en el móvil y se reintenta con su antigüedad mientras la página esté abierta. Una antigüedad imposible se rechaza. Lo que sigue describe el fallo original.

**Aviso perdido.** [`Sensor.tsx`](../src/web/paginas/Sensor.tsx) envía cada evento una vez. La API admite `antiguedadS`, pero no se usa.

- **Reproducir:** armar, cortar la red, dar un golpe y recuperar la red a los pocos segundos.
- **Pasa:** el tramo sigue `validado` y no hay ningún aviso. Un vuelco se reintenta mientras la inclinación continúe; un golpe, no.
- **Además:** una `antiguedadS` desmesurada responde 500.
- **Arreglo:** guardar los eventos sin enviar y reintentarlos con su antigüedad; validar el valor en el servidor.

## F-20

> **Corregido (IT-09).** Un aviso abierto por tramo y tipo hasta que se mida de nuevo; con la lista llena no se descarta ninguno con el plazo sin vencer. Lo que sigue describe el fallo original.

**Avisos sin freno.** [`app.ts`](../servidor/app.ts) crea un aviso por cada evento y recorta la lista a 300, sin mirar si siguen abiertos.

- **Reproducir:** avisar de peligro en T-06 y enviar 300 vuelcos de T-01 en 25 minutos.
- **Pasa:** el aviso de peligro desaparece y T-06 nunca se retira. Una valla tumbada repite cada 10 segundos: una sola llena la lista en 50 minutos; dos, en 25, antes del plazo de 30.
- **Arreglo:** un aviso abierto por tramo y tipo; descartar primero los resueltos.

## F-21

> **Corregido (IT-10).** La barra final se quita al formar el código, no al teclear, y se avisa si la dirección es de este ordenador o está incompleta. Lo que sigue describe el fallo original.

**La dirección no se deja escribir.** [`Carteles.tsx`](../src/web/paginas/Carteles.tsx) quita la barra final en cada pulsación.

- **Reproducir:** vaciar el campo y teclear `http://192.168.1.5:3000`.
- **Pasa:** queda `http:192.168.1.5:3000`. Pegar el texto o cambiar solo la parte central sí funciona.
- **Además:** se puede imprimir con `localhost` sin ninguna advertencia.
- **Arreglo:** limpiar al formar el código, no al escribir.

## F-22

> **Corregido (IT-10).** Sin respuesta del servidor no se dibuja ningún cartel y se explica por qué. Lo que sigue describe el fallo original.

**Carteles antiguos.** [`Carteles.tsx`](../src/web/paginas/Carteles.tsx) no mira si la copia está confirmada.

- **Reproducir:** abrir un punto, cerrar T-04, cortar la red y abrir Carteles.
- **Pasa:** el panel 1-3 dice «Sigue hasta la Seguridad Social», sin ningún aviso.
- **Debe:** nada se presenta como vigente sin conexión; lo impreso no se puede corregir solo.
- **Arreglo:** no ofrecer paneles hasta que el servidor conteste.

## F-23

> **Corregido (IT-10).** Con el PIN rechazado, el sensor y gestión dejan de consultar y lo vuelven a pedir. Lo que sigue describe el fallo original.

**Bloqueo tras reiniciar.** [`Sensor.tsx`](../src/web/paginas/Sensor.tsx) sigue consultando cada 2 segundos con el PIN que ya no vale.

- **Reproducir:** dejar abierto el sensor y reiniciar el servidor sin fijar `AQUAPATH_PIN`.
- **Pasa:** en menos de un minuto se agotan los 20 intentos y el PIN nuevo se rechaza desde ese equipo. La pantalla dice «Sin conexión con el servidor» y no tiene «Salir».
- **Arreglo:** ante un PIN rechazado, olvidarlo, dejar de consultar y pedirlo.

## F-24

> **Corregido (IT-10).** El fallo de conexión se borra al volver la red y, mientras dura, dice de cuándo son los datos. Lo que sigue describe el fallo original.

**Error pegado.** En [`Gestion.tsx`](../src/web/paginas/Gestion.tsx), una carga correcta no borra el error.

- **Reproducir:** cortar la red unos segundos y recuperarla.
- **Pasa:** «Sin conexión con el servidor» sigue hasta que se hace otra acción. Durante el corte, los estados antiguos se muestran sin hora.
- **Arreglo:** estado de conexión aparte, que se borre solo.

## F-25

> **Corregido (IT-10).** Una copia de más de 10 segundos, o al volver a la pestaña, figura sin confirmar. **Sin probar en un móvil.** Lo que sigue describe el fallo original.

**Datos viejos sin marca.** [`api.ts`](../src/web/api.ts) solo marca «comprobando» antes de la primera respuesta. Variante de [F-07](#f-07).

- **Reproducir:** con un punto abierto, dejar la red sin contestar y adelantar el reloj una hora, como al desbloquear el móvil.
- **Pasa:** el recorrido figura como vigente hasta que la petición caduca (6 segundos).
- **Arreglo:** tratar como sin confirmar la copia de más de unos segundos y recargar al volver a la pestaña.

## F-26

> **Corregido (IT-10).** Con un peligro avisado, el recorrido sale con estilo de cuidado y el paso lo dice, sin verde. Lo que sigue describe el fallo original.

**Verde y peligro a la vez.** [`Punto.tsx`](../src/web/paginas/Punto.tsx) elige el estilo sin mirar los avisos pendientes.

- **Reproducir:** avisar de peligro en T-04 y abrir `C-0003`.
- **Pasa:** arriba «indica peligro»; debajo, recorrido en verde y «Puedes seguir hacia» ese paso, también en verde.
- **Debe:** el aviso no cambia el estado hasta que vence, pero la pantalla no debe invitar a seguir sin reservas.
- **Arreglo:** estilo de cuidado y mención junto al paso afectado.

## F-27

> **Corregido (IT-10).** El foco va al título del formulario y vuelve al botón al cerrar. **Sin probar con lector de pantalla.** Lo que sigue describe el fallo original.

**Formulario que no se nota.** [`Punto.tsx`](../src/web/paginas/Punto.tsx) añade el formulario debajo de los botones sin mover el foco ni anunciarlo.

- **Reproducir:** pulsar «Pedir ayuda».
- **Pasa:** el foco se queda en el botón. Se espera que falle X-04; sin probar con lector de pantalla.
- **Arreglo:** foco al título al abrir y de vuelta al botón al cerrar.

## F-28

> **Corregido (IT-10).** Se puede elegir una pendiente máxima del 6 %, valor por confirmar (DEC-13). Lo que sigue describe el fallo original.

**Pendiente sin control.** El motor admite `pendienteMaxPct` ([`rutas.ts`](../src/dominio/rutas.ts)), pero ninguna pantalla permite elegirla (visto en el código).

- **Pasa:** el [README](../README.md) y la propuesta (§7) hablan de filtrar por pendiente y nadie puede hacerlo.
- **Arreglo:** añadir el control o quitar la afirmación (DEC-13).

## F-29

> **Límite declarado (IT-10, DEC-14).** El campo se llama «dentro del tramo» y la pantalla explica que no cambia las rutas: si un punto pierde el sitio, hay que marcar sus pasos sin comprobar o cerrarlos. Medirlo por punto queda para el piloto.

**Dato de giro sin efecto.** Las rutas usan `espacioGiro` del punto, fijo en [`semilla.ts`](../src/dominio/semilla.ts); el que se mide en cada tramo no se usa. [Arquitectura](arquitectura.md) §5 lo describe.

- **Reproducir:** medir T-02, T-03 y T-04 con «Sitio para dar la vuelta: No», validar y pedir ruta a Churruca, acera B, con necesidad de giro.
- **Pasa:** se sigue ofreciendo. Si en una esquina deja de haber sitio, gestión no tiene forma de anotarlo.
- **Arreglo:** DEC-14.

## F-30

> **Corregido.** Todos los avisos tienen plazo de 30 minutos y escalan al vencer; solo los de peligro retiran pasos. Con la lista llena, los de peligro y ayuda son los últimos escalados en salir. Un aviso se atiende marcándolo como revisado: medir y validar el paso no lo cierra. Lo que sigue describe el fallo original.

**Avisos sin plazo.** [`app.ts`](../servidor/app.ts) solo pone plazo a los avisos de peligro, de ayuda, urgentes y a los cierres sin asegurar (visto en el código).

- **Pasa:** un vuelco detectado retira el paso, pero su aviso nunca figura como fuera de plazo. Lo mismo ocurre con un aviso de una persona sin «Hay peligro».
- **Debe:** la propuesta (§8) escala la falta de respuesta, también ante una valla movida; el [protocolo](entrega/protocolo.md) propone 30 minutos.
- **Arreglo:** dar plazo a todos los avisos, sin que el vencimiento retire pasos si no hay peligro.

## Observaciones menores

| Observación | Dónde |
|---|---|
| El alto contraste guardado solo se aplica al abrir un punto | `Punto.tsx` |
| Los botones «Cerrar paso» y «Marcar sin comprobar» actúan sin pedir confirmación | `Gestion.tsx` |
| Pedir ayuda comparte el límite de 10 mensajes por minuto y dirección con los avisos: en una red compartida podría rechazarse | `app.ts` |
| Reiniciar el servidor reabre todos los cierres, porque el estado vive en memoria: bloquea un piloto | `app.ts` |
| La alternativa de una excepción es texto libre: puede señalar un paso cortado o que no sirve a quien lo lee. Se muestra como «sin comprobar» | `publicacion.ts` |
| Todas las pestañas comparten el título «AquaPath» | `index.html` |
| Las señales del vallado se separan por comas: no admiten decimales con coma (visto en el código) | `Gestion.tsx` |
| Los teléfonos son texto, no enlaces para llamar | `Punto.tsx`, `Obras.tsx` |

**Resueltas en la IT-10:** la longitud del vallado es la del tramo; dar por revisado un cierre sin asegurar no lo silencia; el aviso urgente de un tramo crea su tarea; no se valida una medición distinta de la que se ve; y una respuesta tardía no sustituye a una más nueva.
