-- D-18: límites del asistente, configurables sin volver a desplegar (la función «asistente» los lee en cada petición).
-- Separados de los de «¿Puedo pasar?» (limite_ia_ip_hora, limite_ia_dia), que siguen con sus valores por defecto.
--   limite_asistente_ip_hora: llamadas por IP y hora (cada pregunta da 1–3 vueltas con herramientas).
--   limite_asistente_dia:     llamadas al día entre todo el mundo (tope de gasto si alguien lo usa como proxy).
-- El modelo del asistente se puede fijar con la clave «modelo_asistente» (por defecto gemini-3.5-flash-lite,
-- que no está en la cadena de visión: no gasta la cuota del análisis de fotos).
insert into privado.ajustes (clave, valor) values
  ('limite_asistente_ip_hora', '120'),
  ('limite_asistente_dia', '1000')
on conflict (clave) do nothing;
