-- WORKGLOBE Safe Additive Migration: Verified Success Stories & Hired Placement Tracking
-- Additive & idempotent. Safe to run on live database without dropping or resetting any data.

-- ============================================================================
-- 1. ADD 'hired' TO applications.status CHECK CONSTRAINT (Preserves all rows)
-- ============================================================================
do $$
declare
  constraint_name text;
begin
  select c.conname into constraint_name
  from pg_constraint c
  join pg_class t on t.oid = c.conrelid
  join pg_namespace n on n.oid = t.relnamespace
  where n.nspname = 'public'
    and t.relname = 'applications'
    and c.contype = 'c'
    and pg_get_constraintdef(c.oid) ilike '%status%'
  limit 1;

  if constraint_name is not null then
    execute format('alter table public.applications drop constraint %I', constraint_name);
  end if;
end $$;

alter table public.applications
  add constraint applications_status_check
  check (status in ('submitted', 'reviewing', 'shortlisted', 'interview', 'offered', 'hired', 'rejected', 'withdrawn'));

create index if not exists idx_applications_status on public.applications(status);

-- ============================================================================
-- 2. VERIFIED JOB-SEEKER SUCCESS STORIES TABLE, TRIGGERS & RLS
-- ============================================================================
create table if not exists public.success_stories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  author_name text not null,
  country text not null,
  job_role text not null,
  company_name text not null default '',
  quote text not null check (char_length(trim(quote)) between 20 and 600),
  photo_url text,
  photo_permission boolean not null default false,
  publish_permission boolean not null default false,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  admin_notes text not null default '',
  approved_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_success_stories_status on public.success_stories(status, approved_at desc);
create index if not exists idx_success_stories_user on public.success_stories(user_id);

alter table public.success_stories enable row level security;

create or replace function public.enforce_initial_success_story_fields()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if session_user in ('postgres', 'supabase_admin') or public.is_admin() then
    if not new.photo_permission then
      new.photo_url := null;
    end if;
    return new;
  end if;

  if not new.publish_permission then
    raise exception 'Explicit consent to publish feedback is required.';
  end if;

  new.status := 'pending';
  new.admin_notes := '';
  new.approved_at := null;
  if not new.photo_permission then
    new.photo_url := null;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_enforce_initial_success_story_fields on public.success_stories;
create trigger trg_enforce_initial_success_story_fields
  before insert on public.success_stories
  for each row execute function public.enforce_initial_success_story_fields();

create or replace function public.protect_success_story_moderation_fields()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if session_user in ('postgres', 'supabase_admin') or public.is_admin() then
    if new.status = 'approved' and not new.publish_permission then
      raise exception 'Cannot approve a success story without explicit user publish permission.';
    end if;
    if not new.photo_permission then
      new.photo_url := null;
    end if;
    if new.status = 'approved' and old.status <> 'approved' then
      new.approved_at := now();
    elsif new.status <> 'approved' then
      new.approved_at := null;
    end if;
    new.updated_at := now();
    return new;
  end if;

  new.user_id := old.user_id;
  new.status := 'pending';
  new.admin_notes := old.admin_notes;
  new.approved_at := null;
  if not new.photo_permission then
    new.photo_url := null;
  end if;
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists trg_protect_success_story_moderation on public.success_stories;
create trigger trg_protect_success_story_moderation
  before update on public.success_stories
  for each row execute function public.protect_success_story_moderation_fields();

drop policy if exists "Public reads approved consented success stories" on public.success_stories;
create policy "Public reads approved consented success stories" on public.success_stories
  for select using (
    (status = 'approved' and publish_permission = true)
    or user_id = auth.uid()
    or public.is_admin()
  );

drop policy if exists "Authenticated users submit own success story" on public.success_stories;
create policy "Authenticated users submit own success story" on public.success_stories
  for insert with check (
    auth.uid() = user_id
    and publish_permission = true
    and status = 'pending'
    and exists (
      select 1 from public.profiles p
      where p.id = auth.uid()
        and p.status = 'active'
    )
  );

drop policy if exists "Users or admin update success stories" on public.success_stories;
create policy "Users or admin update success stories" on public.success_stories
  for update
  using (user_id = auth.uid() or public.is_admin())
  with check (user_id = auth.uid() or public.is_admin());

drop policy if exists "Users or admin delete success stories" on public.success_stories;
create policy "Users or admin delete success stories" on public.success_stories
  for delete using (user_id = auth.uid() or public.is_admin());

-- ============================================================================
-- 3. VERIFIED HIRED PLACEMENT AGGREGATE RPC (Counts ONLY status = 'hired')
-- ============================================================================
create or replace function public.get_verified_placement_stats()
returns jsonb
language sql
stable
security definer
set search_path = public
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

revoke all on function public.get_verified_placement_stats() from public;
grant execute on function public.get_verified_placement_stats() to anon, authenticated;
