# Iteraciones de la fusión

Un documento por iteración: objetivo, origen de cada pieza, tareas, pruebas, criterio de cierre y registro de lo que pasó. Se ejecutan **una detrás de otra**, en el orden de la tabla; cada una parte de `npm test` y `npm run build` en verde y los deja en verde.

| Iteración | Resultado | Origen | Estado |
|---|---|---|---|
| [IT-00 · Análisis y plan](it-00-analisis.md) | Análisis, decisiones y este plan | Los dos | Hecha |
| [IT-01 · Base](it-01-base.md) | AquaPathFinal arranca con todo lo de AquaPath y sus pruebas en verde | AquaPath | Hecha |
| [IT-02 · Núcleo y persistencia](it-02-nucleo-y-persistencia.md) | Operaciones fuera del HTTP y estado guardado en disco | AquaPath + Alex | Hecha |
| [IT-03 · Datos del paso](it-03-datos-del-paso.md) | Altura, pendiente transversal y firme en reglas, rutas y preferencias | Alex (S-07 de AquaPath) | Hecha |
| [IT-04 · Plano](it-04-plano.md) | Plano esquemático del desvío con la ruta y el estado de cada paso | Alex | Hecha |
| [IT-05 · Paneles NaviLens, QR y NFC](it-05-paneles.md) | Enlace fijo, locución bilingüe, ficha CSV y QR por cara | Alex | Hecha |
| [IT-06 · Avisos con foto y guardia](it-06-avisos-foto-guardia.md) | Foto opcional validada y plazos fuera de horario | Alex | Hecha |
| [IT-07 · Sensor físico de anchura](it-07-sensor-anchura.md) | ESP32 + VL53L1X que retira pasos con clave propia | Alex | Hecha |
| [IT-08 · Cambio de fase](it-08-cambio-de-fase.md) | Un toque para publicar «obra cambiando» y retirar todo | Alex (S-08 reducida) | Hecha |
| [IT-09 · Modo autónomo](it-09-modo-autonomo.md) | `AquaPath.html` que se abre con doble clic | Alex | Hecha |
| [IT-10 · Despliegue y entrega](it-10-despliegue-y-entrega.md) | Docker, Pages, Supabase, kit, documentación final | Alex + AquaPath | Hecha |
| [IT-11 · Interfaz a ancho completo y sin PIN](it-11-interfaz.md) | Aspecto de AquaPathAlex: ancho completo, navegación Peatón / Equipo de obra / Paneles, gestión sin PIN | Alex + AquaPath | Hecha |
| [IT-12 · Correcciones de prioridad alta](it-12-correcciones-alta.md) | C-01, C-02, C-03, C-15, C-16 y C-17 de la revisión | Revisión | Hecha |
| [IT-13 · Correcciones de prioridad media](it-13-correcciones-media.md) | C-04, C-07 a C-10, C-18 a C-23 y C-25 | Revisión | Hecha |
| [IT-14 · Correcciones de prioridad baja](it-14-correcciones-baja.md) | C-11 a C-14 y C-26 a C-35 | Revisión | Hecha |
| [IT-15 · Accesibilidad: prioridad alta](it-15-accesibilidad-alta.md) | C2-01 a C2-04 y C2-19 de la segunda revisión | Revisión 2 | Hecha |
| [IT-16 · Accesibilidad: prioridad media](it-16-accesibilidad-media.md) | Prioridad media de la segunda revisión y C2-28 | Revisión 2 | Hecha |
| [IT-17 · Accesibilidad: prioridad baja](it-17-accesibilidad-baja.md) | Prioridad baja de la segunda revisión | Revisión 2 | Hecha |
| [IT-18 · Cruces y vados](it-18-cruces.md) | C3-05 y revisión de coherencia de la evaluación del jurado | Jurado | Hecha |
| [IT-19 · Incidencias y acta](it-19-incidencias-y-acta.md) | C3-04 y C3-09 | Jurado | Hecha |
| [IT-20 · Obras importables y GeoJSON](it-20-obras-y-geojson.md) | C3-03 y C3-08 | Jurado | Hecha |
| [IT-21 · Sin red, kit físico y pruebas](it-21-pwa-kit-y-pruebas.md) | C3-07, C3-01 y C3-02 | Jurado | Hecha |
| [IT-22 · Esfuerzo y alumbrado](it-22-esfuerzo-y-alumbrado.md) | C3-11 | Jurado | Hecha |
| [IT-23 · LSE y textos](it-23-lse-y-textos.md) | C3-10 y C3-06 | Jurado | Hecha |
| [IT-24 · Indicadores](it-24-indicadores.md) | C3-12 | Jurado | Hecha |

```mermaid
flowchart LR
  I0[IT-00] --> I1[IT-01 base] --> I2[IT-02 núcleo]
  I2 --> I3[IT-03 datos] --> I4[IT-04 plano]
  I2 --> I5[IT-05 paneles]
  I2 --> I6[IT-06 foto y guardia]
  I2 --> I7[IT-07 sensor]
  I2 --> I8[IT-08 fase]
  I4 & I5 & I6 & I7 & I8 --> I9[IT-09 autónomo] --> I10[IT-10 entrega] --> I11[IT-11 interfaz] --> I12[IT-12 correcciones] --> I13[IT-13 correcciones media] --> I14[IT-14 correcciones baja] --> I15[IT-15 accesibilidad] --> I16[IT-16 accesibilidad media] --> I17[IT-17 accesibilidad baja] --> I18[IT-18 cruces] --> I19[IT-19 incidencias y acta] --> I20[IT-20 GeoJSON] --> I21[IT-21 sin red y kit] --> I22[IT-22 esfuerzo] --> I23[IT-23 LSE y textos] --> I24[IT-24 indicadores]
```

## Reglas que ninguna iteración puede romper

Heredadas de AquaPath ([especificaciones](../heredado/aquapath/especificaciones.md)):

1. Ninguna acción automática deja un tramo en `validado`.
2. Un dato nulo es «no medido» y excluye cuando hace falta.
3. El público nunca recibe medidas sin validar, ni el texto, contacto o foto de un aviso.
4. Ante la duda se retira el tramo, se dice que no está comprobado y se da contacto.
5. Lo impreso o grabado no afirma que un paso esté libre.

## Cómo se cierra una iteración

1. Pruebas nuevas escritas y en verde junto con las anteriores (`npm test`).
2. `npm run build` sin errores de tipos.
3. Registro rellenado en su documento y estado actualizado en esta tabla.
4. Decisiones nuevas añadidas a [decisiones](../decisiones.md).
