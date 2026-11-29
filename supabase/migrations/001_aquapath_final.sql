-- AquaPathFinal: esquema para el piloto. SIN PROBAR (ver supabase/README.md).
begin;

create table public.obras (
  id text primary key,
  orden_trabajo text not null,
  nombre text not null,
  descripcion text not null,
  inicio timestamptz not null,
  fin timestamptz not null check (fin > inicio),
  telefono text not null,
  horario text not null,
  aviso_previo text not null,
  fuera_de_horario boolean not null default false,
  cambio_de_fase_desde timestamptz,
  publicada boolean not null default false
);

create table public.nodos (
  obra text not null references public.obras(id),
  id text not null,
  nombre text not null,
  nombre_va text,
  tipo text not null check (tipo in ('cruce','portal','decision')),
  referencia text not null,
  espacio_giro boolean not null,
  primary key (obra, id)
);

create table public.tramos (
  obra text not null references public.obras(id),
  id text not null,
  nombre text not null,
  nodo_a text not null,
  nodo_b text not null check (nodo_a <> nodo_b),
  distancia_m numeric not null check (distancia_m > 0),
  es_cruce boolean not null default false,
  condicion text,
  anchura_libre_min_cm numeric check (anchura_libre_min_cm > 0),
  altura_libre_cm numeric check (altura_libre_cm > 0),
  pendiente_transversal_pct numeric check (pendiente_transversal_pct between 0 and 100),
  firme text check (firme in ('estable','irregular','deslizante')),
  escalones integer check (escalones >= 0),
  espacio_giro boolean,
  vallado jsonb,
  senalizacion jsonb,
  estado text not null default 'pendiente'
    check (estado in ('pendiente','validado','sin_verificar','caducado','cerrado')),
  motivo_estado text,
  justificaciones jsonb not null default '[]',
  declarado_por text,
  medido_en timestamptz,
  revisado_en timestamptz,
  ultimo_evento_en timestamptz,
  valido_hasta timestamptz,
  cierre jsonb,
  primary key (obra, id),
  foreign key (obra, nodo_a) references public.nodos(obra, id),
  foreign key (obra, nodo_b) references public.nodos(obra, id),
  -- Validado exige todas las medidas, firme estable, declaración nominal (R-17) y vigencia.
  check (estado <> 'validado' or (
    anchura_libre_min_cm is not null and altura_libre_cm is not null
    and pendiente_transversal_pct is not null and firme = 'estable'
    and escalones is not null and espacio_giro is not null
    and vallado is not null and senalizacion is not null
    and nullif(btrim(declarado_por), '') is not null
    and medido_en is not null and revisado_en is not null
    and valido_hasta is not null and valido_hasta > revisado_en
  ))
);

create table public.sentidos (
  obra text not null,
  tramo text not null,
  desde text not null,
  hasta text not null,
  pendiente_pct numeric check (pendiente_pct between -100 and 100),
  instruccion_corta text not null,
  instruccion_detallada text not null,
  instruccion_lectura_facil text not null,
  primary key (obra, tramo, desde),
  foreign key (obra, tramo) references public.tramos(obra, id)
);

create table public.codigos (
  obra text not null references public.obras(id),
  codigo text not null,
  nodo text not null,
  hacia text not null,
  referencia text not null,
  flechas jsonb not null default '{}',
  primary key (obra, codigo),
  foreign key (obra, nodo) references public.nodos(obra, id),
  foreign key (obra, hacia) references public.nodos(obra, id)
);

create table public.incidencias (
  id uuid primary key default gen_random_uuid(),
  obra text not null references public.obras(id),
  nodo text not null,
  tramo text,
  origen text not null check (origen in ('peaton','sensor','personal','sistema')),
  categoria text not null,
  peligro boolean not null,
  texto text not null default '' check (length(texto) <= 500),
  contacto text check (length(contacto) <= 100),
  foto_ruta text, -- almacenamiento privado; se borra al resolver
  creada_en timestamptz not null default now(),
  vence_en timestamptz,
  estado text not null default 'abierta' check (estado in ('abierta','resuelta')),
  escalada boolean not null default false,
  resolucion text,
  foreign key (obra, nodo) references public.nodos(obra, id)
);

create table public.auditoria (
  id bigint generated always as identity primary key,
  obra text not null references public.obras(id),
  cuando timestamptz not null default now(),
  quien text not null,
  que text not null
);

alter table public.obras enable row level security;
alter table public.nodos enable row level security;
alter table public.tramos enable row level security;
alter table public.sentidos enable row level security;
alter table public.codigos enable row level security;
alter table public.incidencias enable row level security;
alter table public.auditoria enable row level security;
revoke all on all tables in schema public from anon, authenticated;

-- Lectura pública solo de obras publicadas y de lo que cuelga de ellas.
create policy obras_publicadas on public.obras for select to anon, authenticated using (publicada);
create policy nodos_publicados on public.nodos for select to anon, authenticated
  using (exists (select 1 from public.obras o where o.id = obra and o.publicada));
create policy codigos_publicados on public.codigos for select to anon, authenticated
  using (exists (select 1 from public.obras o where o.id = obra and o.publicada));
grant select on public.obras, public.nodos, public.codigos to anon, authenticated;

-- Estado efectivo calculado en un solo sitio (C-05): «validado» sin fecha o con la fecha pasada es «caducado»,
-- como estadoEfectivo() en src/dominio/estados.ts. Las medidas solo se publican si está validado o caducado.
create view public.tramos_efectivos with (security_barrier) as
select t.*,
  case when t.estado = 'validado' and (t.valido_hasta is null or t.valido_hasta <= now()) then 'caducado'
       else t.estado end as estado_efectivo
from public.tramos t
join public.obras o on o.id = t.obra and o.publicada;
revoke all on public.tramos_efectivos from anon, authenticated;

-- Los tramos se leen solo a través de esta vista: sin medidas de lo que no está validado.
create view public.tramos_publicos with (security_barrier) as
select t.obra, t.id, t.nombre, t.nodo_a, t.nodo_b, t.distancia_m, t.condicion,
  t.estado_efectivo as estado,
  t.motivo_estado, t.revisado_en, t.valido_hasta,
  case when t.estado_efectivo in ('validado','caducado') then t.anchura_libre_min_cm end as anchura_libre_min_cm,
  case when t.estado_efectivo in ('validado','caducado') then t.altura_libre_cm end as altura_libre_cm,
  case when t.estado_efectivo in ('validado','caducado') then t.pendiente_transversal_pct end as pendiente_transversal_pct,
  case when t.estado_efectivo in ('validado','caducado') then t.firme end as firme,
  case when t.estado_efectivo in ('validado','caducado') then t.escalones end as escalones,
  case when t.estado_efectivo in ('validado','caducado') then t.espacio_giro end as espacio_giro,
  -- Excepciones aprobadas: regla y alternativa, nunca el motivo ni quién aprobó (C-01).
  case when t.estado_efectivo in ('validado','caducado') then coalesce(
    (select jsonb_agg(jsonb_build_object('regla', j ->> 'regla', 'alternativa', j ->> 'alternativa'))
       from jsonb_array_elements(t.justificaciones) j), '[]'::jsonb)
  else '[]'::jsonb end as excepciones,
  (t.cierre ->> 'aseguradoEn') is not null as cierre_asegurado
from public.tramos_efectivos t;
grant select on public.tramos_publicos to anon, authenticated;

-- Instrucciones por sentido (C-01). La pendiente, como las demás medidas, solo si el tramo está validado.
create view public.sentidos_publicos with (security_barrier) as
select s.obra, s.tramo, s.desde, s.hasta,
  case when t.estado_efectivo in ('validado','caducado') then s.pendiente_pct end as pendiente_pct,
  s.instruccion_corta, s.instruccion_detallada, s.instruccion_lectura_facil
from public.sentidos s
join public.tramos_efectivos t on t.obra = s.obra and t.id = s.tramo;
grant select on public.sentidos_publicos to anon, authenticated;

-- Avisos sin revisar (C-01): que existen y dónde, sin texto, contacto ni foto. Como crearPublicacion():
-- solo de peatones y sensores, y sin las peticiones de ayuda.
create view public.avisos_publicos with (security_barrier) as
select i.obra, i.nodo, i.tramo, i.categoria, i.peligro
from public.incidencias i
join public.obras o on o.id = i.obra and o.publicada
where i.estado = 'abierta' and i.origen in ('peaton','sensor') and i.categoria <> 'ayuda';
grant select on public.avisos_publicos to anon, authenticated;

commit;
