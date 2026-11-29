# IT-15 · Accesibilidad: prioridad alta de `correcciones2.md`

| Estado | Depende de |
|---|---|
| Hecha | IT-14 |

## Objetivo

Aplicar los hallazgos de prioridad alta de [correcciones2](../correcciones2.md) (C2-01, C2-02, C2-03, C2-04 y C2-19), tras comprobar su coherencia con la [propuesta](../AquaPath_propuesta_final.md) (revisión 2.3.1).

## Coherencia entre `correcciones2.md` y la propuesta

| Hallazgo | Lo que dice la propuesta | Veredicto |
|---|---|---|
| C2-01, C2-19 | §7: «Voz, lector de pantalla» para personas sin visión | Coherentes |
| C2-02 | §5 y §7 piden alto contraste en paneles y para baja visión | Coherente |
| C2-03 | §4: el modo Aviso solo muestra «Hay una obra. Este paso no está comprobado» y cómo pedir ayuda | Coherente: hoy enseña filtros que no se usan |
| C2-04 | §7, sensibilidad sensorial: «sin audio continuo» | Coherente: hace falta poder detener la voz |
| C2-28 (paso a paso) | §7, dificultades de comprensión: «Lectura fácil, **un paso cada vez**» | **Prioridad mal asignada**: la propuesta lo promete y el documento lo deja en baja. Conviene subirlo |
| C2-20 | §7, sensibilidad sensorial: «**sin destellos** ni audio continuo» | **Contradicción parcial**: propone un «distintivo visual parpadeante». Se puede aplicar la vibración y un indicador prominente **fijo**, no intermitente |
| C2-20 (canal de texto) | §7, no poder hablar: «Control por voz, mensajes» | Coherente: el formulario de aviso ya es un canal de texto; falta decirlo junto al teléfono |
| C2-21 | §3 y §7: «lectura fácil y pictogramas» | Coherente; los pictogramas siguen sin hacer (S-06) |
| C2-25 | §13: NaviLens necesita autorización escrita | Coherente si solo se **reserva** el espacio: los códigos oficiales no se pueden emitir todavía |
| C2-06 | §5: paneles bilingües, no la web | Igual que C-24: mejora, no incumplimiento |
| C2-13 | §7: «referencias físicas» en el móvil | Coherente; cada punto tiene ya un campo `referencia` |
| C2-22 | - | En parte ya cumplido: botones y campos miden 3 rem (48 px); falta revisar casillas y enlaces |
| C2-17, C2-18 | - | Coherentes: la misma prueba de tiempos falló ya una vez en IT-01 |

## Tareas

| Orden | Hallazgo | Cambio | Prueba |
|---|---|---|---|
| 1 | C2-01 | Enlace «Saltar al contenido principal» como primer elemento; mueve el foco al contenido sin cambiar la dirección (en modo autónomo la almohadilla es la ruta) | `web.test.tsx` |
| 2 | C2-02 | Botón «Contraste alto» en la cabecera, en todas las páginas, guardado en el navegador; sin elección, sigue `prefers-contrast: more`; estilos para `forced-colors: active` | `web.test.tsx` |
| 3 | C2-03 | En modo Aviso (y en cambio de fase) «Lo que necesito» solo explica que no hay recorrido comprobado y ofrece lectura fácil | `web.test.tsx` |
| 4 | C2-04 | «Escuchar», «Detener» y «Repetir»; texto de la locución visible; mensaje junto al botón en lugar de `alert()` | `web.test.tsx` |
| 5 | C2-19 | `aria-expanded` y `aria-controls` en «Ha cambiado: medir», «Validar», «Avisar de un problema» y «Pedir ayuda»; foco al título del formulario al abrir y vuelta al botón al cancelar | `web.test.tsx` |

## Terminada cuando

- [x] Pruebas en verde **en tres ejecuciones completas seguidas** (C2-17, C2-18), `npm run build` y `npm run build:autonomo` correctos.
- [x] `correcciones2.md` con el estado de cada hallazgo de prioridad alta.

## Registro

| Tarea | Resultado | Desviaciones |
|---|---|---|
| C2-01 | Enlace en `App` y contenedor `#contenido` con `tabIndex=-1` | - |
| C2-02 | `src/web/contraste.ts` (`useContraste`), botón en `Cabecera`, CSS para `forced-colors`; sale de «Lo que necesito» | Se sigue leyendo la preferencia antigua, así la prueba C-32 sigue valiendo |
| C2-03 | `Preferencias` con `sinRecorrido` | También en cambio de fase, que tampoco publica recorrido |
| C2-04 | `hablar(texto, alTerminar)` y `callar()`; botones y texto visible | El texto visible repetía frases de la pantalla y dos pruebas heredadas encontraban dos coincidencias: ahora solo se pinta al desplegarlo, lo que además evita que un lector de pantalla lo lea dos veces |
| C2-19 | Referencias a los botones, `useFocoAlAbrir` e identificadores de formulario | - |
| Pruebas | 5 nuevas; **195/195 en tres ejecuciones completas seguidas** (DF-99). `npm run build` y `npm run build:autonomo` correctos | Sin probar con lectores de pantalla reales ni con contraste forzado de Windows |
