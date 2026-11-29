# IT-08 · Cierre, entrega y pitch

| Estado | Ventana | Roles | Depende de |
|---|---|---|---|
| En curso: borradores de TA-22 y TA-23 | Sábado a martes 1/12 | Todo el equipo | El código, de [IT-07](it-07-validacion.md) |

## Objetivo

Entregar el **lunes 30 antes de las 11:00** (límite 13:00) y defender el **martes 1 a las 10:00**.

## En paralelo desde el sábado

| Tarea | Rol | Qué | Antes de |
|---|---|---|---|
| TA-25 | E | Permiso para plano y fotos; pedir de paso los colores oficiales | Dom 12:00 |
| TA-26 | E | Autorización escrita de NaviLens, o rótulo de sustitución | Dom 12:00 |
| TA-21 | E, B | Medir el caso o declarar medidas ficticias | Dom 18:00 |
| TA-22 | A | Coste por obra con la [plantilla](../decisiones.md) §4. [Borrador](../entrega/coste.md) | Dom 20:00 |
| TA-23 | D, E | Protocolo de una página. [Borrador](../entrega/protocolo.md) | Dom 20:00 |
| TA-24 | B | Estado del arte con fuentes | Dom 20:00 |

### Borradores del 28/11

Ninguno está revisado por otra persona.

| Tarea | Hecho | Falta |
|---|---|---|
| [TA-22](../entrega/coste.md) | Cuatro perfiles con supuestos, fuentes y variaciones; se recalcula con `npx tsx docs/entrega/coste.ts` | Presupuestos de panel, placa, franja, pavimento y aviso sonoro; tiempos medidos; cantidades confirmadas; licencia de NaviLens. Llevarlo a la propuesta (TA-30) |
| [TA-23](../entrega/protocolo.md) | Roles, situaciones, plazos y qué hace hoy el prototipo. Cabe en una A4, comprobado en PDF | Revisión de D y E, y confirmación de la entidad sobre guardia, apoyo presencial y plazos |

Al redactar el protocolo apareció [F-30](../fallos.md#f-30), avisos sin plazo. Corregido el 28/11 (TA-48, A-53); sin revisión de otra persona.

## Después de congelar

| Orden | Tarea | Qué | Antes de |
|---|---|---|---|
| 1 | TA-20 | Guion, README y [estado](../estado.md) iguales a lo construido | Dom 21:00 |
| 2 | TA-29 | Enlaces rotos de la documentación | Dom 21:00 |
| 3 | TA-30 | Propuesta coherente con el prototipo y PDF regenerado | Dom 22:00 |
| 4 | TA-27 | Vídeo con subtítulos y descripción | Dom 23:00 |
| 5 | TA-28 | Documento, pitch y **entrega** | Lun 11:00 |
| 6 | - | Dos ensayos cronometrados | Lun tarde |

### TA-29 · Enlaces rotos

Los documentos de `docs/` tienen enlaces que empiezan por `../../`, y el README del proyecto uno a `../docs/`. Salen del repositorio: apuntan a la propuesta, al diseño completo y a las pruebas de NaviLens, que no se subieron. Los de `docs/iterations/` están bien. Elegir:

| Opción | Consecuencia |
|---|---|
| **Convertirlos en texto** (recomendada) | El repositorio queda limpio; se pierde el acceso al diseño desde GitHub |
| Traer esos documentos dentro del proyecto | Hay que revisar antes que no lleven nombres, notas internas ni material sin permiso |

### TA-30 · Coherencia

Resolver [DEC-01](../decisiones.md) (base de datos), DEC-07 (foto), DEC-08 (NaviLens) y DEC-09 (aviso en casa), y repasar la tabla de [estado](../estado.md) §3.

## Congelar

- Solo correcciones, cada una con `npm test` y `npm run build`.
- Marcar el commit entregado con una etiqueta de Git.
- Probar en una copia limpia: `npm ci && npm test && npm run build`.

## Terminada cuando

- [ ] Lista de [entrega](../pruebas-y-demo.md) §7 completa.
- [ ] Alguien ajeno ha abierto el paquete entregado.
- [ ] Vídeo y capturas disponibles sin conexión.
- [ ] Guion ensayado en el tiempo oficial; si no se conoce, en 3 minutos.
- [ ] Preparadas las respuestas sobre límites, coste, datos personales y responsabilidad.

## Registro

| Qué | Cuándo | Quién | Notas |
|---|---|---|---|
| Entrega | | | |
| Ensayo 1 | | | |
| Ensayo 2 | | | |
| Pitch | | | |
