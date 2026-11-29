# IT-03 · Rutas y avisos seguros

| Estado | Ventana | Roles | Depende de |
|---|---|---|---|
| Hecha el 28/11, **pendiente de revisión por otra persona** | Sábado 14:30 a 18:00 (empezada a las 14:23) | B y A | [IT-02](it-02-estetica.md) |

## Objetivo

Que el programa no recomiende, anuncie ni deje abierto un paso que no sirve.

## Decisiones

| Decisión | Resultado |
|---|---|
| [DEC-02](../decisiones.md): un peligro sin paso elegido | Aprobada: retira todos los pasos del punto |
| [DEC-04](../decisiones.md): cruce con el cierre sin asegurar | Aprobada: no se anuncia |

## Hecho

| Tarea | Fallo | Cambio | Archivos | Prueba |
|---|---|---|---|---|
| TA-02 | [F-04](../fallos.md#f-04) | R-09, R-11 y R-12 bloquean; una casilla por condición | `reglas.ts`, `Gestion.tsx` | A-25 |
| TA-03 | [F-05](../fallos.md#f-05) | Solo cruces contiguos y con el cierre asegurado | `publicacion.ts`, `Gestion.tsx` | A-26 |
| TA-04 | [F-02](../fallos.md#f-02) | Sin paso elegido se retiran los del punto, y se avisa en el formulario | `app.ts`, `Punto.tsx` | A-23 |
| TA-01 | [F-01](../fallos.md#f-01) | Con necesidad de giro no se ofrecen fondos de saco, tampoco varios seguidos | `rutas.ts` | A-22 |

Además, más separación entre casillas en `estilos.css`.

## Comprobado

| Qué | Resultado |
|---|---|
| Siete pruebas nuevas antes de cambiar el código | Fallaban las siete |
| Todas las pruebas al terminar | 57 de 57 en verde |
| Tipos y construcción | Sin errores |
| [Guion de la demo](../pruebas-y-demo.md) §6, pasos de la web | Completo en un navegador simulado |
| Fondo de saco, valla no detectable, cruce de T-06 y aviso sin paso | Correctos en un navegador simulado |
| Formularios cambiados | Vistos en capturas de Chrome sin ventana |
| Móviles reales y personas | **Sin probar** |

## Comprobación a mano

| Hacer | Ver |
|---|---|
| Cerrar T-02 y T-03; en `C-0001`, 90 cm y «dar la vuelta» | No ofrece llegar a Churruca |
| Medir un tramo sin marcar «Fácil de detectar» | No deja validar y cita R-09 |
| Cerrar T-06 | No ofrece ningún cruce |

## Queda abierto

| Asunto | Dónde sigue |
|---|---|
| Un solo aviso sonoro para los dos extremos de un cierre | [S-04](../especificaciones.md#s-04-cierre-por-sentido) |
| Al cerrar T-04 se ofrece T-02, que cruza en el otro extremo. En la demo, dejar «Ninguno» | [F-05](../fallos.md#f-05), S-04 |
| Si la ruta más corta no permite girar en el destino, no se prueba otra que sí: responde que no hay alternativa | Sin asignar; peca de prudente |

## Terminada cuando

- [x] A-22, A-23, A-25 y A-26 en verde, junto con las 50 anteriores.
- [x] `npm run build` sin errores.
- [x] El guion de la demo sigue funcionando (en navegador simulado; en móviles, [IT-05](it-05-campo.md)).
- [x] F-01, F-02 y F-04 marcados en [fallos](../fallos.md); F-05, en parte.
- [ ] Probado por otra persona.
- [x] Commit, junto con IT-02.

## Registro

| Tarea | Commit | Pruebas | Desviaciones |
|---|---|---|---|
| TA-02 | Conjunto con IT-02 | A-25 | Las casillas de señalización también se agrupan |
| TA-03 | Conjunto con IT-02 | A-26, dos casos | Añadido DEC-04; ajustada la prueba de pantalla A-21 para asegurar el cierre |
| TA-04 | Conjunto con IT-02 | A-23 | Ninguna |
| TA-01 | Conjunto con IT-02 | A-22, tres casos | Añadido el caso del destino sin sitio para girar |

No se usó una rama por tarea: IT-02 seguía sin commit y todo se guardó en un solo commit en `main`.
