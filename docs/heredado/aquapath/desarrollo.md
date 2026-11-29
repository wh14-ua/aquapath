# Guía de desarrollo

Cómo arrancar y usar la demo con móviles: [README del prototipo](../README.md). Aquí, cómo trabajar sobre el código. Las órdenes se ejecutan en la carpeta del proyecto.

## 1. Preparar

Node 20.19 o superior.

```bash
npm ci
```

Usar `npm ci`; `npm install` desde cero se quedó colgado al preparar el proyecto.

## 2. Ciclo de trabajo

Servidor en una terminal:

```bash
AQUAPATH_PIN=246810 npm start
```

Web con recarga en otra:

```bash
npm run dev
```

El servidor **no** se recarga solo: reiniciarlo tras cambiar `servidor/` o `src/dominio/`. Con `npm start` sin Vite, la web sale de `dist/`, así que hay que reconstruir.

| Para | Orden |
|---|---|
| Todas las pruebas | `npm test` |
| Un archivo | `node --import tsx --test pruebas/dominio.test.ts` |
| Una prueba por nombre | `node --import tsx --test --test-name-pattern="A-17" pruebas/dominio.test.ts` |
| Tipos y construcción | `npm run build` |

## 3. Convenciones

| Tema | Norma |
|---|---|
| Idioma | Nombres, comentarios y textos en castellano |
| Dominio | Funciones puras; devuelven objetos nuevos; la hora llega en `ahora` |
| Fechas | Texto ISO; en los datos de ejemplo, relativas |
| Errores | `ErrorDeEstado` (409) para transiciones y `ErrorHttp` en el servidor, con mensaje que entienda quien lo lee |
| Entradas | El servidor no se fía del cliente: leer cada campo y recortar textos |
| Dependencias | No añadir sin necesidad; anotar su licencia (bases 7.3) |
| Pantallas | HTML semántico, etiquetas en cada campo, objetivos de 3 rem, color siempre con texto, nada que dependa solo de ratón, sonido o vista |
| Textos públicos | Frases cortas; nunca afirmar vigencia sin conexión |
| Estado del tramo | Para mostrar o decidir, usar `estadoEfectivo(t, ahora)` |

Antes de escribir, releer las cinco reglas de [especificaciones](especificaciones.md).

## 4. Recetas

### Añadir una regla

1. Fila en [03](../../docs/03-normativa-y-reglas.md) con su base y severidad.
2. Comprobarla en `comprobarTramo` ([`reglas.ts`](../src/dominio/reglas.ts)): `bloquea` o `justifica`.
3. Verificar que los datos de ejemplo la cumplen o traen justificación.
4. Prueba con el caso que incumple.
5. Actualizar la tabla «Qué está programado» del README.

### Añadir un dato del paso

| Orden | Archivo | Cambio |
|---|---|---|
| 1 | `tipos.ts` | `Medidas`, y `TramoPublico` si se publica |
| 2 | `semilla.ts` | Valor de ejemplo |
| 3 | `app.ts` | `leerMedidas`, con rango |
| 4 | `Gestion.tsx` | Campo del formulario, vacío por defecto |
| 5 | `reglas.ts` | R-00 y su regla |
| 6 | `publicacion.ts` | Publicarlo solo si está validado |
| 7 | `rutas.ts`, `Punto.tsx` | Preferencia y su control |
| 8 | `pruebas/` | Nulo excluye; incumplir excluye; no se publica sin validar |

### Añadir una acción de gestión

1. Transición en `estados.ts`, con su error si no procede.
2. Caso en `accionTramo` (`app.ts`); `publicar()` ya se llama al final.
3. Botón en `FichaTramo`.
4. Pruebas en `dominio.test.ts` y `servidor.test.ts`.
5. Fila en la tabla de la [API](arquitectura.md).

### Añadir una pantalla

Componente en `src/web/paginas/`, condición en [`App.tsx`](../src/web/App.tsx), `<main>` con un único `h1` y, si es de gestión, envuelta en `<Acceso>`. `/gestion/carteles` es la excepción: usa solo datos públicos.

## 5. Pruebas

| Archivo | Cubre | Cómo |
|---|---|---|
| `dominio.test.ts` | Rutas, reglas, estados, cierre, sensores | Funciones con fecha fija |
| `servidor.test.ts` | PIN, límites, sensor, avisos, cierre | Servidor real con reloj controlado |
| `web.test.tsx` | Recorridos de pantalla | jsdom contra un servidor real |

- Primero escribir la prueba que falla (los `A-xx` de [pruebas](pruebas-y-demo.md)) y empezar su nombre por ese identificador.
- En `web.test.tsx` las pantallas consultan cada pocos segundos: esperar con `findBy…` o `waitFor`.
- Si una prueba usa un elemento global nuevo del navegador, añadirlo a la lista del principio del archivo.
- jsdom no comprueba voz, sensores, impresión ni accesibilidad: eso es manual.

## 6. Git

- Una rama y un cambio pequeño por fallo o tarea, con el identificador en el mensaje (`F-04: bloquear vallado inestable`).
- Antes de unir: `npm test` y `npm run build`.
- No subir `dist/`, `certificado/`, claves, el plano, las fotos ni notas con nombres de personas.
- Después de congelar, solo correcciones.

## 7. Problemas habituales

| Síntoma | Causa y solución |
|---|---|
| «Falta construir la web» | `npm run build` |
| El móvil no da datos de movimiento | Hace falta HTTPS: `npm run certificado`, reiniciar y aceptar el aviso |
| El móvil no conecta con WSL | Regla de cortafuegos del [README](../README.md), no probada |
| El QR abre `localhost` | Poner la dirección de red en Carteles antes de imprimir |
| El tramo pasa solo a «sin comprobar» | Se cerró la pestaña de un sensor armado: es lo esperado |
| Los cambios desaparecen | El estado vive en memoria |
| El PIN deja de valer | Cambia en cada arranque salvo con `AQUAPATH_PIN`; tras 20 errores, esperar un minuto |
