# IT-10 · Carteles, pantallas y coherencia

| Estado | Ventana | Roles | Depende de |
|---|---|---|---|
| Hecha el 28/11, **sin revisión de otra persona** | Sábado 28/11 por la noche a domingo por la mañana (adelantada al sábado por la tarde), antes de imprimir en [IT-05](it-05-campo.md) | C, D y E | [IT-09](it-09-vigencia-y-sensor.md) |

## Objetivo

Que los carteles se puedan imprimir bien, que las pantallas no confundan y que los documentos prometan solo lo que hay.

Fallos hallados en la revisión descrita en [IT-09](it-09-vigencia-y-sensor.md).

## Decisiones

| Decisión | Aprobada el 28/11, al empezar |
|---|---|
| [DEC-13](../decisiones.md): filtro de pendiente | Se añade el control, con «No lo necesito» y 6 %; confirmar los valores con la persona co-diseñadora |
| [DEC-14](../decisiones.md): sitio para girar | Antes de la entrega, declarar que es un dato fijo de cada punto y cambiar la etiqueta del campo. Medirlo por punto, en el piloto |

## Tareas

| Orden | Tarea | Fallo | Archivos | Tam. | Prueba |
|---|---|---|---|---|---|
| 1 | TA-37 Poder escribir la dirección de los carteles | [F-21](../fallos.md#f-21) | `Carteles.tsx` | P | A-45 |
| 2 | TA-38 No imprimir datos sin confirmar | [F-22](../fallos.md#f-22) | `Carteles.tsx` | P | A-46 |
| 3 | TA-39 Sensor con PIN antiguo | [F-23](../fallos.md#f-23) | `Sensor.tsx`, `Gestion.tsx`, `api.ts` | P | A-47 |
| 4 | TA-40 Aviso de conexión en gestión | [F-24](../fallos.md#f-24) | `Gestion.tsx` | P | A-48 |
| 5 | TA-41 Copia envejecida con la pantalla abierta | [F-25](../fallos.md#f-25) | `api.ts` | P | A-49 |
| 6 | TA-42 Peligro sin revisar sin verde | [F-26](../fallos.md#f-26) | `Punto.tsx`, `estilos.css` | P | A-50 |
| 7 | TA-43 Foco en el formulario de aviso y ayuda | [F-27](../fallos.md#f-27) | `Punto.tsx` | P | A-51 |
| 8 | TA-44 Preferencia de pendiente | [F-28](../fallos.md#f-28) | `Punto.tsx` | P | A-52 |
| 9 | TA-45 Sitio para girar | [F-29](../fallos.md#f-29) | `Gestion.tsx`, documentos | P | - |
| 10 | TA-46 Observaciones menores | [Fallos](../fallos.md#observaciones-menores) | Varios | M | - |
| 11 | TA-47 Documentos al día | - | `docs/`, README | P | - |

Todos son de gravedad media.

## Pasos

| Tarea | Qué hacer |
|---|---|
| TA-37 | Quitar la barra final al formar la dirección del QR, no al teclear. Avisar si la dirección es `localhost` |
| TA-38 | Sin conexión o comprobando: explicar por qué y no dibujar los paneles, para que tampoco salgan con el menú de imprimir |
| TA-39 | Ante un 401, olvidar el PIN, dejar de consultar y pedirlo otra vez. Mostrar «Salir» aunque no haya datos |
| TA-40 | Separar el error de conexión del de una acción y borrar el primero al volver la red. Mientras dure, decir de qué hora son los datos |
| TA-41 | Al volver a la pestaña, o con una copia de más de 10 s, tratarla como «comprobando» y pedirla de nuevo |
| TA-42 | Si el recorrido tiene un aviso de peligro, usar el estilo de cuidado; en «Desde aquí», decirlo en el paso afectado y quitar el verde |
| TA-43 | Al abrir, llevar el foco al título del formulario; al cerrar, devolverlo al botón |
| TA-44 | Selector «Pendiente máxima» que rellene `pendienteMaxPct`; incluirlo en «Borrar mis preferencias» |
| TA-45 | Según DEC-14 |
| TA-46 | Por orden: longitud del vallado tomada del tramo; aviso de cierre que reaparece si sigue sin asegurar; resto si sobra tiempo |

### TA-47 · Documentos al día

| Documento | Qué no coincidía al abrir la iteración |
|---|---|
| [IT-06](it-06-gestion-y-vigencia.md) y [mapa](README.md) | Dicen «sin commit»; es `faac867` |
| [README](../../README.md), guion de la demo | Distinto de [pruebas](../pruebas-y-demo.md) §6: sin aviso de una persona ni aviso urgente |
| [Arquitectura](../arquitectura.md) | La cabecera remite al commit `67a928f` |
| [Estética](../estetica.md) | Habla de 50 pruebas |
| [Guía de desarrollo](../desarrollo.md) | Nombra la carpeta `aquapath/` |

## Pruebas

Definidas en [pruebas](../pruebas-y-demo.md) §2: A-45 a A-52. Las observaciones menores tienen cuatro pruebas de servidor sin identificador.

## Comprobación a mano

| Hacer | Ver |
|---|---|
| Borrar la dirección de Carteles y escribir `http://192.168.1.5:3000` | Queda tal cual y los códigos la usan; con `localhost` sale un aviso |
| Parar el servidor y abrir Carteles | No hay paneles que imprimir y se explica |
| Reiniciar el servidor sin fijar el PIN con el sensor abierto | Pide el PIN y deja entrar con el nuevo |
| Cortar y recuperar la red en gestión | El aviso de conexión desaparece solo |
| Bloquear el móvil unos minutos y desbloquearlo | «Comprobando» antes de dar nada por vigente |
| Avisar de peligro en T-04 y abrir `C-0003` | Nada en verde para ese paso |
| «Pedir ayuda» con lector de pantalla | Anuncia el formulario |
| Elegir una pendiente máxima | La ruta respeta el límite o dice que no hay alternativa |

## Comprobado

| Qué | Resultado |
|---|---|
| Pruebas nuevas o cambiadas, antes de programar | Fallaban las 18 |
| Todas las pruebas al terminar, tres veces seguidas | 108 de 108 en verde |
| Tipos y construcción | Sin errores |
| [Guion de la demo](../pruebas-y-demo.md) §6 y vuelta a validar T-04 | Completo en un navegador simulado |
| Carteles en PDF, sin flechas, con flechas de muestra y con T-03 cortado | 11 páginas en los tres casos. Solo se contaron las páginas |
| Punto con peligro avisado y carteles, con y sin servidor | Vistos en capturas de Chrome sin ventana |
| Móviles reales, impresión en papel, lector de pantalla y personas | **Sin probar** |

## Queda abierto

| Asunto | Dónde sigue |
|---|---|
| El 6 % de pendiente máxima es un valor sin confirmar | DEC-13, con la persona co-diseñadora |
| El sitio para girar de cada punto sigue siendo un dato fijo que no se puede cambiar desde gestión | [F-29](../fallos.md#f-29), piloto |
| Al volver a la pestaña, la pantalla dice un instante «sin confirmar». No se sabe cómo lo anuncia un lector de pantalla | X-03 en [IT-07](it-07-validacion.md) |
| No se ha probado a bloquear un móvil real | M-20 en [IT-05](it-05-campo.md) |
| Observaciones menores anteriores, señales con decimales y teléfonos sin enlace (el teléfono es ficticio) | [Fallos](../fallos.md#observaciones-menores) |

## Terminada cuando

- [x] DEC-13 y DEC-14 decididas.
- [x] A-45 a A-52 en verde, junto con las anteriores.
- [x] `npm run build` sin errores.
- [x] [Fallos](../fallos.md) y [estado](../estado.md) actualizados.
- [ ] Probado por otra persona.
- [x] Commit `7955a29`.

## Registro

| Tarea | Commit | Pruebas | Desviaciones |
|---|---|---|---|
| TA-37 | `7955a29` | A-45 | Avisa también si la dirección no empieza por `http`, y descarta códigos QR de direcciones a medio escribir |
| TA-38 | `7955a29` | A-46 | Los controles siguen a la vista; en lugar de los paneles sale el motivo, también al imprimir |
| TA-39 | `7955a29` | A-47 | Se dice que el PIN ya no vale. El sensor conserva sus eventos sin enviar |
| TA-40 | `7955a29` | A-48 | El sensor también borra su aviso de conexión al recuperarla |
| TA-41 | `7955a29` | A-49 | Una respuesta que llegue tarde ya no sustituye a una más nueva |
| TA-42 | `7955a29` | A-50 | Un peligro sin paso elegido marca todos los del punto. No hizo falta cambiar `estilos.css` |
| TA-43 | `7955a29` | A-51 | Si el formulario ya está abierto, el foco vuelve a él |
| TA-44 | `7955a29` | A-52 | Ninguna |
| TA-45 | `7955a29` | En «mide, justifica y valida» | Etiqueta «dentro del tramo» y explicación de qué hacer si un punto pierde el sitio |
| TA-46 | `7955a29` | Cuatro de servidor | Hechas: longitud del vallado, cierre que vuelve a avisar, tarea del aviso urgente de un tramo, validar solo lo que se ve y respuestas tardías |
| TA-47 | `7955a29` | - | IT-09 consta con su commit `764b1f3` |
