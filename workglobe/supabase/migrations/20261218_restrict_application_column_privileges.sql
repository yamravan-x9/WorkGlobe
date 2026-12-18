-- Restrict application table to authenticated users and exclude employer-only notes.
revoke all on table public.applications from anon, authenticated;

grant select (
  id, job_id, candidate_id, employer_id, cover_letter,
  resume_path, resume_filename, status, created_at, updated_at
) on public.applications to authenticated;

grant insert (
  job_id, candidate_id, employer_id, cover_letter,
  resume_path, resume_filename, status
) on public.applications to authenticated;

grant update (
  status, cover_letter, resume_path, resume_filename, updated_at
) on public.applications to authenticated;

-- Employer notes are read/written only via private RPCs.
revoke all on column public.applications.employer_notes from anon, authenticated;
