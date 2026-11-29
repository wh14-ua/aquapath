# Pruebas, demo y entrega

## 1. Pruebas de aceptación existentes

Definidas en [09](../../docs/09-plan-de-desarrollo.md) §7.

| Ids | Estado a 28/11 |
|---|---|
| A-01 a A-13, A-15, A-16, A-19, A-21 | Automatizadas y en verde. A-03 y A-04 con reloj simulado: falta medir tiempos reales |
| A-17, A-18 | Solo la función de umbrales; no hay sensor |
| A-20 | Completada por A-33, que comprueba el escalado |
| A-14 | Sin automatizar: cronometrar a mano |

## 2. Pruebas nuevas

Automatizadas y en verde: **A-22 a A-38** (iteraciones 03 a 06), salvo A-26, sustituida por A-44.

| Id | Dado | Cuando | Entonces | Fallo o especificación |
|---|---|---|---|---|
| A-22 | Necesidad de giro y solo un camino a un fondo de saco | Se pide ruta | No se ofrece ese punto | F-01 |
| A-23 | Aviso de peligro sin tramo | Vence el plazo | Se retiran los tramos de ese punto | F-02 |
| A-24 | Aviso sin revisar en un tramo posterior | Se calcula la ruta | Se muestra antes de las instrucciones | F-03 |
| A-25 | Valla inestable, no detectable, con bases dentro o sin contraste | Validar | Bloqueado | F-04 |
| A-27 | Punto abierto | Se corta la red | Ningún texto dice que se puede seguir | F-06 |
| A-28 | Copia guardada y red que no responde | Se abre | Marcado como sin confirmar desde el primer momento | F-07 |
| A-29 | Copia caducada sin red | Aviso previo | Ningún paso figura como revisado | F-08 |
| A-30 | La orden de armar falla | Se pulsa «Armar» | No dice «Armado» y explica el fallo | F-09 |
| A-31 | Sensor en mantenimiento | Validar | Bloqueado | F-10 |
| A-32 | Anchura 0, escalones −1 o pendiente «1,5» | Medir | Lo imposible se rechaza; la coma se entiende | F-11 |
| A-33 | Cierre sin asegurar | Vence el plazo | Aviso escalado | F-12 |
| A-34 | Caras de panel | Imprimir | Solo la flecha comprobada para el paso que indica; sin dato, ninguna | F-13, S-01 |
| A-35 | Una salida cerrada y otra con aviso urgente | Se abre el punto | «Solo aviso» y teléfono | S-02 |
| A-36 | Medición correcta sin declaración | Validar | Bloqueado por R-17 | S-03 |
| A-37 | Sin ruta y con punto intermedio seguro | Se pide ruta | Dice hasta dónde llegar | S-05 |
| A-38 | Carteles | Imprimir | Cada hoja va rotulada como demostración | F-15 |

### Iteración 09

Automatizadas y en verde. Salen de la revisión de las iteraciones 00 a 06.

| Id | Dado | Cuando | Entonces | Fallo |
|---|---|---|---|---|
| A-39 | Medición de hace 28 h o más, o de hace 10 h | Validar | La primera se rechaza; la segunda conserva la fecha de medición | F-16 |
| A-40 | Sensor en mantenimiento | «Sigue igual» | Bloqueado | F-17 |
| A-41 | Aparato sin datos de movimiento | Se pulsa «Armar» | No dice «Armado» y explica por qué | F-18 |
| A-42 | Golpe detectado sin red | Vuelve la red | El tramo se retira | F-19 |
| A-43 | Aviso de peligro abierto y la lista llena | Vence el plazo | El tramo del peligro se retira; un evento repetido es un solo aviso hasta medir de nuevo | F-20 |
| A-44 | Cierre asegurado con un cruce validado | Suena el aviso | No menciona cruzar | F-05, DEC-11 |

### Iteración 10

Automatizadas y en verde. Las observaciones menores corregidas tienen además cuatro pruebas de servidor.

| Id | Dado | Cuando | Entonces | Fallo |
|---|---|---|---|---|
| A-45 | Campo de dirección vacío | Se teclea una dirección completa | Queda igual y el código la usa | F-21 |
| A-46 | Copia guardada y sin red | Se abren los carteles | No hay paneles y se explica | F-22 |
| A-47 | Sensor abierto con un PIN que ya no vale | Responde el servidor | Pide el PIN y no agota los intentos | F-23 |
| A-48 | Gestión tras un corte | Vuelve la red | El aviso de conexión desaparece | F-24 |
| A-49 | Punto abierto con una copia envejecida | Se vuelve a la pestaña sin respuesta aún | Marcado como sin confirmar | F-25 |
| A-50 | Aviso de peligro en un paso del recorrido | Se abre el punto | Ni el recorrido ni ese paso salen en verde | F-26 |
| A-51 | Punto abierto | «Pedir ayuda» | El foco va al formulario | F-27 |
| A-52 | Preferencia de pendiente máxima | Se pide ruta | Descarta lo que la supera | F-28 |

### Después de la iteración 10

| Id | Dado | Cuando | Entonces | Fallo |
|---|---|---|---|---|
| A-53 | Avisos del sensor y de una persona sin peligro | Vence el plazo | Escalan sin retirar pasos; con la lista llena, una petición de ayuda sale la última | F-30 |

## 3. Móviles reales

Para hacer las pruebas, usar la [hoja de campo](iterations/it-05-campo.md), que añade M-11 a M-20.

Rellenar con modelo, sistema y navegador. Probar al menos un Android y, si hay, un iPhone.

| Id | Prueba | Pasa si | Android | iPhone |
|---|---|---|---|---|
| M-01 | Abrir la web por la red local | Carga el punto | | |
| M-02 | Leer cada QR impreso a 0,5 y 1 m | Abre el punto correcto | | |
| M-03 | Aceptar el certificado | Se llega a gestión por HTTPS | | |
| M-04 | «Escuchar» | Voz en castellano | | |
| M-05 | Armar y volcar el móvil, 5 veces | 5 retiradas; anotar segundos | | |
| M-06 | 10 min quieto con ruido y pasos | Anotar falsas alarmas | | |
| M-07 | Pantalla 10 min con el sensor armado | No se apaga ni pierde señal | | |
| M-08 | Cerrar la pestaña del sensor | «Sin comprobar» en unos 30 a 40 s | | |
| M-09 | Aviso sonoro con ruido de calle | Se entiende a 2 m | | |
| M-10 | Modo avión con un punto abierto | No afirma vigencia | | |

## 4. Accesibilidad de la web

Objetivo WCAG 2.2 AA. Una herramienta automática sin errores no demuestra que sea accesible.

| Id | Prueba | Pantallas |
|---|---|---|
| X-01 | Todo con teclado, foco visible y orden lógico | Punto, aviso previo, gestión |
| X-02 | TalkBack o VoiceOver: llegar a la instrucción sin tocar controles | Punto |
| X-03 | Los cambios se anuncian una vez, sin repetirse cada 3 s | Punto, gestión |
| X-04 | Al abrir el formulario de aviso o ayuda, se sabe dónde está | Punto |
| X-05 | Zoom al 200 % y ancho de 320 px sin desplazamiento horizontal | Todas |
| X-06 | Contraste normal y alto | Todas |
| X-07 | Herramienta automática (axe o Lighthouse) | Todas |
| X-08 | Control por voz del móvil: elegir destino y pedir ayuda | Punto |

## 5. Con personas

Son las de §9 de la propuesta.

| Id | Prueba | Qué se mide | Material |
|---|---|---|---|
| V-01 | Cartel y página antes de salir | Entiende que hay obra y qué cambia | Cartel impreso, `/` |
| V-02 | Señal habitual frente a nuestro kit, alternando el orden | Errores, ayudas, tiempo | Dos recorridos equivalentes |
| V-03 | Mismo recorrido en el otro sentido | Errores de lado o dirección | Caras de ambos sentidos |
| V-04 | Panel en 5 segundos, 5 personas o más | «¿Por dónde vas?» | Paneles a tamaño real |
| V-05 | Problema del portal | Entiende hasta dónde llegar | Texto en pantalla y lectura fácil |
| V-06 | Aviso urgente | Minutos y dudas de quien publica | Móvil, cronómetro |
| V-07 | Mover la valla | Segundos y falsas alarmas | Maqueta |
| V-08 | Cierre y aviso sonoro, con una persona ciega si quiere | Se detiene, encuentra el pulsador, entiende | Maqueta |
| V-09 | Sensor de anchura frente a cinta, **si se construye** | Diferencias y fallos | - |

**Antes de cada sesión**

- Pedir consentimiento, decir que se puede parar en cualquier momento y que se prueba el sistema, no a la persona.
- Solo vallas simuladas, en un lugar seguro, con alguien acompañando.
- No preguntar diagnósticos. Anotar solo lo que la persona quiera contar sobre qué necesita.
- No simular una discapacidad para dar algo por validado.

**Registro** (sin nombres; las hojas con datos personales, fuera del repositorio):

| Fecha | Prueba | Participante (código) | Resultado y tiempo | Qué falló | Qué se cambió | Comprobado de nuevo |
|---|---|---|---|---|---|---|
| | | | | | | |

Con pocas personas hay indicios, no porcentajes.

## 6. Demo

Sigue los siete pasos de §12. Objetivo 3 minutos: **confirmar la duración oficial**. Incluye dos que faltan en el guion del README: el aviso de una persona y el aviso urgente.

### Preparar

- [ ] `AQUAPATH_PIN` fijado y «Reiniciar demo».
- [ ] Pestaña de gestión con el sonido activado.
- [ ] Móvil 1: `/c/C-0001` sin preferencias guardadas.
- [ ] Móvil 2: sensor en `/gestion/baliza` por HTTPS, tramo **T-04**, armado y comprobado en gestión. Sin datos de movimiento, «Armar solo para simular» y decirlo.
- [ ] Móvil 3 u otra pestaña: `/aviso/T-04`.
- [ ] Flechas rellenadas y comprobadas por dos personas; paneles, cartel y maqueta montados; punto de acceso propio.
- [ ] Vídeo de respaldo y capturas a mano.

### Guion

| Min | Paso de §12 | Acción | Se ve | Rótulo obligatorio |
|---|---|---|---|---|
| 0:00 | 1 | Historia del portal; cartel y `/` | Obra y cambios antes de salir | Medidas ficticias |
| 0:20 | 2 | Seguir el desvío tocando y mirando | Valla, panel, franja | Maqueta |
| 0:45 | 3 | `C-0001`; anchura 80, 110 y 140 | 115 m, 160 m y «no hay alternativa» | - |
| 1:15 | 4 | Volver a 110; «Avisar de un problema» eligiendo el paso | Llega a gestión | Notificación simulada |
| 1:35 | 5 | Volcar el móvil sensor | Tramo retirado, sin alternativa y teléfono | Sensor simulado |
| 1:55 | 5 | En gestión, **«Cerrar paso»** en T-04 y confirmar; pulsar el aviso | «Paso cortado por obras. Dé la vuelta.» | Aviso sonoro simulado |
| 2:15 | 6 | En gestión, «Obra urgente» → «Aviso urgente en Esquina con Óscar Esplá»; recargar `C-0001` | «Hay una obra. Este paso no está comprobado» | - |
| 2:30 | 7 | Resultados, cambios hechos, límites, coste y piloto | Una diapositiva | Qué falta |

- El aviso sonoro solo se activa al cerrar el paso: el sensor nunca cierra por sí solo.
- El aviso sonoro no indica por dónde cruzar: haría falta uno en cada extremo.
- Cronometrar el aviso urgente antes de decir que tarda menos de 5 minutos (A-14).
- No prometer lo de [estado](estado.md) §3.

### Pitch accesible

Subtítulos, decir en voz alta lo que pasa en pantalla, alto contraste, letra grande, ninguna información solo por color. Ensayar con la persona co-diseñadora.

### Si algo falla

| Fallo | Respuesta |
|---|---|
| Sin red | Punto de acceso; si no, vídeo |
| Sensor sin datos | «Simular vuelco», dicho en voz alta |
| Sin voz | Leer el texto de la pantalla |
| Estado revuelto | «Reiniciar demo» y volver a armar |
| Servidor caído | Arrancar de nuevo con el mismo PIN, o vídeo |

## 7. Entrega

**Lunes 30 de noviembre, antes de las 11:00** (límite 13:00). Confirmar formato y vía con la organización.

- [ ] Propuesta con modelo de viabilidad, con coste por obra y supuestos.
- [ ] PDF regenerado si cambia la propuesta.
- [ ] Prototipo: instrucciones que funcionan en una copia limpia (`npm ci && npm test && npm run build`).
- [ ] Pitch y vídeo.
- [ ] La tabla «Qué está programado y qué no» refleja la realidad.
- [ ] Resultados de pruebas reales; las no hechas, dichas como no hechas.
- [ ] Sin plano, fotos, caras, matrículas, nombres, claves, `certificado/`, notas internas ni archivos `Zone.Identifier`.
- [ ] Licencias de lo incorporado y uso de inteligencia artificial declarado.
- [ ] Alguien ajeno abre el paquete entregado y comprueba que está completo.
