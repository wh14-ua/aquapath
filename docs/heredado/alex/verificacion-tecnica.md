# Evidencia de verificación técnica

- `npm test`: 10 pruebas unitarias de preferencias, límites, excepciones, caducidad, dirección, retirada, selección de ruta y sensor de anchura.
- `npm run build`: comprobación TypeScript y build Vite.
- `node tests/browser.cjs`: Chrome/Playwright verificó el portal, anchura, vuelta, aviso, sensor, cierre, revalidación, modo Guía, caducidad, alerta urgente, desconexión, tamaño móvil y teclado. Capturas y vídeo en `pitch/capturas/`.
- `npm audit --audit-level=high`: 0 vulnerabilidades comunicadas por el registro en la ejecución.
- La migración pasó un ensayo PostgreSQL local con PGlite. Se comprobó lectura pública, bloqueo de escrituras anónimas y lectura de incidencias, y retirada de una recomendación con alerta vencida. Sigue pendiente aplicarla y comprobar los flujos operativos en Supabase.
- Los PDF de la presentación y el kit se renderizaron y revisaron visualmente. La prueba en campo y el ensayo oral con el equipo quedan pendientes.

## Repetir la prueba de navegador

Instala Playwright en un entorno de pruebas y ejecuta Chrome/Chromium. Inicia Vite en el puerto 5181 con `npm run dev -- --port 5181`. Ejecuta `node tests/browser.cjs`. Si Playwright está instalado fuera del proyecto, indica su ruta en `AQUAPATH_PLAYWRIGHT`. Usa `AQUAPATH_CHROME` para un ejecutable concreto y `AQUAPATH_URL` para cambiar el puerto.

## Ampliación de paneles y servidor compartido

- Chrome verificó enlaces por sentido, URL con subruta, locuciones, CSV de ocho paneles y descarga de PNG.
- Dos instancias de Chrome verificaron la clave, publicación, privacidad de avisos, cierre y reapertura sin recargar. Se comprobó la retirada con un evento DeviceMotion sintético.
- Pruebas HTTP verificaron conflicto de escrituras, rechazo de fotos inválidas y persistencia tras reiniciar.
- Sites confirmó versión privada 3 publicada. La solicitud anónima devuelve 401.

## Rediseño y sensor físico de anchura

- Chromium abrió el HTML autocontenido directamente desde el disco y por HTTP. Las vistas de peatón, encargado y paneles se verificaron a 320 y 390 px sin desbordamiento horizontal.
- La prueba de protocolo de tres sensores simulados cubrió autenticación, calibración, estrechamiento sostenido de 12 cm, valor nulo, ausencia de señal, retirada de ambos sentidos, no reapertura automática y reinicio. Las medidas humanas permanecieron en 185 cm.
- NaviLens confirmó los dos códigos emitidos. Los enlaces cortos devolvieron HTTP 302 a sus respectivos paneles. Queda pendiente el escaneo físico y la prueba con placas.

- Firmware compilado con Arduino CLI 1.6.0, Arduino ESP32 2.0.17 y placa esp32:esp32:esp32. El binario usa 788645 bytes de almacenamiento (60 %) y 46188 bytes de memoria dinámica global (14 %). La prueba con la placa y el sensor físicos queda pendiente.
