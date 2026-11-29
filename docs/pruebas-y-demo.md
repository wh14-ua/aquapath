# Pruebas y demo

## Comprobar antes de enseñar

```bash
npm test                 # 279 pruebas
npm run build            # web para el servidor
npm run build:autonomo   # AquaPath.html y su comprobación desde file://
```

Guion completo de pruebas con personas, móviles y maqueta: [AquaPath](heredado/aquapath/pruebas-y-demo.md) y [matriz de validación de AquaPathAlex](heredado/alex/validacion.md).

## Demo de 3 minutos

Preparar: `npm run demo`, «Reiniciar demo» en gestión, abrir gestión, «Sensor simulado» armado en `T-04` y `/aviso/T-04` en un segundo móvil. Sin red ni servidor: abrir `dist-autonomo/AquaPath.html`.

| Tiempo | Qué se hace | Qué se ve |
|---|---|---|
| 0:00 | Historia del portal; aviso previo `/` | Obra, estado de cada paso y plano |
| 0:20 | Sin móvil: panel A3, valla, franja y `aviso-cierre.wav` | Lo físico va primero |
| 0:40 | Abrir `C-0001`. En «Lo que necesito», 80, 110 y 140 cm | 115 m, 160 m y «no hay alternativa»; el plano cambia la ruta numerada |
| 1:05 | «Altura libre que necesito» y «Pendiente transversal máxima» | Mismas rutas: los datos están medidos |
| 1:15 | «Avisar de un problema» con foto | Llega a gestión con la foto; el público no la ve |
| 1:35 | «Simular vuelco» (o volcar el móvil) | El tramo se retira y el plano lo marca |
| 1:50 | «Cerrar paso» en `T-04`, confirmar el cierre, pulsar el aviso sonoro | «Paso cortado por obras. Dé la vuelta.» |
| 2:05 | «Empezar cambio de fase» | `C-0001`: «Obra cambiando», sin recorrido |
| 2:20 | Carteles y códigos: cara `C-0004` | Enlace fijo, locución en castellano y valenciano, QR |
| 2:35 | Resultados, límites, coste y piloto | [Estado](estado.md) y [coste](heredado/aquapath/entrega/coste.md) |

Enlace directo con anchura: `/c/C-0001?ancho=110&destino=N-SS` (en modo autónomo, `AquaPath.html#/c/C-0001?ancho=110&destino=N-SS`).

Si algo falla: el modo autónomo es el respaldo; si tampoco, enseñar los carteles impresos y el plano en papel.

## Qué se presenta como propuesta para el piloto

Depende de terceros y se rotula así en la demo y el pitch (C-13): conexión con las órdenes de trabajo y el canal de avisos de Aguas de Alicante, guardia de 24 horas, aviso en casa y apoyo presencial, códigos NaviLens oficiales, sensores fijados a vallas y pasarelas, y los plazos de 30 y 60 minutos.

## Pruebas manuales en dispositivos y con personas (C-14)

Las pruebas automáticas no cubren lectores de pantalla, móviles reales ni personas. Antes del pitch, rellenar esta matriz (resultado: bien, con dudas o falla, y una nota):

| Prueba | Android + Chrome + TalkBack | iPhone + Safari + VoiceOver | Escritorio + NVDA o Narrador | Resultado |
|---|---|---|---|---|
| Abrir `C-0001` desde el QR impreso | | | - | |
| Leer el recorrido con el lector, en orden y sin saltos | | | | |
| «Escuchar» con la voz del dispositivo | | | | |
| Cambiar la anchura y oír el nuevo recorrido | | | | |
| Zoom al 200 % y texto grande del sistema sin perder contenido | | | | |
| Alto contraste y lectura fácil | | | | |
| Avisar con una foto hecha con la cámara (se reduce a 200 KB) | | | - | |
| Marcar el teléfono de la obra y el 112 con un toque | | | - | |
| Perder la cobertura con la página abierta: dice que no está confirmado | | | - | |
| Aviso sonoro en un segundo móvil: se oye el audio grabado | | | - | |
| Sensor de valla con el móvil sobre la valla (HTTPS) | | | - | |
| `AquaPath.html` abierto con doble clic | - | - | Chrome, Firefox y Safari | |

Con personas: la persona co-diseñadora y, si lo confirman, personas de las entidades presentes, con consentimiento (propuesta §9). Anotar tiempos, errores, ayudas y citas.
