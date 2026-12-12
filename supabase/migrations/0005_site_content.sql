-- 0005 — Contenido editable del sitio público (panel de control).
-- El sitio lee la versión publicada sin iniciar sesión; solo los editores del sitio
-- pueden guardar borradores y publicar. Cada publicación queda en un historial.
-- Ejecutar en Supabase › SQL Editor. Es idempotente.

create table if not exists public.site_editors (
  user_id uuid primary key references auth.users(id) on delete cascade,
  added_at timestamptz not null default now()
);

create table if not exists public.site_content (
  id text primary key check (id in ('published', 'draft')),
  content jsonb not null,
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users(id)
);

create table if not exists public.site_content_versions (
  version bigint generated always as identity primary key,
  content jsonb not null,
  published_at timestamptz not null default now(),
  published_by uuid references auth.users(id)
);

create or replace function public.is_site_editor() returns boolean
  language sql stable security definer set search_path = public as
  $$ select exists (select 1 from public.site_editors where user_id = auth.uid()) $$;

alter table public.site_editors enable row level security;
alter table public.site_content enable row level security;
alter table public.site_content_versions enable row level security;

drop policy if exists site_editors_self on public.site_editors;
create policy site_editors_self on public.site_editors for select using (user_id = auth.uid());

drop policy if exists site_content_public_read on public.site_content;
create policy site_content_public_read on public.site_content for select using (id = 'published' or public.is_site_editor());
drop policy if exists site_content_editor_insert on public.site_content;
create policy site_content_editor_insert on public.site_content for insert with check (public.is_site_editor() and updated_by = auth.uid());
drop policy if exists site_content_editor_update on public.site_content;
create policy site_content_editor_update on public.site_content for update using (public.is_site_editor()) with check (public.is_site_editor() and updated_by = auth.uid());

drop policy if exists site_versions_editor_read on public.site_content_versions;
create policy site_versions_editor_read on public.site_content_versions for select using (public.is_site_editor());
drop policy if exists site_versions_editor_insert on public.site_content_versions;
create policy site_versions_editor_insert on public.site_content_versions for insert with check (public.is_site_editor() and published_by = auth.uid());

-- Privilegios mínimos: el público solo lee; nadie borra; los editores se agregan solo desde el SQL Editor.
revoke all on public.site_editors, public.site_content, public.site_content_versions from anon, authenticated;
grant select on public.site_content to anon, authenticated;
grant insert, update on public.site_content to authenticated;
grant select, insert on public.site_content_versions to authenticated;
grant select on public.site_editors to authenticated;

-- Para dar acceso al panel (después de crear la usuaria en Authentication › Users):
-- insert into public.site_editors (user_id) select id from auth.users where email = 'CORREO-DE-LA-EDITORA';
