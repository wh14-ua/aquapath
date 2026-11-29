# Investigación: reto, criterios y obras reales en Alicante

Consulta: domingo 29/11/2026, por la tarde. Objetivo: grabar el lunes 30/11/2026 una demo en una obra real. Lo marcado como **(no verificado)** o **(inferencia)** hay que comprobarlo antes de citarlo. Que una obra esté prevista o autorizada no significa que esté en marcha: hay que comprobarlo en la calle a primera hora.

## 1. Enunciado y criterios oficiales

**Evento.** I Hackathon de Tecnologías Accesibles e Inclusivas, del 26/11 al 3/12/2026, en el Parque Científico de Alicante (PCA). Lo promueven DXC Technology, ITI y el PCA, con la Universidad de Alicante. Hay 6 retos y 18 equipos. Fuente primaria: [hackathonaccesibilidad.es](https://hackathonaccesibilidad.es/), con las bases en `/bases`.

**Reto 1 · Accesibilidad Urbana (Aguas de Alicante).** El texto original está en [`/retos/accesibilidad-urbana.txt`](https://hackathonaccesibilidad.es/retos/accesibilidad-urbana.txt). El servidor da como última modificación el 25/11/2026 y la web lo muestra en `/navilens/retourbanismo`.

- **§2 Desafío.** Pide una solución para «planificar, habilitar, señalizar, comunicar y supervisar los recorridos peatonales alternativos» en obras de Aguas, comprensible para las personas usuarias. Puede combinar señalética física, procedimientos, herramientas digitales y avisos.
- **§3 Líneas de trabajo.**
  - 3.1 Anticipar y planificar: cruces, vados, anchuras, desniveles, pasarelas y distintos perfiles de peatón.
  - 3.2 Comunicar de forma inclusiva, «sin depender exclusivamente de una aplicación, un código QR, un texto escrito…».
  - 3.3 Señalizar y orientar a personas con baja visión, ciegas, con discapacidad cognitiva, sordas, mayores y visitantes.
  - 3.4 Adaptarse al cambio: obras urgentes, vallas desplazadas, quién revisa y quién actualiza.
  - 3.5 Notificar incidencias identificando el problema y el punto.
- **§4 Qué esperan.** Diseñar desde necesidades reales. «Debe ser aplicable a un caso concreto de obra» y tener en cuenta a las personas usuarias, al personal de Aguas y a las contratas.
- **§5 Material.** Fotos y planos de obras de Aguas. En el repositorio corresponden al caso de Reyes Católicos.
- **§6 Resultado esperado.** Cinco preguntas: cómo se informa y orienta antes y durante la obra; qué elementos físicos, digitales u organizativos intervienen; cómo se actualiza; quién detecta, comunica y resuelve; cómo se comprueba con distintos perfiles. Se acepta como demostración un prototipo, una prueba de concepto, una simulación, un procedimiento, una maqueta o una demo funcional.
- **§6 «Se valorará especialmente».**
  - Accesibilidad real y variedad de canales.
  - Seguridad y claridad sin crear nuevos riesgos.
  - Viabilidad de implantación y de mantenimiento.
  - Adaptación a cambios y a urgencias.
  - Validación con personas usuarias y con el personal.
- **§7 «Y recuerda».**
  - No suponer necesidades a partir de un diagnóstico.
  - No depender de un único canal.
  - «No crear nuevas barreras».
  - «La accesibilidad no termina en el plano»: comprobar sobre el terreno.

**Puntuación oficial (bases §5.2, de 0 a 100)**

| Peso | Criterio | Qué valora (resumen de las bases) |
|---|---|---|
| 30 % | Impacto en accesibilidad e inclusión | Adecuación al reto, eliminación efectiva de barreras, diseño universal |
| 25 % | Innovación y desarrollo tecnológico | Originalidad, solidez técnica, acabado del prototipo o de la prueba de concepto |
| 25 % | Viabilidad y aplicabilidad sectorial | Factibilidad técnica y económica de implantarlo de verdad en la entidad retadora |
| 20 % | Co-diseño y calidad de la presentación | Enfoque centrado en el usuario durante el evento, trabajo en equipo, claridad del pitch, accesibilidad de la presentación |

Estos pesos resuelven el pendiente «pesos de la entidad» de la propuesta (§13). Ojo: la tabla de `docs/evaluacion-jurado.md` usa los 5 puntos de «Se valorará especialmente» del reto. Son útiles, pero la puntuación oficial es la de las bases.

**Entregables y fechas.**
- Las bases (§4.3) exigen «tres elementos obligatorios»: propuesta de solución con modelo de viabilidad, prototipo o prueba de concepto, y pitch presencial ante el jurado.
- **Entrega de proyectos: lunes 30/11 a las 13:00, en remoto.**
- **Pitch: martes 1/12, de 10:00 a 11:15, en el PCA.** Deliberación de 11:15 a 12:00 y gala de 12:00 a 13:00.
- La duración de cada pitch no se publica. Si los 18 equipos exponen en una sola sesión, saldrían unos 4 minutos por equipo **(inferencia, no verificado)**.

**Jurado.** La web oficial lista 12 miembros, entre ellos:
- Amelia Navarro, Directora de Sostenibilidad, Equidad y Acción Social de Aguas de Alicante.
- Sergio Luján (Universidad de Alicante).
- Beatriz Palacios (CORA, rehabilitación visual).
- Javier Tenza (Fundación Retiluz).
- Elena García (DXC).
- Maximiliano Mannise (ITI).
- Arantxa López (Tothom).
- Esteban Pelayo (PCA).

**Otras reglas de las bases.**
- Un premio por reto, en especie. Puede quedar desierto si ningún proyecto alcanza el umbral mínimo (§6).
- La propiedad intelectual es del equipo (§7.1).
- El equipo responde del software y de la IA de terceros que use (§7.3).
- Se cede la imagen para difusión (§8.2).

**Discrepancia.** La página del PCA de septiembre ([pca.ua.es](https://pca.ua.es/es/landing/2026/septiembre/i-hackathon-de-tecnologias-accesibles-e-inclusivas.html)) habla de 5 sectores y 25 equipos. Era una versión previa: prevalece la web oficial, con 6 retos y 18 equipos.

## 2. Obras candidatas para el lunes 30/11/2026

La fuente principal es la [previsión de cortes de tráfico del Ayuntamiento](https://www.alicante.es/es/contenidos/prevision-cortes-trafico), actualizada el 27/11/2026. Esa lista no dice quién ejecuta cada obra; cuando se indica el ejecutor es porque se ha cruzado con otras fuentes.

| # | Calle y tramo | Qué hay | Fechas | Fuentes (fecha) | Confianza |
|---|---|---|---|---|---|
| A | **Reyes Católicos, entre Churruca y Av. Óscar Esplá** | Obra de Aguas: colector de saneamiento. La lista dice «Ocupación de calzada con corte de tráfico» | 24/11–11/12 | Previsión (27/11/2026). [Planificación de Aguas](https://www.aguasdealicante.es/documents/d/amaem/planificacion-obra-reyes-catolicos-29072026) (imagen PNG, modificada el 17/09/2026): saneamiento en este tramo desde ≈ mediados de noviembre hasta la segunda quincena de diciembre | **Confirmada en la previsión oficial**; falta verla en la calle |
| B | **Reyes Católicos, entre Pintor Aparicio y Portugal** | «Ocupación de acera» y corte de tráfico. Según la planificación, agua potable en la acera sur | Acera: 10/11–5/12. Corte: desde el 16/11 | Previsión (27/11/2026). [alicantepress](https://alicantepress.com/art/54125/estas-son-las-calles-del-centro-de-alicante-afectadas-por-cortes-de-trafico-hasta-mediados-de-noviembre) (09/11/2026). [Ficha de la obra](https://www.aguasdealicante.es/obra-renovacion-saneamiento-reyes-catolicos) | **Confirmada** |
| C | Fernando Díaz de Mendoza (San Gabriel): de José Cabo Palomares a Adrián Pastor, y de Adrián Pastor a Porvenir del Obrero | «Ocupación de acera y calzada con corte de tráfico». Aguas preveía renovar la red de agua de esta calle desde octubre (80.708,58 €). Además, Aguas tiene confirmado un corte de suministro en el n.º 7 el 30/11 de 9:00 a 12:30 | 27/11–15/12 y 18/11–15/12 | Previsión (27/11/2026). [Consejo de Aguas](https://www.alicante.es/es/node/49622) (14/09/2026). Mapa de cortes de Aguas (consultado el 29/11) | Ocupación confirmada. Que la ejecute Aguas es **muy probable, no explícito** |
| D | Carolinas: Jazmín (de Nou d'Octubre a Antonio de Trueba) y Doctor Buades (de Doctor Esquerdo a Finestrat, y de Primavera a Finestrat) | Jazmín: «ocupación de calzada y acera», de 08:00 a 18:00. Doctor Buades: corte de calzada | Jazmín: 27/11–11/12. Buades: 9/11–11/12 y 30/11–18/12 | Previsión (27/11/2026). El Consejo de Aguas (14/09/2026) incluye en curso «Carolinas: sustitución de colectores ovoides», hasta febrero de 2027 | Ocupación confirmada. Que sea obra de Aguas es una **inferencia (no verificado)** |
| E | Centro: Castaños n.º 12 (de Barón de Finestrat a Gerona) y Gerona n.º 7 (de Bailén a Castaños) | «Ocupación de acera y carril» con corte | 23/11–11/12 | Previsión (27/11/2026) | Ocupación confirmada. **No se sabe** quién ejecuta ni qué obra es |
| F | Vistahermosa: Escritor Gonzalo Cantó y Virgen de las Injurias | Corte de tráfico. Aguas tiene un corte de suministro en Gonzalo Cantó 4 el 30/11, de 8:00 a 14:00 | 23/11–23/12 | Previsión. Mapa de cortes de Aguas | Confirmada. Barrio periférico y sin ocupación de acera publicada |
| G | Garbinet: Doctor Juan López Sánchez | Ocupación de carril y de aparcamiento. Corte de suministro el 30/11 de 8:00 a 12:00 | 25/11–18/12 | Previsión. Mapa de cortes de Aguas | Confirmada. No afecta a la acera |
| H | Vía Parque (Aguas) | «Obras de modernización de infraestructuras» por 885.997,61 €. En 2025 se hizo una fase de red de agua regenerada entre Jaime I y el Parque Juan Pablo II | Fin previsto en diciembre de 2026 | [Consejo](https://www.alicante.es/es/node/49622) (14/09/2026). [alicante.es](https://www.alicante.es/es/node/46160) (25/08/2025) | **Incierta**: no aparece en la previsión del 27/11. Desaconsejada |
| I | Virgen del Remedio | Fase II de Aguas (colectores y tubería de fundición), «con inicio en noviembre de 2026», por 1.294.770,43 €. Aparte, el Ayuntamiento reurbaniza el barrio (Pavasal, 3,62 M€, 8 meses desde noviembre de 2025). En la previsión solo hay ocupación de aparcamiento en Ávila, Villa de Chiva y Granada hasta el 2/12 | — | [Consejo](https://www.alicante.es/es/node/49622) (14/09/2026). [alicante.es](https://www.alicante.es/es/node/47171) (24/11/2025) | **Anunciada o incierta.** No se ha publicado ningún corte de la Fase II |

Datos de contexto:
- El Consejo de Aguas anunció también la obra «Cabezal Unicef» (inicio en noviembre de 2026, 70.905,97 €), sin calle publicada.
- La obra de Reyes Católicos empezó el 29/06/2026, con un plazo de 5 meses y 616.271,86 € ([alicante.es](https://www.alicante.es/es/node/49093) y [elperiodic](https://www.elperiodic.com/alicante/alicante-cierra-este-lunes-reyes-catolicos-renovacion-colector-desde-oscar-espla-calle-portugal_1081523), ambos del 26/06/2026).
- A 29/11/2026, Aguas la sigue mostrando como su única «Gran Obra». Su planificación advierte: «supeditada a posibles incidencias durante las obras».

### Top 3 para grabar mañana

1. **Reyes Católicos (Ensanche), con dos frentes.** Es el caso del reto y el del prototipo. En el frente B, entre Pintor Aparicio y Portugal, la acera está ocupada hasta el 5/12. En el frente A, entre Churruca y Óscar Esplá, la calzada está cortada hasta el 11/12. Se puede grabar una acera ocupada, un corte junto a un cruce y la señalización actual en papel, con la que comparar el kit.
2. **Fernando Díaz de Mendoza (San Gabriel).** Es la obra con el vínculo más claro con Aguas. Es casi seguro que habrá cuadrilla: el corte de suministro del n.º 7 está confirmado de 9:00 a 12:30. Acera y calzada están ocupadas hasta el 15/12. Está a unos 2,5 km en línea recta de Reyes Católicos, en la periferia.
3. **Carolinas Bajas, calle Jazmín.** Calzada y acera ocupadas hasta el 11/12, de 08:00 a 18:00. Es una calle residencial de aceras estrechas, a unos 1,7 km de Reyes Católicos. No está confirmado que la obra sea de Aguas. Si se prefiere el centro y da igual quién ejecute, la alternativa es **Castaños y Gerona**.

Comprobaciones para grabar:
- Llegar sobre las 8:30 y confirmar que las vallas están puestas.
- Grabar desde la vía pública, sin entrar en la obra, y avisar al encargado.
- No grabar caras sin consentimiento.
- Medir las anchuras con cinta y anotar quién mide y cuándo.
- Rotular que AquaPath no es un servicio operativo de Aguas.

## 3. Fuentes de datos

| Fuente | URL | Formato y estado (29/11/2026) |
|---|---|---|
| Visor de cortes de suministro de Aguas | [aguasdealicante.es/cortes-programados](https://www.aguasdealicante.es/cortes-programados), que enlaza a un [panel de ArcGIS](https://amaem.maps.arcgis.com/apps/dashboards/6e9803356d1348df8f2a62c04f33cc9a) | Público |
| **Servicio de cortes de Aguas (ArcGIS REST)** | `https://serviciosexternos.aguasdealicante.es/arcgis/rest/services/publico/CortesProgramadosWeb/MapServer` (capa 2: puntos; capa 3: líneas) | MapServer con consulta. Campos: MUNICIPIO, ESTADO, DIRECCION, INICIO_PREVISTO y FINALIZACION_PREVISTA. Funciona `f=json` con `outSR=4326`. `f=geojson` falla («Output format not supported»). Coordenadas en EPSG:25830 y un máximo de 1000 registros por consulta. Hoy tiene 3 cortes en Alicante para el 30/11 |
| Cortes publicados de Aguas | `.../publico/CortesPublicados/MapServer` (capa 0: ubicación; capa 1: alcance) | Los mismos cortes, con ESTADO «CONFIRMADO», fecha prevista en milisegundos y duración en minutos |
| **Grandes obras de Aguas** | `.../publico/MapaOperacionalTecnicaGrandesObras/MapServer` (capa 0: «Grandes Obras»; capa 1: «Planificacion Tramos») | Campos muy útiles: CALLE, DESDE, HASTA, ESTADO, PLAZO_INICIO, DURACION, VIGENCIA y EQUIPO. **Hoy tiene 0 registros** |
| Cartografía base de Aguas | `.../publico/MapaBaseGrandesObras/MapServer` | Capas de aceras (11), calles, números de portal, mobiliario urbano y alineaciones |
| Fuentes de agua potable de Aguas | `.../publico/OpenData/MapServer/0` | 197 fuentes; sirven como posibles puntos de descanso |
| Previsión de cortes del Ayuntamiento | [Previsión de cortes de tráfico](https://www.alicante.es/es/contenidos/prevision-cortes-trafico) | Página HTML que se actualiza a mano (última vez el 27/11). Sin coordenadas, sin ejecutor y **sin API** |
| Alicante se Mueve (Ayuntamiento) | [movilidad.alicante.es/incidencias](https://movilidad.alicante.es/incidencias) | Tiene filtro de «Obras», pero el listado sale sin resultados. No hemos encontrado una API pública |
| Portal de datos abiertos del Ayuntamiento | [datosabiertos.alicante.es](http://datosabiertos.alicante.es), enlazado desde Gobierno Abierto | **No responde (timeout)**. No hemos podido verificar ningún conjunto de datos de obras. La API de datos.gob.es devuelve 0 conjuntos con el código L01030149 (**código supuesto**) |
| Guía Urbana del Ayuntamiento | [w2.alicante.es/guiaurbana](https://w2.alicante.es/guiaurbana/) | Callejero. No hemos comprobado si ofrece WMS |

**Conclusión.** El único feed legible por máquina que hemos verificado es el de cortes de suministro de Aguas, en ArcGIS REST con formato Esri JSON. No hay un feed público de obras que ocupan aceras: el Ayuntamiento solo publica una página HTML y la capa «Planificacion Tramos» de Aguas está vacía.

Para el piloto:
- Pedir a Aguas que rellene o abra la capa «Planificacion Tramos», que encaja con el modelo de AquaPath.
- Mientras tanto, convertir el Esri JSON y cargarlo con la importación GeoJSON que ya tiene AquaPath.
- Estos servicios no están documentados como API oficial (© AMAEM): pedir permiso antes de usarlos en producción.

No se ha revisado la cuenta de X del Ayuntamiento, y en Información.es no han aparecido noticias útiles.

## 4. Requisitos que debe cumplir el producto (reto y bases)

1. **Caso concreto con los dos tipos de usuario.** Debe aplicarse a una obra real (Reyes Católicos) y servir tanto a los peatones como al personal de Aguas y de las contratas (§4).
2. **Ciclo completo.** Antes de la obra, al llegar, durante el desvío, en un cambio de fase o urgencia y ante una incidencia. Debe responder las 5 preguntas del §6, incluida «quién detecta, comunica y resuelve».
3. **Varios canales de verdad.** No basta una app, un QR, un texto o un sonido por separado. Una persona sorda no puede depender de avisos acústicos; una persona ciega necesita información no visual y un recorrido bien delimitado; una persona con discapacidad cognitiva necesita instrucciones sencillas, coherentes y repetidas.
4. **Obras programadas y urgentes.** La información se actualiza rápido y está claro quién debe actualizarla (§3.4).
5. **Avisos de incidencias** rápidos de enviar, que identifiquen el problema y el punto exacto (§3.5).
6. **Validación y co-diseño.** Probar con personas usuarias y con el personal (§6). Las bases piden validar con personas con discapacidad (§4.2) y el criterio de co-diseño pesa un 20 %. Si no hay pruebas reales, hay que decirlo.
7. **Accesibilidad de la propia solución.** La interfaz, la señalización, el procedimiento y el pitch también tienen que ser accesibles (§7 y criterio 4).
8. **Viabilidad para Aguas (25 %).** Coste, mantenimiento, obras de distinta duración y encaje con su GIS ArcGIS (apartado 3).
9. **Comprobación sobre el terreno** («no termina en el plano»). La grabación de mañana responde justo a esto.
10. **Entregables obligatorios.** Propuesta con modelo de viabilidad, prueba de concepto y pitch. La entrega se cierra el 30/11 a las 13:00.
11. **NaviLens.** El reto no lo exige. NaviLens participa como ponente y señaliza el propio evento. Lo de que hace falta autorización escrita para usar códigos oficiales sale de la documentación del repositorio **(no verificado aquí)**.
