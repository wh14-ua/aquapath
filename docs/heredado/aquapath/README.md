# Documentación de implementación

Para seguir desarrollando AquaPath a partir del prototipo. Escrita el **28 de noviembre de 2026** sobre la [propuesta 2.3](../../AquaPath_propuesta_final.md) y el código del commit `67a928f`.

## Situación en una pantalla

| Tema | Estado |
|---|---|
| Recorrido de punta a punta | Funciona: punto público, preferencias, rutas, gestión, avisos, sensor y aviso sonoro simulados, carteles |
| Pruebas automáticas | 111 de 111 en verde, comprobación de tipos sin errores y web que se construye (Node 20.20.2) |
| Fallos encontrados | [30](fallos.md). Corregidos 29 en el programa; **F-29 queda como límite declarado**. Los paneles siguen sin flechas |
| Móviles reales, lectores de pantalla, impresión y personas | Sin probar |
| Entrega | **Lunes 30/11, 13:00** · pitch **martes 1/12, 10:00** |

**Siguiente paso:** abrir la fase de pruebas con la [hoja de campo](iterations/it-05-campo.md) e [IT-07](iterations/it-07-validacion.md).

## Documentos

| Documento | Responde a |
|---|---|
| [Estado y trazabilidad](estado.md) | ¿Qué parte de la propuesta está hecha y qué no se puede afirmar todavía? |
| [Fallos del prototipo](fallos.md) | ¿Qué falla, cómo se reproduce y cómo se arregla? |
| [Plan de trabajo](plan.md) | ¿Qué se hace ahora, en qué orden, quién y qué se recorta? |
| [Iteraciones](iterations/README.md) | ¿Qué toca en cada bloque, cómo se comprueba y qué pasó? |
| [Especificaciones](especificaciones.md) | ¿Cómo se construye lo que falta? |
| [Arquitectura y API](arquitectura.md) | ¿Cómo está hecho hoy por dentro? |
| [Estética](estetica.md) | ¿Qué colores se usan, de dónde salen y qué no se puede cambiar? |
| [Guía de desarrollo](desarrollo.md) | ¿Cómo arranco, cambio algo y lo compruebo? |
| [Pruebas, demo y entrega](pruebas-y-demo.md) | ¿Cómo se valida, se enseña y se entrega? |
| [Decisiones, pendientes y piloto](decisiones.md) | ¿Qué hay que decidir o confirmar y qué viene después? |
| Entrega: [protocolo](entrega/protocolo.md) y [coste por obra](entrega/coste.md) | ¿Quién resuelve cada situación y cuánto costaría? (borradores) |

## Por rol

Los roles son los del [plan inicial](../../docs/09-plan-de-desarrollo.md) §2.

| Rol | Empezar por |
|---|---|
| A · Backend | [Arquitectura](arquitectura.md) |
| B · Computación | Fallo F-05 y [guía de desarrollo](desarrollo.md) |
| C · Frontend | [Pruebas de accesibilidad](iterations/it-07-validacion.md) |
| D · Móvil | [Pruebas en móviles](iterations/it-05-campo.md) |
| E · Co-diseño | [Pruebas, demo y entrega](pruebas-y-demo.md) y [estado](estado.md) §3 |

## Relación con `docs/` de la raíz

[`../../docs/`](../../docs/README.md) contiene el análisis y el **diseño completo** (normativa, hardware, NaviLens, accesibilidad). Esta carpeta describe **lo construido y lo que falta**. Aquí no se repite aquello: se enlaza.

| Si hay contradicción sobre | Manda |
|---|---|
| Qué se promete a la persona usuaria | La propuesta final |
| Cifras normativas | [03 Normativa](../../docs/03-normativa-y-reglas.md), contrastando con el BOE |
| Qué hace hoy el programa | El código y sus pruebas, y después esta carpeta |
| Diseño futuro (Supabase, roles, hardware) | `docs/` de la raíz |

Las menciones a `docs/NN-...` en los comentarios del código se refieren a la carpeta de la raíz.

## Mantenerla al día

Al cerrar un fallo o una tarea, actualizar en el mismo cambio [fallos](fallos.md), el registro de su [iteración](iterations/README.md) y la fila correspondiente de [estado](estado.md). Si cambia una ruta de la API o un estado, [arquitectura](arquitectura.md).
