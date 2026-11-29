# IT-06 · Gestión y vigencia

| Estado | Ventana | Roles | Depende de |
|---|---|---|---|
| Hecha el 28/11, **sin revisión de otra persona** | Domingo 9:00 a 16:00 (adelantada al sábado desde las 14:57) | A, B, C y D | [IT-03](it-03-rutas-y-avisos.md) e [IT-04](it-04-pantallas-y-senal.md) |

## Objetivo

Que la vigencia, el aviso urgente y la validación hagan lo que dice la propuesta.

## Decisiones

Se programó la recomendación sin una aprobación expresa: **confirmarlas**.

| Decisión | Programado |
|---|---|
| [DEC-03](../decisiones.md): sensor en mantenimiento | Bloquea validar; sus eventos siguen retirando |
| [DEC-06](../decisiones.md): dónde se declara el paso seguro | Al validar, con nombre |

## Hecho

| Tarea | Qué | Cambio | Prueba |
|---|---|---|---|
| TA-13 | [S-02](../especificaciones.md#s-02-aviso-urgente-por-punto) | Botón de aviso urgente por punto; «solo aviso» aunque haya una salida cerrada | A-35 |
| TA-12 | [F-07](../fallos.md#f-07), [F-08](../fallos.md#f-08) | Sin respuesta del servidor nada se da por vigente; aviso previo fechado y con caducidad | A-28, A-29 |
| TA-15 | [F-11](../fallos.md#f-11) | Cifras imposibles rechazadas; coma decimal | A-32 |
| TA-14 | [S-03](../especificaciones.md#s-03-declaración-al-validar) | Declaración y nombre al validar | A-36 |
| TA-16 | [F-10](../fallos.md#f-10), [F-12](../fallos.md#f-12) | Sensor en mantenimiento bloquea y se puede quitar; cierre sin asegurar escala | A-31, A-33 |
| TA-17 | [S-05](../especificaciones.md#s-05-hasta-dónde-llegar-y-alternativa) | Hasta dónde llegar, con sus avisos, y alternativa «sin comprobar» | A-37 |

## Comprobado

| Qué | Resultado |
|---|---|
| Pruebas nuevas o cambiadas antes de programar | Fallaban las 16 |
| Todas las pruebas al terminar | 84 de 84 en verde |
| Tipos y construcción | Sin errores |
| [Guion de la demo](../pruebas-y-demo.md) §6, con el botón de aviso urgente | Completo en un navegador simulado |
| Punto sin alternativa, aviso previo, gestión y validación | Vistos en capturas de Chrome sin ventana |
| Móviles reales, tiempo del aviso urgente (A-14) y personas | **Sin probar** |

## Comprobación a mano

| Hacer | Ver |
|---|---|
| Cerrar T-04; en `C-0001`, 90 cm y «dar la vuelta» | «Puedes llegar hasta Churruca, acera B, a 75 metros» con sus avisos |
| «Obra urgente» en Óscar Esplá y abrir `C-0001` | «Hay una obra. Este paso no está comprobado» |
| Medir un tramo con pendiente «1,5» y validar sin marcar la declaración | Se entiende la coma y no deja validar |
| Cerrar un paso y esperar 30 minutos sin confirmar | Aviso «Cierre sin asegurar», escalado |

## Queda abierto

| Asunto | Dónde sigue |
|---|---|
| La alternativa es texto libre y puede señalar algo que no sirve: al cerrar T-04 se sigue nombrando la acera B | Decidir si se muestra en la ruta ([S-05](../especificaciones.md#s-05-hasta-dónde-llegar-y-alternativa)) |
| El nombre de quien declara no se comprueba | Roles, en el piloto |
| Portales intermedios | [S-05](../especificaciones.md#s-05-hasta-dónde-llegar-y-alternativa) |
| Aviso urgente sin cronometrar | M-16 en [IT-05](it-05-campo.md) |

## Terminada cuando

- [x] Cada tarea tiene su prueba en verde.
- [x] El paso 6 de la demo es un solo botón.
- [x] [API](../arquitectura.md) §6 y parámetros §7 actualizados.
- [x] [Estado](../estado.md) y [fallos](../fallos.md) actualizados.
- [ ] DEC-03 y DEC-06 confirmadas.
- [ ] Probado por otra persona.
- [x] Commit `faac867`.

## Registro

| Tarea | Commit | Pruebas | Desviaciones |
|---|---|---|---|
| TA-13 | `faac867` | A-35 | Categorías internas `urgente` y `cierre`; esas tareas no salen en los avisos públicos |
| TA-12 | `faac867` | A-28, A-29 | Ninguna |
| TA-15 | `faac867` | A-32 | Ninguna |
| TA-14 | `faac867` | A-36 | La función de validar exige la declaración; ajustadas las pruebas que validaban |
| TA-16 | `faac867` | A-31, A-33 | Un latido o un «desarmar» tardíos ya no recrean un sensor quitado |
| TA-17 | `faac867` | A-37 | Solo se ofrece un punto si acerca al destino, y con el recorrido y sus avisos |
