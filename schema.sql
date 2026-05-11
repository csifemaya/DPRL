-- Ejecuta este script en Supabase SQL Editor
-- Crea tablas simples para la app.

create table if not exists public.usuarios (
  id uuid primary key default gen_random_uuid(),
  nombre text not null,
  email text not null unique,
  rol text not null check (rol in ('delegado', 'coordinador', 'admin')),
  activo boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.incidencias (
  id uuid primary key default gen_random_uuid(),
  titulo text not null,
  descripcion text,
  delegado_nombre text not null,
  estado text not null check (estado in ('abierta', 'en_progreso', 'cerrada')) default 'abierta',
  prioridad text not null check (prioridad in ('baja', 'media', 'alta', 'critica')) default 'baja',
  fotos_json jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

-- Si la tabla ya existía sin fotos:
alter table public.incidencias add column if not exists fotos_json jsonb not null default '[]'::jsonb;

-- Para pruebas rápidas en frontend:
alter table public.usuarios enable row level security;
alter table public.incidencias enable row level security;

drop policy if exists "usuarios_public_rw" on public.usuarios;
create policy "usuarios_public_rw"
on public.usuarios
for all
to anon, authenticated
using (true)
with check (true);

drop policy if exists "incidencias_public_rw" on public.incidencias;
create policy "incidencias_public_rw"
on public.incidencias
for all
to anon, authenticated
using (true)
with check (true);

-- Datos de ejemplo
insert into public.usuarios (nombre, email, rol, activo)
values
  ('María Sánchez', 'maria@empresa.com', 'delegado', true),
  ('Carlos Pérez', 'carlos@empresa.com', 'coordinador', true)
on conflict (email) do nothing;

insert into public.incidencias (titulo, descripcion, delegado_nombre, estado, prioridad)
values
  ('Falta señalización', 'Zona de carga sin señalización visible', 'María Sánchez', 'abierta', 'alta'),
  ('EPI incompleto', 'Faltan guantes en línea de montaje', 'Carlos Pérez', 'en_progreso', 'media')
on conflict do nothing;

-- Vehículos y equipos (pantalla vehiculos-equipos.html)
create table if not exists public.vehiculos (
  id uuid primary key default gen_random_uuid(),
  matricula text not null unique,
  marca text,
  modelo text,
  tipo text,
  activo boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.equipos (
  id uuid primary key default gen_random_uuid(),
  codigo text not null unique,
  nombre text not null,
  categoria text,
  estado text not null check (estado in ('operativo', 'mantenimiento', 'baja')) default 'operativo',
  created_at timestamptz not null default now()
);

alter table public.vehiculos enable row level security;
alter table public.equipos enable row level security;

drop policy if exists "vehiculos_public_rw" on public.vehiculos;
create policy "vehiculos_public_rw"
on public.vehiculos
for all
to anon, authenticated
using (true)
with check (true);

drop policy if exists "equipos_public_rw" on public.equipos;
create policy "equipos_public_rw"
on public.equipos
for all
to anon, authenticated
using (true)
with check (true);

insert into public.vehiculos (matricula, marca, modelo, tipo, activo)
values ('1234-ABC', 'Ford', 'Transit', 'furgoneta', true)
on conflict (matricula) do nothing;

insert into public.equipos (codigo, nombre, categoria, estado)
values ('EXT-001', 'Extintor CO2 5kg', 'prevención', 'operativo')
on conflict (codigo) do nothing;

-- Bucket público para fotos de incidencias (Storage → crea bucket si no existe)
insert into storage.buckets (id, name, public)
values ('incidencias-fotos', 'incidencias-fotos', true)
on conflict (id) do update set public = excluded.public;

drop policy if exists "incidencias_fotos_select" on storage.objects;
create policy "incidencias_fotos_select"
on storage.objects for select
to anon, authenticated
using (bucket_id = 'incidencias-fotos');

drop policy if exists "incidencias_fotos_insert" on storage.objects;
create policy "incidencias_fotos_insert"
on storage.objects for insert
to anon, authenticated
with check (bucket_id = 'incidencias-fotos');

drop policy if exists "incidencias_fotos_update" on storage.objects;
create policy "incidencias_fotos_update"
on storage.objects for update
to anon, authenticated
using (bucket_id = 'incidencias-fotos')
with check (bucket_id = 'incidencias-fotos');

drop policy if exists "incidencias_fotos_delete" on storage.objects;
create policy "incidencias_fotos_delete"
on storage.objects for delete
to anon, authenticated
using (bucket_id = 'incidencias-fotos');
