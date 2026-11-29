# Despliegue

Tres formas de usar AquaPathFinal, de menos a más compartida. Ver también el despliegue de [AquaPathAlex](heredado/alex/despliegue.md) y el [README de AquaPath](heredado/aquapath/README-proyecto.md), de donde salen.

## 1. Modo autónomo: un solo archivo

```bash
npm run build:autonomo
```

Deja `dist-autonomo/AquaPath.html` (unos 500 KB, con fuentes y estilos dentro). Se abre con doble clic. Los cambios se guardan **solo en ese navegador** y todas las páginas lo rotulan. Sin PIN. Las direcciones usan almohadilla: `AquaPath.html#/c/C-0001`, `#/gestion`.

Sirve para el jurado y para enseñar el recorrido sin red. **No** sirve para la calle: un móvil no ve lo que cambia otro, y los QR no pueden apuntar a un archivo local.

**GitHub Pages.** El workflow `.github/workflows/pages.yml` (manual, *workflow_dispatch*) prueba, construye el modo autónomo y lo publica como `index.html`. Activar antes **Settings → Pages → Source → GitHub Actions**.

## 2. Servidor compartido en una red de confianza

```bash
npm ci
npm run demo
```

`npm ci` en cada equipo: no copiar `node_modules` de otro sistema operativo (C-15, DF-69).

`demo` construye la web y arranca el servidor en el puerto 3000. La terminal muestra las direcciones y dónde se guarda el estado (`datos/estado.json`). Reiniciar el servidor **conserva** cierres, avisos y validaciones; «Reiniciar demo» en gestión vuelve a la semilla.

| Para | Orden |
|---|---|
| Usar gestión o el sensor del móvil desde otros aparatos (sin PIN solo se abre en este ordenador, DF-63) | `AQUAPATH_PIN=246810 npm start` |
| Abrir gestión sin PIN a toda la red de confianza | `AQUAPATH_GESTION_ABIERTA=1 npm start` |
| Detrás de un proxy (Nginx, Docker): IP real para los límites | `AQUAPATH_PROXIES=127.0.0.1 npm start` |
| Días que se guardan texto, contacto y foto de un aviso resuelto | `AQUAPATH_CONSERVACION_DIAS=30 npm start` |
| No guardar nada en disco | `AQUAPATH_ESTADO=memoria npm start` |
| Otro archivo de estado | `AQUAPATH_ESTADO=/ruta/estado.json npm start` |
| Sensores del móvil (HTTPS en 3443) | `npm run certificado -- <IP del ordenador>` y arrancar de nuevo |
| Desarrollar con recarga | `npm start` en una terminal y `npm run dev` en otra |

Para usar móviles, ordenador y móviles en la misma red. En **Carteles y códigos**, poner la dirección de red (no `localhost`). Con WSL, el cortafuegos de Windows puede bloquear la entrada: ver el README de AquaPath.

Para volver a los datos de ejemplo, **Gestión → Reiniciar demo**: deja el estado como la semilla y lo guarda (C-35). `datos/` es el estado local de cada equipo y no se entrega.

Si `datos/estado.json` está dañado, el servidor no arranca y lo dice: revisarlo o borrarlo para empezar de cero.

## 3. Docker, detrás de un proxy HTTPS

```bash
docker build -t aquapath-final .
docker volume create aquapath-datos
docker run --rm --env-file .env -p 127.0.0.1:3000:3000 -v aquapath-datos:/data aquapath-final
```

Copiar `.env.example` a `.env` y definir `AQUAPATH_PIN`: expuesto en red, la gestión no debe quedar abierta. El estado vive en el volumen (`/data/estado.json`). Poner delante un proxy HTTPS con control de acceso: por HTTP el PIN viaja sin cifrar. **El Dockerfile no se ha probado**: no había Docker en el equipo donde se preparó.

## 4. Sensor físico de anchura

```bash
AQUAPATH_SENSORES='{"anchura-1":{"clave":"una-clave-larga-y-propia","tramo":"T-04"}}' npm start
```

Mismo identificador y clave en `firmware/AquaPathSensor/secrets.h`. Con el tramo validado y el paso libre, **Gestión → Sensores de anchura → Calibrar y armar**. Montaje y carga en [firmware/README.md](../firmware/README.md). Sin probar con el aparato.

## 5. Kit y códigos

```bash
npm run kit -- https://direccion-publicada
```

Genera `kit/qr/C-NNNN.svg` y `kit/qr/caras.csv`. Desde la web, **Carteles y códigos** da lo mismo cara a cara, con el PNG del QR, y los paneles A3 para imprimir. NaviLens necesita autorización escrita (DEC-08).

## 6. Otra obra en GeoJSON (IT-20)

Para preparar un desvío nuevo sin tocar el código:

1. Dibujar la red en QGIS u otra herramienta y guardarla como **GeoJSON en WGS84** (EPSG:4326): un `Point` por cada punto de decisión, portal o esquina, y un `LineString` por cada tramo.
2. Propiedades de cada punto: `id`, `nombre`, `tipo` (`cruce`, `portal` o `decision`), `referencia` (lo que se ve en la calle) y `espacioGiro`. Opcional: `caras` (`[{ codigo, hacia }]`); si no se indican, se crea una cara por punto y vecino.
3. Propiedades de cada tramo: `id`, `nombre`, `desde`, `hasta`, `esCruce` y, si se quiere, `instrucciones` (`ida` y `vuelta`, con `corta`, `detallada` y `lecturaFacil`). La distancia se calcula de la línea si no se da `distanciaM`.
4. Datos de la obra en el objeto `obra` del `FeatureCollection` (nombre, teléfono, horario, orden de trabajo, aviso previo).
5. **Gestión → Publicación y puntos → Importar otra obra**. Todos los tramos quedan **pendientes y sin medir**: ninguno se recomienda hasta medirlo en la calle y validarlo.
6. Medir y validar cada tramo en los dos sentidos; imprimir los carteles; probar.

Ejemplo completo (obra ficticia): [`ejemplos/obra-ejemplo.geojson`](ejemplos/obra-ejemplo.geojson). **Gestión → Exportar el estado** (o `GET /api/obra.geojson`) da el estado público de los pasos para otras herramientas; se puede volver a importar (sin las medidas). El prototipo lleva una obra a la vez: importar sustituye a la actual, y «Reiniciar demo» vuelve a Reyes Católicos. Los sensores de anchura declarados en `AQUAPATH_SENSORES` apuntan a tramos de la obra anterior: hay que declararlos de nuevo.

## 7. Aplicación instalable y sin red (IT-21)

Con el servidor por **HTTPS** (o abierto en `localhost`), la web se puede instalar en el móvil y, una vez visitada, **abre sin red**. Sin conexión enseña el último dato recibido, rotulado «Modo sin conexión… no puedo confirmar», nunca como vigente: la API no se guarda en la caché. Por HTTP en la red local el navegador no lo permite (`npm run certificado` da HTTPS para la demo). El modo autónomo no lo necesita.

## 8. Supabase

`supabase/migrations/001_aquapath_final.sql` es una referencia para el piloto, **sin probar**. Ver [supabase/README.md](../supabase/README.md).
