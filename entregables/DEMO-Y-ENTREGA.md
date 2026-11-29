# AquaPath 2 · Demo del lunes 30/11 y entrega

Entrega online: **lunes 30/11 a las 13:00**. Pitch: martes 1/12, 10:00, Parque Científico. Fuentes del reto y de las obras: [investigación](../docs/v2/investigacion-reto-y-obras.md).

## 1. Instalar la app (2 minutos)

1. Pasa `entregables/AquaPath.apk` al móvil Android (cable, Drive o Telegram a ti mismo).
2. Ábrelo. Android pedirá permitir «Instalar apps desconocidas» para esa app: acéptalo solo para instalar AquaPath.
3. Abre **AquaPath** y concede **Ubicación (precisa)**, **Cámara** y **Micrófono** cuando los pida.
4. Elige tus necesidades (para la demo: «Voy en silla de ruedas») y «Guardar y empezar».

Funciona con datos móviles: mapas (OpenFreeMap), rutas (Valhalla/OpenStreetMap), IA (Gemini en Supabase) y datos compartidos (Supabase, París) están en internet; el portátil no hace falta.

**Panel de gestión**: en la app, abajo del todo, «¿Trabajas en la obra? → Panel de gestión», o en el portátil: `cd app && npm run build && npm run preview` y abrir `http://localhost:4173/#/control`. El **código de gestión** está en `app/.env.local` (línea `AQUAPATH_CODIGO_GESTION`); no lo compartas en el vídeo.

## 2. Dónde grabar

| | Sitio | Qué hay (fuente oficial) | Confianza |
|---|---|---|---|
| **1** | **Reyes Católicos, acera sur entre Pintor Aparicio y Portugal** | Ocupación de acera (agua potable) hasta el 5/12 y corte de tráfico. [Previsión del Ayuntamiento, 27/11](https://www.alicante.es/es/contenidos/prevision-cortes-trafico) · [Aguas de Alicante](https://www.aguasdealicante.es/obra-renovacion-saneamiento-reyes-catolicos) | Confirmada en el listado |
| 1b | Reyes Católicos, calzada entre Churruca y Óscar Esplá | Ocupación de calzada (colector) hasta el 11/12 | Confirmada en el listado |
| 2 | Fernando Díaz de Mendoza (San Gabriel) | Acera y calzada ocupadas hasta el 15/12; corte de agua el 30/11 de 9:00 a 12:30 | Muy probable que haya cuadrilla |
| 3 | Calle Jazmín (Carolinas Bajas) | Acera y calzada ocupadas, 8:00–18:00, hasta el 11/12 | Confirmada; ejecutor sin confirmar |

Las dos obras de Reyes Católicos **ya están en AquaPath** con su zona aproximada (dibujada sobre las aceras reales de OpenStreetMap). Al llegar, compruébala y corrígela si hace falta (paso 5 del guion).

Antes de grabar: llega sobre las 8:30, comprueba que las vallas están, graba desde la vía pública, avisa al encargado, **no grabes caras sin permiso** (la app difumina caras y matrículas en las fotos que guarda, pero el vídeo de la demo no) y mide con cinta métrica el paso libre.

## 3. Guion (≈2 min 30 s)

| Tiempo | Plano | Qué se hace | Qué se ve |
|---|---|---|---|
| 0:00 | La acera vallada de Reyes Católicos | «Esta acera está cortada por una obra de Aguas. Para quien va en silla de ruedas, ¿por dónde sigue?» | La barrera real |
| 0:12 | Móvil | Abrir AquaPath | Mapa real, tu posición GPS y «Cerca de ti: Reyes Católicos, acera sur… Aguas de Alicante, hasta el 5 de diciembre» |
| 0:25 | Móvil apuntando a la valla | «¿Puedo pasar por aquí?» → «Hacer una foto» | En unos 5 s: cajas numeradas sobre la foto, veredicto «No pases por aquí» para silla de ruedas, qué no se puede saber con la foto |
| 0:45 | Móvil | «Enviar aviso» | «Aviso enviado. Ya aparece como sin confirmar» |
| 0:52 | Portátil o segundo móvil (panel) | El aviso aparece solo, sin recargar (≈1 s) | Foto con las caras difuminadas, recomendación de la IA («retranquear la valla para dejar 1,50 m…») |
| 1:05 | Cinta métrica en la acera | Medir el paso libre, escribirlo en «Paso libre medido (cm)» y «Confirmar» | El dato pasa de «estimado por la IA» a «medido con cinta» |
| 1:20 | Móvil | Micrófono: «Llévame al Mercado Central sin escaleras» | El asistente busca, calcula y responde en voz: ruta real que **evita la acera cortada**, con «Evitamos: acera cortada» |
| 1:40 | Móvil | Ver la barra de evidencia y «Empezar» | Línea discontinua = solo datos del mapa; instrucciones grandes paso a paso |
| 1:55 | Panel | Obra → «Qué cambiar en esta obra» | Actuaciones ordenadas por prioridad y a quién afecta |
| 2:10 | Panel en la acera alternativa | «Registrar itinerario comprobado» tocando el recorrido que has recorrido | Ese tramo pasa a verde: comprobado en persona (48 h) |
| 2:20 | Móvil | Perfil → «Veo poco o nada» y «Prefiero instrucciones sencillas» | Voz y lectura fácil: «Gira a la derecha. Luego sigue unos 50 metros.» |

Cierre (voz en off): «Datos reales, IA que detecta, personas que confirman y rutas que se recalculan. Lo que no está comprobado, AquaPath lo dice.»

Si algo falla en directo: la IA tarda >15 s → «Cancelar» y «Avisar sin foto»; sin cobertura → el aviso se guarda y se envía solo al volver; sin GPS → tocar en el mapa el punto de salida.

## 4. Prueba con personas (menos de 10 minutos por persona)

Sin explicar la app. Con consentimiento oral, sin grabar la cara. Nadie camina por un sitio no comprobado guiado solo por la app: la persona va acompañada.

1. (1 min) «Elige lo que necesitas para moverte.» Anotar: ¿lo entiende sin ayuda?, tiempo.
2. (2 min) «Busca cómo ir a una farmacia.» Tiempo hasta ver una ruta; nº de toques; ¿entiende «solo datos del mapa»?
3. (2 min) «Estás delante de esta valla: ¿puedes pasar?» (foto). ¿Interpreta bien el veredicto?
4. (2 min) «Avisa de este obstáculo.» ¿Lo consigue sin ayuda?
5. (2 min) Preguntas: ¿qué te sobra?, ¿qué te sería útil de verdad?, ¿te fiarías? Anotar citas literales.

Registro por persona: necesidades, tiempos, errores, ayudas, citas. Con lector de pantalla (TalkBack): repetir 2 y 3.

## 5. Qué funciona de verdad y qué no

**Operativo y comprobado** (pruebas automáticas, navegador real y emulador Android 15 con el APK): mapa real, GPS del móvil, búsqueda de destinos en Alicante (castellano y valenciano), rutas reales Valhalla por perfil (silla de ruedas, visión, paso lento…), obras reales excluidas de las rutas, foto → IA (Gemini) → barreras con cajas → aviso, cámara nativa, difuminado de caras, panel en tiempo real (≈1 s), confirmar/descartar/resolver, recálculo que evita lo confirmado, asistente por voz que usa herramientas reales, avisos sin conexión.

**Operativo, pendiente de validación física**: GPS en la calle (precisión entre aceras), voz (TTS) y reconocimiento de voz en un móvil real, TalkBack, uso con personas, el APK en un móvil físico.

**Experimental**: reconstrucción 3D (ver `experimentos/3d/INFORME.md`), estimación de anchuras por la IA (solo orientativa; la medida que cuenta es la de cinta).

**No implementado**: NaviLens oficial, integración con los sistemas de Aguas o del Ayuntamiento (las obras se registran a mano o desde el listado público), mapas sin conexión, iOS.

## 6. Coste (estimación)

IA: `gemini-3-flash-preview` a 0,50 $/M tokens de entrada y 3 $/M de salida ([precios](https://ai.google.dev/gemini-api/docs/pricing)): una foto ≈ 1.900 tokens de entrada y ≈ 800 de salida → **≈ 0,3 céntimos de dólar por foto**; una pregunta al asistente ≈ 0,3 céntimos. Demo: 0 € (nivel gratuito). Supuestos por usuario activo y mes: 20 rutas, 2 fotos, 5 preguntas.

| Usuarios activos | IA | Datos (Supabase) | Rutas | Total aprox. |
|---|---|---|---|---|
| 100 | 2 $ | 0 € (gratuito) | servidor público de OpenStreetMap | **≈ 2 €/mes** |
| 1.000 | 22 $ | 25 $ (Pro) | servidor Valhalla propio ≈ 40 € | **≈ 90 €/mes** |
| 10.000 | 220 $ | ≈ 110 $ | 2 servidores ≈ 80 € | **≈ 400 €/mes** |
| 100.000 | 2.200 $ | ≈ 600 $ | ≈ 300 € + mapas ≈ 100 € | **≈ 3.200 €/mes (0,03 €/usuario)** |

Una inspección de obra con Scan (≈20 fotos, análisis minucioso) ≈ 0,12 $. El servidor público de Valhalla no es para producción: con más de unos cientos de usuarios hay que montar uno propio.
