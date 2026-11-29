# IT-24 · Indicadores y protocolo de co-diseño (C3-12)

| Estado | Depende de |
|---|---|
| Hecha | IT-23 |

## Diseño

**Indicadores en gestión:** calculados del estado de la obra, sin datos nuevos: avisos recibidos, minutos medios hasta el acuse de recibo, avisos escalados, peligros resueltos en plazo, minutos desde un aviso urgente hasta medir el paso, tramos validados, caducados y cerrados. Se rotulan como **datos de la demo** mientras no haya piloto. Los indicadores de personas (recorridos completados, errores de dirección, satisfacción) solo salen de las sesiones del protocolo: no se calculan.

**Protocolo de co-diseño:** se amplía [el protocolo](../validacion/protocolo-pruebas.md) con calendario propuesto, principios éticos, cómo se recoge y devuelve lo aprendido a las entidades y la plantilla del informe de aportaciones (vacía). **No hay acuerdos firmados** con ninguna entidad.

## Terminada cuando

- [x] Los indicadores se calculan bien en una prueba con avisos conocidos.
- [x] Tres ejecuciones completas en verde; builds correctos.

## Registro

| Tarea | Resultado | Desviaciones |
|---|---|---|
| Indicadores | `src/dominio/indicadores.ts` y «Indicadores de la obra (datos de la demo)» en gestión | Sin el tiempo desde un aviso urgente hasta medir: el modelo no enlaza la tarea con la medición; queda para el piloto |
| Protocolo | Calendario, principios éticos e informe de aportaciones vacío | Sin acuerdos con entidades |
| Pruebas | 1 de dominio; **279/279 en tres ejecuciones completas seguidas** (cubren IT-22 a IT-24). `npm run build` y `npm run build:autonomo` correctos | - |
