# Análisis y requisitos

## Caso de Reyes Católicos

El plano de Aguas de Alicante separa afecciones de saneamiento y abastecimiento. Las fotos ilustran pasarelas sobre zanja, vallas continuas, estrechamientos y carteles fijados al vallado. AquaPath usa un esquema propio de cuatro puntos para representar decisiones, acceso a un portal y una alternativa hasta Seguridad Social. Las mediciones son sintéticas y el esquema no implica que los cruces existan o estén habilitados.

| Necesidad del reto | Entrega y aceptación |
|---|---|
| Anticipar | Aviso público con obra y estado, plantilla para portales y análisis de tramos, puntos de retorno y alternativas. |
| Comunicar | Texto, lectura fácil, voz y señal visual para iniciar, decidir y terminar el desvío. Placas y señales táctiles como piezas de prototipo. |
| Orientar | Guía independiente para cada sentido y ruta filtrada según necesidades funcionales. Manejar ausencia de ruta y desconexión. |
| Adaptarse | Publicación de aviso inmediato, retirada bidireccional al cambiar de fase, caducidad y revisión humana para reabrir. |
| Notificar | Aviso con tramo, texto y foto ficticia opcional. Bandeja con estado, responsables de demo y escalado por plazo. |
| Validar | Probar en navegador y con personas, personal de obra y contratistas. Registrar por separado los resultados disponibles y los objetivos del piloto. |

## Capas y canales

1. **Base.** Kit físico en ambos sentidos, información previa, QR y teléfono, protocolo de emergencia, noche y fin de semana. La vista Paneles prepara NaviLens y NFC como soportes reutilizables del mismo enlace por punto y sentido. El aviso grabado se entrega en WAV para la maqueta y para prototipar un pulsador autónomo. Las sugerencias para vídeo en lengua de signos deben validarse con personas usuarias e intérpretes.
2. **Rutas.** React y TypeScript, vistas pública y de encargado, servidor compartido con clave y persistencia local, además de la migración Supabase. La secuencia de tramos en la interfaz funciona como alternativa textual a un mapa. Un mapa geográfico opcional podrá añadirse con Leaflet y OpenStreetMap una vez levantadas coordenadas y con atribución.
3. **Detección.** Acelerómetro del móvil, botones de simulación de valla y anchura, y lógica de umbral sostenido. Cualquier alerta automática puede retirar, jamás validar. Las lecturas del sensor no sustituyen las anchuras verificadas.

## Pendientes externos

Verificar cotas, rebajes, firme, rutas de emergencia y puntos de retorno con el responsable de la vía. Confirmar licencias y permisos de NaviLens, compatibilidad NFC, integración con órdenes de trabajo, capacidad de guardia y acompañamiento, contacto público y permisos de reproducción del material original. Definir costes con presupuestos, tiempos medidos y volumen de intervenciones. Validar señal táctil, braille, audio, control con voz, señalización física y experiencias de personas con necesidades combinadas.
