# IT-00 · Prototipo base

| Estado | Fechas | Commit |
|---|---|---|
| Hecha | 27 y 28 de noviembre | `67a928f` |

Registro reconstruido a partir del código y su documentación.

## Objetivo

Un recorrido de punta a punta de la propuesta, con datos ficticios sobre el caso de la calle Reyes Católicos.

## Entregado

| Área | Contenido |
|---|---|
| Dominio | Estados del tramo, reglas R-00 a R-03, R-05, R-10, R-13, R-17, R-20 y R-21, rutas por preferencias y en los dos sentidos |
| Servidor | Node con estado en memoria, PIN, límites de uso, vigilancia de caducidad, sensores y plazos |
| Público | Aviso previo, punto por código, preferencias, lectura fácil, voz, alto contraste, avisos y ayuda |
| Gestión | Medir, validar, «sigue igual», aviso urgente por tramo, cierres, avisos recibidos |
| Simulado | Sensor de valla y aviso sonoro con móviles, notificación y orden de trabajo |
| Impresión | Carteles con QR |

## Comprobado

50 pruebas automáticas en verde en la revisión del 28/11.

## Quedó fuera

Pruebas en móviles reales, lectores de pantalla y personas; modos de publicación; persistencia. Detalle en [estado](../estado.md).
