create table if not exists public.external_imported_jobs (
 id uuid primary key default gen_random_uuid(),
 source_id uuid not null references public.company_job_sources(id) on delete cascade,
 provider_job_id text not null, provider text not null, title text not null, company_name text not null,
 location text not null default '', country text not null default '', category text not null default '',
 employment_type text not null default '', description text not null default '',
 job_url text not null check(job_url ~ '^https://'), apply_url text not null check(apply_url ~ '^https://'),
 salary text not null default '', published_at timestamptz, expires_at timestamptz,
 raw_data jsonb not null default '{}'::jsonb,
 status text not null default 'active' check(status in ('active','expired')),
 first_seen_at timestamptz not null default now(), last_seen_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 unique(source_id,provider_job_id)
);
create index if not exists external_imported_jobs_active_date_idx on public.external_imported_jobs(status,published_at desc nulls last);
create index if not exists external_imported_jobs_source_idx on public.external_imported_jobs(source_id,last_seen_at desc);
alter table public.external_imported_jobs enable row level security;
drop policy if exists "Public can read active imported jobs" on public.external_imported_jobs;
create policy "Public can read active imported jobs" on public.external_imported_jobs for select to anon,authenticated using(status='active' and (expires_at is null or expires_at>now()));
revoke all on public.external_imported_jobs from anon,authenticated;
grant select on public.external_imported_jobs to anon,authenticated;
alter table public.company_job_sources add column if not exists sync_claimed_at timestamptz;
