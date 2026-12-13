-- WORKGLOBE Safe Additive & Idempotent Production Migration
-- Target: Existing live Supabase PostgreSQL database where initial schema.sql is already applied.
-- Rules: Additive only. Does NOT drop tables, truncate rows, reset data, or weaken RLS/triggers.
-- Safe to execute multiple times in Supabase SQL Editor.

-- ============================================================================
-- 1. PERFORMANCE INDEXES (Missing from initial deployment)
-- ============================================================================
create index if not exists idx_jobs_company_id on public.jobs(company_id);
create index if not exists idx_jobs_employer_id on public.jobs(employer_id);
create index if not exists idx_jobs_slug on public.jobs(slug);
create index if not exists idx_companies_owner_id on public.companies(owner_id);
create index if not exists idx_companies_status on public.companies(status);
create index if not exists idx_saved_jobs_candidate on public.saved_jobs(candidate_id);
create index if not exists idx_applications_candidate on public.applications(candidate_id);
create index if not exists idx_applications_employer on public.applications(employer_id);
create index if not exists idx_applications_job on public.applications(job_id);
create index if not exists idx_job_alerts_candidate on public.job_alerts(candidate_id);
create index if not exists idx_reports_status on public.reports(status);

-- ============================================================================
-- 2. STORAGE BUCKET HARDENING (Enforce file size limits & MIME allowlists)
--    Preserves existing stored objects; updates bucket metadata only.
-- ============================================================================
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'resumes',
  'resumes',
  false,
  5242880,
  array['application/pdf', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document']
)
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'avatars',
  'avatars',
  true,
  2097152,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'company-logos',
  'company-logos',
  true,
  2097152,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;
