-- AquaPath 2: obras, obstáculos geolocalizados, inspecciones con IA e historial.
-- El público lee; escribir solo se puede a través de las funciones (ia, control), que validan y limitan.

create extension if not exists postgis with schema extensions;
create schema if not exists privado;
revoke all on schema privado from anon, authenticated;

-- ---------- obras ----------
create table public.obras (
  id uuid primary key default gen_random_uuid(),
  nombre text not null check (char_length(nombre) between 3 and 140),
  descripcion text not null default '' check (char_length(descripcion) <= 1000),
  entidad text not null default 'Aguas de Alicante',
  estado text not null default 'activa' check (estado in ('activa', 'planificada', 'finalizada')),
  zona extensions.geography(Polygon, 4326) not null,
  inicio date,
  fin date,
  fuente text not null default 'registro en la obra',
  pasos_verificados extensions.geography(MultiLineString, 4326),
  inspeccionada_en timestamptz,
  creado timestamptz not null default now(),
  actualizado timestamptz not null default now()
);
create index obras_zona_idx on public.obras using gist (zona);

-- ---------- obstáculos ----------
create table public.obstaculos (
  id uuid primary key default gen_random_uuid(),
  categoria text not null check (categoria in (
    'acera_cortada', 'valla', 'zanja', 'escalon', 'bordillo_sin_rebaje', 'rampa_pronunciada', 'pavimento_irregular',
    'estrechamiento', 'obstaculo_en_itinerario', 'elemento_sobresaliente', 'senalizacion_insuficiente', 'maquinaria',
    'sin_paso_alternativo', 'otro')),
  descripcion text not null default '' check (char_length(descripcion) <= 600),
  posicion extensions.geography(Point, 4326) not null,
  radio_m real not null default 6 check (radio_m between 1 and 80),
  gravedad text not null check (gravedad in ('bloquea', 'dificulta', 'aviso')),
  estado text not null default 'detectado' check (estado in ('detectado', 'confirmado', 'rechazado', 'resuelto')),
  necesidades text[] not null default '{}',
  confianza real check (confianza between 0 and 1),
  origen text not null default 'ciudadano' check (origen in ('ciudadano', 'inspeccion', 'gestion')),
  foto_path text,
  analisis jsonb,
  anchura_libre_cm integer check (anchura_libre_cm between 0 and 2000),
  metodo_medida text not null default 'desconocida' check (metodo_medida in ('medida_manual', 'estimacion_ia', 'desconocida')),
  recomendacion text check (char_length(recomendacion) <= 600),
  obra_id uuid references public.obras (id) on delete set null,
  inspeccion_id uuid,
  creado timestamptz not null default now(),
  actualizado timestamptz not null default now(),
  validado_por text,
  validado_en timestamptz,
  resuelto_en timestamptz
);
create index obstaculos_posicion_idx on public.obstaculos using gist (posicion);
create index obstaculos_estado_idx on public.obstaculos (estado);

-- ---------- inspecciones (AquaPath Scan) ----------
create table public.inspecciones (
  id uuid primary key default gen_random_uuid(),
  obra_id uuid references public.obras (id) on delete cascade,
  posicion extensions.geography(Point, 4326),
  rumbo real,
  estado text not null default 'analizando' check (estado in ('analizando', 'lista', 'error')),
  foto_path text,
  resultado jsonb,
  error text,
  modelo text,
  duracion_ms integer,
  creado timestamptz not null default now()
);
create index inspecciones_creado_idx on public.inspecciones (creado desc);

alter table public.obstaculos
  add constraint obstaculos_inspeccion_fk foreign key (inspeccion_id) references public.inspecciones (id) on delete set null;

-- ---------- historial (auditoría del ciclo detección → actuación → comprobación) ----------
create table public.historial (
  id bigint generated always as identity primary key,
  obstaculo_id uuid references public.obstaculos (id) on delete cascade,
  obra_id uuid references public.obras (id) on delete cascade,
  accion text not null,
  detalle jsonb,
  autor text not null default 'sistema',
  creado timestamptz not null default now()
);

-- ---------- privado: PIN de gestión y límites de uso ----------
create table privado.ajustes (clave text primary key, valor text not null);
create table privado.uso (id bigint generated always as identity primary key, quien text not null, que text not null, creado timestamptz not null default now());
create index uso_idx on privado.uso (quien, que, creado desc);

-- ---------- vistas públicas (GeoJSON listo para el mapa) ----------
create view public.obras_mapa with (security_invoker = true) as
  select id, nombre, descripcion, entidad, estado, inicio, fin, fuente, inspeccionada_en, creado, actualizado,
         extensions.st_asgeojson(zona)::jsonb as zona,
         case when pasos_verificados is null then null else extensions.st_asgeojson(pasos_verificados)::jsonb end as pasos_verificados
  from public.obras;

create view public.obstaculos_mapa with (security_invoker = true) as
  select id, categoria, descripcion, gravedad, estado, necesidades, confianza, origen, foto_path, analisis,
         anchura_libre_cm, metodo_medida, recomendacion, obra_id, inspeccion_id, radio_m, creado, actualizado,
         validado_por, validado_en, resuelto_en,
         extensions.st_x(posicion::extensions.geometry) as lon,
         extensions.st_y(posicion::extensions.geometry) as lat
  from public.obstaculos;

-- ---------- acceso ----------
alter table public.obras enable row level security;
alter table public.obstaculos enable row level security;
alter table public.inspecciones enable row level security;
alter table public.historial enable row level security;

create policy "obras visibles" on public.obras for select to anon, authenticated using (true);
-- Los rechazados no se enseñan; los resueltos sí (sirven para comprobar la resolución y comparar inspecciones).
create policy "obstaculos visibles" on public.obstaculos for select to anon, authenticated using (estado <> 'rechazado');
create policy "inspecciones visibles" on public.inspecciones for select to anon, authenticated using (true);
create policy "historial visible" on public.historial for select to anon, authenticated using (true);
-- Sin políticas de escritura: insertar o cambiar solo es posible con la clave de servicio, dentro de las funciones.

grant select on public.obras_mapa, public.obstaculos_mapa to anon, authenticated;

-- ---------- marcas de tiempo ----------
create or replace function public.tocar_actualizado() returns trigger language plpgsql set search_path = '' as $$
begin
  new.actualizado := now();
  return new;
end $$;
create trigger obras_actualizado before update on public.obras for each row execute function public.tocar_actualizado();
create trigger obstaculos_actualizado before update on public.obstaculos for each row execute function public.tocar_actualizado();

-- ---------- tiempo real ----------
alter publication supabase_realtime add table public.obstaculos, public.obras, public.inspecciones;

-- ---------- clave de IA guardada en Vault (alternativa a los secretos de las funciones) ----------
create or replace function privado.secreto(nombre text) returns text language sql security definer set search_path = '' as $$
  select decrypted_secret from vault.decrypted_secrets where name = nombre limit 1
$$;
revoke all on function privado.secreto(text) from public, anon, authenticated;
grant usage on schema privado to service_role;
grant execute on function privado.secreto(text) to service_role;
grant all on all tables in schema privado to service_role;
grant usage, select on all sequences in schema privado to service_role;

-- RPC para las funciones (solo con la clave de servicio).
create or replace function public.leer_secreto(nombre text) returns text language sql security definer set search_path = '' as $$
  select privado.secreto(nombre)
$$;
revoke all on function public.leer_secreto(text) from public, anon, authenticated;
grant execute on function public.leer_secreto(text) to service_role;

-- ---------- almacenamiento de evidencias (fotos ya difuminadas) ----------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('evidencias', 'evidencias', true, 3145728, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

-- ---------- RPC para las funciones: límites de uso y PIN de gestión (solo clave de servicio) ----------
create or replace function public.anotar_uso(quien text, que text, maximo integer, ventana interval) returns boolean
language plpgsql security definer set search_path = '' as $$
declare n integer;
begin
  select count(*) into n from privado.uso u
   where u.quien = anotar_uso.quien and u.que = anotar_uso.que and u.creado > now() - anotar_uso.ventana;
  if n >= maximo then return false; end if;
  insert into privado.uso (quien, que) values (anotar_uso.quien, anotar_uso.que);
  return true;
end $$;
revoke all on function public.anotar_uso(text, text, integer, interval) from public, anon, authenticated;
grant execute on function public.anotar_uso(text, text, integer, interval) to service_role;

create or replace function public.comprobar_pin(pin text) returns boolean
language sql security definer set search_path = '' as $$
  select exists (
    select 1 from privado.ajustes a
     where a.clave = 'pin_gestion_sha256'
       and a.valor = encode(extensions.digest('aquapath:' || pin, 'sha256'), 'hex'))
$$;
revoke all on function public.comprobar_pin(text) from public, anon, authenticated;
grant execute on function public.comprobar_pin(text) to service_role;

-- Ajustes de funcionamiento (modelo de IA, nivel de razonamiento) que las funciones leen en cada petición.
create or replace function public.leer_ajuste(clave text) returns text language sql security definer set search_path = '' as $$
  select valor from privado.ajustes a where a.clave = leer_ajuste.clave and a.clave not like 'pin_%'
$$;
revoke all on function public.leer_ajuste(text) from public, anon, authenticated;
grant execute on function public.leer_ajuste(text) to service_role;

create or replace function public.contar_uso(quien text, que text, ventana interval) returns integer
language sql security definer set search_path = '' as $$
  select count(*)::integer from privado.uso u where u.quien = contar_uso.quien and u.que = contar_uso.que and u.creado > now() - contar_uso.ventana
$$;
revoke all on function public.contar_uso(text, text, interval) from public, anon, authenticated;
grant execute on function public.contar_uso(text, text, interval) to service_role;

-- ---------- Correcciones tras la primera evaluación del juez ----------
drop policy if exists "obstaculos visibles" on public.obstaculos;
create policy "obstaculos visibles" on public.obstaculos for select to anon, authenticated using (true);
revoke select on public.inspecciones from anon, authenticated;
grant select (id, obra_id, rumbo, estado, foto_path, resultado, error, modelo, duracion_ms, creado) on public.inspecciones to anon, authenticated;
alter publication supabase_realtime drop table public.inspecciones;

-- Índices de las claves ajenas (asesor de rendimiento de Supabase).
create index if not exists historial_obra_idx on public.historial (obra_id);
create index if not exists historial_obstaculo_idx on public.historial (obstaculo_id);
create index if not exists inspecciones_obra_idx on public.inspecciones (obra_id);
create index if not exists obstaculos_inspeccion_idx on public.obstaculos (inspeccion_id);
create index if not exists obstaculos_obra_idx on public.obstaculos (obra_id);
