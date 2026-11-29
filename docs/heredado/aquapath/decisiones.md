# Decisiones, pendientes y piloto

## 1. Decisiones del equipo

DEC-02 y DEC-04 se aprobaron el 28/11 al empezar la IT-03, DEC-05 se aplicó en parte en la IT-04, en la IT-06 se programaron las recomendaciones de DEC-03 y DEC-06, por confirmar, al empezar la IT-09 se aprobaron DEC-10 a DEC-12 (DEC-11 amplía DEC-04) y al empezar la IT-10, DEC-13 y DEC-14. Las demás siguen abiertas. Al decidir, cambiar el estado y anotar la fecha.

| Id | Pregunta | Recomendación | Antes de | Estado |
|---|---|---|---|---|
| DEC-01 | La propuesta (§6) dice Supabase/PostgreSQL; el prototipo usa Node en memoria. ¿Se migra? | **No antes de la entrega.** Ajustar el texto: «prototipo con servidor propio; Supabase en el piloto» | Dom 29 | Abierta |
| DEC-02 | Un aviso de peligro sin tramo, ¿qué retira al vencer? | Todos los tramos del punto. Medir cuántos cierres innecesarios produce | Sáb 28 | Aprobada 28/11 |
| DEC-03 | Sensor en mantenimiento | Bloquea validar; sus eventos siguen retirando | Dom 29 | Aplicada la recomendación (28/11); por confirmar |
| DEC-04 | ¿Se anuncia un cruce con el cierre sin asegurar? | No: solo «Dé la vuelta» hasta asegurarlo | Dom 29 | Aprobada 28/11 |
| DEC-05 | ¿Quién fija la flecha de cada panel? | Quien monta, mirando el sitio; una segunda persona la comprueba | Sáb 28 | En parte: sin flecha hasta comprobarla (28/11). Falta nombrar quién |
| DEC-06 | ¿La declaración de paso seguro va al medir o al validar? | Al validar, como dice la propuesta | Dom 29 | Aplicada la recomendación (28/11); por confirmar |
| DEC-07 | La propuesta dice «con texto o foto» | Quitar «foto» o marcarla como piloto: añade privacidad y moderación | Dom 29 | Abierta |
| DEC-08 | NaviLens | Sin autorización escrita antes de la entrega, QR rotulado como sustituto ([pruebas](../../pruebas/navilens-pruebas.md) §4) | Dom 29 | Abierta |
| DEC-09 | Aviso en casa, apoyo presencial y aviso a entidades | Presentarlos como procedimiento por confirmar; no programar | Dom 29 | Abierta |
| DEC-10 | Al validar, ¿qué fecha de revisión se publica? | La de la medición; con 28 h o más, medir otra vez | Sáb 28 | Aprobada 28/11 |
| DEC-11 | Con un solo aviso sonoro por tramo, ¿se anuncia un cruce? | No hasta que haya un aviso por extremo (S-04) | Sáb 28 | Aprobada 28/11 |
| DEC-12 | ¿Puede armarse un sensor sin datos de movimiento? | No; modo «solo simulación» aparte y visible en gestión | Sáb 28 | Aprobada 28/11 |
| DEC-13 | La preferencia de pendiente no tiene control. ¿Se añade? | Sí, «No lo necesito» y 6 %; confirmar valores con la persona co-diseñadora | Dom 29 | Aprobada 28/11; valores por confirmar |
| DEC-14 | ¿Quién mide el sitio para girar de cada punto? | Antes de la entrega, declararlo dato fijo; medirlo por punto en el piloto | Dom 29 | Aprobada 28/11 |

DEC-01, DEC-07 y DEC-04 pueden exigir cambiar la propuesta: hacerlo una sola vez y regenerar el PDF.

## 2. Pendiente de terceros

| Qué | A quién | Mientras no responda |
|---|---|---|
| Medidas de Reyes Católicos | Medición propia o la entidad | Ficticias y rotuladas |
| Permiso para plano y fotos | Aguas de Alicante | No mostrarlos |
| Mínimos por debajo de los cuales se cierra | Aguas de Alicante | Criterio de cierre, sin cifras |
| Conexión con órdenes de trabajo | Aguas de Alicante | Simulada |
| Fijar sensores a vallas y pasarelas | Aguas de Alicante | Solo diseño |
| Autorización, licencia y número de códigos | NaviLens | DEC-08 |
| Aviso en casa y apoyo presencial | Aguas de Alicante | Propuesta por confirmar |
| Utilidad y localización del aviso sonoro | Persona co-diseñadora y ONCE | Probar en maqueta |
| Pesos de la entidad y cifras de obras | Diapositivas | Guardar copia antes de citarlos |
| Personas para probar y duración del pitch | Organización | Ajustar el guion a 3 min |
| Plazos de 30 y 60 min | Aguas de Alicante | Objetivos nuestros |
| Cifras normativas | Contraste con el BOE | No citarlas sin contrastar |
| Responsabilidad y protección de datos | Revisión jurídica | Declararlo pendiente |

## 3. Piloto

Propuesta de la §10: un mes en 1 obra grande y 3 acometidas. No empezar con personas usuarias sin cerrar las fases 1 y 2.

| Fase | Contenido | Se pasa de fase si |
|---|---|---|
| 0. Después del evento | Fallos abiertos, hallazgos de las pruebas | Ningún fallo de gravedad alta |
| 1. Base fiable | Base de datos, versiones inmutables, cuentas y roles, registro permanente, copias, HTTPS y dominio | Un reinicio no reabre nada; auditoría completa |
| 2. Obra real | Crear obras y fases, modos, plantillas, fotos, doble comprobación de códigos, notificaciones y escalado reales, guardia | Una urgencia publicada en menos de 5 min por personal que no la programó |
| 3. Accesibilidad | Valenciano, lectura fácil validada, pictogramas, lengua de signos, auditoría WCAG | Probado con personas y entidades |
| 4. Piloto en calle | Kit físico, aviso sonoro real, autorización municipal, protocolo firmado | Responsabilidad y datos revisados por jurídico |
| 5. Opcional | Sensor de valla físico y de anchura, conexión con órdenes de trabajo, NaviLens, mapa | Falsas alarmas medidas y asumibles |

Diseño de referencia: [arquitectura](../../docs/06-arquitectura-software.md), [hardware](../../docs/05-hardware-y-elementos-fisicos.md), [integración](../../docs/07-integracion-fisico-digital.md).

### De memoria a base de datos

| Hoy | Piloto |
|---|---|
| `Estado` en una variable | Tablas de [06](../../docs/06-arquitectura-software.md) §3 |
| Transiciones en `estados.ts` | Las mismas, ejecutadas en el servidor |
| Publicación calculada al pedirla | Instantánea guardada por versión |
| `setInterval` | Tarea programada |
| SSE | Tiempo real con consulta periódica de respaldo |
| PIN | Autenticación y permisos por rol |

El dominio no depende del servidor: debe poder reutilizarse sin cambios, y sus pruebas con él.

### Qué medir

Tiempo de montaje y de revisión frente a hoy, minutos hasta el aviso urgente, tiempo de respuesta, tramos caducados, falsas alarmas, avisos recibidos y resueltos, intervalo entre el cambio en la web y el de la señal física, y códigos dañados.

## 4. Coste por obra

Hay un [borrador con cifras y supuestos](entrega/coste.md), sin validar. La tabla siguiente es la plantilla de la que parte.

| Concepto | Cálculo | Urgencia | Acometida | Obra media | Gran obra |
|---|---|---|---|---|---|
| Paneles, placas y franja | Compra ÷ usos previstos × unidades | | | | |
| Vallas adicionales y pavimento de botones | Igual | | | | |
| Aviso sonoro | Compra ÷ usos + baterías | | | | |
| Códigos y licencias | Cuota ÷ obras simultáneas | | | | |
| Montaje y medición | Horas × coste por hora | | | | |
| Revisiones | Visitas × horas × coste | | | | |
| Atención, llamadas y visitas | Horas × coste | | | | |
| Mantenimiento y repuestos | Porcentaje supuesto | | | | |
| Alojamiento y notificaciones | Cuota mensual repartida | | | | |
| Sensores y conectividad (opcional) | Compra ÷ usos + línea | | | | |

Datos que ya daba la §10: códigos accesibles de NaviLens, 2 gratis y planes desde 7,99 €/mes sin impuestos; componentes de un sensor de laboratorio, 46 a 137 € **sin contrastar**.
