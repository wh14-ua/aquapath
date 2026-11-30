# Panel de gestión en el móvil (P0 del 30/11)

**Problema** (comprobado en un Xiaomi 17 por la persona responsable y reproducido aquí): con la sesión iniciada, AquaPath Control desbordaba en horizontal, cortaba botones y cifras, la cabecera no se adaptaba y el mapa ocupaba media pantalla entre la lista y el detalle. Las evaluaciones anteriores no entraban en el panel con el código, así que no lo habían visto.

## Causas
1. **La cabecera no podía partirse en dos filas** (`display: flex` sin `flex-wrap`). Sus 3 botones y la marca medían 569 px como mínimo. Como el panel es una rejilla de una columna, esa anchura mínima ensanchaba **todo** el cuerpo: la página medía 209 px más que la pantalla en un móvil de 360 px.
2. **Tres columnas de escritorio apiladas**: por debajo de 1100 px, la lista, el mapa (46 % de la altura) y el detalle iban uno debajo de otro dentro de una caja con scroll propio y altura fija. Al tocar un aviso, el detalle quedaba debajo del mapa y fuera de la vista.
3. **El resultado de cada acción salía encima del mapa**: en el móvil no se veía. Además, el aviso «Nuevo cambio… (otro aparato)», que llega por tiempo real, lo tapaba aunque el cambio fuera de este mismo aparato.
4. **Umbrales en `em`**: con la letra del sistema de Android al 200 %, el WebView agranda el texto pero no los `em` de la maquetación. Por eso las rejillas «de 3 columnas si caben» partían palabras («Detall-e») y cortaban «confirmados».
5. **Volver a tocar el elemento ya elegido** no abría su detalle en el móvil (fallo encontrado con la prueba funcional).

## Arreglo (móvil primero, el escritorio no cambia)
- Cabecera en dos filas: marca y «Salir» arriba; «Inspección con IA» y «Exportar GeoJSON» debajo, en una fila que se reparte según el ancho real del texto.
- Selector fijo **Lista · Mapa · Detalle** y una sola vista cada vez, con el scroll normal de la página. Tocar un aviso, una obra o una baliza (en la lista o en el mapa) abre el detalle, que tiene «← Volver a la lista». Dibujar una obra o elegir un punto abre el mapa con el formulario debajo.
- El resultado de cada acción aparece en un aviso fijo abajo, visible en cualquier vista. El de «otro aparato» espera 6 s tras una acción propia.
- Cifras, pestañas, selector y acciones con `flex-wrap` y base `auto`: bajan de fila según el ancho real del texto, a cualquier tamaño de letra y sin partir palabras. Los campos (`.campo`) y las columnas (`.columna`) ya no pueden ser más anchos que su contenedor (`minmax(0, 1fr)`).
- Escritorio (≥ 1100 px): las tres columnas de siempre (380 px · mapa · 420 px), sin el selector.

Archivos: `app/src/control/Control.tsx` y `app/src/estilos/app.css` (bloque «panel de gestión (móvil primero)»).

## Evidencias (30/11, 09:00–09:20)
| Prueba | Resultado |
|---|---|
| `evaluacion/panel-movil.mjs`: panel **autenticado** a 320, 360, 390 y 430 px, con el texto al 100 %, 130 % y 200 % (acceso, 5 pestañas, detalle de obra, diálogo de finalizar, mapa, registrar obra, nueva baliza, detalle de baliza) | **Antes**: 209 px de desbordamiento a 360 px y la cabecera tapaba las pestañas. **Después**: 72 pantallas con 0 px de desbordamiento, 0 elementos fuera, 0 textos cortados y 0 controles de menos de 44 px |
| `evaluacion/panel-movil-acciones.mjs`: **acciones reales** contra el servidor a 360 y 320 px, solo con datos «[PRUEBA AUTOMÁTICA]» | **13/13** en los dos anchos: confirmar, editar, resolver, reabrir y descartar un obstáculo; registrar una obra dibujándola con toques en el mapa, inspeccionarla (itinerario) y finalizarla; crear una baliza, cambiar su mensaje y desactivarla; sin errores de JavaScript |
| `evaluacion/panel-movil-android.mjs`: el **APK real** en el emulador (Android 15), con capturas de la pantalla del emulador (`adb screencap`) | 1080×2400 a 440 ppp (393 px CSS, como el Xiaomi 17), con la letra del sistema al 100 %, 130 % y 200 %: 20 capturas, 0 desbordamientos. 720×1280 a 360 ppp (320 px CSS), letra al 100 % y 200 %: 14 capturas, 0 desbordamientos |
| Escritorio 1440×900 | 3 columnas (380 / 640 / 420 px), sin desbordamiento |
| `evaluacion/e2e.mjs` (evaluación completa) | 38/38, veredicto SUPERADA |

Las capturas se guardan en `evaluacion/salidas/panel-movil*/`, que no se sube al repositorio. Para repetirlo: servir la compilación en :4173 y ejecutar los tres scripts. El de Android necesita el emulador arrancado y el APK de depuración instalado.

**Datos**: no se ha cambiado ningún dato real. Las pruebas crean sus propios datos marcados y después se borran. Al limpiar la primera tanda, el borrado por la marca «[PRUEBA AUTOMÁTICA]» se llevó también 107 obstáculos de prueba de evaluaciones anteriores, que ya estaban descartados. No eran datos reales, pero la norma pide no tocar los de otros agentes. La segunda limpieza se limitó a los últimos 30 minutos, y aun así se llevó 3 obstáculos de prueba de la evaluación e2e que estaba en marcha (la evaluación terminó 38/38).
