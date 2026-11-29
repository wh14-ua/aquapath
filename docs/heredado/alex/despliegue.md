# Despliegue de AquaPath

## Demo web estática

[Demo privada publicada](https://aquapath-reyes-catolicos.merryopossum8.chatgpt.site/). La cuenta propietaria de Sites puede abrirla. Los enlaces de los QR de esta URL heredan sus permisos de acceso.

La aplicación estática conserva los cambios en el navegador donde se realizan. Sirve para revisar la experiencia de peatón, los paneles y la simulación del encargado. Usa el servidor compartido de la siguiente sección para que distintos dispositivos vean los mismos cierres.

1. Ejecuta `npm ci`, `npm test` y `npm run build`. La carpeta `dist/` del ZIP también se puede servir directamente.
2. Publica el contenido de `dist/` en un alojamiento estático HTTPS. Abre la URL publicada y después esa misma URL con `?panel=entrada-ida`.
3. En GitHub Pages, si usas un repositorio y un plan compatibles, selecciona **Settings → Pages → Source → GitHub Actions**. Ejecuta manualmente **Publicar demo en GitHub Pages** desde **Actions**. El workflow del ZIP compila y publica `dist/`. No incluyas archivos de estado, credenciales, material original ni secretos en el repositorio.
4. Prueba en móvil, confirma que se oye la locución e imprime solo códigos comprobados con la URL definitiva.

[Vite: publicación estática](https://vite.dev/guide/static-deploy.html#github-pages) · [GitHub: workflows de Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages)

## Piloto compartido en una red de confianza

1. Ejecuta `npm ci`, `npm test` y `npm run build`, o usa el `dist/` del ZIP. El servidor usa Node.js y el build estático. Para probar en el mismo ordenador basta con `npm start`. La dirección predeterminada es `http://localhost:5173` y la clave de laboratorio es `aquapath-local` cuando se escucha solamente en loopback.
2. Para usar dos dispositivos, conecta los equipos a la misma red de confianza. Antes de ejecutar `npm start`, configura en PowerShell:

```powershell
$env:AQUAPATH_HOST = '0.0.0.0'
$env:AQUAPATH_PORT = '5173'
$env:AQUAPATH_STAFF_KEY = Read-Host 'Introduce una clave larga de esta sesión'
npm start
```

3. Desde el equipo anfitrión, entra en **Equipo de obra**, introduce la clave y elige **Publicar escenario de demostración**. En el móvil abre la IP del anfitrión con el puerto. En **Paneles**, usa esa dirección como base para QR y NFC del recinto. Comprueba que un aviso del móvil llega al encargado y que el cierre aparece en ambos dispositivos.
4. El servidor guarda el estado en un archivo JSON persistente. Configura `AQUAPATH_STATE_FILE` si lo quieres en un volumen o ruta concretos. Conserva la copia de trabajo fuera del directorio publicado. Evita usar datos personales en esta demo.
5. Para usarlo desde internet, coloca el servidor compartido detrás de un proxy HTTPS, con almacenamiento persistente y control de acceso de la organización. Mantén Node en loopback si el proxy está en el mismo equipo. Define una clave de equipo exclusiva, restringe el acceso administrativo y verifica la propagación de cierres en dos dispositivos. El archivo `Dockerfile` empaqueta la app y el servidor para ese destino.

```sh
docker build -t aquapath .
docker volume create aquapath-data
docker run --rm --env-file .env -p 127.0.0.1:5173:5173 -v aquapath-data:/data aquapath
```

En el archivo local `.env`, define `AQUAPATH_STAFF_KEY`. El modo compartido usa el servidor JSON incluido. El esquema Supabase también pasa pruebas de permisos en PostgreSQL y puede servir de base para la integración institucional.

## NaviLens, por panel y sentido

1. Abre **Paneles**, introduce la URL HTTPS definitiva y selecciona un panel. La aplicación genera su enlace fijo, locución en castellano y valenciano, QR convencional y ficha CSV de los ocho paneles. El CSV es una hoja de configuración manual.
2. Si el organizador os proporciona una licencia o acceso para señalización, usa **NaviLens original** para traducir el identificador de panel a su locución y enlace. Confirma los campos y idiomas que admita vuestra cuenta. Para una demo de lectura, la alternativa es el **QR accesible NaviLens** con el generador oficial. El proveedor distingue este QR del código original de orientación.
3. Emite y descarga los códigos desde el servicio oficial. Asocia el enlace HTTPS correspondiente y usa el texto vocal editable cuando la cuenta lo permita. Para el QR accesible conserva el enlace corto si quieres poder cambiar el destino y el texto sin reimprimir.
4. Imprime un código de ida y otro de vuelta. Escanea con la app NaviLens desde un móvil distinto, comprueba la locución y confirma que la web abre el punto y sentido correctos. Publica un cierre con el encargado y comprueba que el mismo código abre el estado actualizado.
5. Escribe esa misma URL en una etiqueta NFC como registro URI, léela antes de bloquearla, y conserva el QR convencional como alternativa. Para el piloto, usa la dirección del servidor que comparta estado entre dispositivos.

[Generador oficial y diferencia entre códigos](https://www.navilens.com/qr-accesible) · [Licencias de implantación de NaviLens](https://www.navilens.com/en/technology)

## Sensor de valla con un móvil

En Equipo de obra, elige el tramo, sujeta el móvil en la maqueta y pulsa **Activar sensor del móvil**. Usa HTTPS o un contexto seguro compatible. Deja la pestaña visible y el móvil quieto durante la calibración. Un cambio de la aceleración registrada retira el tramo. Los botones de simulación quedan disponibles para la demostración. El umbral se ajusta en campo antes de depender del sensor.

## Sensor de anchura ESP32

La carpeta `firmware/` contiene el programa para el ESP32 con VL53L1X. Configura la red y una clave propia para cada sensor. En el equipo anfitrión, registra el identificador y el tramo antes de iniciar el servidor:

```powershell
$env:AQUAPATH_SENSORS = '{"pasarela-1":{"key":"clave-ficticia-cambiar-antes-de-usar","edge":"pasarela"}}'
npm start
```

Usa el mismo identificador y clave en el firmware. El personal mide y valida el tramo antes de calibrar. Con tres lecturas recientes y estables comprueba el paso libre, y pulsa **Calibrar y armar**. Un cambio sostenido de 10 cm durante 10 segundos, una lectura inválida o la pérdida de señal retiran ambos sentidos. La referencia del sensor se usa para detectar cambios. La anchura pública conserva la medida humana. Para reabrir, resuelve el aviso, inspecciona, valida y calibra de nuevo. Un reinicio del servidor retira los tramos con sensor configurado hasta una nueva inspección.
