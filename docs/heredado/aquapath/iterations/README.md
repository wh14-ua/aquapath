# Iteraciones del desarrollo

Un documento por iteración: objetivo, tareas, cómo comprobarlas, cuándo se da por terminada y qué pasó. Preparado el **sábado 28 de noviembre de 2026, 14:20**.

## 1. Mapa

| Iteración | Ventana | Estado | Resultado que deja |
|---|---|---|---|
| [IT-00 · Prototipo](it-00-prototipo.md) | 27 y 28/11 | Hecha | Recorrido de punta a punta |
| [IT-01 · Documentación](it-01-documentacion.md) | 28/11 | Hecha | Estado, fallos, plan y especificaciones |
| [IT-02 · Estética](it-02-estetica.md) | 28/11 | Hecha | Identidad de Aguas de Alicante |
| [IT-03 · Rutas y avisos seguros](it-03-rutas-y-avisos.md) | Sáb 14:30 a 18:00 | Hecha, sin revisión de otra persona | La lógica no recomienda pasos que no sirven |
| [IT-04 · Pantallas y señal física](it-04-pantallas-y-senal.md) | Sáb 14:30 a 21:00 | Programada; faltan flechas y revisión | Lo que se ve y se imprime no engaña |
| [IT-05 · Móviles y maqueta](it-05-campo.md) | Fase de pruebas | Preparada; pruebas físicas aplazadas | Demo probada en aparatos reales |
| [IT-06 · Gestión y vigencia](it-06-gestion-y-vigencia.md) | Dom 9:00 a 16:00 | Hecha, sin revisión | Aviso urgente, validación y vigencia fiables |
| [IT-07 · Validación](it-07-validacion.md) | Dom 11:00 a 20:00 | Pendiente | Resultados con personas y accesibilidad |
| [IT-08 · Cierre y entrega](it-08-entrega.md) | Sáb a mar 1/12 | En curso: borradores de protocolo y coste | Entrega y pitch |
| [IT-09 · Vigencia, sensor y cierres](it-09-vigencia-y-sensor.md) | Sáb tarde, antes de IT-05 | Hecha, sin revisión | Nada figura como revisado o vigilado sin estarlo |
| [IT-10 · Carteles, pantallas y coherencia](it-10-pantallas-y-carteles.md) | Sáb noche a dom mañana | Hecha, sin revisión | Carteles imprimibles y pantallas que no confunden |

Las ventanas son una propuesta: ajustarlas a la gente disponible.

**Decisión del 28/11:** las pruebas en aparatos reales se hacen en una fase de pruebas, con las iteraciones terminadas. Para poder corregir, esa fase tiene que empezar antes de congelar (domingo a las 20:00).

```mermaid
flowchart LR
  I2[IT-02 estética] --> I3[IT-03 lógica]
  I2 --> I4[IT-04 pantallas]
  I3 --> H1{{Sáb noche: recorrido seguro}}
  I4 --> H1
  H1 --> I5[IT-05 móviles y maqueta]
  I5 --> I7[IT-07 personas]
  I3 --> I6[IT-06 gestión]
  I6 --> I9[IT-09 vigencia y sensor]
  I6 --> I10[IT-10 carteles y pantallas]
  I9 --> I5
  I10 --> I5
  I6 --> H2{{Dom 20:00: congelar}}
  I7 --> H2
  H2 --> I8[IT-08 entrega lun 11:00]
```

IT-03 e IT-04 van en paralelo: la primera toca `src/dominio` y el servidor; la segunda, las pantallas. Si coinciden en `Gestion.tsx` o `semilla.ts`, unir primero IT-03.

## 2. Si falta gente

IT-09 e IT-10 salen de revisar las iteraciones 00 a 06: van antes de las pruebas de campo.

Hacerlas en este orden: **03 → 04 → 09 → 10 → 05 → 07 → 08**, y de IT-06 solo lo que quepa. IT-08 incluye entregables que no son código y que pesan en la puntuación: empezarlos el sábado.

No se recorta: IT-03, IT-04, las tareas marcadas «no recortar» en IT-09 e IT-10, las pruebas con personas, el coste, el protocolo ni la declaración de límites.

## 3. Cómo se trabaja una iteración

| Momento | Qué hacer |
|---|---|
| Abrir | Partir de `main` al día, `npm ci && npm test` en verde y tomar las decisiones de «Antes de empezar» |
| Cada tarea | Rama propia; escribir la prueba y verla fallar; cambiar el código; `npm test` y `npm run build`; commit con el identificador |
| Revisar | Otra persona prueba el cambio |
| Cerrar | Marcar la lista de «Terminada cuando», rellenar el registro, cambiar el estado aquí y actualizar [fallos](../fallos.md) y [estado](../estado.md) |

Una iteración se cierra a su hora aunque falten tareas: lo pendiente pasa a otra o se declara como límite.

## 4. Dónde está cada cosa

| Información | Documento que manda |
|---|---|
| Lista de tareas, roles, tamaños e hitos | [Plan](../plan.md) |
| Descripción de cada fallo | [Fallos](../fallos.md) |
| Diseño de lo nuevo | [Especificaciones](../especificaciones.md) |
| Identificadores de pruebas y guion | [Pruebas, demo y entrega](../pruebas-y-demo.md) |
| Pasos de trabajo y registro de lo ocurrido | Estos documentos |

Después del evento, las fases del piloto están en [decisiones](../decisiones.md) §3. Para una iteración nueva, copiar la [plantilla](plantilla.md).
