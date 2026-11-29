# Arquitectura y API

Lo que hay construido en AquaPathFinal tras la IT-10. Parte de la [arquitectura de AquaPath](heredado/aquapath/arquitectura.md); aquí se describe lo que cambia y la API completa.

## 1. Piezas

```mermaid
flowchart LR
  subgraph Navegador
    PUB["Público: / y /c/:codigo"]
    GES["/gestion, /baliza, /carteles"]
    SON["/aviso/:tramo"]
    LOC["local.ts (solo modo autónomo)"]
  end
  subgraph Servidor["Servidor Node (servidor/)"]
    HTTP["app.ts: HTTP, PIN, límites, SSE, archivos"]
    ALM[("datos/estado.json")]
    SEN["sensores.ts: claves de los sensores"]
  end
  NUC["src/nucleo: operaciones y tabla de rutas"]
  DOM["src/dominio: funciones puras"]
  ESP["ESP32 + VL53L1X"]
  PUB & GES & SON -->|fetch| HTTP
  PUB & GES & SON -.->|modo autónomo| LOC
  LOC --> NUC
  HTTP --> NUC --> DOM
  HTTP <--> ALM
  ESP -->|x-sensor-clave| HTTP
  HTTP --- SEN
```

| Carpeta | Responsabilidad | Origen |
|---|---|---|
| `src/dominio/` | Tipos, reglas R-00…R-21, estados, rutas, publicación, sensores, paneles, semilla. Sin red, reloj ni almacenamiento | AquaPath; `paneles.ts` y los datos de S-07 de AquaPathAlex |
| `src/nucleo/` | Operaciones de la obra (`obra.ts`), tabla de rutas común (`api.ts`), lectura de entradas, fotos, validación del estado guardado. Sin módulos de Node | Nuevo (IT-02); antes estaba en `servidor/app.ts` |
| `servidor/` | HTTP, PIN con límite de intentos, límite de avisos, SSE, archivos de `dist/`, persistencia atómica, claves de sensores, certificado propio | AquaPath + persistencia y sensores de AquaPathAlex |
| `src/web/` | Pantallas React, plano, navegación (`navegar.ts`), API local del modo autónomo (`local.ts`) | AquaPath + plano, paneles y modo autónomo de AquaPathAlex |
| `firmware/` | ESP32 + VL53L1X | AquaPathAlex, adaptado |
| `scripts/` | Construcción del HTML autónomo y su comprobación; generador de QR del kit | AquaPathAlex, reescrito |

El dominio y el núcleo no importan nada de Node: una prueba lo comprueba (`pruebas/nucleo.test.ts`).

## 2. Flujo de un cambio

1. Llega una petición de gestión, un aviso, una lectura de sensor o un ciclo de `vigilar()` (cada 2 s y en cada consulta).
2. El núcleo aplica una función de `estados.ts` y llama a `publicar()`: sube `version`, anota en la auditoría y avisa a quien escucha.
3. El servidor, al oírlo, **guarda el estado en disco** y avisa por SSE.
4. El navegador pide `/api/publicacion` y calcula la ruta **en el móvil** con las preferencias, que nunca salen de él.

En modo autónomo, `pedir()` no usa la red: `local.ts` reconstruye la obra desde `localStorage`, atiende la petición con la misma tabla de rutas y guarda.

## 3. Modelo: lo que se añade a AquaPath

| Tipo | Campo nuevo | Iteración |
|---|---|---|
| `Medidas` | `pendienteTransversalPct`, `firme` (`estable`, `irregular`, `deslizante`) | IT-03 |
| `TramoPublico` | `alturaLibreCm`, `pendienteTransversalPct`, `firme` (solo validados) | IT-03 |
| `Nodo` | `nombreVa` (borrador) | IT-05 |
| `Incidencia` | `foto` (solo personal; se borra al revisar) | IT-06 |
| `Obra` | `fueraDeHorario`, `cambioDeFaseDesde` | IT-06, IT-08 |
| `Sensor` | `fisico`, `referenciaCm`; `tramo` (varios sensores por tramo, DF-64) | IT-07, IT-12 |
| `Motivo` | `cambio_fase` | IT-08 |
| `Obra` | `modo` (Aviso, Guía, Rutas) | IT-13 |
| `Tramo` | `cruce` (rebajes por extremo, pavimento táctil, semáforo, provisional y autorización) | IT-18 |
| `Tramo` | `validadoPor`, `reabiertoPor` (nombre, cargo, identificador), `medidoPor`, `geo` | IT-19, IT-20 |
| `Incidencia` | `recibidaPor`, `recibidaEn`, `asignadaA`, `comprobadaPor` | IT-19 |
| `Obra` | `responsables`, `datosFicticios` | IT-19, IT-20 |
| `Nodo` | `geo` (WGS84) | IT-20 |
| `Tramo` | `alumbrado`, `descanso` | IT-22 |
| `Obra` | `lse` (vídeos signados de la propia web) | IT-23 |
| `auditoria` | `huella` encadenada (SHA-256) | IT-19 |
| `Incidencia` | `resueltaEn` (borrado de datos a los 30 días) | IT-13 |

Al cargar un estado guardado con una versión anterior, `normalizar()` rellena estos campos con su valor neutro.

## 4. Reglas añadidas

| Regla | Qué comprueba | Severidad |
|---|---|---|
| R-00 | Ahora también pendiente transversal y firme | Bloquea |
| R-04 | Pendiente transversal mayor del 2 % | Se justifica |
| R-07 | Firme distinto de «estable» | Bloquea |
| R-00 | En un cruce, también rebajes, pavimento táctil, semáforo y si es provisional | Bloquea |
| R-18 | Cruce provisional o por la calzada sin autorización anotada | Bloquea |
| R-19 | Cruce sin rebaje en algún extremo, sin pavimento táctil o con semáforo sin señal sonora | Se justifica |

Preferencias nuevas: `alturaMinCm` (210 o 220), `pendienteTransversalMaxPct` (2) y `soloFirmeEstable` (IT-13); `necesitaRebaje` y `necesitaSemaforoSonoro` (IT-18); `evitarSinAlumbrado` y `pararCadaM` (IT-22, este solo avisa). Un dato desconocido excluye el tramo a quien lo pide.

## 5. API

JSON. Errores como `{ "error": "texto" }`. Cuerpo máximo de 20 000 caracteres, salvo `POST /api/reportes` (300 000, por la foto) y las lecturas de sensores (1 024).

### Pública

| Método y ruta | Cuerpo | Respuesta |
|---|---|---|
| `GET /api/publicacion` | - | `{ publicacion, ahora }` |
| `GET /api/eventos` | - | SSE con `{ version }` (no existe en modo autónomo) |
| `GET /api/obra.geojson` | - | Estado público de los pasos en GeoJSON (IT-20); sin datos personales ni medidas sin validar |
| `GET /api/aviso/:tramo` | - | `{ nombre, cortado, mensaje }` |
| `GET /api/aviso/:tramo/:nodo` | - | Igual, desde un extremo: `mensaje` puede indicar un recorrido validado y sin excepciones (DF-75) |
| `GET /api/acceso` | - | `{ conPin, bloqueada? }`: si la gestión pide PIN o está cerrada para ese aparato (no cuenta como intento) |
| `POST /api/reportes` | `{ nodo, categoria, tramo?, peligro?, texto?, contacto?, foto? }` | 201 `{ id }`. `foto`: data URL PNG, JPEG o WebP de hasta 200 KB |

### Sensores físicos

| Método y ruta | Cabecera | Cuerpo | Respuesta |
|---|---|---|---|
| `POST /api/sensores/:id/lectura` | `x-sensor-clave` | `{ cm: número de 0,1 a 800, o null }` | 202 `{ aceptada }`; 403 clave; 400 lectura; 429 menos de 350 ms desde la anterior |

### Gestión (cabecera `x-pin` si hay `AQUAPATH_PIN`; sin él, solo desde loopback o con `AQUAPATH_GESTION_ABIERTA=1`, si no 403)

| Método y ruta | Cuerpo | Respuesta |
|---|---|---|
| `POST /api/gestion/acceso` | `{ pin }` | `{ ok }` |
| `GET /api/gestion/estado` | - | `{ estado, ahora, latidoS, plazoMin, anchura }` |
| `POST /api/gestion/tramos/:id/:accion` | Según la acción (ver [AquaPath](heredado/aquapath/arquitectura.md) §6) | `{ tramo }` |
| `POST /api/gestion/puntos/:id/aviso-urgente` | - | `{ tramos }` |
| `POST /api/gestion/incidencias/:id/recibir` | `{ quien, asignadaA? }` | `{ ok }` (IT-19) |
| `POST /api/gestion/incidencias/:id/resolver` | `{ resolucion?, comprobadaPor? }` (obligatorio si hay peligro) | `{ ok }` |
| `GET /api/gestion/tramos/:id/acta` | - | `{ html }`: acta descargable (IT-19) |
| `GET /api/gestion/registro/verificar` | - | `{ integra, entradas, rotaEn? }` (IT-19) |
| `POST /api/gestion/obra/importar` | GeoJSON `FeatureCollection` (hasta 2 MB) | `{ nodos, tramos, codigos }`; todo pendiente (IT-20) |
| `POST /api/gestion/sensor` | `{ tramo, tipo, antiguedadS?, deteccion? }` | `{ armado, estado }` |
| `POST /api/gestion/guardia` | `{ activa: boolean }` | `{ fueraDeHorario, plazoMin }` |
| `POST /api/gestion/modo` | `{ modo: 'aviso' \| 'guia' \| 'rutas' }` | `{ modo }` (DF-74) |
| `POST /api/gestion/puntos/:id/giro` | `{ espacioGiro: boolean }` | `{ espacioGiro }` (DF-73) |
| `POST /api/gestion/fase/empezar` | - | `{ tramos }`; 409 si ya está en curso |
| `POST /api/gestion/fase/terminar` | - | `{ validados }`; 409 si no está en curso |
| `POST /api/gestion/sensores-anchura/:id/armar` | - | `{ armado, referenciaCm }`; 409 sin tramo validado o sin tres lecturas estables |
| `POST /api/gestion/sensores-anchura/:id/desarmar` | - | `{ armado: false }` |
| `POST /api/gestion/sensores-anchura/:id/simular` | `{ tipo: 'libre' \| 'estrecho' }` | Solo en modo autónomo (DF-66) |
| `POST /api/gestion/reiniciar` | - | `{ ok }` |

`medir` admite ahora `pendienteTransversalPct` (0 a 100) y `firme`.

## 6. Parámetros

| Valor | Por defecto | Dónde |
|---|---|---|
| PIN de gestión | Ninguno: gestión solo desde el propio ordenador (DF-63). Si se define, se exige | `AQUAPATH_PIN` |
| Gestión sin PIN abierta a la red | No | `AQUAPATH_GESTION_ABIERTA=1` |
| Archivo de estado | `datos/estado.json`; `memoria` para no guardar | `AQUAPATH_ESTADO` |
| Sensores físicos | Ninguno | `AQUAPATH_SENSORES` |
| Latido esperado | 10 s (tres perdidos = sin conexión) | `AQUAPATH_LATIDO_S` |
| Puertos | 3000 y 3443 (HTTPS si hay certificado) | `PORT`, `PORT_HTTPS` |
| Plazo de un aviso | 30 min; 60 con la guardia | `plazoMin`, `plazoGuardiaMin` |
| Fotos conservadas | 30 | `MAX_FOTOS` en `obra.ts` |
| Datos personales de un aviso resuelto | 30 días | `AQUAPATH_CONSERVACION_DIAS` |
| Proxies de confianza | Ninguno | `AQUAPATH_PROXIES` |
| Umbral del sensor de anchura | 10 cm durante 10 s | `evaluarAnchura` |
| Vigencia de una revisión | 28 h | `VALIDEZ_HORAS` |

En el navegador: `aquapath.preferencias`, `aquapath.publicacion`, `aquapath.eventos`, `aquapath.pin` (de la pestaña) y, en modo autónomo, `aquapath.local.estado`.

## 7. Seguridad y privacidad

| Hay | Falta para un piloto |
|---|---|
| PIN opcional (`AQUAPATH_PIN`) con límite de intentos y comparación en tiempo constante, comprobado antes de leer el cuerpo. Sin él, la gestión solo responde a peticiones del propio ordenador | Cuentas y roles |
| Claves por sensor guardadas como huella SHA-256 | HTTPS con certificado reconocido y mensajes firmados |
| El público no recibe texto, contacto, foto ni medidas sin validar | Consentimiento, plazos de borrado y revisión jurídica |
| Fotos comprobadas por su cabecera binaria, solo para el personal, borradas al revisar | Almacenamiento privado de fotos |
| Estado en disco con escritura atómica; un archivo dañado impide arrancar | Copias de seguridad y registro permanente |
| Cabeceras `nosniff`, `no-referrer` y política de contenido | - |

El servidor escucha en la red local. Usarlo solo en redes de confianza o detrás de un proxy HTTPS.
