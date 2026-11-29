# IT-02 · Estética de Aguas de Alicante

| Estado | Fecha | Commit |
|---|---|---|
| Hecha | 28 de noviembre | «Estética, iteraciones e IT-03» |

## Objetivo

Que la aplicación use colores y estilo reconocibles de la entidad sin perder accesibilidad.

## Entregado

| Cambio | Archivos |
|---|---|
| Paleta, tarjetas, botones y alto contraste | [`estilos.css`](../../src/web/estilos.css) |
| Cabecera común con ola | [`Cabecera.tsx`](../../src/web/Cabecera.tsx), [`App.tsx`](../../src/web/App.tsx) |
| Tipografía PT Sans con su licencia | [`main.tsx`](../../src/web/main.tsx), [licencia](../../public/licencias/pt-sans-OFL.txt) |
| Tipos de archivo de fuentes y texto en el servidor | [`app.ts`](../../servidor/app.ts) |
| Origen de cada color y reglas de uso | [Estética](../estetica.md) |

## Decisiones tomadas

- Rojo, amarillo y verde conservan su significado; el verde agua solo adorna.
- Los carteles de obra siguen en amarillo con texto negro.
- No se usa el logotipo: haría falta permiso.

## Comprobado

50 pruebas y construcción de la web; contraste calculado en los dos temas; capturas en Chrome sin ventana a varios anchos; PDF de carteles con la fuente incrustada.

## Para cerrarla

- [x] Commit, junto con IT-03.
- [ ] El resto del equipo ejecuta `npm ci` tras actualizar.

## Pasa a otras iteraciones

| Asunto | Dónde |
|---|---|
| Móviles reales y lectura al sol | [IT-05](it-05-campo.md) |
| Lector de pantalla y herramienta automática | [IT-07](it-07-validacion.md) |
| Pedir los colores oficiales a la entidad | [IT-08](it-08-entrega.md), TA-25 |
