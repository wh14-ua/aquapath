# IT-06 · Avisos con foto y guardia

| Estado | Depende de |
|---|---|
| Hecha | IT-02 |

## Objetivo

Quien avisa puede adjuntar una foto que solo ve el personal, y fuera de horario los plazos se ajustan a la guardia.

## Origen

AquaPathAlex (`imagePhoto()`, campo de foto, `night`). DF-26 a DF-29.

## Diseño

- `src/nucleo/foto.ts`: `fotoValida(dataUrl)` sin `Buffer` (decodifica base64 a bytes) y comprueba cabeceras PNG, JPEG y WebP y 200 KB.
- `Incidencia.foto: string | null`; `crearPublicacion` nunca la incluye.
- `resolver` borra la foto.
- `Obra.fueraDeHorario: boolean`; acción `POST /api/gestion/guardia { activa }`; `plazoMin` efectivo = 60 si está activa.
- Punto: campo de archivo con aviso de privacidad. Gestión: imagen en la ficha del aviso, interruptor de guardia.

## Tareas

| Orden | Tarea | Archivos | Prueba |
|---|---|---|---|
| 1 | Validación de fotos | `foto.ts` | `nucleo.test.ts` |
| 2 | Foto en avisos, privada, borrada al resolver | núcleo, `app.ts` | `servidor.test.ts` |
| 3 | Límite de cuerpo propio de `/api/reportes` | `app.ts` | `servidor.test.ts` |
| 4 | Guardia y plazo de 60 min | núcleo, `app.ts` | `servidor.test.ts` |
| 5 | Pantallas | `Punto.tsx`, `Gestion.tsx` | `web.test.tsx` |

## Terminada cuando

- [x] Pruebas en verde y build sin errores.
- [x] La publicación no contiene ninguna foto.

## Registro

| Tarea | Resultado | Desviaciones |
|---|---|---|
| 1 | `src/nucleo/foto.ts` con `atob` en lugar de `Buffer` | - |
| 2 | `Incidencia.foto`; la publicación no la incluye; `resolver` la borra | Decisión nueva DF-51: se conservan como mucho 30 fotos; al pasar, se borran las de los avisos más antiguos para que el archivo de estado no crezca sin límite |
| 3 | `/api/reportes` admite 300 000 caracteres; el resto sigue en 20 000 | - |
| 4 | `Obra.fueraDeHorario`, `POST /api/gestion/guardia`, `plazoGuardiaMin` (60). `/api/gestion/estado` devuelve `plazoMin` | El margen para asegurar un cierre también pasa a 60 min con la guardia: usa el mismo plazo |
| 5 | Punto: campo de foto (no en «Pedir ayuda») y nota de guardia. Gestión: imagen en el aviso, botón «Guardia fuera de horario» con `aria-pressed` y plazo visible | - |
| Pruebas | 2 de núcleo, 3 de servidor, 1 de pantalla: 142/142 | - |
