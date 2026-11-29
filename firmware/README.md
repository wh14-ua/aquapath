# Sensor físico de anchura para el banco de pruebas

> Copiado de AquaPathAlex y adaptado a AquaPathFinal (IT-07): ruta `/api/sensores/<id>/lectura`, cabecera `X-Sensor-Clave`, puerto 3000 y variable `AQUAPATH_SENSORES`. Declaración de ejemplo, con el mismo identificador y clave que `secrets.h`:
>
> ```bash
> AQUAPATH_SENSORES='{"anchura-1":{"clave":"una-clave-larga-y-propia","tramo":"T-04"}}' npm start
> ```
>
> El identificador solo admite minúsculas, cifras y guiones (como el servidor); con otro, el sketch se queda inactivo y lo dice por el monitor serie.
>
> **Seguridad (C-02):** la clave viaja por HTTP sin cifrar. Usarlo solo en una red propia y aislada. Si una clave se ha expuesto, se revoca cambiándola en `AQUAPATH_SENSORES` y en `secrets.h`. El cifrado TLS en el ESP32 queda pendiente de probar con la placa (DF-68).
>
> Con el tramo validado y tres lecturas estables, se arma en **Gestión → Sensores de anchura → Calibrar y armar**. Un cambio de 10 cm o lecturas no válidas durante 10 s, o 30 s sin lecturas, dejan el tramo «sin comprobar» y el sensor en mantenimiento. Sin probar con el aparato físico.

Firmware para **ESP32 Dev Module clásico** y módulo **Pololu VL53L1X 3415**, con la biblioteca **VL53L1X de Pololu** y el núcleo Arduino ESP32. Usa un único sensor en el bus I²C. Las lecturas representan distancia a una superficie de referencia en una línea de medición. La anchura útil de paso, los puntos de giro y la seguridad del itinerario se comprueban por inspección y cinta métrica.

## Montaje a 3,3 V

Desconecta la alimentación antes de cablear. La tabla corresponde al módulo Pololu con regulador y adaptación de nivel. Si usas otra placa portadora, confirma el pinout y la tensión de sus líneas I²C con su documentación. No conectes el encapsulado desnudo siguiendo esta tabla. [Ficha del módulo Pololu 3415](https://www.pololu.com/product/3415).

| ESP32 Dev Module | Pololu 3415 |
|---|---|
| 3V3 | VIN |
| GND | GND |
| GPIO21 | SDA |
| GPIO22 | SCL |

Deja **XSHUT**, **GPIO1** y **VDD** sin conectar. Comprueba la disponibilidad de GPIO21 y GPIO22 en la placa ESP32 concreta. Mantén cortos los cables y fija el montaje en banco antes de alimentar. [Espressif, I²C](https://docs.espressif.com/projects/arduino-esp32/en/latest/api/i2c.html).

## Preparar y cargar

1. En Arduino IDE instala **esp32 de Espressif Systems** desde el gestor de placas y **VL53L1X de Pololu** desde el gestor de bibliotecas. Abre `AquaPathSensor/AquaPathSensor.ino`, elige **ESP32 Dev Module** y selecciona el puerto de la placa.
2. Conecta el ordenador que ejecuta el servidor de AquaPath y el ESP32 a la misma red de laboratorio, con Wi-Fi de 2,4 GHz para el ESP32 clásico. Verifica que el servidor escucha en la red local y que su puerto está accesible desde la red de laboratorio.
3. Declara el sensor y su clave en `AQUAPATH_SENSORES` en el servidor de AquaPath, con el tramo y el aviso activo que corresponda. Guarda la configuración en el host y reinicia el servidor. Después podrás calibrar desde el panel. Consulta [el README del proyecto](../README.md) para ver el formato. Copia `AquaPathSensor/secrets.h.example` a `AquaPathSensor/secrets.h` y rellena SSID, clave Wi-Fi, IPv4 privada del servidor, puerto, identificador y clave individual del sensor. Guarda el archivo en local. Si falta la configuración, el sketch usa una configuración vacía y se mantiene inactivo. Cambia los GPIO en esa cabecera si tu placa lo exige.
4. Compila, carga y abre el monitor serie a **115200 baudios**. Solo muestra estado de Wi‑Fi y códigos de envío. Un código 2xx indica que el servidor aceptó la muestra. Ante un 401 o 403, revisa localmente la clave y el identificador. En caso de errores de red, comprueba primero que el servidor esté en ejecución y que ambos equipos estén en la misma red de laboratorio.

El sketch realiza un `POST /api/sensores/<id>/lectura` por segundo en condiciones normales, con `Content-Type: application/json` y `X-Sensor-Clave`. Envía `{"cm":123.4}` al obtener 1234 mm válidos o `{"cm":null}` ante una lectura inválida, ausente o fuera de rango. Con Wi‑Fi caído descarta las muestras pendientes, sin reenvíos acumulados. Los intentos de asociación duran hasta 10 s y el intervalo entre reintentos crece de 2 s a 30 s. Las conexiones HTTP usan tiempos de espera acotados y no siguen redirecciones.

Este firmware acepta únicamente direcciones IPv4 privadas. El protocolo HTTP de laboratorio transmite la clave sin cifrado, por lo que corresponde a una red propia y aislada sin exposición a Internet. Para conectar un equipo fuera de ese banco hace falta un despliegue con HTTPS validado, gestión de claves y supervisión del servidor. [Espressif, Wi‑Fi](https://docs.espressif.com/projects/arduino-esp32/en/latest/api/wifi.html) · [Espressif, HTTPClient](https://github.com/espressif/arduino-esp32/blob/master/libraries/HTTPClient/src/HTTPClient.h) · [Pololu, API VL53L1X](https://github.com/pololu/vl53l1x-arduino#library-reference).

## Calibración y prueba

- Monta el sensor en una posición estable frente a una superficie de referencia, con la zona despejada. Mide con cinta la distancia utilizada como referencia y contrasta varias lecturas que aparezcan en **Gestión → Sensores de anchura**.
- Guarda la referencia en la web con el recorrido despejado y asociado al tramo correcto. Conserva el dato de anchura medido manualmente en la ficha de obra. Repite la calibración si el sensor o la superficie cambian de posición.
- Comprueba la respuesta ante estrechamiento sostenido, interrupción breve, pérdida de Wi-Fi y desconexión del I²C. Comprueba que el regreso de lecturas por sí solo no reabre un tramo retirado. La alerta solicita inspección y validación humanas.
- Prueba la instalación en maqueta. Antes de llevarla al terreno, evalúa geometría, sol directo, reflejos, lluvia, estabilidad y puntos fuera del haz. El funcionamiento con un dispositivo físico queda pendiente de estas pruebas.
