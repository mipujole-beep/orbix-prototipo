-- 0006 — Métricas de visitas del sitio público, propias y sin cookies.
-- No se guarda la IP ni identificadores persistentes: solo página, sitio de origen,
-- país/región/ciudad aproximados (los calcula Vercel), tipo de dispositivo, idioma
-- y un identificador de sesión aleatorio que vive mientras la pestaña está abierta.
-- Solo las editoras del sitio (0005) pueden consultar las métricas. Requiere 0005.

create table if not exists public.site_visits (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  path text not null check (char_length(path) between 1 and 200),
  referrer_host text check (char_length(referrer_host) <= 200),
  utm_source text check (char_length(utm_source) <= 80),
  country text check (country ~ '^[A-Z]{2}$'),
  region text check (char_length(region) <= 80),
  city text check (char_length(city) <= 120),
  device text not null default 'other' check (device in ('desktop', 'mobile', 'tablet', 'other')),
  lang text check (char_length(lang) <= 20),
  session text check (session ~ '^[a-z0-9]{8,40}$')
);
create index if not exists site_visits_at on public.site_visits (at desc);

alter table public.site_visits enable row level security;
drop policy if exists site_visits_insert on public.site_visits;
create policy site_visits_insert on public.site_visits for insert with check (at > now() - interval '5 minutes' and at < now() + interval '5 minutes');
drop policy if exists site_visits_editor_read on public.site_visits;
create policy site_visits_editor_read on public.site_visits for select using (public.is_site_editor());

revoke all on public.site_visits from anon, authenticated;
grant insert (path, referrer_host, utm_source, country, region, city, device, lang, session) on public.site_visits to anon, authenticated;
grant select on public.site_visits to authenticated;

-- Resumen para el panel: solo editoras; agrega en la base para no descargar filas.
create or replace function public.site_visit_stats(days int default 30)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare since timestamptz := now() - make_interval(days => greatest(1, least(days, 365)));
begin
  if not public.is_site_editor() then raise exception 'not allowed' using errcode = '42501'; end if;
  return jsonb_build_object(
    'since', since,
    'visits', (select count(*) from site_visits where at >= since),
    'sessions', (select count(distinct session) from site_visits where at >= since),
    'by_day', coalesce((select jsonb_agg(jsonb_build_object('day', d, 'visits', v, 'sessions', s) order by d) from (
        select date_trunc('day', at)::date d, count(*) v, count(distinct session) s from site_visits where at >= since group by 1) x), '[]'),
    'pages', coalesce((select jsonb_agg(jsonb_build_object('key', k, 'n', n) order by n desc) from (
        select path k, count(*) n from site_visits where at >= since group by 1 order by 2 desc limit 15) x), '[]'),
    'referrers', coalesce((select jsonb_agg(jsonb_build_object('key', k, 'n', n) order by n desc) from (
        select coalesce(nullif(referrer_host, ''), 'directo') k, count(*) n from site_visits where at >= since group by 1 order by 2 desc limit 15) x), '[]'),
    'countries', coalesce((select jsonb_agg(jsonb_build_object('key', k, 'n', n) order by n desc) from (
        select coalesce(country, '??') k, count(*) n from site_visits where at >= since group by 1 order by 2 desc limit 20) x), '[]'),
    'cities', coalesce((select jsonb_agg(jsonb_build_object('key', k, 'n', n) order by n desc) from (
        select concat_ws(', ', city, region, country) k, count(*) n from site_visits where at >= since and city is not null group by 1 order by 2 desc limit 15) x), '[]'),
    'devices', coalesce((select jsonb_agg(jsonb_build_object('key', k, 'n', n) order by n desc) from (
        select device k, count(*) n from site_visits where at >= since group by 1) x), '[]'),
    'langs', coalesce((select jsonb_agg(jsonb_build_object('key', k, 'n', n) order by n desc) from (
        select coalesce(split_part(lang, '-', 1), '??') k, count(*) n from site_visits where at >= since group by 1 order by 2 desc limit 10) x), '[]'),
    'sources', coalesce((select jsonb_agg(jsonb_build_object('key', k, 'n', n) order by n desc) from (
        select utm_source k, count(*) n from site_visits where at >= since and utm_source is not null group by 1 order by 2 desc limit 10) x), '[]')
  );
end $$;
revoke all on function public.site_visit_stats(int) from public, anon;
grant execute on function public.site_visit_stats(int) to authenticated;
