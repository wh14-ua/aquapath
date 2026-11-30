-- Balizas AquaPath: carteles con un marcador AprilTag (familia tag36h11, números 0–586) que la app lee de lejos,
-- sin apuntar y sin conexión. El cartel solo lleva el número: lo que dice vive aquí y el personal lo cambia
-- (o desactiva la baliza) sin reimprimir. El público lee; escribir solo se puede con la función «control».
create table public.balizas (
  id uuid primary key default gen_random_uuid(),
  numero integer not null unique check (numero between 0 and 586),
  tipo text not null check (tipo in ('obra', 'obstaculo', 'entrada', 'salida', 'desvio', 'ruta_accesible', 'informacion')),
  titulo text not null check (char_length(titulo) between 3 and 90),
  mensaje text not null default '' check (char_length(mensaje) <= 500),
  indicaciones text not null default '' check (char_length(indicaciones) <= 500),
  obra_id uuid references public.obras (id) on delete set null,
  obstaculo_id uuid references public.obstaculos (id) on delete set null,
  posicion extensions.geography(Point, 4326),
  destino extensions.geography(Point, 4326),
  tamano_cm real not null default 16 check (tamano_cm between 3 and 200),
  activa boolean not null default true,
  creado timestamptz not null default now(),
  actualizado timestamptz not null default now()
);
create index balizas_obra_idx on public.balizas (obra_id);
create index balizas_obstaculo_idx on public.balizas (obstaculo_id);

alter table public.balizas enable row level security;
-- También las desactivadas: la app las reconoce para decir «esta baliza ya no está en uso».
create policy "balizas visibles" on public.balizas for select to anon, authenticated using (true);
create trigger balizas_actualizado before update on public.balizas for each row execute function public.tocar_actualizado();

create view public.balizas_mapa with (security_invoker = true) as
  select id, numero, tipo, titulo, mensaje, indicaciones, obra_id, obstaculo_id, tamano_cm, activa, creado, actualizado,
         case when posicion is null then null else extensions.st_x(posicion::extensions.geometry) end as lon,
         case when posicion is null then null else extensions.st_y(posicion::extensions.geometry) end as lat,
         case when destino is null then null else extensions.st_x(destino::extensions.geometry) end as destino_lon,
         case when destino is null then null else extensions.st_y(destino::extensions.geometry) end as destino_lat
  from public.balizas;
grant select on public.balizas_mapa to anon, authenticated;

-- Historial de cada baliza (creada, editada, activada, desactivada).
alter table public.historial add column if not exists baliza_id uuid references public.balizas (id) on delete cascade;
create index if not exists historial_baliza_idx on public.historial (baliza_id);

alter publication supabase_realtime add table public.balizas;

-- Mismos permisos que «obras»: el público solo lee; la función «control» (clave de servicio) escribe.
grant select on public.balizas to anon, authenticated;
grant select, insert, update, delete on public.balizas to service_role;
grant select on public.balizas_mapa to service_role;
