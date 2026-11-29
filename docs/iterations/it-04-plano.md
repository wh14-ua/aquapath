# IT-04 · Plano

| Estado | Depende de |
|---|---|
| Hecha | IT-03 |

## Objetivo

En la página de un punto se ve un plano esquemático con dónde estás, la ruta propuesta y los pasos cortados o sin comprobar.

## Origen

AquaPathAlex (`src/RouteMap.tsx`), redibujado para los seis nodos y seis tramos de AquaPath. DF-19 y DF-20.

## Diseño

- `src/web/Plano.tsx`: SVG con la calle, la zona de obra rayada, un trazo por tramo y un círculo por nodo.
- Trazo por estado efectivo: validado (fino gris), en la ruta (grueso verde agua oscuro con texto «ruta»), sin comprobar o caducado (discontinuo), cerrado (rojo con aspas). Leyenda en texto.
- `role="img"` y `aria-label` con un resumen: origen, destino, pasos cortados.
- Se usa en `Punto.tsx` (bajo el recorrido) y en `Obras.tsx` (estado general).

## Tareas

| Orden | Tarea | Archivos | Prueba |
|---|---|---|---|
| 1 | Componente con posiciones fijas por nodo | `Plano.tsx` | `web.test.tsx`: tramos y leyenda |
| 2 | Estilos en los dos temas (normal y alto contraste) | `estilos.css` | Revisión |
| 3 | Integrar en Punto y Obras | `Punto.tsx`, `Obras.tsx` | `web.test.tsx` |

## Terminada cuando

- [x] Pruebas en verde y build sin errores.
- [x] Sin desbordamiento horizontal a 320 px (SVG con `viewBox` y ancho 100 %).

## Registro

| Tarea | Resultado | Desviaciones |
|---|---|---|
| 1 | `src/web/Plano.tsx`: posiciones fijas de los seis nodos y trazo de los seis tramos; si la obra publicada no coincide con el esquema no se dibuja | Decisión nueva DF-48: mejor sin plano que con uno que no corresponde |
| 2 | Estilos con variables de los dos temas; zona de obra con rayado amarillo y negro fijo (regla 3 de la estética) | Los pasos del recorrido llevan su número, el mismo de la lista de texto |
| 3 | En Punto (con recorrido, origen y destino) y en Obras (estado general) | - |
| Pruebas | 2 de pantalla, 132/132 en verde, build correcto | Revisión visual con ImageMagick solo de geometría: no aplica el CSS. Falta verlo en un navegador real |
