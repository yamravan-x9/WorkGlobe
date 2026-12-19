-- Index uncovered foreign-key columns to keep joins and referential checks efficient.
-- Safe to re-run; existing indexes are preserved.

create index if not exists idx_private_application_employer_notes_employer_id
  on private.application_employer_notes (employer_id);

create index if not exists idx_admin_audit_logs_admin_id
  on public.admin_audit_logs (admin_id);

create index if not exists idx_contact_messages_replied_by
  on public.contact_messages (replied_by);

create index if not exists idx_platform_settings_updated_by
  on public.platform_settings (updated_by);

create index if not exists idx_reports_reporter_id
  on public.reports (reporter_id);

create index if not exists idx_site_page_revisions_edited_by
  on public.site_page_revisions (edited_by);

create index if not exists idx_site_pages_updated_by
  on public.site_pages (updated_by);

-- The composite candidate/job unique index does not cover lookups by job_id alone.
create index if not exists idx_saved_jobs_job_id
  on public.saved_jobs (job_id);
