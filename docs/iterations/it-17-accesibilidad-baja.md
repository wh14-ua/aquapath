# IT-17 · Accesibilidad: prioridad baja de `correcciones2.md`

| Estado | Depende de |
|---|---|
| Hecha | IT-16 |

## Objetivo

Aplicar los hallazgos de prioridad baja de [correcciones2](../correcciones2.md): C2-14 a C2-18, C2-26 y C2-27.

## Qué se aplica

| Hallazgo | Decisión | Cambio |
|---|---|---|
| C2-14 | DF-115 | Prueba automática del contraste de cada par de colores en los dos temas; enlaces visitados y foco en el amarillo de obra. La revisión con lector de pantalla queda en la matriz manual |
| C2-15 | DF-116 | Gestión: una sola operación a la vez, con «Aplicando…» anunciado; el resto de pulsaciones se ignoran |
| C2-16 | DF-117 | Formulario de validación y acceso: resumen de errores al principio, enlaces a cada campo, `aria-invalid` y `aria-describedby` |
| C2-17 | DF-118 | La preparación de cada prueba de pantalla reintenta si el servidor de pruebas tarda |
| C2-18 | DF-99 | Ya aplicada: tres ejecuciones completas seguidas antes de actualizar el contador |
| C2-26 | DF-119 | Nombre de la calle en el plano sin transparencia, a 15 px y con contorno |
| C2-27 | DF-120 | En la página de un punto, los puntos del plano se pueden pulsar o activar con teclado para elegir destino |

## Terminada cuando

- [x] Pruebas en verde en tres ejecuciones completas seguidas, `npm run build` y `npm run build:autonomo` correctos.
- [x] `correcciones2.md` con el estado de todos los hallazgos.

## Registro

| Tarea | Resultado | Desviaciones |
|---|---|---|
| C2-14 | `pruebas/contraste.test.ts`: 18 pares en dos temas y los colores fijos; todos cumplen sin cambiar ninguno. Enlaces visitados y foco sobre amarillo | El texto de error en rojo se añadió como par de 4,5:1 |
| C2-26 | Rótulo de la calle a 15 px, negrita y contorno, sin opacidad | - |
| C2-27 | `Plano` con `alElegir`: puntos como botones con teclado y diana de 44 px | El plano pasa a `role="group"` en la página de un punto (dentro de `role="img"` los botones no se anunciarían); las pruebas heredadas del plano lo buscan por su clase |
| C2-15 | `hacer` con guarda y «Aplicando…» | - |
| C2-16 | Resumen de errores en «Validar» (`noValidate`) y `aria-invalid` en el PIN | - |
| C2-17, C2-18 | Reintento en `beforeEach`; tres ejecuciones completas | - |
| Pruebas | 41 nuevas (37 de contraste); **244/244 en tres ejecuciones completas seguidas**. `npm run build` y `npm run build:autonomo` correctos | - |
