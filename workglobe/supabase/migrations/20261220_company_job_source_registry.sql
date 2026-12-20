-- Company careers-source registry for reviewed, auditable job-feed onboarding.
create table if not exists public.company_job_sources (
  id uuid primary key default gen_random_uuid(),
  submitted_by uuid not null references public.profiles(id) on delete cascade,
  company_id uuid references public.companies(id) on delete set null,
  company_name text not null check (char_length(trim(company_name)) between 2 and 160),
  careers_url text not null check (careers_url ~ '^https://'),
  provider text not null default 'direct'
    check (provider in ('greenhouse','lever','ashby','smartrecruiters','recruitee','workable','direct','other')),
  board_key text,
  country text not null default '',
  status text not null default 'pending'
    check (status in ('pending','approved','rejected','paused')),
  review_notes text not null default '',
  last_checked_at timestamptz,
  last_sync_status text not null default 'not_started'
    check (last_sync_status in ('not_started','ok','error','needs_credentials','unsupported')),
  last_sync_error text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists company_job_sources_careers_url_unique
  on public.company_job_sources (lower(careers_url));
create index if not exists company_job_sources_status_created_idx
  on public.company_job_sources (status, created_at desc);
create index if not exists company_job_sources_submitted_by_idx
  on public.company_job_sources (submitted_by, created_at desc);

alter table public.company_job_sources enable row level security;

drop policy if exists "Employers submit company job sources" on public.company_job_sources;
create policy "Employers submit company job sources"
  on public.company_job_sources for insert to authenticated
  with check (
    submitted_by = (select auth.uid())
    and exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid())
        and p.status = 'active'
        and p.role in ('employer','admin')
    )
  );

drop policy if exists "Submitters and admins read company job sources" on public.company_job_sources;
create policy "Submitters and admins read company job sources"
  on public.company_job_sources for select to authenticated
  using (submitted_by = (select auth.uid()) or (select private.is_admin()));

drop policy if exists "Admins update company job sources" on public.company_job_sources;
create policy "Admins update company job sources"
  on public.company_job_sources for update to authenticated
  using ((select private.is_admin()))
  with check ((select private.is_admin()));

drop policy if exists "Admins delete company job sources" on public.company_job_sources;
create policy "Admins delete company job sources"
  on public.company_job_sources for delete to authenticated
  using ((select private.is_admin()));

grant select, insert, update, delete on public.company_job_sources to authenticated;
revoke all on public.company_job_sources from anon;
