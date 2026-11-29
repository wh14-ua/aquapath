# Validación y piloto

## Alcance de la evidencia

El prototipo usa el caso de Reyes Católicos entre Óscar Esplá y Portugal, con un destino de ejemplo en el edificio de la Seguridad Social. El plano de partida carece de escala útil para medir paso y rebajes. Anchura, pendientes, alturas, giro, accesos y condiciones de paso que aparecen en el prototipo son datos sintéticos hasta su contraste en campo. El portal 24 y sus estrechamientos ilustran decisiones de guiado. La ficha de resultados debe distinguir **prueba de software**, **ensayo en maqueta** y **validación de campo con personas**.

## Matriz de pruebas

| Prueba | Ejecución y criterio | Evidencia |
|---|---|---|
| Información anticipada | Mostrar cartel de portal y página. Pedir que la persona explique qué cambia y dónde informarse. | Respuesta correcta, dudas, canal y ayuda solicitada. |
| Orientación en ambos sentidos | Comparar el recorrido simulado con señal habitual y con el kit. Alternar cuál se prueba primero. Repetir desde el otro extremo. | Tiempo por recorrido, errores de dirección, detenciones y ayudas. |
| Comprensión del panel | Mostrar durante cinco segundos. Preguntar por dónde va, dónde termina el paso y qué señal ha seguido. Objetivo de participación, al menos cinco personas. | Recuento de aciertos y citas anonimizadas con consentimiento. |
| Acceso al portal | Plantear primero ir al portal y después seguir más allá. Cambiar la anchura requerida y el sentido. | Identificación del último portal accesible, punto de giro y cruce alternativo cuando exista. |
| Obra urgente y cambio de fase | Tras asegurar el cierre de maqueta, publicar un Aviso. Probar entrada por panel, cambio de fase y actualización en ambos canales. | Tiempo hasta la publicación, dudas del operario, desfase entre papel y web. Objetivo de publicación menor de cinco minutos tras el cierre. |
| Avisos e incidencias | Notificar desde el punto correcto, en texto y con una imagen de prueba. Revisar asignación simulada y falta de respuesta. | Punto y sentido correctos, confirmación, alerta, retirada y reapertura tras validación humana. |
| Valla y cierre sin móvil | Simular un movimiento de valla y comprobar el disparo, la retirada de ruta y el contacto. Con una persona ciega que elija participar, probar el cierre sonoro y la advertencia táctil, también sin audio. | Tiempo hasta la alerta, falsas alarmas, si se detiene a tiempo, si localiza el pulsador y si entiende el aviso. |
| Anchura experimental | Comparar con cinta y ensayar al sol y a la sombra, con desplazamientos reales, suciedad simulada, personas de paso y señal no válida. Partir de una referencia de 10 cm y 10 segundos. | Diferencia frente a cinta, latencia, falsas alarmas, estrechamientos omitidos y retirada ante fallo. |
| Motor de rutas | Variar anchura, altura, firme, escalones, pendientes y giro. Probar cierres, suspensión, caducidad, datos ausentes, excepciones sin aprobación y destinos sin alternativa. | Ninguna instrucción incluye tramos incompatibles o sin validación vigente. El itinerario presenta la excepción aprobada y sus medidas si se utiliza. |
| Canales digitales | Completar el itinerario con teclado, lector de pantalla, zoom y texto ampliado. Comprobar actualización de estado, focos, instrucciones sin mapa y formato de lectura fácil. Probar QR de ambos sentidos y retirada de la conexión. | Registrar navegador y ayudas técnicas, pasos superados y barreras. Revisar enlaces NFC y NaviLens en campo cuando estén habilitados. |

### Sesión con personas

Invitar a la persona co-diseñadora y, si lo confirman, a entidades presentes, personas usuarias y personal de obra. Preparar perfiles como uso de silla de ruedas con baja visión, movilidad reducida sin móvil y ausencia de audición con dificultades de comprensión. Pedir requisitos concretos de paso o comunicación, ofrecer participación voluntaria y registrar consentimiento. Montar vallas simuladas en un espacio controlado. Detener el ensayo si aparece un riesgo o la persona quiere parar. Conservar únicamente observaciones necesarias y anonimizadas.

Tomar medidas reales solo con autorización y desde fuera del recinto de obra, o pedirlas al responsable. Repetir de noche y en fin de semana cuando existan permisos y condiciones seguras. Revisar con personas usuarias si pueden detectar la valla y la franja, encontrar el pulsador, comprender la instrucción y girar antes de alcanzar el peligro. Consultar con ONCE si puede participar en el diseño y prueba del aviso sonoro.

Para registrar cada ejecución se emplea una fila con **ID de caso, versión, entorno, perfil funcional, resultado esperado, resultado observado, duración, ayuda solicitada, incidencias y acción siguiente**. Las pruebas humanas, mediciones en campo, fiabilidad de hardware y tiempos de respuesta de guardia quedan pendientes hasta su realización. Este documento reúne el protocolo y los criterios de aceptación. Los comandos y resultados de la verificación local se registran con la entrega técnica.

## Piloto propuesto

Duración de **un mes**, con **una obra grande y tres acometidas**. Desplegar el kit base y el procedimiento en todas, añadir rutas donde haya alternativas que medir y, previa autorización técnica, usar detección experimental en un estrechamiento o punto crítico de la obra grande. Antes de comenzar, asignar responsable, contratista y guardia, acordar horarios, confirmar autorizaciones y salida segura, medir tramos y probar comunicaciones. La conexión con órdenes de trabajo, los permisos de señalización y la viabilidad de la atención a domicilio se acuerdan con las entidades antes de activarlas.

Durante el piloto, registrar horas de montaje y revisiones, comprensión de las señales, incidencias y tiempos de aviso y respuesta, disponibilidad de equipo, falsas alarmas y discrepancias entre la señal física y la web. Tras cerrar, revisar la información con personas usuarias y personal de obra, estimar la carga recurrente y decidir si es viable incorporar el kit reutilizable a instrucciones, órdenes de trabajo o pliegos. Los pesos de evaluación y el volumen de obras de la entidad quedan pendientes de confirmación.

### Coste por obra

| Partida | Base de cálculo |
|---|---|
| Vallas, paneles, soportes, relieve, balizas y superficie táctil | Unidades por tipo, consumibles, montaje y número de reutilizaciones. |
| Audio, QR, NFC y NaviLens | Dispositivos, baterías y sustituciones, códigos por obra, licencias, impuestos y periodo activo. |
| Equipo humano | Horas de medición, doble comprobación, montaje, revisiones, respuesta, llamadas, visitas, formación y mantenimiento. |
| Software y conectividad | Alojamiento, datos, soporte, canal de órdenes de trabajo y frecuencia de sincronización. |
| Detección opcional | Sensor, fijación, energía, calibración, mantenimiento y conectividad por punto. |

Quedan por calcular cantidades, precios, tarifas, amortización y costes de operación con ofertas y tiempos medidos. La propuesta incluye referencias preliminares de licencia NaviLens y componentes de un sensor de laboratorio. Confirmar precio, cobertura y condiciones por escrito antes de presupuestar. Una cotización del sensor de valla debe indicar si también incluye el sensor de anchura.

### Confirmaciones requeridas

- Permiso de Aguas de Alicante y del titular de la vía para prueba en campo, instalación de elementos y fijación de sensores.
- Medidas de Reyes Católicos, condiciones de paso, umbrales locales, autorización para reproducir fotos o plano y revisión jurídica de responsabilidades.
- Autorización escrita, disponibilidad y licencia de NaviLens, además de verificación de cada código y etiqueta en su soporte.
- Custodia de avisos y fotos, base operativa para gestionar el contacto a domicilio, responsables de la guardia y acompañamiento.
- Disponibilidad de personas participantes, entidades colaboradoras y personal de campo. Conservar el consentimiento y los resultados anonimizados.
