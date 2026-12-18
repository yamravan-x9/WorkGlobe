-- WorkGlobe: keep admin authorization helpers out of the exposed public schema.
-- Applied to project bzwgtiairvvhivuaqjnv; safe to rerun.

create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to anon, authenticated;

create or replace function private.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles
    where id = auth.uid()
      and role = 'admin'
      and status = 'active'
  );
$$;
revoke all on function private.is_admin() from public;
grant execute on function private.is_admin() to anon, authenticated;

do $$
declare p record;
declare q text;
declare c text;
declare stmt text;
begin
  for p in
    select schemaname, tablename, policyname, qual, with_check
    from pg_policies
    where schemaname in ('public','storage')
      and (coalesce(qual,'') ilike '%is_admin()%' or coalesce(with_check,'') ilike '%is_admin()%')
  loop
    q := p.qual;
    c := p.with_check;
    if q is not null then
      q := replace(q, 'public.is_admin()', 'private.is_admin()');
      q := regexp_replace(q, '(^|[^.[:alnum:]_])is_admin\(\)', '\1private.is_admin()', 'gi');
    end if;
    if c is not null then
      c := replace(c, 'public.is_admin()', 'private.is_admin()');
      c := regexp_replace(c, '(^|[^.[:alnum:]_])is_admin\(\)', '\1private.is_admin()', 'gi');
    end if;
    if q is not distinct from p.qual and c is not distinct from p.with_check then
      continue;
    end if;
    if q is not null and c is not null then
      stmt := format('alter policy %I on %I.%I using (%s) with check (%s)', p.policyname, p.schemaname, p.tablename, q, c);
    elsif q is not null then
      stmt := format('alter policy %I on %I.%I using (%s)', p.policyname, p.schemaname, p.tablename, q);
    else
      stmt := format('alter policy %I on %I.%I with check (%s)', p.policyname, p.schemaname, p.tablename, c);
    end if;
    execute stmt;
  end loop;
end $$;

-- Public helper remains for existing SECURITY DEFINER trigger functions only.
revoke all on function public.is_admin() from public, anon, authenticated;

-- Admin bootstrap is invoked only with the user's verified JWT and own-row RLS.
create or replace function public.ensure_primary_admin_role()
returns void
language plpgsql
security invoker
set search_path = public
as $$
begin
  if auth.uid() is not null and lower(coalesce(auth.jwt()->>'email', '')) = 'yamravanx9@gmail.com' then
    perform set_config('app.promoting_primary_admin', 'true', true);
    update public.profiles
    set role = 'admin', status = 'active', updated_at = now()
    where id = auth.uid() and (role <> 'admin' or status <> 'active');
  end if;
end;
$$;
revoke all on function public.ensure_primary_admin_role() from public, anon;
grant execute on function public.ensure_primary_admin_role() to authenticated;

-- Aggregate public placement statistics expose no candidate identities or application fields.
create or replace function private.get_verified_placement_stats()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  with hired as (
    select j.country
    from public.applications a
    join public.jobs j on j.id = a.job_id
    where a.status = 'hired'
  ),
  by_country as (
    select country, count(*)::int as placements
    from hired
    group by country
    order by placements desc, country asc
    limit 20
  )
  select jsonb_build_object(
    'total_verified_placements', (select count(*)::int from hired),
    'countries_count', (select count(distinct country)::int from hired),
    'country_breakdown', coalesce(
      (select jsonb_agg(jsonb_build_object('country', country, 'placements', placements)) from by_country),
      '[]'::jsonb
    )
  );
$$;
revoke all on function private.get_verified_placement_stats() from public;
grant execute on function private.get_verified_placement_stats() to anon, authenticated;

create or replace function public.get_verified_placement_stats()
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  select private.get_verified_placement_stats();
$$;
revoke all on function public.get_verified_placement_stats() from public;
grant execute on function public.get_verified_placement_stats() to anon, authenticated;
