# Plan de trabajo

Desde el **sábado 28 de noviembre por la tarde** hasta el pitch. Continúa el [plan inicial](../../docs/09-plan-de-desarrollo.md); el orden de recorte y los roles A a E son los suyos.

Los pasos de trabajo y el registro de cada bloque están en las [iteraciones](iterations/README.md).

Tamaños orientativos (estimación nuestra, no medida): **P** menos de 1 h · **M** de 1 a 3 h · **G** más de 3 h.

## 1. Hitos

| Cuándo | Hito | Se cumple si |
|---|---|---|
| Sáb 28, noche | Recorrido seguro | P0 cerrado, pruebas en verde y guion completo en un móvil real |
| Dom 29, 13:00 | Primeras pruebas con personas | Hallazgos anotados |
| **Dom 29, 20:00** | **Congelar funciones** | Después solo correcciones de fallos |
| Lun 30, 11:00 | Entrega | El límite oficial es a las 13:00 |
| Mar 1, 10:00 | Pitch | Ensayado, con vídeo de respaldo |

## 2. P0 · Antes de probar con personas

| Id | Tarea | Rol | Tam. | Depende | Hecho cuando |
|---|---|---|---|---|---|
| TA-01 | [F-01](fallos.md#f-01) puntos alcanzables y giro | B | M | - | A-22 en verde |
| TA-02 | [F-04](fallos.md#f-04) reglas de vallado | B | P | - | A-25 en verde |
| TA-03 | [F-05](fallos.md#f-05) cruce contiguo (arreglo mínimo) | B | P | - | A-26 en verde |
| TA-04 | [F-02](fallos.md#f-02) peligro sin tramo | A | P | DEC-02 | A-23 en verde |
| TA-05 | [F-03](fallos.md#f-03) avisos de toda la ruta | C | M | - | A-24 en verde |
| TA-06 | [F-06](fallos.md#f-06) lista sin conexión | C | P | - | A-27 en verde |
| TA-07 | [F-09](fallos.md#f-09) armado confirmado | D | P | - | A-30 en verde |
| TA-08 | [S-01](especificaciones.md#s-01-códigos-y-paneles-en-los-dos-sentidos) y [F-13](fallos.md#f-13): flechas y caras en los dos sentidos | D, E | M | - | A-34 en verde; E revisa cada flecha sobre el plano |
| TA-09 | Probar en móviles reales: red, certificado, voz y sensores | D | M | - | Registro de [pruebas](pruebas-y-demo.md) §3 relleno |
| TA-10 | Imprimir paneles a tamaño real y montar la maqueta | E y equipo | G | TA-08 | Montada y fotografiada |
| TA-11 | Confirmar personas para probar el domingo | E | P | - | Nombres y horas apuntados fuera del repositorio |

## 3. P1 · Antes de congelar

| Id | Tarea | Rol | Tam. | Depende | Hecho cuando |
|---|---|---|---|---|---|
| TA-12 | [F-07](fallos.md#f-07) y [F-08](fallos.md#f-08) vigencia en pantalla | C | M | TA-06 | A-28 y A-29 en verde |
| TA-13 | [S-02](especificaciones.md#s-02-aviso-urgente-por-punto) aviso urgente por punto | A, D | M | - | A-14 cronometrada y A-35 |
| TA-14 | [S-03](especificaciones.md#s-03-declaración-al-validar) declarar al validar | B, D | P | DEC-06 | A-36 |
| TA-15 | [F-11](fallos.md#f-11) rangos y coma decimal | A, D | P | - | A-32 |
| TA-16 | [F-10](fallos.md#f-10) y [F-12](fallos.md#f-12) | A | M | DEC-03 | A-31 y A-33 |
| TA-17 | [S-05](especificaciones.md#s-05-hasta-dónde-llegar-y-alternativa) «hasta dónde» y alternativa visible | B, C | M | TA-01 | A-37 |
| TA-18 | Teclado, TalkBack o VoiceOver, zoom y herramienta automática | C | M | - | Fallos anotados y los graves corregidos |
| TA-19 | Pruebas con personas | E, todos | G | TA-09, TA-10 | Tabla de [pruebas](pruebas-y-demo.md) §5 con cambios |
| TA-20 | Actualizar guion, README y [estado](estado.md) | todos | P | - | Coinciden con lo construido |

### Correcciones tras revisar las iteraciones 00 a 06

Van antes de las pruebas de campo. Detalle en [IT-09](iterations/it-09-vigencia-y-sensor.md) e [IT-10](iterations/it-10-pantallas-y-carteles.md).

| Id | Tarea | Rol | Tam. | Depende | Hecho cuando |
|---|---|---|---|---|---|
| TA-31 | [F-16](fallos.md#f-16) fecha de la validación | B | P | DEC-10 | A-39 |
| TA-32 | [F-17](fallos.md#f-17) «sigue igual» y sensor | A | P | - | A-40 |
| TA-33 | [F-18](fallos.md#f-18) armado con detección | D | M | DEC-12 | A-41 |
| TA-34 | [F-19](fallos.md#f-19) reenvío de avisos del sensor | D, A | M | - | A-42 |
| TA-35 | [F-20](fallos.md#f-20) agrupar avisos | A | P | - | A-43 |
| TA-36 | [F-05](fallos.md#f-05) sin cruce en el aviso sonoro | B | P | DEC-11 | A-44 |
| TA-37 | [F-21](fallos.md#f-21) dirección de los carteles | C | P | - | A-45 |
| TA-38 | [F-22](fallos.md#f-22) carteles sin confirmar | C | P | - | A-46 |
| TA-39 | [F-23](fallos.md#f-23) PIN antiguo en el sensor | D | P | - | A-47 |
| TA-40 | [F-24](fallos.md#f-24) aviso de conexión en gestión | C | P | - | A-48 |
| TA-41 | [F-25](fallos.md#f-25) copia envejecida | C | P | - | A-49 |
| TA-42 | [F-26](fallos.md#f-26) peligro sin verde | C | P | - | A-50 |
| TA-43 | [F-27](fallos.md#f-27) foco del formulario | C | P | - | A-51 |
| TA-44 | [F-28](fallos.md#f-28) preferencia de pendiente | C | P | DEC-13 | A-52 |
| TA-45 | [F-29](fallos.md#f-29) sitio para girar | B, E | P | DEC-14 | Etiqueta y límite declarados |
| TA-46 | [Observaciones menores](fallos.md#observaciones-menores) | todos | M | - | Corregidas o anotadas |
| TA-47 | Documentos al día | todos | P | - | Coinciden con el código |
| TA-48 | [F-30](fallos.md#f-30) plazo en todos los avisos | A | P | - | A-53 |

## 4. Entregables sin código

Pesan tanto como el prototipo: la viabilidad cuenta un 25 % para el jurado y, según las diapositivas pendientes de comprobar, un 30 % para la entidad.

| Id | Tarea | Rol | Tam. | Hecho cuando |
|---|---|---|---|---|
| TA-21 | Medir el caso de Reyes Católicos sin entrar en la obra, o declarar medidas ficticias | E, B | G | Puntos y tramos sobre el plano |
| TA-22 | Coste por obra con [plantilla](decisiones.md) §4 | A | M | Tabla con supuestos |
| TA-23 | Protocolo de una página: quién detecta, comunica y resuelve (§8) | D, E | P | Una página |
| TA-24 | Estado del arte con fuentes | B | M | Una diapositiva |
| TA-25 | Permiso para plano y fotos, o prepararse sin ellos | E | P | Respuesta escrita o diapositivas sin ese material |
| TA-26 | Autorización escrita de NaviLens, o rótulo de sustitución | E | P | DEC-08 cerrada |
| TA-27 | Vídeo de respaldo con subtítulos y descripción | D | M | Grabado tras congelar |
| TA-28 | Documento de entrega y pitch | todos | G | Entregado |
| TA-29 | Arreglar los enlaces que salen del repositorio | todos | P | Ningún enlace roto |
| TA-30 | Hacer coherentes propuesta y prototipo, y regenerar el PDF | todos | M | DEC-01 y DEC-07 a DEC-09 resueltas |

## 5. Calendario propuesto

| Cuándo | A | B | C | D | E |
|---|---|---|---|---|---|
| Sáb tarde | TA-04, TA-22 | TA-01, TA-02, TA-03 | TA-05, TA-06 | TA-07, TA-08, TA-09 | TA-11, TA-10, TA-25, TA-26 |
| Dom mañana | TA-13, TA-15 | TA-17, TA-24 | TA-12, TA-17 | TA-13, TA-14 | TA-19, TA-21 |
| Dom tarde | TA-16 | Pruebas, TA-14 | TA-18 | TA-15, correcciones | TA-19, TA-23 |
| Dom 20:00 en adelante | TA-20 | TA-20 | Correcciones | TA-27 | TA-28 |
| Lun mañana | TA-28 y **entrega antes de las 11:00** | | | | |
| Lun tarde | Dos ensayos cronometrados | | | | |

Es mucho trabajo para el plazo. Si falta alguien en un rol, repartir primero P0.

## 6. Si no da tiempo

Recortar en este orden:

1. TA-17, TA-16, TA-14.
2. TA-15: dejar solo la coma decimal.
3. TA-13: en la demo, pulsar «Aviso urgente» en T-01 y T-02 (funciona hoy).
4. TA-12: no demostrar el modo sin conexión y declararlo.

**No recortar:** TA-01 a TA-08, pruebas con personas, coste, protocolo ni la declaración de límites. Lo que quede abierto se declara con la tabla de [estado](estado.md) §3.

## 7. Cuándo algo está terminado

- `npm test` y `npm run build` en verde, con la prueba nueva incluida.
- Lo ha probado otra persona del equipo.
- Se entiende con teclado y lector de pantalla si toca una pantalla.
- Lo simulado se rotula.
- [Fallos](fallos.md), este plan y [estado](estado.md) actualizados.

## 8. Riesgos de aquí a la entrega

| Riesgo | Señal | Respuesta |
|---|---|---|
| P0 sin cerrar el sábado noche | Alguna tarea TA-01 a TA-08 abierta | Dejar P1 y repartir lo que falte |
| Sensores del móvil fallan | TA-09 sin datos de movimiento | Botones de simulación rotulados |
| Un arreglo rompe la demo | Prueba en rojo o guion que no sale | Volver al último cambio bueno; cambios pequeños y separados |
| Nadie para probar | TA-11 sin confirmar el sábado | Prueba con alguien ajeno al equipo y decirlo así |
| Red de la sala | Móviles sin conexión | Punto de acceso propio y vídeo |
| Servidor reiniciado en directo | Cambios perdidos y PIN nuevo | Fijar `AQUAPATH_PIN` y saber volver a armar |
