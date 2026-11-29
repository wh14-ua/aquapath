# IT-19 · Incidencias de extremo a extremo y acta (C3-04, C3-09)

| Estado | Depende de |
|---|---|
| Hecha | IT-18 |

## Diseño

**Circuito de un aviso (C3-04):** abierto → **recibido** (quién acusa recibo y cuándo) → **asignado** (a quién va a la calle) → **resuelto** con quién lo **comprobó**. Si nadie acusa recibo en el plazo, se escala, como ya ocurría. Resolver un aviso de peligro exige el nombre de quien lo comprobó. El reenvío al canal de la entidad sigue **simulado** y se rotula así.

**Responsables (C3-04):** la obra guarda quién responde en horario de obra y quién en guardia (datos de demostración). Gestión los muestra junto a cada aviso.

**Identidad profesional (C3-09):** validar y reabrir piden nombre, cargo e identificador profesional (nº de colegiado o de empleado, **nunca el DNI**). El público no ve nada de esto.

**Acta (C3-09):** `GET /api/gestion/tramos/:id/acta` devuelve un HTML para guardar o imprimir con la obra, el tramo, las medidas, las reglas, las excepciones con su motivo y aprobación, la declaración, la fecha y la huella del registro. Se rotula «propuesta de modelo, sin validez jurídica sin firma electrónica ni revisión».

**Registro con huellas:** cada entrada de la auditoría lleva la huella SHA-256 de la anterior y la suya; se puede comprobar que nadie ha cambiado una entrada sin que se note. Da integridad, no fehaciencia.

## Terminada cuando

- [x] Un aviso de prueba llega, se acusa recibo, se asigna, se escala sin acuse y se cierra con quien lo comprobó.
- [x] Validar y reabrir sin identificación profesional se rechazan; el acta se descarga; la cadena de huellas se comprueba.
- [x] Tres ejecuciones completas en verde; builds correctos.

## Registro

| Tarea | Resultado | Desviaciones |
|---|---|---|
| C3-04 | `recibir`, escalado solo sin acuse, retirada por peligro aunque haya acuse, `comprobadaPor` obligatorio en peligros; ficha del aviso con responsable, acuse, asignación y comprobación | Al probarlo apareció que la publicación enseñaba `obra.responsables`: ahora no se publica |
| C3-09 | `Identidad` en validar y reabrir (sin DNI); `validadoPor`, `reabiertoPor`; `src/nucleo/acta.ts`; formulario de reapertura; «Descargar acta» | Las pruebas heredadas que validan o reabren llevan ahora cargo e identificador; el resumen de errores pasa de 5 a 7 datos |
| Registro | `src/nucleo/huella.ts` (SHA-256 sin dependencias, UTF-8 propio), huella encadenada en cada entrada, comprobación en gestión; el registro guarda 2 000 entradas | `TextEncoder` no existe en el entorno de la comprobación del HTML autónomo: codificación UTF-8 propia |
| Pruebas | 4 de servidor, 1 de almacén (cadena tras reiniciar y rota al editar el archivo), 2 de huellas, 1 de pantalla | - |
