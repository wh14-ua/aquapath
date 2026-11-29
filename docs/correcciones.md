# Correcciones, incoherencias y mejoras detectadas

Revisión exhaustiva y auditoría técnica realizada el 28 de noviembre de 2026 sobre la propuesta final (`docs/AquaPath_propuesta_final.md`), las decisiones de arquitectura (`docs/decisiones.md`), la especificación de diseño y el estado actual del código fuente (`src/`, `servidor/`, `firmware/`, `supabase/`, `scripts/`, `pruebas/`).

> [!IMPORTANT]
> **No se ha modificado código ni datos** en esta fase, en estricto cumplimiento de las instrucciones recibidas.
> Durante la verificación del entorno, se constató que la suite de pruebas automáticas (`npm test`) y la compilación fallan en entornos Windows debido a la vinculación de dependencias nativas de Linux en `node_modules` (ver hallazgo C-15). TypeScript puro (`tsc --noEmit`), en cambio, compila sin errores de tipos.

## Estado de aplicación

| Hallazgos | Estado |
|---|---|
| C-01, C-03, C-05, C-15, C-16, C-17 | Aplicados en [IT-12](iterations/it-12-correcciones-alta.md) |
| C-02, C-06 | Aplicados en parte en IT-12 (ver cada uno) |
| C-04, C-07 a C-10, C-18 a C-23, C-25 | Aplicados en [IT-13](iterations/it-13-correcciones-media.md) |
| C-24, funciones RPC de C-06 | Aplazados (DF-82) |
| C-11 a C-14, C-26 a C-35 | Aplicados en [IT-14](iterations/it-14-correcciones-baja.md); C-14 falta ejecutarla y C-35 se resuelve sin borrar datos |

La coherencia de este documento con la propuesta se revisó en [IT-12](iterations/it-12-correcciones-alta.md#coherencia-entre-correccionesmd-y-la-propuesta): todo coincide salvo C-24, que atribuye a la propuesta una exigencia de web bilingüe que no está en ella.

---

## Índice de hallazgos

- **Prioridad alta (Críticas: arquitectura, seguridad, despliegue, datos y entorno):**
  - [C-01. Migración Supabase: tablas y vistas incompletas](#c-01-migración-supabase-tablas-y-vistas-incompletas)
  - [C-02. Sensor físico: transmisión HTTP sin cifrado y discrepancia en identificadores](#c-02-sensor-físico-transmisión-http-sin-cifrado-y-discrepancia-en-identificadores)
  - [C-03. Panel de gestión abierto sin PIN por defecto en interfaces de red](#c-03-panel-de-gestión-abierto-sin-pin-por-defecto-en-interfaces-de-red)
  - [C-15. Incompatibilidad de plataforma en `node_modules` (bloqueo total en Windows)](#c-15-incompatibilidad-de-plataforma-en-node_modules-bloqueo-total-en-windows)
  - [C-16. Imposibilidad de probar o usar sensores de anchura en modo autónomo (`AquaPath.html`)](#c-16-imposibilidad-de-probar-o-usar-sensores-de-anchura-en-modo-autónomo-aquapathhtml)
  - [C-17. Conflicto destructivo de sensores en un mismo tramo (sobrescritura valla vs anchura)](#c-17-conflicto-destructivo-de-sensores-en-un-mismo-tramo-sobrescritura-valla-vs-anchura)
- **Prioridad media (Accesibilidad crítica, lógica de dominio y usabilidad en campo):**
  - [C-04. Validación superficial de estados guardados en `normalizar.ts`](#c-04-validación-superficial-de-estados-guardados-en-normalizarts)
  - [C-05. Representación incompleta de medidas caducadas en migración Supabase](#c-05-representación-incompleta-de-medidas-caducadas-en-migración-supabase)
  - [C-06. Falta de funciones RPC y motor de transiciones autorizado en Supabase](#c-06-falta-de-funciones-rpc-y-motor-de-transiciones-autorizado-en-supabase)
  - [C-07. Falta de preferencia y filtro de Pavimento/Firme y pendientes en el motor de rutas](#c-07-falta-de-preferencia-y-filtro-de-pavimentofirme-y-pendientes-en-el-motor-de-rutas)
  - [C-08. El aviso sonoro de cierre no discrimina el extremo del tramo cortado](#c-08-el-aviso-sonoro-de-cierre-no-discrimina-el-extremo-del-tramo-cortado)
  - [C-09. Límites por IP ineficaces o perjudiciales tras proxies inversos](#c-09-límites-por-ip-ineficaces-o-perjudiciales-tras-proxies-inversos)
  - [C-10. Ausencia de política formal de conservación y borrado de datos personales](#c-10-ausencia-de-política-formal-de-conservación-y-borrado-de-datos-personales)
  - [C-18. Omisión de avisos de peligro en la locución por voz del recorrido (`resumirParaVoz`)](#c-18-omisión-de-avisos-de-peligro-en-la-locución-por-voz-del-recorrido-resumirparavoz)
  - [C-19. Rechazo de fotos de cámara móvil (>200 KB) por falta de compresión en cliente](#c-19-rechazo-de-fotos-de-cámara-móvil-200-kb-por-falta-de-compresión-en-cliente)
  - [C-20. Incoherencia en el espacio de giro: medido en tramo pero ignorado por las rutas](#c-20-incoherencia-en-el-espacio-de-giro-medido-en-tramo-pero-ignorado-por-las-rutas)
  - [C-21. Botón principal "Validar" habilitado erróneamente en tramos reabiertos sin medir](#c-21-botón-principal-validar-habilitado-erróneamente-en-tramos-reabiertos-sin-medir)
  - [C-22. Botones críticos de retirada y cierre inmediato sin diálogo de confirmación](#c-22-botones-críticos-de-retirada-y-cierre-inmediato-sin-diálogo-de-confirmación)
  - [C-23. Incoherencia entre la Propuesta Final (§4 "Tres formas de publicar") y el código](#c-23-incoherencia-entre-la-propuesta-final-4-tres-formas-de-publicar-y-el-código)
  - [C-24. Ausencia de bilingüismo (valenciano) en la interfaz web pública](#c-24-ausencia-de-bilingüismo-valenciano-en-la-interfaz-web-pública)
  - [C-25. Incompatibilidad de formato de ID entre cliente/núcleo (hexadecimal) y Supabase (UUID)](#c-25-incompatibilidad-de-formato-de-id-entre-clientenúcleo-hexadecimal-y-supabase-uuid)
- **Prioridad baja y mejoras de calidad (Detalles técnicos, experiencia y mantenibilidad):**
  - [C-11. Visibilidad reforzada de estados de demostración y medidas simuladas](#c-11-visibilidad-reforzada-de-estados-de-demostración-y-medidas-simuladas)
  - [C-12. Ambigüedad temporal en el calendario de la propuesta](#c-12-ambigüedad-temporal-en-el-calendario-de-la-propuesta)
  - [C-13. Dependencias de confirmación externa (Aguas de Alicante, ONCE, NaviLens)](#c-13-dependencias-de-confirmación-externa-aguas-de-alicante-once-navilens)
  - [C-14. Matriz de pruebas ampliada con dispositivos y personas usuarias](#c-14-matriz-de-pruebas-ampliada-con-dispositivos-y-personas-usuarias)
  - [C-26. Teléfonos de obra y emergencias como texto plano sin enlace interactivo `tel:`](#c-26-teléfonos-de-obra-y-emergencias-como-texto-plano-sin-enlace-interactivo-tel)
  - [C-27. Falta de actualización dinámica del `<title>` en navegación de la SPA](#c-27-falta-de-actualización-dinámica-del-title-en-navegación-de-la-spa)
  - [C-28. Solicitud de ayuda urgente con contacto "opcional" sin advertencia de inoperatividad](#c-28-solicitud-de-ayuda-urgente-con-contacto-opcional-sin-advertencia-de-inoperatividad)
  - [C-29. La página web de aviso sonoro no aprovecha el audio pregrabado `kit/aviso-cierre.wav`](#c-29-la-página-web-de-aviso-sonoro-no-aprovecha-el-audio-pregrabado-kitaviso-cierrewav)
  - [C-30. Solicitud de `/favicon.ico` devuelve el HTML de la SPA con código 200](#c-30-solicitud-de-faviconico-devuelve-el-html-de-la-spa-con-código-200)
  - [C-31. Enlaces rotos en comentarios del código a documentos inexistentes](#c-31-enlaces-rotos-en-comentarios-del-código-a-documentos-inexistentes)
  - [C-32. El modo de alto contraste guardado no se activa en la portada general (`/`)](#c-32-el-modo-de-alto-contraste-guardado-no-se-activa-en-la-portada-general-)
  - [C-33. Discrepancia entre propuesta ("Leaflet y OpenStreetMap") y plano esquemático SVG](#c-33-discrepancia-entre-propuesta-leaflet-y-openstreetmap-y-plano-esquemático-svg)
  - [C-34. Acumulación residual de lecturas en sensores de anchura tras `reiniciar()`](#c-34-acumulación-residual-de-lecturas-en-sensores-de-anchura-tras-reiniciar)
  - [C-35. Archivo de persistencia `datos/estado.json` contaminado con pruebas manuales](#c-35-archivo-de-persistencia-datosestadojson-contaminado-con-pruebas-manuales)

---

## Prioridad alta

### C-01. Migración Supabase: tablas y vistas incompletas

> **Estado:** Aplicada en IT-12: vistas `sentidos_publicos` y `avisos_publicos`, y `excepciones` (regla y alternativa) en `tramos_publicos` (DF-67). Sin probar en PostgreSQL.

- **Dónde:** `supabase/migrations/001_aquapath_final.sql`, vista `public.tramos_publicos` y políticas RLS.
- **Problema:** 
  1. La tabla `sentidos` tiene RLS activado (`alter table public.sentidos enable row level security;`), pero **no tiene ninguna política `create policy` ni `grant select`** para los roles `anon` ni `authenticated`.
  2. La vista `tramos_publicos` omite el array de `excepciones` (las justificaciones aprobadas con la alternativa que debe mostrarse al peatón según la propuesta y `src/dominio/publicacion.ts`).
  3. No se expone una vista pública filtrada para `avisos_sin_revisar` (la tabla `incidencias` revoca permisos a `anon` pero no ofrece la consulta segura de alertas abiertas que sí genera `crearPublicacion()`).
- **Riesgo:** Si un cliente público consumiera Supabase directamente, no podría obtener las instrucciones de cada sentido (haciendo imposible guiar al peatón), no vería las alternativas de los tramos con excepciones aprobadas y no sabría si hay avisos de peligro en su ruta.
- **Corrección:** 
  1. Crear una política pública de lectura para `sentidos` vinculada a obras publicadas (`join public.tramos ... join public.obras o on o.publicada`).
  2. Agregar el campo `excepciones` en `tramos_publicos` transformando las justificaciones aprobadas.
  3. Crear una vista `avisos_publicos` con `security_barrier` que exponga únicamente `nodo`, `tramo`, `categoria` y `peligro` de incidencias abiertas sin datos personales.

---

### C-02. Sensor físico: transmisión HTTP sin cifrado y discrepancia en identificadores

> **Estado:** Aplicada en parte en IT-12: el firmware acepta solo minúsculas, cifras y guiones, de 1 a 40 caracteres, como el servidor. TLS **no** implementado: sin placa no se puede probar; documentado el uso en red aislada y la revocación de claves (DF-68).

- **Dónde:** `firmware/AquaPathSensor/AquaPathSensor.ino`, `firmware/AquaPathSensor/secrets.h.example`, `servidor/sensores.ts` y `servidor/app.ts`.
- **Problema:** 
  1. El firmware transmite la clave secreta `X-Sensor-Clave` mediante HTTP sin cifrar.
  2. En `AquaPathSensor.ino` (líneas 51-64), la función `validIdentifier()` considera válidos identificadores con mayúsculas y guiones bajos (`[A-Za-z0-9-_]`). Sin embargo, en el servidor Node (`servidor/sensores.ts` línea 20 y `servidor/app.ts` línea 126), la expresión regular exige estrictamente minúsculas y guiones (`/^[a-z0-9-]{1,40}$/`).
- **Riesgo:** 
  - Interceptación o spoofing de lecturas en redes compartidas.
  - Si un instalador configura en `secrets.h` un identificador como `Sensor_1` o `PASARELA-01`, el firmware compilará y dirá que es válido, pero el servidor responderá `400` / `404` rechazando la conexión o la configuración.
- **Corrección:** 
  - Habilitar cliente TLS/HTTPS en el ESP32 o restringir el uso de HTTP exclusivamente a redes físicas aisladas con token revocable.
  - Unificar la validación de identificadores en ambos extremos a minúsculas y guiones (`/^[a-z0-9-]{1,40}$/`).

---

### C-03. Panel de gestión abierto sin PIN por defecto en interfaces de red

> **Estado:** Aplicada en IT-12: sin `AQUAPATH_PIN`, la gestión solo responde desde el propio ordenador; desde la red, 403 con instrucciones. `AQUAPATH_GESTION_ABIERTA=1` la abre a sabiendas (DF-63, que modifica DF-57).

- **Dónde:** `servidor/main.ts`, `servidor/app.ts`, `src/nucleo/obra.ts` y `docs/decisiones.md` (DF-57).
- **Problema:** Por defecto, `AQUAPATH_PIN` no está definido. El servidor se enlaza a `0.0.0.0` y anuncia en la terminal las IPs de red local (`http://192.168.x.x:3000/gestion`). Cualquiera que esté conectado a la misma red Wi-Fi puede abrir la URL y modificar cierres, reabrir tramos, resolver incidencias o cambiar fases sin autenticación.
- **Riesgo:** Modificación accidental o no autorizada del estado de seguridad de los pasos peatonales en demostraciones o pilotos.
- **Corrección:** 
  - Si no hay PIN configurado, permitir acceso libre únicamente desde `127.0.0.1` (`localhost`).
  - Si la petición proviene de una IP externa/remota y no hay PIN configurado, denegar acceso o exigir un PIN obligatorio antes de escuchar fuera de loopback.

---

### C-15. Incompatibilidad de plataforma en `node_modules` (bloqueo total en Windows)

> **Estado:** Aplicada en IT-12: README y despliegue piden `npm ci` en cada equipo y explican `npm rebuild esbuild` (DF-69). El ZIP ya no incluía `node_modules`.

- **Dónde:** `package.json`, carpeta `node_modules/@esbuild/`, `docs/decisiones.md` (DF-07).
- **Problema:** Se copió la carpeta `node_modules` directamente desde un sistema Linux (DF-07) para evitar dependencias de red. Como consecuencia, el único binario nativo presente de `esbuild` es `@esbuild/linux-x64`. En Windows, la ejecución de `npm test`, `npm run dev`, `npm run build` o `npm start` falla inmediatamente con:
  `Error [TransformError]: You installed esbuild for another platform than the one you're currently using. Specifically the "@esbuild/linux-x64" package is present but this platform needs the "@esbuild/win32-x64" package instead.`
- **Riesgo:** El proyecto no puede compilarse, probarse ni ejecutarse en estaciones de trabajo Windows sin reinstalar paquetes.
- **Corrección:** 
  - Ejecutar `npm rebuild esbuild` o `npm install` en la máquina destino para descargar el binario específico de Windows (`@esbuild/win32-x64`).
  - Documentar en el `README.md` el requisito de ejecutar `npm ci` o el rebuild si se cambia de sistema operativo.

---

### C-16. Imposibilidad de probar o usar sensores de anchura en modo autónomo (`AquaPath.html`)

> **Estado:** Aplicada en IT-12: el modo autónomo trae el sensor simulado `anchura-sim` en T-04 con «Simular paso libre y armar» y «Simular estrechamiento de 12 cm durante 11 s» (DF-66). Comprobado en `AquaPath.html`.

- **Dónde:** `src/web/local.ts` (línea 44) y `src/nucleo/obra.ts` (líneas 398-400 y 479-493).
- **Problema:** En el modo autónomo de un solo archivo, `atenderLocal()` crea la obra mediante:
  `const obra = crearObra({ estado: guardado, alCambiar: guardar })`
  sin pasar la propiedad `sensoresAnchura`. Por tanto, `anchura` queda como un `Map` vacío y `listaAnchura()` devuelve siempre `[]`.
- **Riesgo:** En `dist-autonomo/AquaPath.html`, la sección "Sensores de anchura" en Gestión **nunca aparece**. El evaluador o jurado que abra el HTML autónomo no puede comprobar la funcionalidad del sensor de anchura (Nivel 3).
- **Corrección:** Configurar un sensor físico de anchura simulado por defecto en `local.ts` (p. ej. `sensoresAnchura: { 'anchura-1': 'T-04' }`) para que el panel de calibración y simulación de anchura esté operativo en el archivo autónomo.

---

### C-17. Conflicto destructivo de sensores en un mismo tramo (sobrescritura valla vs anchura)

> **Estado:** Aplicada en IT-12: `estado.sensores` se indexa por identificador de sensor con su `tramo`; valla y anchura conviven, y validar exige que todos estén armados y con señal (DF-64, DF-65). Los estados guardados antes se convierten al cargar.

- **Dónde:** `src/dominio/tipos.ts` (líneas 204-214 y 222), `src/nucleo/obra.ts` (líneas 304-339 y 445-476), y `docs/decisiones.md` (DF-53).
- **Problema:** `estado.sensores` es un diccionario cuya clave es el identificador del tramo (`Record<string, Sensor>`). La decisión DF-53 asume que un tramo solo puede tener un sensor a la vez. Sin embargo, la propuesta final (`AquaPath_propuesta_final.md` §1 y §5) establece que en pasarelas críticas coexisten el sensor de valla (detecta caída o golpe) y el sensor de anchura (detecta estrechamiento).
- **Riesgo:** Si un operario arma el sensor de valla en `T-04` y luego arma el sensor de anchura en `T-04`, el sensor de anchura sobrescribe y borra la configuración del sensor de valla (o viceversa). No se pueden vigilar ambos riesgos simultáneamente en el mismo tramo.
- **Corrección:** Modificar la estructura para que `estado.sensores` soporte múltiples sensores por tramo (p. ej. distinguiendo `tipo: 'valla' | 'anchura'` o permitiendo una lista de sensores por tramo).

---

## Prioridad media

### C-04. Validación superficial de estados guardados en `normalizar.ts`

> **Estado:** Aplicada en IT-13: `esEstadoValido` comprueba sentidos e instrucciones, fechas, cierre, obra, nodos e incidencias (DF-70).

- **Dónde:** `src/nucleo/normalizar.ts`, función `esEstadoValido()`.
- **Problema:** La función solo comprueba identificadores y tipos de arrays básicos. No valida la estructura de `sentidos` (que contenga los dos sentidos con sus objetos `instruccion` completos), ni la integridad de `cierre`, ni campos críticos como `pasoSeguroYAccesible`, ni fechas en formato ISO válido.
- **Riesgo:** Un archivo `estado.json` con instrucciones incompletas o corruptas cargará sin avisar y provocará errores en tiempo de ejecución en `Punto.tsx` (p. ej. `p.instruccion.corta` lanzando `TypeError: Cannot read properties of undefined`).
- **Corrección:** Implementar validación recursiva con validación estricta de cada entidad o un esquema de validación tipado que rechace estados malformados antes de alimentar a `crearObra()`.

---

### C-05. Representación incompleta de medidas caducadas en migración Supabase

> **Estado:** Aplicada en IT-12 junto con C-01: estado efectivo calculado una vez en la vista `tramos_efectivos`, también con `valido_hasta` nulo.

- **Dónde:** `supabase/migrations/001_aquapath_final.sql`, vista `public.tramos_publicos`.
- **Problema:** La vista calcula el estado efectivo con:
  `case when t.valido_hasta <= now() and t.estado = 'validado' then 'caducado' else t.estado end as estado`
  Si `valido_hasta` es `null`, la condición evalúa a `null` (falso), por lo que un tramo validado sin fecha nunca caducaría en la vista. Además, las columnas de medidas comprueban `t.estado in ('validado','caducado')` basándose en el estado en tabla y no en la expresión efectiva de caducidad calculada.
- **Riesgo:** Divergencia en la lógica de caducidad entre TypeScript (`estadoEfectivo`) y PostgreSQL.
- **Corrección:** Definir una expresión unificada o subconsulta CTE para el estado efectivo y utilizarla tanto en la columna `estado` como en los filtros condicionales de medidas.

---

### C-06. Falta de funciones RPC y motor de transiciones autorizado en Supabase

> **Estado:** Aplicada en parte en IT-12: `supabase/README.md` declara que es un esquema de referencia sin RPC. Las funciones siguen pendientes. Las funciones RPC se **aplazan** al piloto en IT-13 (DF-82).

- **Dónde:** `supabase/README.md`, `supabase/migrations/001_aquapath_final.sql`.
- **Problema:** El esquema no define funciones almacenadas (RPC), triggers ni procedimientos para ejecutar las transiciones de negocio (`medir`, `validar`, `confirmarCierre`, `vigilar`). La escritura está revocada para todos los roles.
- **Riesgo:** La migración no constituye un backend funcional; no permite operar la obra desde un cliente sin construir toda una capa de microservicios intermedia.
- **Corrección:** Declarar explícitamente en el README que la migración es un esquema relacional de referencia y diseñar las funciones PostgreSQL con las mismas precondiciones que `src/dominio/estados.ts`.

---

### C-07. Falta de preferencia y filtro de Pavimento/Firme y pendientes en el motor de rutas

> **Estado:** Aplicada en IT-13: preferencia «Solo firme estable, sin irregularidades» (DF-72).

- **Dónde:** `src/dominio/rutas.ts` (`interface Preferencias`, función `aptitud()`) y `src/web/paginas/Punto.tsx`.
- **Problema:** Las preferencias del usuario cubren anchura, altura, pendiente máxima, escalones y necesidad de giro, pero **no existe preferencia ni filtro para el firme/pavimento**. Aunque la regla `R-07` bloquea tramos no estables, si se admitieran excepciones autorizadas o firmes provisionales, las personas usuarias de sillas de ruedas o con andadores no pueden filtrar para evitar pavimentos irregulares o deslizantes.
- **Riesgo:** Una persona con alta sensibilidad al firme no puede indicar su necesidad en "Lo que necesito" ni recibir avisos personalizados.
- **Corrección:** Añadir la opción `firmeEstable?: boolean` a `Preferencias`, evaluarla en `aptitud()` y agregar la casilla en el panel de preferencias de `Punto.tsx`.

---

### C-08. El aviso sonoro de cierre no discrimina el extremo del tramo cortado

> **Estado:** Aplicada en IT-13: aviso sonoro por extremo en `/aviso/:tramo/:nodo`; indica por dónde seguir solo con un recorrido validado y sin excepciones (DF-75).

- **Dónde:** `src/dominio/publicacion.ts` (`MENSAJE_CORTADO`), `src/web/paginas/AvisoSonoro.tsx`.
- **Problema:** El aviso sonoro se asocia por tramo y emite un mensaje único no direccional ("Paso cortado por obras. Dé la vuelta"). Como el tramo tiene dos extremos, el sistema no puede indicar hacia qué calle alternativa cruzar sin riesgo de orientar al peatón en la dirección contraria.
- **Riesgo:** Confusión en esquinas complejas donde dar la vuelta sin indicación precisa deje al usuario en una zona sin salida.
- **Corrección:** Modelar avisos sonoros por punto o sentido (especificación pendiente S-04).

---

### C-09. Límites por IP ineficaces o perjudiciales tras proxies inversos

> **Estado:** Aplicada en IT-13: `AQUAPATH_PROXIES` con las IP de confianza; tras ellas, la IP del cliente sale de `X-Forwarded-For` (DF-80).

- **Dónde:** `servidor/app.ts`, `comprobarLimite()` y `req.socket.remoteAddress`.
- **Problema:** La limitación de intentos de PIN (20/min) y avisos (10/min) se apoya en `req.socket.remoteAddress`. Tras Docker o un proxy inverso (Nginx, Traefik, Cloudflare), todas las peticiones provienen de la misma IP interna (p. ej. `172.17.0.1` o `127.0.0.1`).
- **Riesgo:** Un usuario legítimo puede agotar la cuota de avisos de toda la comunidad o bloquear el PIN de gestión para los demás.
- **Corrección:** Configurar soporte de cabecera `X-Forwarded-For` con validación de IPs de proxy de confianza (`trust proxy`).

---

### C-10. Ausencia de política formal de conservación y borrado de datos personales

> **Estado:** Aplicada en IT-13: a los 30 días de resolver un aviso se borran texto, contacto y foto (`AQUAPATH_CONSERVACION_DIAS`, DF-81). Plazo provisional hasta la revisión jurídica.

- **Dónde:** `src/nucleo/obra.ts`, `servidor/app.ts`, `src/web/paginas/Punto.tsx` y `docs/arquitectura.md`.
- **Problema:** Aunque las fotos se limitan a 30 en disco y se borran al resolver, los datos de contacto (teléfonos, correos) y los textos de avisos permanecen indefinidamente en `datos/estado.json` y en el historial de auditoría.
- **Riesgo:** Incumplimiento del principio de minimización y limitación del plazo de conservación del RGPD (art. 5.1.e).
- **Corrección:** Establecer una política de anonimización o purga automática de contactos transcurridos 30 días tras la resolución de la incidencia.

---

### C-18. Omisión de avisos de peligro en la locución por voz del recorrido (`resumirParaVoz`)

> **Estado:** Aplicada en IT-13: la voz añade «Atención: aviso de peligro sin revisar en este paso» (DF-76).

- **Dónde:** `src/web/paginas/Punto.tsx`, líneas 107-116 y 433-467.
- **Problema:** En la interfaz visual, si un paso de la ruta propuesta tiene un aviso de peligro pendiente de revisar, se destaca visualmente en negrita: `Aviso de peligro sin revisar en este paso.`. Sin embargo, en la función `resumirParaVoz()`, el generador de voz sólo lee `decir(r.pasos)` (que une las instrucciones básicas del paso). **No incluye la advertencia de peligro en ninguno de los pasos leídos**.
- **Riesgo:** Una persona ciega o con baja visión que utilice la síntesis de voz ("Escuchar") para recorrer la obra no es advertida del peligro en el tramo por el que se le manda caminar.
- **Corrección:** Intercalar el aviso de peligro en la locución de cada paso afectado dentro de `resumirParaVoz()` (p. ej.: `"Paso 1: Sigue por la acera A. Atención: aviso de peligro sin revisar en este paso."`).

---

### C-19. Rechazo de fotos de cámara móvil (>200 KB) por falta de compresión en cliente

> **Estado:** Aplicada en IT-13: la foto se reduce en el navegador a 1 280 px y JPEG hasta 200 KB (DF-77). Sin probar en móviles reales: jsdom no tiene `canvas`.

- **Dónde:** `src/web/paginas/Punto.tsx`, función `elegirFoto()` (líneas 496-509).
- **Problema:** El input `<input type="file" />` rechaza inmediatamente cualquier archivo de imagen de más de 200 KB (`archivo.size > 200_000`). En cualquier smartphone actual, una foto tomada directamente con la cámara pesa entre 2 y 8 MB. No existe compresión previa en el navegador antes de validar el tamaño.
- **Riesgo:** Ningún ciudadano que tome una foto en tiempo real desde la calle podrá adjuntarla; el formulario mostrará siempre el mensaje de error "La foto debe ser PNG, JPEG o WebP de hasta 200 KB".
- **Corrección:** Implementar un redimensionamiento previo en cliente mediante un `<canvas>` oculto que escale la imagen a un tamaño máximo de 800×600 px en JPEG con calidad 0.7, reduciendo el tamaño a ~80-120 KB de forma transparente.

---

### C-20. Incoherencia en el espacio de giro: medido en tramo pero ignorado por las rutas

> **Estado:** Aplicada en IT-13: gestión cambia el sitio para girar de cada punto y las rutas lo usan al momento (DF-73). Retira el límite F-29.

- **Dónde:** `src/dominio/tipos.ts`, `src/dominio/rutas.ts` (`permiteGirar()`), `src/web/paginas/Gestion.tsx` (formulario `Medir`).
- **Problema:** El formulario de medición solicita al técnico: `Sitio para dar la vuelta dentro del tramo: Sí / No` y lo almacena en `tramo.espacioGiro`. Sin embargo, `calcularRuta()`, `alcance()` y `permiteGirar()` en `rutas.ts` **solo consultan `nodo.espacioGiro`** (un dato estático del cruce o portal). La propia pantalla de gestión reconoce en una nota: *"El sitio para dar la vuelta queda anotado, pero no cambia las rutas"*.
- **Riesgo:** Si un tramo u obstáculo anula la zona de giro en un punto, el técnico no tiene ninguna manera en la aplicación de desmarcar el espacio de giro del nodo; su única opción drástica es cerrar todos los tramos de ese punto.
- **Corrección:** Permitir que la falta de espacio de giro en los tramos incidentes afecte dinámicamente al cálculo de retorno, o proporcionar un control en gestión para actualizar el estado del nodo.

---

### C-21. Botón principal "Validar" habilitado erróneamente en tramos reabiertos sin medir

> **Estado:** Aplicada en IT-13 (DF-78).

- **Dónde:** `src/web/paginas/Gestion.tsx` (líneas 397-401) y `src/dominio/estados.ts` (`reabrir()`, `validar()`).
- **Problema:** Cuando un tramo cerrado se reabre mediante `reabrir()`, su estado pasa a `pendiente` con `medidoEn: null`. En la tarjeta del tramo en `Gestion.tsx`, el botón principal que se muestra para cualquier estado `pendiente` es `Validar`. Al pulsar `Validar`, el formulario dice "Medido el nunca" y si el usuario pulsa "Validar y publicar", la API rechaza la petición con error 409 (`Hace falta una medición posterior al último aviso`).
- **Riesgo:** Confusión en la operativa de obra al ofrecer como acción primaria una validación que está garantizado que fallará.
- **Corrección:** Si `t.estado === 'pendiente'` pero `t.medidoEn === null`, el botón principal debe ser "Ha cambiado: medir" y el botón "Validar" debe permanecer oculto o deshabilitado con un mensaje aclaratorio.

---

### C-22. Botones críticos de retirada y cierre inmediato sin diálogo de confirmación

> **Estado:** Aplicada en IT-13 (DF-79).

- **Dónde:** `src/web/paginas/Gestion.tsx`, líneas 407-414.
- **Problema:** Mientras que operaciones como "Aviso urgente", "Empezar cambio de fase" y "Reiniciar demo" solicitan confirmación previa (`window.confirm`), los botones:
  - **"Marcar sin comprobar"** (retira el tramo inmediatamente de las rutas públicas).
  - **"Cerrar paso"** (corta el paso y marca el cierre como no asegurado).
  se ejecutan inmediatamente al hacer clic sin confirmación.
- **Riesgo:** Un toque involuntario en una tablet o móvil en obra corta o retira el itinerario de los peatones al instante.
- **Corrección:** Añadir un diálogo de confirmación `window.confirm()` previo antes de invocar a `accion('cerrar')` y `accion('sin-verificar')`.

---

### C-23. Incoherencia entre la Propuesta Final (§4 "Tres formas de publicar") y el código

> **Estado:** Aplicada en IT-13: vuelven los modos Aviso, Guía y Rutas, que se eligen en gestión (DF-74, sustituye a DF-09).

- **Dónde:** `docs/AquaPath_propuesta_final.md` (§4) frente a `docs/decisiones.md` (DF-09).
- **Problema:** La propuesta final aprobada define explícitamente tres modos de publicación pública según el tipo de obra:
  1. **Aviso** (urgencias en menos de 5 min: "Hay una obra. Este paso no está comprobado").
  2. **Guía** (instrucciones punto por punto y hasta dónde llegar).
  3. **Rutas** (itinerarios calculados según preferencias).
  Sin embargo, en el código y en la decisión DF-09 se descartó expresamente esta división de modos, ofreciendo una pantalla única que intenta calcular rutas o cae en `solo_aviso`.
- **Riesgo:** Inconsistencia conceptual ante el jurado entre la presentación teórica y la funcionalidad de la aplicación.
- **Corrección:** Alinear el documento de propuesta con la decisión DF-09 o incluir en la cabecera un selector/filtro visual que permita visualizar el nivel de información correspondiente a cada modo.

---

### C-24. Ausencia de bilingüismo (valenciano) en la interfaz web pública

> **Estado:** **Aplazada** en IT-13 (DF-82): la propuesta pide paneles bilingües, no la web; traducir toda la web necesita una persona hablante.

- **Dónde:** `index.html`, `src/web/App.tsx`, `src/web/paginas/Obras.tsx`, `src/web/paginas/Punto.tsx`.
- **Problema:** Tanto la propuesta (§5, §7) como los requisitos municipales de Alicante exigen bilingüismo (castellano y valenciano). Si bien `paneles.ts` genera locuciones en valenciano para códigos QR y NaviLens, **toda la web pública está escrita exclusivamente en castellano**, `<html lang="es">` es fijo y `hablar()` fuerza `voz.lang = 'es-ES'`. Los nombres de los cruces en valenciano (`nombreVa`) nunca se muestran al usuario en pantalla.
- **Riesgo:** Falta de accesibilidad lingüística en el canal digital principal para personas valencianohablantes.
- **Corrección:** Incorporar un conmutador de idioma (Castellano / Valencià) que alterne los textos de la interfaz y utilice `nodo.nombreVa` y `voz.lang = 'ca-ES'`.

---

### C-25. Incompatibilidad de formato de ID entre cliente/núcleo (hexadecimal) y Supabase (UUID)

> **Estado:** Aplicada en IT-13: identificadores UUID v4 (DF-71).

- **Dónde:** `src/nucleo/entrada.ts` (`nuevoId()`) y `supabase/migrations/001_aquapath_final.sql` (tabla `incidencias`).
- **Problema:** `nuevoId()` genera un identificador aleatorio criptográfico de 8 caracteres hexadecimales (p. ej. `c5f84241`). Sin embargo, en el esquema SQL de Supabase, la columna `incidencias.id` está declarada como tipo `uuid` (`id uuid primary key default gen_random_uuid()`).
- **Riesgo:** Si en la integración con Supabase se envía el ID generado en cliente, PostgreSQL abortará la transacción con error `invalid input syntax for type uuid`.
- **Corrección:** Usar `crypto.randomUUID()` estándar en el núcleo para los identificadores de incidencias, o cambiar el tipo de columna en la migración SQL a `text`.

---

## Prioridad baja y mejoras de calidad

### C-11. Visibilidad reforzada de estados de demostración y medidas simuladas

> **Estado:** Aplicada en IT-14: gestión lleva además «Entorno de simulación · Datos de prueba»; todas las páginas tenían ya «Demostración · Medidas ficticias» (DF-92).

- **Dónde:** `src/web/paginas/Gestion.tsx`, `src/dominio/semilla.ts`.
- **Problema:** En el panel de gestión, datos simulados como el teléfono `900 000 000` o la orden de trabajo `OT-DEMO-0001` pueden inducir a error si no se destaca de forma permanente su condición ficticia.
- **Mejora:** Mantener un banner o distintivo persistente en la cabecera de gestión indicando "Entorno de simulación · Datos de prueba".

---

### C-12. Ambigüedad temporal en el calendario de la propuesta

> **Estado:** Aplicada en IT-14 en la copia `docs/AquaPath_propuesta_final.md` (revisión 2.3.1); el original de `reto1/` no se toca (DF-90).

- **Dónde:** `docs/AquaPath_propuesta_final.md` §12.
- **Problema:** Las fechas de entrega y pitch indican "viernes 27, sábado 28, domingo 29, lunes 30, martes 1" omitiendo el mes y el año en cada entrada.
- **Mejora:** Especificar explícitamente "noviembre/diciembre de 2026" en cada hito del cronograma.

---

### C-13. Dependencias de confirmación externa (Aguas de Alicante, ONCE, NaviLens)

> **Estado:** Aplicada en IT-14: la propuesta (§13) y el guion de demo rotulan lo que depende de terceros como propuesta para el piloto (DF-90).

- **Dónde:** `docs/AquaPath_propuesta_final.md` §13.
- **Problema:** La viabilidad operativa depende de acuerdos aún no formalizados: el canal de comunicación interna de Aguas de Alicante, el servicio de acompañamiento presencial y la licencia de señalización accesible con NaviLens.
- **Mejora:** Mantener estas funcionalidades debidamente etiquetadas en el pitch y la documentación como "propuestas para el piloto" o "sujetas a validación institucional".

---

### C-14. Matriz de pruebas ampliada con dispositivos y personas usuarias

> **Estado:** Aplicada en IT-14 como documento: matriz de pruebas manuales en [pruebas y demo](pruebas-y-demo.md). **Falta ejecutarla** con móviles, lectores de pantalla y personas.

- **Dónde:** `docs/pruebas-y-demo.md`, `docs/estado.md`.
- **Problema:** La suite de pruebas actual (`node --test` y `jsdom`) cubre lógica de negocio y componentes aislados, pero no evalúa el comportamiento en lectores de pantalla reales (NVDA, TalkBack, VoiceOver), zoom al 200 %, ni pérdida intermitente de cobertura en terminales móviles de campo.
- **Mejora:** Documentar y ejecutar una matriz de pruebas manual en dispositivos móviles físicos (iOS y Android) antes de la presentación final.

---

### C-26. Teléfonos de obra y emergencias como texto plano sin enlace interactivo `tel:`

> **Estado:** Aplicada en IT-14: enlaces `tel:` en pantalla; en los carteles impresos sigue el texto (DF-83).

- **Dónde:** `src/web/paginas/Punto.tsx`, `src/web/paginas/Obras.tsx`, `src/web/paginas/Carteles.tsx`.
- **Problema:** Los números telefónicos (como el teléfono de asistencia de obra y el 112) se renderizan como texto plano.
- **Mejora:** Sustituir por enlaces telefónicos interactivos: `<a href="tel:900000000">{pub.obra.telefono}</a>` y `<a href="tel:112">112</a>` para permitir la marcación inmediata con un solo toque desde dispositivos móviles.

---

### C-27. Falta de actualización dinámica del `<title>` en navegación de la SPA

> **Estado:** Aplicada en IT-14 (DF-84).

- **Dónde:** `index.html`, `src/web/App.tsx`.
- **Problema:** El título del documento HTML permanece invariablemente como `<title>AquaPath</title> en todas las pantallas.
- **Mejora:** Actualizar `document.title` en cada cambio de ruta (p. ej. `Obras en tu zona · AquaPath`, `Punto C-0001 · AquaPath`, `Gestión · AquaPath`) para cumplir con el criterio de conformidad WCAG 2.1 (2.4.2 Titulado de páginas) y mejorar la orientación con lectores de pantalla.

---

### C-28. Solicitud de ayuda urgente con contacto "opcional" sin advertencia de inoperatividad

> **Estado:** Aplicada en IT-14: en «Pedir ayuda» el contacto se recomienda y se explica qué pasa sin él; sigue siendo opcional (DF-86).

- **Dónde:** `src/web/paginas/Punto.tsx` (formulario `Aviso`, líneas 566-568).
- **Problema:** Cuando el usuario selecciona "Pedir ayuda", el campo de teléfono o correo permanece rotulado como opcional. Si una persona desorientada envía una solicitud de ayuda sin datos de contacto, el personal de obra no tiene forma de comunicarse con ella.
- **Mejora:** Al seleccionar la categoría "ayuda", destacar el campo de contacto como recomendado o imprescindible para que la asistencia presencial o telefónica pueda hacerse efectiva.

---

### C-29. La página web de aviso sonoro no aprovecha el audio pregrabado `kit/aviso-cierre.wav`

> **Estado:** Aplicada en IT-14: el aviso sonoro reproduce `public/audio/aviso-cierre.wav` cuando el mensaje es el grabado; si no, o si falla, la voz del navegador. En modo autónomo, solo voz (DF-87).

- **Dónde:** `src/web/paginas/AvisoSonoro.tsx`, archivo `kit/aviso-cierre.wav`.
- **Problema:** El proyecto dispone del archivo de audio real pregrabado `kit/aviso-cierre.wav`. Sin embargo, `AvisoSonoro.tsx` utiliza exclusivamente la API `speechSynthesis` del navegador. En navegadores que tengan el sintetizador deshabilitado o sin voz en castellano, la simulación falla.
- **Mejora:** Incorporar un elemento `<audio>` que reproduzca `kit/aviso-cierre.wav` como opción preferente o fallback cuando la síntesis de voz no esté disponible.

---

### C-30. Solicitud de `/favicon.ico` devuelve el HTML de la SPA con código 200

> **Estado:** Aplicada en IT-14: `public/favicon.svg` y 404 para archivos inexistentes (DF-88).

- **Dónde:** `servidor/app.ts` (línea 155), directorio `public/`.
- **Problema:** No existe un archivo `favicon.ico` en la carpeta `public`. Cuando el navegador solicita automáticamente `/favicon.ico`, el servidor estático no lo encuentra y devuelve el contenido de `index.html` con cabecera `Content-Type: text/html` y código 200.
- **Mejora:** Añadir un icono `favicon.ico` o SVG en `public/` e incluir su etiqueta `<link rel="icon" ...>` en `index.html`.

---

### C-31. Enlaces rotos en comentarios del código a documentos inexistentes

> **Estado:** Aplicada en IT-14.

- **Dónde:**
  - `src/dominio/tipos.ts` (línea 1): referencia a `docs/06-arquitectura-software.md`.
  - `src/dominio/reglas.ts` (línea 1): referencia a `docs/03-normativa-y-reglas.md`.
  - `pruebas/dominio.test.ts` (línea 1): referencia a `docs/09-plan-de-desarrollo.md`.
- **Problema:** Los tres documentos referenciados no existen en la estructura actual del proyecto.
- **Mejora:** Actualizar los comentarios para que apunten a los documentos vigentes: `docs/arquitectura.md`, `docs/AquaPath_propuesta_final.md` y `docs/pruebas-y-demo.md`.

---

### C-32. El modo de alto contraste guardado no se activa en la portada general (`/`)

> **Estado:** Aplicada en IT-14: el alto contraste se aplica desde `App` (DF-85).

- **Dónde:** `src/web/paginas/Punto.tsx` (líneas 31-33), `src/web/App.tsx`.
- **Problema:** La sincronización de la clase `.contraste` en `document.documentElement` se ejecuta únicamente en un `useEffect` dentro de `Punto.tsx`. Si el usuario guardó la preferencia de alto contraste y entra directamente a la página principal (`/`, `Obras.tsx`), la página se muestra con contraste normal hasta que entra a un punto.
- **Mejora:** Mover la lectura y aplicación de la preferencia de alto contraste a nivel raíz en `App.tsx`.

---

### C-33. Discrepancia entre propuesta ("Leaflet y OpenStreetMap") y plano esquemático SVG

> **Estado:** Aplicada en IT-14 en la copia de la propuesta (§6): plano esquemático en SVG, servidor propio en el prototipo y Supabase en el piloto (DF-90).

- **Dónde:** `docs/AquaPath_propuesta_final.md` (§6) y `src/web/Plano.tsx`.
- **Problema:** La propuesta final cita textualmente: *"mapa opcional con Leaflet y OpenStreetMap"*. En la aplicación real se desarrolló un plano esquemático SVG sin escala propia (`Plano.tsx`) por falta de coordenadas geográficas calibradas en los planos de Aguas de Alicante.
- **Mejora:** Aclarar en la propuesta final que en esta fase se optó por un plano esquemático vectorial accesible para evitar confusiones en la defensa técnica del proyecto.

---

### C-34. Acumulación residual de lecturas en sensores de anchura tras `reiniciar()`

> **Estado:** Aplicada en IT-14 (DF-89).

- **Dónde:** `src/nucleo/obra.ts`, función `reiniciar()` (líneas 390-395).
- **Problema:** `reiniciar()` restablece el objeto `estado` a la semilla inicial, pero no vacía el mapa en memoria `anchura` (línea 398). Las lecturas enviadas por el ESP32 antes de reiniciar siguen presentes en el historial.
- **Mejora:** Limpiar los arrays de lecturas en `anchura` dentro de `reiniciar()` para garantizar un reinicio 100% limpio.

---

### C-35. Archivo de persistencia `datos/estado.json` contaminado con pruebas manuales

> **Estado:** Resuelta sin borrar datos en IT-14: `datos/estado.json` es el estado de las pruebas del usuario; **Gestión → Reiniciar demo** lo devuelve a la semilla y lo guarda. El ZIP no lo incluye (DF-91).

- **Dónde:** `datos/estado.json`.
- **Problema:** El archivo en disco contiene modificaciones de pruebas manuales previas: el tramo `T-01` está en estado `pendiente`, hay incidencias con resoluciones informales ("Solucionado", "Revisado") e inscripciones en auditoría de pruebas ("declara asd", "declara yo"). Si el servidor se inicia con `npm start` (que por defecto lee `datos/estado.json`), la demo no arranca en el estado de semilla limpio documentado.
- **Mejora:** Restablecer `datos/estado.json` con los datos limpios de `estadoInicial(new Date())` o eliminarlo para que se regenere automáticamente en el primer arranque.

---

## Resumen y hoja de ruta recomendada

| Bloque | Hallazgos clave | Impacto |
|---|---|---|
| **1. Entorno y Despliegue** | C-15, C-02, C-03 | Resolver la incompatibilidad de `node_modules` en Windows para permitir pruebas locales; asegurar claves de sensores y PIN de gestión. |
| **2. Núcleo y Persistencia** | C-01, C-04, C-05, C-06, C-16, C-17, C-25, C-34, C-35 | Corregir la sobrescritura entre sensores en un mismo tramo, permitir probar sensores en modo autónomo, sanear `estado.json` y sincronizar tipos con Supabase. |
| **3. Accesibilidad y Usuario** | C-18, C-19, C-20, C-24, C-26, C-27, C-28, C-32 | Incorporar avisos de peligro a la locución de voz; comprimir fotos de cámara en cliente; añadir enlaces `tel:` y bilingüismo en la web. |
| **4. Operación y Coherencia** | C-07, C-08, C-21, C-22, C-23, C-29, C-30, C-31, C-33 | Corregir el flujo de validación tras reapertura; añadir confirmación a botones destructivos; alinear la propuesta final con la arquitectura real. |
