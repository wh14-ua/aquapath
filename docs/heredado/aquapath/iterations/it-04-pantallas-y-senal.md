# IT-04 · Pantallas y señal física

| Estado | Ventana | Roles | Depende de |
|---|---|---|---|
| Programada el 28/11; **faltan las flechas y la revisión de otra persona** | Sábado 14:30 a 21:00 | C, D y E | [IT-02](it-02-estetica.md) |

## Objetivo

Que lo que se ve en el móvil y lo que se imprime no lleve a nadie por donde no debe.

## Por hacer: las flechas

**Quién:** E, mirando el plano y la posición de cada panel; otra persona lo comprueba. Hasta entonces los paneles salen **sin flecha**.

Para cada cara, anotar hacia dónde está el paso **tal como lo ve quien lee ese panel**: `recto`, `izquierda` o `derecha`. «Paso alternativo» es el primer tramo que indicaría el panel si se corta el habitual.

| Código | Ref. | Punto | Hacia | Paso habitual y su texto | Paso alternativo | Flecha habitual | Flecha alternativa | Comprobada por |
|---|---|---|---|---|---|---|---|---|
| C-0001 | 1-1 | Óscar Esplá | Seguridad Social | T-01: Sigue por la acera A hasta Churruca | T-02 | | | |
| C-0002 | 1-2 | Churruca, acera A | Seguridad Social | T-03: Cruza a la acera B | T-01 | | | |
| C-0003 | 1-3 | Churruca, acera B | Seguridad Social | T-04: Sigue hasta la Seguridad Social | - | | - | |
| C-0004 | 1-4 | Seguridad Social | Óscar Esplá | T-04: Sigue hasta Churruca | - | | - | |
| C-0005 | 1-5 | Pintor Aparicio | Seguridad Social | T-05: Sigue hasta la Seguridad Social | - | | - | |
| C-0006 | 1-6 | Portugal | Seguridad Social | T-06: Sigue el desvío hasta Pintor Aparicio | - | | - | |
| C-0007 | 1-7 | Churruca, acera A | Óscar Esplá | T-01: Sigue por la acera A hasta Óscar Esplá | T-03 | | | |
| C-0008 | 1-8 | Churruca, acera B | Óscar Esplá | T-03: Cruza a la acera A | T-02 | | | |
| C-0009 | 1-9 | Seguridad Social | Pintor Aparicio | T-05: Sigue hasta Pintor Aparicio | - | | - | |
| C-0010 | 1-10 | Pintor Aparicio | Portugal | T-06: Sigue el desvío hasta Portugal | - | | - | |

Se escriben en [`semilla.ts`](../../src/dominio/semilla.ts), como cuarto dato de cada cara:

```ts
cara(1, 'N-ESP', 'N-SS', { 'T-01': 'recto', 'T-02': 'derecha' }),   // ejemplo: no son valores comprobados
```

Después, actualizar la prueba «las flechas de ejemplo están vacías», reiniciar el servidor e imprimir.

## Hecho

| Tarea | Fallo | Cambio | Archivos | Prueba |
|---|---|---|---|---|
| TA-07 | [F-09](../fallos.md#f-09) | «Armado» solo con confirmación; avisa de fallos y muestra el estado del servidor | `Sensor.tsx` | A-30, tres casos |
| TA-06 | [F-06](../fallos.md#f-06) | Sin conexión, la lista y la voz dicen «sin confirmar» | `Punto.tsx`, `estilos.css` | A-27 |
| TA-05 | [F-03](../fallos.md#f-03) | Avisos de todo el recorrido, con su paso, en pantalla, voz y aviso previo | `Punto.tsx`, `Obras.tsx`, `avisos.ts` | A-24, dos casos |
| TA-08 | [F-13](../fallos.md#f-13), [S-01](../especificaciones.md#s-01-códigos-y-paneles-en-los-dos-sentidos) | Diez caras, referencia, condición fija y flecha comprobada por tramo | `tipos.ts`, `semilla.ts`, `publicacion.ts`, `rutas.ts`, `Carteles.tsx`, `Obras.tsx` | A-34 |

## Comprobado

| Qué | Resultado |
|---|---|
| Pruebas nuevas antes de cambiar el código | Fallaban |
| Todas las pruebas al terminar | 68 de 68 en verde |
| Tipos y construcción | Sin errores |
| [Guion de la demo](../pruebas-y-demo.md) §6, pasos de la web | Completo en un navegador simulado |
| Carteles en PDF | 11 páginas, una por panel, con y sin flechas de muestra |
| Punto, aviso previo y sensor, también en alto contraste; lista sin conexión | Vistos en capturas de Chrome sin ventana |
| Móviles reales, impresión en papel y personas | **Sin probar** |

## Comprobación a mano

| Hacer | Ver |
|---|---|
| Avisar de peligro en T-04 y abrir `C-0001` | El aviso aparece antes del recorrido («paso 3») y en `/` |
| Abrir un punto y activar el modo avión | Ningún texto dice que se puede seguir |
| Armar el sensor sin red | Dice que no está armado |
| «Reiniciar demo» con el sensor armado | El móvil avisa y pide armarlo de nuevo |
| Vista previa de impresión | Cada flecha coincide con el plano, en los dos sentidos |

## Terminada cuando

- [x] A-24, A-27, A-30 y A-34 en verde, junto con las anteriores.
- [ ] Las flechas rellenas y comprobadas por una segunda persona.
- [x] Captura de las pantallas cambiadas, también en alto contraste.
- [x] F-03, F-06, F-09 y F-13 marcados en [fallos](../fallos.md); [estado](../estado.md) actualizado.
- [ ] Probado por otra persona.
- [x] Commit `068ce35`.

## Registro

| Tarea | Commit | Pruebas | Desviaciones |
|---|---|---|---|
| TA-07 | `068ce35` | A-30 | Añadidos el reinicio del servidor y el fallo al desarmar |
| TA-06 | `068ce35` | A-27 | Ninguna |
| TA-05 | `068ce35` | A-24 | Los avisos repetidos se muestran una vez; el título ya no atribuye todos a personas |
| TA-08 | `068ce35` | A-34 | La flecha va **por tramo** en lugar de una por cara, para no imprimir una anterior si cambia el recorrido; se quitan «cruzar» y «cortado»; el aviso previo agrupa las caras y dice hacia dónde va cada una |
