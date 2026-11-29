# IT-23 · LSE, línea braille y textos para revisar (C3-10, C3-06)

| Estado | Depende de |
|---|---|
| Hecha | IT-22 |

## Diseño

**Vídeos en LSE (C3-10):** la obra puede declarar vídeos signados para el aviso previo, el paso cortado y el peligro (`Obra.lse`), servidos desde la propia web (la política de contenido no deja cargar vídeos de fuera). Se muestran con controles nativos, subtítulos (`<track>`) y un botón accesible. La demo **no tiene vídeos**: en su lugar se dice que están pendientes de producir con intérpretes y personas sordas. No se inventa ningún vídeo.

**Línea braille (C3-10):** los símbolos decorativos (⚠, ≈) quedan ocultos para el lector (`aria-hidden`) y el texto equivalente va en palabras; las regiones que se anuncian ya son resúmenes (IT-16).

**Lectura fácil (C3-06):** la casilla pasa a decir «Lectura fácil (borrador, sin validar con personas)». `npm run textos` saca a un CSV todas las frases de lectura fácil, las instrucciones de cada sentido y las locuciones en valenciano, para revisarlas con personas expertas y usuarias. Los pictogramas **no** se añaden: sin licencia confirmada ni pruebas de reconocimiento crearían una barrera nueva (DF-138).

## Terminada cuando

- [x] Con vídeos declarados, aparecen con controles y subtítulos; sin ellos, se dice que faltan.
- [x] El CSV de textos sale completo.
- [x] Tres ejecuciones completas en verde al final de IT-24.

## Registro

| Tarea | Resultado | Desviaciones |
|---|---|---|
| C3-10 | `VideoLSE` en aviso previo, peligro y aviso sonoro; `Obra.lse` importable solo con rutas de la propia web; ⚠ oculto al lector | Sin vídeos reales: la demo dice que faltan |
| C3-06 | Nota «borrador, sin validar» enlazada con `aria-describedby` en las casillas de lectura fácil; `npm run textos` (44 textos) | Se usó `aria-describedby` en vez de cambiar la etiqueta: las pruebas heredadas buscan «Lectura fácil» |
| Pruebas | 2 de pantalla | - |
