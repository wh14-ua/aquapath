# IT-14 · Correcciones de prioridad baja

| Estado | Depende de |
|---|---|
| Hecha | IT-13 |

## Objetivo

Aplicar los hallazgos de prioridad baja de [correcciones](../correcciones.md): C-11 a C-14 y C-26 a C-35.

## Qué se aplica

| Hallazgo | Decisión | Cambio |
|---|---|---|
| C-11 | DF-92 | Gestión lleva el distintivo «Entorno de simulación · Datos de prueba» |
| C-12 | DF-90 | Calendario de la propuesta con mes y año |
| C-13 | DF-90 | Lo que depende de terceros se rotula «propuesta para el piloto» en la propuesta y en el guion de demo |
| C-14 | - | Matriz de pruebas manuales en dispositivos y con personas en [pruebas y demo](../pruebas-y-demo.md) |
| C-26 | DF-83 | Teléfonos de obra y 112 como enlaces `tel:` en pantalla; en papel, texto |
| C-27 | DF-84 | `document.title` según la página |
| C-28 | DF-86 | En «Pedir ayuda», el contacto se recomienda y se explica qué pasa sin él |
| C-29 | DF-87 | La página del aviso sonoro reproduce `aviso-cierre.wav` cuando el mensaje es el grabado |
| C-30 | DF-88 | Icono propio; un archivo inexistente con extensión devuelve 404 |
| C-31 | - | Comentarios que apuntaban a documentos inexistentes |
| C-32 | DF-85 | El alto contraste guardado se aplica en todas las páginas |
| C-33 | DF-90 | La propuesta explica el plano esquemático |
| C-34 | DF-89 | «Reiniciar demo» vacía también las lecturas de los sensores de anchura |
| C-35 | DF-91 | No se borra el estado local del usuario: se documenta «Reiniciar demo» y el ZIP no lo incluye |

## Terminada cuando

- [x] Pruebas en verde, `npm run build` y `npm run build:autonomo` correctos.
- [x] `correcciones.md` con el estado de todos los hallazgos.

## Registro

| Tarea | Resultado | Desviaciones |
|---|---|---|
| C-26 a C-28, C-32, C-11 | `Telefono.tsx`; `tituloDe()` y alto contraste en `App`; texto del contacto en «Pedir ayuda»; distintivo en gestión | La prueba heredada del formulario de ayuda busca «llama al 112» en el párrafo completo |
| C-29, C-30, C-34 | `public/audio/aviso-cierre.wav` con la voz como respaldo; `public/favicon.svg` y 404 en `servirWeb`; `reiniciar()` vacía lecturas | La comprobación del HTML autónomo detectó el icono como archivo externo: `autonomo.mjs` lo mete ahora como `data:`. La reproducción del WAV no se puede probar en jsdom |
| C-12, C-13, C-33 | Copia de la propuesta en `docs/`, revisión 2.3.1; guion de demo con lo que es propuesta para el piloto | El original de `reto1/` no se toca. Se aprovecha para alinear §6 con DEC-01 (servidor propio en el prototipo, Supabase en el piloto) |
| C-14 | Matriz de pruebas manuales | Sin ejecutar |
| C-31 | Comentarios corregidos | - |
| C-35 | Documentado «Reiniciar demo» | No se borra el estado del usuario (DF-91) |
| Pruebas | 190/190 (6 nuevas). `npm run build` y `npm run build:autonomo` correctos | - |
