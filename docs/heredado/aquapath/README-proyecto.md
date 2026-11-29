# AquaPath · Prototipo

Itinerarios peatonales accesibles durante obras de agua. Reto 1, accesibilidad urbana, Alicante 2026.

**Es una demostración.** Los datos se basan en el caso de la calle Reyes Católicos, pero **todas las medidas, el teléfono y la orden de trabajo son ficticios**. No sirve para circular.

**Para seguir desarrollando:** [documentación de implementación](docs/README.md) (estado, fallos conocidos, plan, especificaciones y API).

## Arrancar

Requiere Node 20.19 o superior.

```bash
npm ci
npm run demo
```

`demo` construye la web y arranca el servidor. La terminal muestra la dirección y el **PIN de gestión**, distinto en cada arranque. Para fijarlo: `AQUAPATH_PIN=246810 npm start`.

Usar `npm ci` (instala lo anotado en `package-lock.json`). Al preparar el proyecto, resolver las dependencias desde cero con `npm install` se quedó colgado.

| Para | Orden |
|---|---|
| Pruebas | `npm test` |
| Solo construir la web | `npm run build` |
| Solo arrancar (ya construida) | `npm start` |
| Desarrollar con recarga | `npm start` en una terminal y `npm run dev` en otra |

El estado vive en memoria: al reiniciar el servidor, o con «Reiniciar demo», vuelve al principio. Las fechas son relativas, así que nunca llega caducado.

## Pantallas

| Dirección | Para qué |
|---|---|
| `/` | Aviso previo: obra, cambios y puntos |
| `/c/C-0001` … `/c/C-0010` | Lo que abre el código de cada cara de panel |
| `/gestion` | Revisión, medición, validación, cierres y avisos (con PIN) |
| `/gestion/baliza` | Sensor de valla simulado con un móvil (con PIN) |
| `/gestion/carteles` | Paneles amarillos y cartel de portal con QR, para imprimir |
| `/aviso/T-01` | Aviso sonoro de un cierre, en un segundo móvil |

## Usarlo con móviles

1. Ordenador y móviles en la misma red (sirve el punto de acceso de un móvil).
2. Para los sensores de movimiento hace falta HTTPS: `npm run certificado` (o `npm run certificado -- <IP del ordenador>`) y arrancar de nuevo. Se sirve además en el puerto 3443. El móvil avisará del certificado propio: hay que aceptarlo.
3. En **Carteles**, poner en «Dirección que abrirán los móviles» la dirección de red, no `localhost`, y después imprimir en A3 a tamaño real. Paso a paso: [hoja de campo](docs/iterations/it-05-campo.md).
4. Si el móvil no conecta con un ordenador con WSL, el cortafuegos de Windows puede estar bloqueando la entrada. Una regla limitada a estos puertos, en PowerShell como administrador (**no probada**):

```powershell
New-NetFirewallHyperVRule -Name AquaPath -DisplayName "AquaPath demo" -Direction Inbound -VMCreatorId '{40E0AC32-46A5-438A-A0B2-2B479E8F2E90}' -Protocol TCP -LocalPorts 3000,3443
```

Al terminar se quita con `Remove-NetFirewallHyperVRule -Name AquaPath`.

## Guion de la demo (objetivo 3 minutos)

Resumen del [guion completo](docs/pruebas-y-demo.md#6-demo), que es el que manda: incluye lo que se rotula en cada paso y qué hacer si algo falla.

Preparar: «Reiniciar demo», abrir gestión, sensor (armado en el tramo `T-04`) y `/aviso/T-04`. «Armar sensor» necesita un móvil con datos de movimiento; en un ordenador, «Armar solo para simular».

| Tiempo | Qué se hace |
|---|---|
| 0:00 | Historia del portal; cartel y `/` |
| 0:20 | Sin móvil: panel impreso, valla y franja |
| 0:45 | Abrir `C-0001`. En «Lo que necesito», 80, 110 y 140 cm: 115 m, 160 m y no hay alternativa |
| 1:15 | Volver a 110 cm. «Avisar de un problema» eligiendo el paso: llega a gestión |
| 1:35 | «Simular vuelco» (o volcar el móvil): el tramo se retira |
| 1:55 | En gestión: «Cerrar paso» en `T-04`, confirmar el cierre y pulsar el aviso sonoro |
| 2:15 | En gestión: «Obra urgente», aviso urgente en la esquina con Óscar Esplá; recargar `C-0001` |
| 2:30 | Resultados, límites, coste y piloto |

Enlace directo con la anchura ya puesta: `/c/C-0001?ancho=110&destino=N-SS`.

Después de «Reiniciar demo» hay que volver a armar el sensor. Si se cierra su pestaña estando armado, a los 30 s el tramo pasa a «sin comprobar»: es lo que debe ocurrir.

## Qué está programado y qué no

| Programado y con pruebas automáticas | Simulado | Solo diseñado |
|---|---|---|
| Reglas R-00 a R-03, R-05, R-09 a R-13, R-17 y R-20, y comprobación del cierre (R-21) | Sensor de valla (móvil) | Resto de reglas |
| Estados del tramo, «sigue igual», aviso urgente por punto, declaración al validar, avisos, cierres y caducidad | Sensor de anchura (botones; la lógica de umbrales está probada) | Sensor físico y firma de sus mensajes |
| Rutas por anchura, escalones, pendiente y giro, en los dos sentidos | Aviso sonoro (segundo móvil) | Roles separados y registro permanente |
| Punto público, aviso previo, lectura fácil, voz del navegador, alto contraste | Orden de trabajo (datos precargados) | Conexión con la herramienta de Aguas de Alicante |
| Avisos y ayuda de peatones, y su plazo | Notificación (pitido y panel) | Correo o SMS, aviso en casa y apoyo presencial |
| Carteles con QR | Reenvío al canal de la entidad (solo un rótulo) | Módulo físico de audio, valenciano, lengua de signos, mapa |

Diferencias con el diseño de [`../docs/`](../docs/README.md):

- Un servidor Node propio sustituye a Supabase; validar un tramo lo publica en el acto.
- Un solo PIN de gestión en lugar de roles: el nombre de quien declara no se comprueba.
- No se instala como aplicación: abrir la página por primera vez sin conexión no funciona. Si la red se corta con la página abierta, avisa y no afirma que los datos sigan vigentes.
- Pruebas con el probador de Node en lugar de Vitest.

## Sin comprobar

- En móviles reales: sensores, voz, certificado y conexión por red.
- Con lectores de pantalla, con una herramienta automática de accesibilidad y **con personas usuarias**.
- Impresión de los carteles.

## Estructura

```
src/dominio/   reglas, estados, rutas, publicación, sensores y datos de ejemplo
servidor/      servidor, arranque y certificado
src/web/       pantallas
pruebas/       dominio, servidor y recorridos de pantalla
```

Software de terceros: React, Vite, qrcode, tsx, TypeScript, Testing Library, jsdom y expect, con sus licencias en `node_modules`. Tipografía PT Sans (ParaType, SIL Open Font License 1.1), con su [licencia](public/licencias/pt-sans-OFL.txt). Código escrito con ayuda de una herramienta de inteligencia artificial.
