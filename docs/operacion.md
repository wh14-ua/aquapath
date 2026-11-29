# Operación de obra

El procedimiento completo está en dos documentos heredados que siguen vigentes:

- [Operación de obra de AquaPathAlex](heredado/alex/operacion.md): puesta en servicio, mantenimiento, cierre urgente, fuera de horario, reglas y referencias al BOE (Orden TMA/851/2021) y a los trámites de Alicante.
- [Protocolo de AquaPath](heredado/aquapath/entrega/protocolo.md): quién resuelve cada situación.

Aquí se resume cómo se hace cada paso **con AquaPathFinal**.

| Situación | En la herramienta | Qué no hace la herramienta |
|---|---|---|
| Poner en servicio un tramo | Gestión → «Ha cambiado: medir» (anchura, altura, pendientes longitudinal y transversal, firme, escalones, giro, vallado, señalización) → «Validar» con excepciones justificadas y declaración nominal | Medir: lo hace una persona en la calle |
| Revisión diaria | «Sigue igual» si nada cambió; «Ha cambiado: medir» si sí. Sin revisión en 28 h, el tramo caduca y sale de las rutas | Ir a la calle |
| Aviso de un peatón | Llega a «Avisos abiertos» con texto, contacto y foto opcional. Plazo de 30 min (60 con «Guardia fuera de horario»). Vencido, se escala; si indica peligro, retira el paso | Llamar o acudir |
| Obra urgente en un punto | «Aviso urgente en …»: retira los pasos del punto y crea la tarea de medir | Colocar el cierre físico |
| Cerrar un paso | «Cerrar paso» → comprobaciones del cierre (R-21): valla en punto de giro, pavimento de botones, acceso a viviendas, aviso sonoro. Sin asegurar en el plazo, se escala | Montarlo |
| Modo de publicación | Gestión → «Publicación y puntos»: **Aviso** (solo hay obra y teléfono; urgencias), **Guía** (instrucciones por punto y sentido) o **Rutas** (además, según lo que necesita cada persona) | Decidir el modo: lo decide el responsable |
| Un punto pierde o recupera el sitio para girar | «Publicación y puntos» → casilla del punto; las rutas cambian al momento | Comprobarlo en la calle |
| Cambio de fase | «Empezar cambio de fase» **antes** de mover vallas: todo sin comprobar, sensores en mantenimiento, el público ve «Obra cambiando». Medir, rearmar y validar cada paso; «Terminar cambio de fase» solo quita el aviso general | Mover vallas y paneles |
| Sensor de valla (móvil) | Gestión → «Sensor simulado»: armar con datos de movimiento; vuelco, golpe o silencio retiran el paso | Validar: un sensor solo retira |
| Sensor de anchura (ESP32) | Gestión → «Sensores de anchura» → «Calibrar y armar» con el paso libre. 10 cm o lectura no fiable durante 10 s, o 30 s sin lecturas, retiran el paso y lo dejan en mantenimiento | Medir la anchura publicada: es la de la cinta |
| Paneles y códigos | Carteles y códigos: paneles A3, enlace fijo por cara, locución en castellano y valenciano, QR en PNG y ficha CSV | Emitir los códigos NaviLens (requiere autorización) |
| Reapertura | «Reabrir» → medir → validar. Un aviso resuelto no reabre nada | - |

Objetivos que deben confirmar la entidad y sus contratistas: 30 y 60 minutos de primera respuesta, publicación de una urgencia en menos de 5 minutos tras asegurar el cierre, revisión diaria, guardia de 24 h.

## Circuito de un aviso (IT-19, C3-04)

Lo que hace la herramienta y lo que no. **Funcional** = programado y probado en software; **simulado** = representado en la demo; **por acordar** = depende de Aguas de Alicante y del contratista.

```mermaid
flowchart TD
  A[Peatón, personal o sensor avisa] -->|funcional| B[Aviso abierto en gestión, con plazo de 30 o 60 min]
  B -->|simulado| C[Reenvío al canal de la entidad]
  B -->|funcional| D{¿Alguien acusa recibo en plazo?}
  D -->|no| E[Escalado a coordinación · funcional; quién es coordinación: por acordar]
  D -->|sí| F[Recibido por … · asignado a quién va a la calle]
  F -->|por acordar| G[Personal en el punto]
  B -->|si hay peligro y vence el plazo sin resolver| H[El paso deja de recomendarse · funcional]
  G --> I[Comprobado en la calle por … · obligatorio si hay peligro]
  I --> J[Aviso resuelto · funcional]
  J --> K[Para volver a recomendar el paso: medir y validar con nombre, cargo e identificador profesional]
```

| Paso | Quién (demo) | Qué queda registrado |
|---|---|---|
| Recibir y acusar recibo | Responsable de la actuación (horario) o guardia (fuera de horario), **datos de demostración** | Quién y cuándo |
| Asignar | Quien acusa recibo | A quién va a la calle |
| Escalar | Automático al vencer el plazo sin acuse | Entrada en el registro |
| Retirar el paso | Automático si hay peligro sin resolver en plazo | Estado del tramo y registro |
| Comprobar y cerrar | Quien va a la calle | Nombre, qué se hizo |
| Reabrir y validar | Responsable con identificador profesional | Nombre, cargo, identificador; acta descargable |

El teléfono, el horario, la guardia y los plazos publicados son **de demostración** hasta que la entidad los confirme.

## Responsabilidad y acta (IT-19, C3-09)

- Validar y reabrir piden **nombre, cargo e identificador profesional** (nº de colegiado o de empleado). No se pide el DNI: no hace falta para identificar a un profesional y es un dato personal más (minimización).
- **Gestión → Descargar acta** genera un HTML con la obra, el tramo, todas las medidas, las reglas, las excepciones con motivo y aprobación, la declaración, el registro del tramo y su huella SHA-256. Lleva espacio para firmar a mano.
- El acta es una **propuesta de modelo**: sin firma electrónica cualificada, sellado de tiempo ni revisión jurídica no tiene validez como documento oficial. Qué responsabilidad corresponde a la entidad, al contratista y al personal de vía pública lo deben fijar ellas y su asesoría jurídica.
- El registro de cambios lleva **huellas encadenadas**: si alguien edita una entrada, «Comprobar la cadena de huellas» lo detecta. Da integridad, no fehaciencia.
