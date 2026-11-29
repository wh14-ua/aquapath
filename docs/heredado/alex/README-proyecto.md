# AquaPath

Prototipo de desvíos peatonales durante obras de agua. El escenario representa Reyes Católicos entre Óscar Esplá y Portugal. **Los itinerarios y las medidas son ficticios.** Sigue la señalización oficial para cualquier desplazamiento real.

## Abrir desde el ZIP

Extrae la carpeta y abre **AquaPath.html** con doble clic. La aplicación también está disponible en `dist/index.html`. En ese modo las pruebas y los avisos se guardan en ese navegador. Para compartir el estado, usa el servidor descrito a continuación.

## Arranque

Requiere Node.js 20.19+ o 22.12+ y npm. Desde esta carpeta:

```sh
npm ci
npm test
npm run build
npm run dev
```

Abrir http://localhost:5173. El ZIP incluye el build `dist/`. Para abrirlo sin instalar dependencias de npm, ejecuta `python -m http.server 5173 --bind 127.0.0.1 --directory dist` en esta carpeta si tienes Python instalado. El modo estático guarda cambios por navegador. Para compartir cierres y avisos entre dispositivos, ejecuta `npm start` con el build disponible y abre el **Equipo de obra**. La vista **Paneles** genera los enlaces fijos, locuciones y QR convencionales. [Configuración, NaviLens y despliegue](docs/despliegue.md). La primera carga de archivos necesita acceso al servidor. Al detectar desconexión, la app retira de pantalla las recomendaciones.

## Recorrido del jurado

1. Abre `kit/paneles.html` e identifica el desvío en cada sentido. El WAV simula el mensaje del pulsador de campo.
2. En Peatón, selecciona **Portal 24** como origen y **Seguridad Social** como destino. Con anchura mínima de 100 cm se ofrece la pasarela de excepción. Con 150 cm ya no se ofrece desde ese portal. Desde Óscar Esplá, la app prioriza la alternativa ordinaria.
3. Envía un aviso ficticio. En Equipo de obra, comprueba que está en la bandeja.
4. Selecciona un tramo y simula la valla desplazada o el estrechamiento. Vuelve a Peatón y comprueba que el tramo desaparece en ambos sentidos. Resuelve el aviso, revisa las medidas y confirma la inspección para reabrir.
5. Publica un **Aviso** urgente o usa **Cerrar para cambiar de fase**. Consulta la indicación pública y el protocolo físico.
6. Usa **Restaurar escenario** para repetir la demo.

## Entrega

- `src/` y `tests/` contienen código y pruebas.
- `kit/` contiene paneles, códigos QR de laboratorio, audio e instrucciones. Para usar otro dispositivo, configura y prueba antes una dirección de red alcanzable. El QR impreso apunta al servidor local.
- `docs/` contiene requisitos, protocolos, validación, piloto y diagramas.
- `firmware/` contiene el programa del sensor de anchura y las instrucciones de montaje.
- `supabase/` contiene la migración preparada para un piloto. La demo funciona sin credenciales ni servicios externos.
- `pitch/` contiene los archivos para presentar y el guion.

El servidor compartido entrega los avisos del peatón al encargado y propaga cambios de ruta. La valla puede probarse con el acelerómetro de un móvil compatible o con un control simulado. El avance de un estrechamiento se puede simular en pantalla. Para un sensor físico, carga el firmware ESP32/VL53L1X y configúralo desde el panel de obra. AquaPath prepara los enlaces y locuciones de NaviLens y NFC. La emisión de los códigos oficiales y la verificación física requieren la cuenta del equipo, los dispositivos y autorización de campo. El botón **Escuchar** usa la voz disponible en el dispositivo. No se activa el micrófono ni se recogen diagnósticos.
