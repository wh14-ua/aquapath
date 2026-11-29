# IT-18 · Cruces y vados (C3-05)

| Estado | Depende de |
|---|---|
| Hecha | IT-17 |

Primera de cuatro iteraciones (IT-18 a IT-21) sobre la prioridad alta de [correcciones3](../correcciones3.md), que recoge la [evaluación del jurado](../evaluacion-jurado.md).

## Coherencia de `correcciones3.md` y `evaluacion-jurado.md`

Contrastado con la [propuesta](../AquaPath_propuesta_final.md), el código actual y el diseño original (`reto1/docs/03-normativa-y-reglas.md`).

| Hallazgo | Veredicto | Matiz |
|---|---|---|
| C3-01 / J-01 | Coherente | La propuesta (§3, §5) promete placa táctil y braille, franja táctil y aviso sonoro físico. Fabricarlos y probarlos no es software: aquí se puede preparar el contenido de la placa (braille) y separar lo instalado, lo simulado y lo pendiente |
| C3-02 / J-02 | Coherente | No se puede resolver programando. Se prepara el protocolo y la plantilla; **no se escriben resultados que no existen** |
| C3-03 / J-03 | Coherente | Una sola obra precargada y medidas ficticias. Que las medidas sean ficticias se dice en la portada, pero no junto a cada medida |
| C3-04 / J-04 | Coherente | Ya hay plazo, escalado y retirada por peligro vencido; falta el acuse de recibo, la asignación y quién verifica |
| C3-05 / J-05 | Coherente | El diseño original definía **R-18** (cruce provisional o por calzada con autorización) y **R-19** (cruce con rebaje y, si hay semáforo, señal sonora), y nunca se programaron |
| C3-07 / J-08 | **En parte inexacto** | La última publicación **ya se guarda** en el móvil y se muestra como «sin conexión, no puedo confirmar» (`aquapath.publicacion`). Lo que falta es la aplicación en sí: sin Service Worker, cerrada la pestaña no vuelve a abrir. Además, un Service Worker solo funciona con HTTPS o en `localhost`: con la demo por HTTP en la red local no se registra |
| C3-08 / J-10 | **En parte inexacto** | GeoJSON es razonable. Que Google Maps, Lazarillo o BlindSquare lo «consuman» depende de ellos: solo se puede ofrecer el archivo. GTFS-Pathways describe estaciones de transporte, no desvíos de obra. No hay coordenadas reales de la calle: **no se inventan** |
| C3-09 / J-12 | **En parte inexacto** | J-12 dice que «cualquier persona con acceso al PIN» valida: hoy validar ya exige declaración con nombre (R-17), y sin PIN la gestión solo se abre en el propio ordenador (DF-63). Pedir el **DNI** choca con la minimización de datos: basta un identificador profesional (nº de colegiado o de empleado). La Orden TMA/851/2021 no define un «acta de apertura»: es una propuesta propia. Sin firma electrónica cualificada ni sellado de tiempo no hay «marca fehaciente»: se puede dar **integridad** (huellas encadenadas), no fehaciencia |
| C3-11 / J-09 (media) | **Cita inexacta** | Atribuye el alumbrado al art. 30 de la Orden; según el diseño original, el art. 30 trata de pasamanos. La iluminación de obra está en las condiciones municipales (R-20) |
| C3-12 / J-11 (media) | Coherente con cautela | Nombra entidades concretas: **no hay acuerdos con ellas** y no se puede presentar ninguno como existente |

## Orden de trabajo

| Iteración | Hallazgos | Resultado |
|---|---|---|
| IT-18 | C3-05 | Datos de cruce, reglas R-18 y R-19, preferencias de rebaje y semáforo sonoro |
| [IT-19](it-19-incidencias-y-acta.md) | C3-04, C3-09 | Acuse de recibo, asignación y verificación de avisos; identidad profesional al validar y reabrir; acta descargable; registro con huellas encadenadas |
| [IT-20](it-20-obras-y-geojson.md) | C3-03, C3-08 | Procedencia de cada medida; importar y exportar una obra en GeoJSON; plano dibujado desde la geometría |
| [IT-21](it-21-pwa-kit-y-pruebas.md) | C3-07, C3-01, C3-02 | Aplicación instalable que abre sin red; placa táctil y braille por cara; tabla de instalado, simulado y pendiente; protocolo de pruebas con personas |

## IT-18: diseño

- `Tramo.cruce` (solo si `esCruce`): `rebajes` por nodo (sí, no o sin medir), `pavimentoTactil`, `semaforo` (`ninguno`, `visual`, `sonoro`), `autorizacion` (texto de la autorización de un cruce provisional o por calzada).
- R-00: un cruce necesita esos datos medidos. **R-18** bloquea un cruce provisional sin autorización anotada. **R-19** justifica un cruce sin rebaje en algún extremo, sin pavimento táctil o con semáforo sin señal sonora.
- Como los rebajes son de cada extremo, la aptitud se calcula **por sentido**: quien necesita rebaje no puede bajar sin rebaje en el origen ni subir sin rebaje en el destino.
- Preferencias: «Necesito rebajes en los cruces» y «Necesito semáforo con sonido». Un dato desconocido excluye a quien lo necesita.
- Publicación: el estado del cruce solo si el tramo está validado.

## Terminada cuando

- [x] Pruebas de un cruce accesible, uno no accesible y uno con datos incompletos.
- [x] Tres ejecuciones completas en verde; builds correctos.

## Registro

| Tarea | Resultado | Desviaciones |
|---|---|---|
| Modelo y reglas | `Cruce` con rebajes por extremo, pavimento táctil, semáforo, provisional y autorización; R-00 ampliada; R-18 bloquea y R-19 justifica, con la numeración del diseño original | - |
| Rutas | Aptitud por sentido con `necesitaRebaje` y `necesitaSemaforoSonoro`; lo desconocido excluye | En un cruce, los dos sentidos tocan los dos extremos: un extremo sin rebaje excluye ambos |
| Pantallas | Campos de cruce al medir; preferencias; descripción del cruce en cada paso, también en lectura fácil | La regla de lectura fácil de «falta…» tapaba la del rebaje: reordenada |
| Pruebas | 6 de dominio, 1 de servidor, 1 de pantalla (accesible, no accesible, incompleto) | Las tres ejecuciones completas se hicieron al final de IT-21, con todo junto |
