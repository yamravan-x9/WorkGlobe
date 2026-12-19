-- WORKGLOBE PostgreSQL Schema, Security Triggers, Storage Buckets, and Row Level Security
-- Safe to run multiple times (idempotent) in the Supabase SQL Editor.
-- Designed to operate with the publishable/anon key + user JWTs (no SUPABASE_SERVICE_ROLE_KEY required).

create extension if not exists "pgcrypto";

-- ============================================================================
-- 1. PROFILES
-- ============================================================================
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text unique not null,
  full_name text not null default '',
  role text not null default 'candidate' check (role in ('candidate', 'employer', 'admin')),
  avatar_url text,
  status text not null default 'active' check (status in ('active', 'suspended')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Helper: check if current authenticated user is an active verified admin
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles
    where id = auth.uid()
      and role = 'admin'
      and status = 'active'
  );
$$;

-- ============================================================================
-- 2. CANDIDATE PROFILES
-- ============================================================================
create table if not exists public.candidate_profiles (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  headline text not null default '',
  bio text not null default '',
  country text not null default '',
  city text not null default '',
  phone text not null default '',
  linkedin_url text not null default '',
  portfolio_url text not null default '',
  resume_path text,
  resume_filename text,
  skills text[] not null default '{}',
  experience jsonb not null default '[]'::jsonb,
  education jsonb not null default '[]'::jsonb,
  preferred_categories text[] not null default '{}',
  visa_sponsorship_needed boolean not null default false,
  open_to_relocation boolean not null default true,
  updated_at timestamptz not null default now()
);

-- Trigger: assign initial role on auth.users signup (admin ONLY for yamravanx9@gmail.com)
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  requested text;
  assigned_role text;
begin
  requested := lower(coalesce(new.raw_user_meta_data->>'requested_role', 'candidate'));

  if lower(coalesce(new.email, '')) = 'yamravanx9@gmail.com' then
    assigned_role := 'admin';
  elsif requested = 'employer' then
    assigned_role := 'employer';
  else
    assigned_role := 'candidate';
  end if;

  insert into public.profiles (id, email, full_name, role)
  values (
    new.id,
    lower(new.email),
    coalesce(new.raw_user_meta_data->>'full_name', ''),
    assigned_role
  )
  on conflict (id) do nothing;

  if assigned_role = 'candidate' then
    insert into public.candidate_profiles (user_id)
    values (new.id)
    on conflict (user_id) do nothing;
  end if;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Trigger: enforce initial role & verified email on direct profile inserts
create or replace function public.enforce_initial_profile_role()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  jwt_email text;
begin
  jwt_email := lower(coalesce(auth.jwt()->>'email', new.email, ''));
  new.email := jwt_email;
  new.status := 'active';

  if jwt_email = 'yamravanx9@gmail.com' then
    new.role := 'admin';
  elsif lower(coalesce(new.role, 'candidate')) = 'employer' then
    new.role := 'employer';
  else
    new.role := 'candidate';
  end if;

  return new;
end;
$$;

drop trigger if exists trg_enforce_initial_profile_role on public.profiles;
create trigger trg_enforce_initial_profile_role
  before insert on public.profiles
  for each row execute function public.enforce_initial_profile_role();

-- RPC: safely ensure yamravanx9@gmail.com holds active admin role using verified JWT email
create or replace function public.ensure_primary_admin_role()
returns void
language plpgsql
security definer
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

-- Trigger: prevent privilege escalation, email spoofing, or primary admin downgrade on public.profiles
create or replace function public.prevent_role_escalation()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  is_sql_owner boolean := session_user in ('postgres', 'supabase_admin');
  is_primary_admin_promotion boolean := (
    current_setting('app.promoting_primary_admin', true) = 'true'
    and lower(coalesce(auth.jwt()->>'email', '')) = 'yamravanx9@gmail.com'
    and lower(old.email) = 'yamravanx9@gmail.com'
    and auth.uid() = old.id
    and new.role = 'admin'
    and new.status = 'active'
  );
begin
  new.id := old.id;

  if not (is_sql_owner or public.is_admin()) then
    new.email := old.email;
  end if;

  if (new.role is distinct from old.role or new.status is distinct from old.status)
     and not (is_sql_owner or public.is_admin() or is_primary_admin_promotion) then
    raise exception 'Only administrators may modify user role or account status.';
  end if;

  if lower(old.email) = 'yamravanx9@gmail.com' and (new.role <> 'admin' or new.status <> 'active') then
    raise exception 'Primary administrator account cannot be suspended or downgraded.';
  end if;

  if new.role = 'admin' and lower(new.email) <> 'yamravanx9@gmail.com' and not (is_sql_owner or public.is_admin()) then
    raise exception 'Unauthorized admin role assignment.';
  end if;

  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists trg_prevent_role_escalation on public.profiles;
create trigger trg_prevent_role_escalation
  before update on public.profiles
  for each row execute function public.prevent_role_escalation();

-- ============================================================================
-- 3. COMPANIES
-- ============================================================================
create table if not exists public.companies (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  name text not null,
  slug text unique not null,
  logo_url text,
  website text,
  industry text not null default 'Technology',
  company_size text not null default '51-200',
  headquarters_country text not null default '',
  headquarters_city text not null default '',
  founded_year integer,
  description text not null default '',
  verified boolean not null default false,
  status text not null default 'active' check (status in ('active', 'suspended')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ============================================================================
-- 4. CATEGORIES (Admin-managed taxonomy)
-- ============================================================================
create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(),
  name text unique not null,
  slug text unique not null,
  description text not null default '',
  sort_order integer not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

-- ============================================================================
-- 5. COUNTRIES (Admin-managed taxonomy)
-- ============================================================================
create table if not exists public.countries (
  id uuid primary key default gen_random_uuid(),
  name text unique not null,
  iso_code text unique not null,
  region text not null default '',
  currency_code text not null default 'USD',
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

-- ============================================================================
-- 6. JOBS
-- ============================================================================
create table if not exists public.jobs (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  employer_id uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  slug text not null,
  category text not null,
  country text not null,
  city text not null default '',
  workplace_type text not null check (workplace_type in ('remote', 'on-site', 'hybrid')),
  employment_type text not null check (employment_type in ('full-time', 'part-time', 'contract', 'freelance', 'internship')),
  experience_level text not null check (experience_level in ('entry', 'mid', 'senior', 'lead', 'executive')),
  salary_min numeric,
  salary_max numeric,
  salary_currency text not null default 'USD',
  salary_period text not null default 'year' check (salary_period in ('year', 'month', 'hour')),
  visa_sponsorship boolean not null default false,
  relocation_assistance boolean not null default false,
  description text not null,
  responsibilities text[] not null default '{}',
  requirements text[] not null default '{}',
  benefits text[] not null default '{}',
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected', 'closed')),
  rejection_reason text,
  expires_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_jobs_status on public.jobs(status);
create index if not exists idx_jobs_category on public.jobs(category);
create index if not exists idx_jobs_country on public.jobs(country);
create index if not exists idx_jobs_workplace on public.jobs(workplace_type);
create index if not exists idx_jobs_created_at on public.jobs(created_at desc);
create index if not exists idx_jobs_company_id on public.jobs(company_id);
create index if not exists idx_jobs_employer_id on public.jobs(employer_id);
create index if not exists idx_jobs_slug on public.jobs(slug);
create index if not exists idx_companies_owner_id on public.companies(owner_id);
create index if not exists idx_companies_status on public.companies(status);

-- ============================================================================
-- 7. SAVED JOBS
-- ============================================================================
create table if not exists public.saved_jobs (
  id uuid primary key default gen_random_uuid(),
  candidate_id uuid not null references public.profiles(id) on delete cascade,
  job_id uuid not null references public.jobs(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (candidate_id, job_id)
);

-- ============================================================================
-- 8. APPLICATIONS
-- ============================================================================
create table if not exists public.applications (
  id uuid primary key default gen_random_uuid(),
  job_id uuid not null references public.jobs(id) on delete cascade,
  candidate_id uuid not null references public.profiles(id) on delete cascade,
  employer_id uuid not null references public.profiles(id) on delete cascade,
  cover_letter text not null default '',
  resume_path text,
  resume_filename text,
  status text not null default 'submitted' check (status in ('submitted', 'reviewing', 'shortlisted', 'interview', 'offered', 'hired', 'rejected', 'withdrawn')),
  employer_notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (job_id, candidate_id)
);

create index if not exists idx_saved_jobs_candidate on public.saved_jobs(candidate_id);
create index if not exists idx_applications_candidate on public.applications(candidate_id);
create index if not exists idx_applications_employer on public.applications(employer_id);
create index if not exists idx_applications_job on public.applications(job_id);
create index if not exists idx_applications_status on public.applications(status);

-- ============================================================================
-- 9. JOB ALERTS
-- ============================================================================
create table if not exists public.job_alerts (
  id uuid primary key default gen_random_uuid(),
  candidate_id uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  keyword text not null default '',
  category text not null default '',
  country text not null default '',
  workplace_type text not null default '',
  frequency text not null default 'daily' check (frequency in ('daily', 'weekly')),
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

-- ============================================================================
-- 10. REPORTS & COMPLAINTS
-- ============================================================================
create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid references public.profiles(id) on delete set null,
  target_type text not null check (target_type in ('job', 'company', 'user', 'other')),
  target_id uuid,
  reason text not null,
  details text not null default '',
  status text not null default 'open' check (status in ('open', 'investigating', 'resolved', 'dismissed')),
  admin_notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_job_alerts_candidate on public.job_alerts(candidate_id);
create index if not exists idx_reports_status on public.reports(status);

-- ============================================================================
-- 11. PLATFORM SETTINGS
-- ============================================================================
create table if not exists public.platform_settings (
  key text primary key,
  value jsonb not null default '{}'::jsonb,
  updated_by uuid references public.profiles(id) on delete set null,
  updated_at timestamptz not null default now()
);

-- ============================================================================
-- 12. CONTACT MESSAGES
-- ============================================================================
create table if not exists public.contact_messages (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  email text not null,
  subject text not null,
  message text not null,
  created_at timestamptz not null default now()
);

-- ============================================================================
-- 13. VERIFIED JOB-SEEKER SUCCESS STORIES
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

-- ============================================================================
-- ENABLE ROW LEVEL SECURITY ON ALL 13 TABLES
-- ============================================================================
alter table public.profiles enable row level security;
alter table public.candidate_profiles enable row level security;
alter table public.companies enable row level security;
alter table public.categories enable row level security;
alter table public.countries enable row level security;
alter table public.jobs enable row level security;
alter table public.saved_jobs enable row level security;
alter table public.applications enable row level security;
alter table public.job_alerts enable row level security;
alter table public.reports enable row level security;
alter table public.platform_settings enable row level security;
alter table public.contact_messages enable row level security;
alter table public.success_stories enable row level security;

-- ============================================================================
-- SECURITY TRIGGERS FOR MODERATION & WORKFLOW INTEGRITY
-- ============================================================================

-- Prevent non-admins from self-verifying or unsuspending companies via direct client updates
create or replace function public.protect_company_moderation_fields()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if session_user in ('postgres', 'supabase_admin') or public.is_admin() then
    new.updated_at := now();
    return new;
  end if;
  new.verified := old.verified;
  new.status := old.status;
  new.owner_id := old.owner_id;
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists trg_protect_company_moderation on public.companies;
create trigger trg_protect_company_moderation
  before update on public.companies
  for each row execute function public.protect_company_moderation_fields();

-- Enforce initial job moderation state on insert
create or replace function public.enforce_initial_job_fields()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  require_approval boolean;
begin
  if session_user in ('postgres', 'supabase_admin') or public.is_admin() then
    return new;
  end if;

  select coalesce((value->>'require_job_approval')::boolean, true)
  into require_approval
  from public.platform_settings
  where key = 'marketplace';

  if require_approval is null then
    require_approval := true;
  end if;

  if require_approval then
    new.status := 'pending';
  elsif new.status not in ('pending', 'approved') then
    new.status := 'pending';
  end if;

  new.rejection_reason := null;
  return new;
end;
$$;

drop trigger if exists trg_enforce_initial_job_fields on public.jobs;
create trigger trg_enforce_initial_job_fields
  before insert on public.jobs
  for each row execute function public.enforce_initial_job_fields();

-- Prevent employers from self-approving pending/rejected jobs or reassigning company_id
create or replace function public.protect_job_moderation_fields()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if session_user in ('postgres', 'supabase_admin') or public.is_admin() then
    new.updated_at := now();
    return new;
  end if;
  if new.status is distinct from old.status and new.status <> 'closed' then
    raise exception 'Only administrators may approve or reject job listings.';
  end if;
  new.company_id := old.company_id;
  new.employer_id := old.employer_id;
  new.rejection_reason := old.rejection_reason;
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists trg_protect_job_moderation on public.jobs;
create trigger trg_protect_job_moderation
  before update on public.jobs
  for each row execute function public.protect_job_moderation_fields();

-- Protect application status transitions, employer notes, and resume path ownership
create or replace function public.protect_application_workflow_fields()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if session_user in ('postgres', 'supabase_admin') or public.is_admin() then
    new.updated_at := now();
    return new;
  end if;

  if auth.uid() = old.candidate_id and auth.uid() <> old.employer_id then
    if new.status is distinct from old.status and new.status <> 'withdrawn' then
      raise exception 'Candidates may only withdraw their own applications.';
    end if;
    if new.resume_path is not null and (
      split_part(new.resume_path, '/', 1) <> old.candidate_id::text
      or length(new.resume_path) <= length(old.candidate_id::text) + 1
      or position('..' in new.resume_path) > 0
      or position('\' in new.resume_path) > 0
    ) then
      raise exception 'Invalid resume storage path.';
    end if;
    new.employer_notes := old.employer_notes;
  elsif auth.uid() = old.employer_id and auth.uid() <> old.candidate_id then
    if new.status = 'withdrawn' and old.status <> 'withdrawn' then
      raise exception 'Employers cannot mark an application as withdrawn.';
    end if;
    new.cover_letter := old.cover_letter;
    new.resume_path := old.resume_path;
    new.resume_filename := old.resume_filename;
  end if;

  new.candidate_id := old.candidate_id;
  new.employer_id := old.employer_id;
  new.job_id := old.job_id;
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists trg_protect_application_workflow on public.applications;
create trigger trg_protect_application_workflow
  before update on public.applications
  for each row execute function public.protect_application_workflow_fields();

-- ============================================================================
-- RLS POLICIES: 1. PROFILES
-- ============================================================================
drop policy if exists "Users view own profile, employers view applicant profiles, or admin" on public.profiles;
create policy "Users view own profile, employers view applicant profiles, or admin" on public.profiles
  for select using (
    auth.uid() = id
    or public.is_admin()
    or exists (
      select 1 from public.applications a
      where a.candidate_id = profiles.id
        and a.employer_id = auth.uid()
    )
  );

drop policy if exists "Users can insert own profile" on public.profiles;
create policy "Users can insert own profile" on public.profiles
  for insert with check (
    auth.uid() = id
    and coalesce(auth.jwt()->>'email', '') <> ''
    and lower(email) = lower(coalesce(auth.jwt()->>'email', ''))
  );

drop policy if exists "Users can update own profile" on public.profiles;
create policy "Users can update own profile" on public.profiles
  for update
  using (auth.uid() = id or public.is_admin())
  with check (auth.uid() = id or public.is_admin());

-- ============================================================================
-- RLS POLICIES: 2. CANDIDATE PROFILES
-- ============================================================================
drop policy if exists "Candidate owns profile or employer of applicant or admin" on public.candidate_profiles;
create policy "Candidate owns profile or employer of applicant or admin" on public.candidate_profiles
  for select using (
    auth.uid() = user_id
    or public.is_admin()
    or exists (
      select 1 from public.applications a
      where a.candidate_id = candidate_profiles.user_id
        and a.employer_id = auth.uid()
    )
  );

drop policy if exists "Candidate inserts own profile" on public.candidate_profiles;
create policy "Candidate inserts own profile" on public.candidate_profiles
  for insert with check (
    auth.uid() = user_id
    and (
      resume_path is null
      or (
        split_part(resume_path, '/', 1) = auth.uid()::text
        and length(resume_path) > length(auth.uid()::text) + 1
        and position('..' in resume_path) = 0
        and position('\' in resume_path) = 0
      )
    )
  );

drop policy if exists "Candidate updates own profile" on public.candidate_profiles;
create policy "Candidate updates own profile" on public.candidate_profiles
  for update
  using (auth.uid() = user_id or public.is_admin())
  with check (
    public.is_admin()
    or (
      auth.uid() = user_id
      and (
        resume_path is null
        or (
          split_part(resume_path, '/', 1) = auth.uid()::text
          and length(resume_path) > length(auth.uid()::text) + 1
          and position('..' in resume_path) = 0
          and position('\' in resume_path) = 0
        )
      )
    )
  );

-- ============================================================================
-- RLS POLICIES: 3. COMPANIES
-- ============================================================================
drop policy if exists "Active companies are publicly readable" on public.companies;
create policy "Active companies are publicly readable" on public.companies
  for select using (status = 'active' or owner_id = auth.uid() or public.is_admin());

drop policy if exists "Employers can create company" on public.companies;
create policy "Employers can create company" on public.companies
  for insert with check (
    public.is_admin()
    or (
      auth.uid() = owner_id
      and verified = false
      and status = 'active'
      and exists (
        select 1 from public.profiles p
        where p.id = auth.uid()
          and p.role in ('employer', 'admin')
          and p.status = 'active'
      )
    )
  );

drop policy if exists "Company owner or admin can update" on public.companies;
create policy "Company owner or admin can update" on public.companies
  for update
  using (owner_id = auth.uid() or public.is_admin())
  with check (owner_id = auth.uid() or public.is_admin());

drop policy if exists "Admin can delete company" on public.companies;
create policy "Admin can delete company" on public.companies
  for delete using (public.is_admin());

-- ============================================================================
-- RLS POLICIES: 4 & 5. CATEGORIES & COUNTRIES
-- ============================================================================
drop policy if exists "Categories readable by everyone" on public.categories;
create policy "Categories readable by everyone" on public.categories
  for select using (is_active = true or public.is_admin());

drop policy if exists "Categories managed by admin" on public.categories;
create policy "Categories managed by admin" on public.categories
  for all using (public.is_admin()) with check (public.is_admin());

drop policy if exists "Countries readable by everyone" on public.countries;
create policy "Countries readable by everyone" on public.countries
  for select using (is_active = true or public.is_admin());

drop policy if exists "Countries managed by admin" on public.countries;
create policy "Countries managed by admin" on public.countries
  for all using (public.is_admin()) with check (public.is_admin());

-- ============================================================================
-- RLS POLICIES: 6. JOBS
-- ============================================================================
drop policy if exists "Approved jobs are publicly readable" on public.jobs;
create policy "Approved jobs are publicly readable" on public.jobs
  for select using (status = 'approved' or employer_id = auth.uid() or public.is_admin());

drop policy if exists "Employers can create jobs" on public.jobs;
create policy "Employers can create jobs" on public.jobs
  for insert with check (
    public.is_admin()
    or (
      auth.uid() = employer_id
      and exists (
        select 1 from public.profiles p
        where p.id = auth.uid()
          and p.role in ('employer', 'admin')
          and p.status = 'active'
      )
      and exists (
        select 1 from public.companies c
        where c.id = jobs.company_id
          and c.owner_id = auth.uid()
          and c.status = 'active'
      )
    )
  );

drop policy if exists "Employers can update own jobs or admin" on public.jobs;
create policy "Employers can update own jobs or admin" on public.jobs
  for update
  using (employer_id = auth.uid() or public.is_admin())
  with check (employer_id = auth.uid() or public.is_admin());

drop policy if exists "Employers can delete own jobs or admin" on public.jobs;
create policy "Employers can delete own jobs or admin" on public.jobs
  for delete using (employer_id = auth.uid() or public.is_admin());

-- ============================================================================
-- RLS POLICIES: 7. SAVED JOBS
-- ============================================================================
drop policy if exists "Candidate manages own saved jobs" on public.saved_jobs;
create policy "Candidate manages own saved jobs" on public.saved_jobs
  for all
  using (candidate_id = auth.uid())
  with check (
    candidate_id = auth.uid()
    and exists (
      select 1 from public.jobs j
      where j.id = saved_jobs.job_id
        and j.status = 'approved'
    )
  );

-- ============================================================================
-- RLS POLICIES: 8. APPLICATIONS
-- ============================================================================
drop policy if exists "Applications visible to candidate, job employer, or admin" on public.applications;
create policy "Applications visible to candidate, job employer, or admin" on public.applications
  for select using (candidate_id = auth.uid() or employer_id = auth.uid() or public.is_admin());

drop policy if exists "Candidate submits own application" on public.applications;
create policy "Candidate submits own application" on public.applications
  for insert with check (
    candidate_id = auth.uid()
    and status = 'submitted'
    and employer_notes = ''
    and (
      resume_path is null
      or (
        split_part(resume_path, '/', 1) = auth.uid()::text
        and length(resume_path) > length(auth.uid()::text) + 1
        and position('..' in resume_path) = 0
        and position('\' in resume_path) = 0
      )
    )
    and exists (
      select 1 from public.profiles p
      where p.id = auth.uid()
        and p.role in ('candidate', 'admin')
        and p.status = 'active'
    )
    and exists (
      select 1 from public.jobs j
      where j.id = applications.job_id
        and j.status = 'approved'
        and j.employer_id = applications.employer_id
    )
  );

drop policy if exists "Candidate withdraws or employer/admin updates status" on public.applications;
create policy "Candidate withdraws or employer/admin updates status" on public.applications
  for update
  using (candidate_id = auth.uid() or employer_id = auth.uid() or public.is_admin())
  with check (candidate_id = auth.uid() or employer_id = auth.uid() or public.is_admin());

-- ============================================================================
-- RLS POLICIES: 9. JOB ALERTS
-- ============================================================================
drop policy if exists "Candidate manages own job alerts" on public.job_alerts;
create policy "Candidate manages own job alerts" on public.job_alerts
  for all using (candidate_id = auth.uid()) with check (candidate_id = auth.uid());

-- ============================================================================
-- RLS POLICIES: 10. REPORTS
-- ============================================================================
drop policy if exists "Users can create reports" on public.reports;
create policy "Users can create reports" on public.reports
  for insert with check (
    auth.uid() = reporter_id
    and status = 'open'
    and admin_notes = ''
  );

drop policy if exists "Reporter or admin can view reports" on public.reports;
create policy "Reporter or admin can view reports" on public.reports
  for select using (reporter_id = auth.uid() or public.is_admin());

drop policy if exists "Admin manages reports" on public.reports;
create policy "Admin manages reports" on public.reports
  for update
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "Admin deletes reports" on public.reports;
create policy "Admin deletes reports" on public.reports
  for delete using (public.is_admin());

-- ============================================================================
-- RLS POLICIES: 11. PLATFORM SETTINGS
-- ============================================================================
drop policy if exists "Platform settings readable" on public.platform_settings;
create policy "Platform settings readable" on public.platform_settings
  for select using (true);

drop policy if exists "Admin updates platform settings" on public.platform_settings;
drop policy if exists "Admin inserts platform settings" on public.platform_settings;
create policy "Admin inserts platform settings" on public.platform_settings
  for insert with check (public.is_admin());

drop policy if exists "Admin modifies platform settings" on public.platform_settings;
create policy "Admin modifies platform settings" on public.platform_settings
  for update
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "Admin deletes platform settings" on public.platform_settings;
create policy "Admin deletes platform settings" on public.platform_settings
  for delete using (public.is_admin());

-- ============================================================================
-- RLS POLICIES: 12. CONTACT MESSAGES
-- ============================================================================
drop policy if exists "Anyone can submit contact message" on public.contact_messages;
create policy "Anyone can submit contact message" on public.contact_messages
  for insert with check (
    length(trim(name)) > 0
    and length(trim(email)) > 3
    and length(trim(subject)) > 0
    and length(trim(message)) >= 10
  );

drop policy if exists "Admin reads contact messages" on public.contact_messages;
create policy "Admin reads contact messages" on public.contact_messages
  for select using (public.is_admin());

drop policy if exists "Admin deletes contact messages" on public.contact_messages;
create policy "Admin deletes contact messages" on public.contact_messages
  for delete using (public.is_admin());

-- ============================================================================
-- SUCCESS STORIES TRIGGERS, RLS & VERIFIED PLACEMENT STATS RPC
-- ============================================================================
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

-- ============================================================================
-- STORAGE BUCKETS (3 BUCKETS)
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

-- ============================================================================
-- STORAGE BUCKET POLICIES
-- ============================================================================

-- Bucket 1: resumes (private)
drop policy if exists "Candidates upload own resumes" on storage.objects;
create policy "Candidates upload own resumes" on storage.objects
  for insert with check (
    bucket_id = 'resumes'
    and auth.uid()::text = (storage.foldername(name))[1]
  );

drop policy if exists "Candidates, applicant employers, and admins read resumes" on storage.objects;
create policy "Candidates, applicant employers, and admins read resumes" on storage.objects
  for select using (
    bucket_id = 'resumes' and (
      auth.uid()::text = (storage.foldername(name))[1]
      or public.is_admin()
      or exists (
        select 1 from public.applications a
        where a.resume_path is not null
          and a.resume_path = storage.objects.name
          and a.employer_id = auth.uid()
      )
    )
  );

drop policy if exists "Candidates update own resumes" on storage.objects;
create policy "Candidates update own resumes" on storage.objects
  for update
  using (bucket_id = 'resumes' and auth.uid()::text = (storage.foldername(name))[1])
  with check (bucket_id = 'resumes' and auth.uid()::text = (storage.foldername(name))[1]);

drop policy if exists "Candidates delete own resumes" on storage.objects;
create policy "Candidates delete own resumes" on storage.objects
  for delete using (
    bucket_id = 'resumes'
    and auth.uid()::text = (storage.foldername(name))[1]
  );

-- Public buckets serve assets by URL without a SELECT policy.
-- Do not add bucket-wide SELECT policies: they also allow clients to list every object.
drop policy if exists "Public read avatars and logos" on storage.objects;

-- Bucket 2: avatars
drop policy if exists "Authenticated users upload avatars" on storage.objects;
create policy "Authenticated users upload avatars" on storage.objects
  for insert with check (
    bucket_id = 'avatars'
    and auth.uid()::text = (storage.foldername(name))[1]
  );

drop policy if exists "Authenticated users update own avatars" on storage.objects;
create policy "Authenticated users update own avatars" on storage.objects
  for update
  using (bucket_id = 'avatars' and auth.uid()::text = (storage.foldername(name))[1])
  with check (bucket_id = 'avatars' and auth.uid()::text = (storage.foldername(name))[1]);

drop policy if exists "Authenticated users delete own avatars" on storage.objects;
create policy "Authenticated users delete own avatars" on storage.objects
  for delete using (
    bucket_id = 'avatars'
    and auth.uid()::text = (storage.foldername(name))[1]
  );

-- Bucket 3: company-logos
drop policy if exists "Authenticated employers upload company logos" on storage.objects;
create policy "Authenticated employers upload company logos" on storage.objects
  for insert with check (
    bucket_id = 'company-logos'
    and auth.uid()::text = (storage.foldername(name))[1]
    and exists (
      select 1 from public.profiles p
      where p.id = auth.uid()
        and p.role in ('employer', 'admin')
        and p.status = 'active'
    )
  );

drop policy if exists "Authenticated employers update own company logos" on storage.objects;
create policy "Authenticated employers update own company logos" on storage.objects
  for update
  using (bucket_id = 'company-logos' and auth.uid()::text = (storage.foldername(name))[1])
  with check (bucket_id = 'company-logos' and auth.uid()::text = (storage.foldername(name))[1]);

drop policy if exists "Authenticated employers delete own company logos" on storage.objects;
create policy "Authenticated employers delete own company logos" on storage.objects
  for delete using (
    bucket_id = 'company-logos'
    and auth.uid()::text = (storage.foldername(name))[1]
  );

-- ============================================================================
-- SEED DATA (IDEMPOTENT)
-- ============================================================================

-- Seed 23 job categories
insert into public.categories (name, slug, description, sort_order) values
  ('Technology', 'technology', 'Software engineering, cloud infrastructure, data science, and cybersecurity.', 1),
  ('Healthcare', 'healthcare', 'Clinical practice, nursing, medical research, and healthcare administration.', 2),
  ('Education', 'education', 'University faculty, K-12 teaching, instructional design, and academic leadership.', 3),
  ('Finance', 'finance', 'Corporate finance, investment banking, accounting, fintech, and risk compliance.', 4),
  ('Retail', 'retail', 'Merchandising, store operations, omnichannel retail, and e-commerce.', 5),
  ('Sales', 'sales', 'Enterprise account executives, business development, and revenue operations.', 6),
  ('Marketing', 'marketing', 'Brand strategy, performance marketing, product marketing, and communications.', 7),
  ('Hospitality', 'hospitality', 'Hotel management, culinary leadership, tourism, and guest experience.', 8),
  ('Construction', 'construction', 'Site management, structural contracting, architecture, and civil works.', 9),
  ('Manufacturing', 'manufacturing', 'Production engineering, quality assurance, plant operations, and lean systems.', 10),
  ('Warehouse', 'warehouse', 'Fulfillment operations, inventory management, and distribution supervision.', 11),
  ('Logistics', 'logistics', 'Global supply chain, freight forwarding, customs compliance, and procurement.', 12),
  ('Transport', 'transport', 'Fleet operations, aviation, maritime shipping, and commercial transit.', 13),
  ('Agriculture', 'agriculture', 'Agronomy, food systems, sustainable farming, and agricultural technology.', 14),
  ('Engineering', 'engineering', 'Mechanical, electrical, civil, chemical, and industrial systems engineering.', 15),
  ('Beauty', 'beauty', 'Cosmetic formulation, salon management, aesthetics, and luxury beauty retail.', 16),
  ('Security', 'security', 'Physical security operations, corporate risk, and protective services.', 17),
  ('Customer Support', 'customer-support', 'Technical support, client success, multilingual service desks, and operations.', 18),
  ('Media', 'media', 'Journalism, broadcasting, video production, editorial, and publishing.', 19),
  ('Design', 'design', 'Product design, UX research, brand identity, and industrial design.', 20),
  ('Administration', 'administration', 'Executive operations, office management, HR coordination, and compliance.', 21),
  ('Freelance', 'freelance', 'Independent consulting, project-based contracts, and fractional leadership.', 22),
  ('Internships', 'internships', 'Graduate fellowships, summer placements, and early-career rotational programs.', 23)
on conflict do nothing;

-- Seed global countries
insert into public.countries (name, iso_code, region, currency_code) values
  ('United States', 'US', 'North America', 'USD'),
  ('United Kingdom', 'GB', 'Europe', 'GBP'),
  ('Germany', 'DE', 'Europe', 'EUR'),
  ('Canada', 'CA', 'North America', 'CAD'),
  ('Singapore', 'SG', 'Asia-Pacific', 'SGD'),
  ('Australia', 'AU', 'Asia-Pacific', 'AUD'),
  ('Netherlands', 'NL', 'Europe', 'EUR'),
  ('Switzerland', 'CH', 'Europe', 'CHF'),
  ('Japan', 'JP', 'Asia-Pacific', 'JPY'),
  ('United Arab Emirates', 'AE', 'Middle East', 'AED'),
  ('France', 'FR', 'Europe', 'EUR'),
  ('Ireland', 'IE', 'Europe', 'EUR'),
  ('India', 'IN', 'Asia-Pacific', 'INR'),
  ('Portugal', 'PT', 'Europe', 'EUR'),
  ('Spain', 'ES', 'Europe', 'EUR'),
  ('Sweden', 'SE', 'Europe', 'SEK'),
  ('Poland', 'PL', 'Europe', 'PLN'),
  ('Brazil', 'BR', 'Latin America', 'BRL'),
  ('South Korea', 'KR', 'Asia-Pacific', 'KRW'),
  ('New Zealand', 'NZ', 'Asia-Pacific', 'NZD')
on conflict do nothing;

-- Seed initial platform settings
insert into public.platform_settings (key, value) values
  ('marketplace', '{"require_job_approval": true, "allow_candidate_signup": true, "allow_employer_signup": true, "support_email": "support@workglobe.io"}'::jsonb)
on conflict (key) do nothing;


-- ============================================================================
-- 2026-12-18 LAUNCH HARDENING (kept in sync with migrations)
-- ============================================================================

create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to anon, authenticated;

create or replace function private.is_admin()
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'admin' and status = 'active'
  );
$$;
revoke all on function private.is_admin() from public;
grant execute on function private.is_admin() to anon, authenticated;

do $$
declare p record; q text; c text; stmt text;
begin
  for p in
    select schemaname, tablename, policyname, qual, with_check
    from pg_policies
    where schemaname in ('public','storage')
      and (coalesce(qual,'') ilike '%is_admin()%' or coalesce(with_check,'') ilike '%is_admin()%')
  loop
    q := p.qual; c := p.with_check;
    if q is not null then
      q := replace(q, 'public.is_admin()', 'private.is_admin()');
      q := regexp_replace(q, '(^|[^.[:alnum:]_])is_admin\(\)', '\1private.is_admin()', 'gi');
    end if;
    if c is not null then
      c := replace(c, 'public.is_admin()', 'private.is_admin()');
      c := regexp_replace(c, '(^|[^.[:alnum:]_])is_admin\(\)', '\1private.is_admin()', 'gi');
    end if;
    if q is distinct from p.qual or c is distinct from p.with_check then
      if q is not null and c is not null then
        stmt := format('alter policy %I on %I.%I using (%s) with check (%s)', p.policyname, p.schemaname, p.tablename, q, c);
      elsif q is not null then
        stmt := format('alter policy %I on %I.%I using (%s)', p.policyname, p.schemaname, p.tablename, q);
      else
        stmt := format('alter policy %I on %I.%I with check (%s)', p.policyname, p.schemaname, p.tablename, c);
      end if;
      execute stmt;
    end if;
  end loop;
end $$;

revoke all on function public.is_admin() from public, anon, authenticated;

create or replace function public.ensure_primary_admin_role()
returns void language plpgsql security invoker set search_path = public
as $$
begin
  if auth.uid() is not null and lower(coalesce(auth.jwt()->>'email', '')) = 'yamravanx9@gmail.com' then
    perform set_config('app.promoting_primary_admin', 'true', true);
    update public.profiles set role = 'admin', status = 'active', updated_at = now()
    where id = auth.uid() and (role <> 'admin' or status <> 'active');
  end if;
end;
$$;
revoke all on function public.ensure_primary_admin_role() from public, anon;
grant execute on function public.ensure_primary_admin_role() to authenticated;

create or replace function private.get_verified_placement_stats()
returns jsonb language sql stable security definer set search_path = ''
as $$
  with hired as (
    select j.country from public.applications a
    join public.jobs j on j.id = a.job_id where a.status = 'hired'
  ), by_country as (
    select country, count(*)::int as placements from hired
    group by country order by placements desc, country asc limit 20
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
returns jsonb language sql stable security invoker set search_path = ''
as $$ select private.get_verified_placement_stats(); $$;
revoke all on function public.get_verified_placement_stats() from public;
grant execute on function public.get_verified_placement_stats() to anon, authenticated;

create table if not exists private.application_employer_notes (
  application_id uuid primary key references public.applications(id) on delete cascade,
  employer_id uuid not null references public.profiles(id) on delete cascade,
  notes text not null default '',
  updated_at timestamptz not null default now()
);
revoke all on private.application_employer_notes from public, anon, authenticated;
insert into private.application_employer_notes(application_id, employer_id, notes, updated_at)
select id, employer_id, employer_notes, coalesce(updated_at, now())
from public.applications where coalesce(employer_notes, '') <> ''
on conflict (application_id) do update
set employer_id=excluded.employer_id, notes=excluded.notes, updated_at=excluded.updated_at;

create or replace function private.get_employer_application_notes()
returns jsonb language plpgsql stable security definer set search_path = ''
as $$
declare result jsonb;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  select coalesce(jsonb_object_agg(application_id::text, notes), '{}'::jsonb)
  into result from private.application_employer_notes
  where employer_id = auth.uid() or private.is_admin();
  return result;
end;
$$;
revoke all on function private.get_employer_application_notes() from public;
grant execute on function private.get_employer_application_notes() to authenticated;
create or replace function public.get_employer_application_notes()
returns jsonb language sql stable security invoker set search_path = ''
as $$ select private.get_employer_application_notes(); $$;
revoke all on function public.get_employer_application_notes() from public, anon;
grant execute on function public.get_employer_application_notes() to authenticated;

create or replace function private.set_employer_application_note(p_application_id uuid, p_notes text)
returns void language plpgsql security definer set search_path = ''
as $$
declare target_employer uuid;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  select employer_id into target_employer from public.applications where id = p_application_id;
  if target_employer is null then raise exception 'Application not found'; end if;
  if target_employer <> auth.uid() and not private.is_admin() then raise exception 'Forbidden'; end if;
  insert into private.application_employer_notes(application_id, employer_id, notes, updated_at)
  values (p_application_id, target_employer, left(coalesce(p_notes, ''), 2000), now())
  on conflict (application_id) do update set notes=excluded.notes, updated_at=now();
end;
$$;
revoke all on function private.set_employer_application_note(uuid,text) from public;
grant execute on function private.set_employer_application_note(uuid,text) to authenticated;
create or replace function public.set_employer_application_note(p_application_id uuid, p_notes text)
returns void language sql security invoker set search_path = ''
as $$ select private.set_employer_application_note(p_application_id, p_notes); $$;
revoke all on function public.set_employer_application_note(uuid,text) from public, anon;
grant execute on function public.set_employer_application_note(uuid,text) to authenticated;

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


-- Canonical bootstrap includes the same keyword taxonomy as the production migration.
-- WorkGlobe job taxonomy and role keyword seed.
-- Idempotent: updates existing category keywords and upserts additional categories.
-- Public category visibility continues to be controlled by existing RLS policies.
UPDATE public.categories SET subcategories = ARRAY['software engineer', 'frontend developer', 'backend developer', 'full stack developer', 'react developer', 'javascript', 'typescript', 'python developer', 'java developer', 'mobile app developer', 'ios developer', 'android developer', 'devops engineer', 'cloud engineer', 'aws', 'azure', 'google cloud', 'data scientist', 'data analyst', 'machine learning', 'AI engineer', 'cybersecurity', 'QA tester', 'automation tester', 'IT support', 'network engineer', 'database administrator', 'product manager', 'systems analyst']::text[] WHERE slug = 'technology';
UPDATE public.categories SET subcategories = ARRAY['doctor', 'physician', 'nurse', 'registered nurse', 'care assistant', 'medical assistant', 'pharmacist', 'lab technician', 'medical laboratory scientist', 'radiographer', 'physiotherapist', 'dentist', 'surgeon', 'healthcare administrator', 'medical coder', 'clinical researcher', 'mental health counselor', 'paramedic', 'veterinary doctor']::text[] WHERE slug = 'healthcare';
UPDATE public.categories SET subcategories = ARRAY['teacher', 'school teacher', 'primary teacher', 'secondary teacher', 'professor', 'lecturer', 'tutor', 'online tutor', 'teaching assistant', 'school administrator', 'academic coordinator', 'instructional designer', 'special education teacher', 'trainer', 'corporate trainer']::text[] WHERE slug = 'education';
UPDATE public.categories SET subcategories = ARRAY['accountant', 'chartered accountant', 'bookkeeper', 'financial analyst', 'investment banker', 'auditor', 'tax consultant', 'payroll specialist', 'risk analyst', 'compliance officer', 'credit analyst', 'banking associate', 'finance manager', 'fintech analyst']::text[] WHERE slug = 'finance';
UPDATE public.categories SET subcategories = ARRAY['retail associate', 'store assistant', 'cashier', 'shop assistant', 'store manager', 'store supervisor', 'visual merchandiser', 'merchandiser', 'sales associate', 'inventory associate', 'ecommerce specialist', 'retail operations']::text[] WHERE slug = 'retail';
UPDATE public.categories SET subcategories = ARRAY['sales executive', 'sales representative', 'business development executive', 'business development manager', 'account executive', 'account manager', 'inside sales', 'field sales', 'sales manager', 'pre sales engineer', 'lead generation', 'sales consultant']::text[] WHERE slug = 'sales';
UPDATE public.categories SET subcategories = ARRAY['digital marketer', 'SEO specialist', 'SEM specialist', 'social media manager', 'content marketer', 'content writer', 'email marketer', 'performance marketer', 'brand manager', 'marketing executive', 'growth marketer', 'marketing analyst', 'PR executive']::text[] WHERE slug = 'marketing';
UPDATE public.categories SET subcategories = ARRAY['hotel receptionist', 'front desk agent', 'hotel manager', 'chef', 'cook', 'kitchen assistant', 'waiter', 'waitress', 'barista', 'housekeeping', 'restaurant manager', 'event coordinator', 'travel consultant', 'tour guide', 'guest relations']::text[] WHERE slug = 'hospitality';
UPDATE public.categories SET subcategories = ARRAY['construction worker', 'site engineer', 'site supervisor', 'civil contractor', 'quantity surveyor', 'safety officer', 'architect', 'construction manager', 'mason', 'electrician', 'plumber', 'carpenter', 'welder', 'HVAC technician']::text[] WHERE slug = 'construction';
UPDATE public.categories SET subcategories = ARRAY['production operator', 'production manager', 'factory worker', 'machine operator', 'quality control inspector', 'quality assurance engineer', 'maintenance technician', 'assembly line worker', 'process engineer', 'plant manager', 'CNC operator']::text[] WHERE slug = 'manufacturing';
UPDATE public.categories SET subcategories = ARRAY['warehouse associate', 'warehouse worker', 'picker packer', 'forklift operator', 'inventory controller', 'warehouse supervisor', 'dispatch assistant', 'stock controller', 'fulfillment associate', 'warehouse manager']::text[] WHERE slug = 'warehouse';
UPDATE public.categories SET subcategories = ARRAY['logistics coordinator', 'supply chain analyst', 'supply chain manager', 'procurement officer', 'purchasing manager', 'freight forwarder', 'customs broker', 'import export executive', 'shipping coordinator', 'operations planner']::text[] WHERE slug = 'logistics';
UPDATE public.categories SET subcategories = ARRAY['truck driver', 'delivery driver', 'courier', 'bus driver', 'taxi driver', 'chauffeur', 'fleet manager', 'pilot', 'flight attendant', 'maritime officer', 'dispatcher', 'transport planner']::text[] WHERE slug = 'transport';
UPDATE public.categories SET subcategories = ARRAY['farm worker', 'farm manager', 'agronomist', 'agricultural engineer', 'horticulturist', 'agricultural technician', 'livestock assistant', 'irrigation specialist', 'food safety officer']::text[] WHERE slug = 'agriculture';
UPDATE public.categories SET subcategories = ARRAY['mechanical engineer', 'electrical engineer', 'civil engineer', 'chemical engineer', 'industrial engineer', 'automotive engineer', 'electronics engineer', 'design engineer', 'maintenance engineer', 'project engineer', 'structural engineer']::text[] WHERE slug = 'engineering';
UPDATE public.categories SET subcategories = ARRAY['beauty therapist', 'hair stylist', 'hairdresser', 'barber', 'makeup artist', 'nail technician', 'esthetician', 'spa therapist', 'salon manager', 'cosmetologist']::text[] WHERE slug = 'beauty';
UPDATE public.categories SET subcategories = ARRAY['security guard', 'security officer', 'CCTV operator', 'loss prevention officer', 'security supervisor', 'security manager', 'risk manager', 'safety and security coordinator']::text[] WHERE slug = 'security';
UPDATE public.categories SET subcategories = ARRAY['customer service representative', 'customer support agent', 'call center agent', 'contact center executive', 'technical support specialist', 'help desk analyst', 'client success manager', 'customer success associate', 'chat support', 'multilingual support']::text[] WHERE slug = 'customer-support';
UPDATE public.categories SET subcategories = ARRAY['journalist', 'reporter', 'video editor', 'photographer', 'videographer', 'news producer', 'broadcast technician', 'content producer', 'copywriter', 'editor', 'animator', 'podcast producer']::text[] WHERE slug = 'media';
UPDATE public.categories SET subcategories = ARRAY['graphic designer', 'UI designer', 'UX designer', 'product designer', 'web designer', 'UX researcher', 'motion designer', '3D artist', 'interior designer', 'brand designer', 'illustrator']::text[] WHERE slug = 'design';
UPDATE public.categories SET subcategories = ARRAY['administrative assistant', 'office assistant', 'office manager', 'executive assistant', 'data entry operator', 'HR assistant', 'HR manager', 'recruiter', 'talent acquisition specialist', 'operations executive', 'project coordinator']::text[] WHERE slug = 'administration';
UPDATE public.categories SET subcategories = ARRAY['freelance developer', 'freelance designer', 'independent consultant', 'virtual assistant', 'remote contractor', 'freelance writer', 'freelance translator', 'consultant', 'fractional executive', 'gig worker']::text[] WHERE slug = 'freelance';
UPDATE public.categories SET subcategories = ARRAY['intern', 'software engineering intern', 'marketing intern', 'finance intern', 'HR intern', 'design intern', 'research intern', 'summer internship', 'graduate trainee', 'management trainee', 'apprentice']::text[] WHERE slug = 'internships';
INSERT INTO public.categories (name, slug, description, sort_order, is_active, subcategories) VALUES ('Legal', 'legal', 'Law, contracts, compliance, and legal operations.', 24, true, ARRAY['lawyer', 'legal counsel', 'paralegal', 'legal assistant', 'solicitor', 'attorney', 'compliance analyst', 'contract manager']::text[]) ON CONFLICT (slug) DO UPDATE SET description = EXCLUDED.description, sort_order = EXCLUDED.sort_order, is_active = true, subcategories = EXCLUDED.subcategories;
INSERT INTO public.categories (name, slug, description, sort_order, is_active, subcategories) VALUES ('Real Estate', 'real-estate', 'Property sales, leasing, facilities, and real estate management.', 25, true, ARRAY['real estate agent', 'property consultant', 'leasing agent', 'property manager', 'facility manager', 'real estate analyst']::text[]) ON CONFLICT (slug) DO UPDATE SET description = EXCLUDED.description, sort_order = EXCLUDED.sort_order, is_active = true, subcategories = EXCLUDED.subcategories;
INSERT INTO public.categories (name, slug, description, sort_order, is_active, subcategories) VALUES ('Science & Research', 'science-research', 'Scientific research, laboratories, and applied sciences.', 26, true, ARRAY['research scientist', 'research assistant', 'lab assistant', 'biotechnologist', 'chemist', 'physicist', 'research associate']::text[]) ON CONFLICT (slug) DO UPDATE SET description = EXCLUDED.description, sort_order = EXCLUDED.sort_order, is_active = true, subcategories = EXCLUDED.subcategories;
INSERT INTO public.categories (name, slug, description, sort_order, is_active, subcategories) VALUES ('Energy & Utilities', 'energy-utilities', 'Renewable energy, power generation, and utilities.', 27, true, ARRAY['solar technician', 'wind turbine technician', 'energy engineer', 'electrical technician', 'utility operator', 'environmental engineer']::text[]) ON CONFLICT (slug) DO UPDATE SET description = EXCLUDED.description, sort_order = EXCLUDED.sort_order, is_active = true, subcategories = EXCLUDED.subcategories;
INSERT INTO public.categories (name, slug, description, sort_order, is_active, subcategories) VALUES ('Automotive', 'automotive', 'Vehicle sales, service, repair, and automotive operations.', 28, true, ARRAY['automotive technician', 'car mechanic', 'service advisor', 'auto electrician', 'vehicle inspector', 'automotive sales']::text[]) ON CONFLICT (slug) DO UPDATE SET description = EXCLUDED.description, sort_order = EXCLUDED.sort_order, is_active = true, subcategories = EXCLUDED.subcategories;
INSERT INTO public.categories (name, slug, description, sort_order, is_active, subcategories) VALUES ('Food & Beverage', 'food-beverage', 'Food production, catering, restaurants, and food safety.', 29, true, ARRAY['food production worker', 'food technologist', 'food safety auditor', 'catering assistant', 'restaurant supervisor', 'baker']::text[]) ON CONFLICT (slug) DO UPDATE SET description = EXCLUDED.description, sort_order = EXCLUDED.sort_order, is_active = true, subcategories = EXCLUDED.subcategories;
INSERT INTO public.categories (name, slug, description, sort_order, is_active, subcategories) VALUES ('Telecommunications', 'telecommunications', 'Telecom networks, field services, and communications infrastructure.', 30, true, ARRAY['telecom engineer', 'network technician', 'fiber optic technician', 'telecommunications technician', 'radio frequency engineer']::text[]) ON CONFLICT (slug) DO UPDATE SET description = EXCLUDED.description, sort_order = EXCLUDED.sort_order, is_active = true, subcategories = EXCLUDED.subcategories;
INSERT INTO public.categories (name, slug, description, sort_order, is_active, subcategories) VALUES ('Government & Nonprofit', 'government-nonprofit', 'Public administration, charities, NGOs, and social impact.', 31, true, ARRAY['public administrator', 'policy analyst', 'ngo coordinator', 'program officer', 'social worker', 'community outreach officer']::text[]) ON CONFLICT (slug) DO UPDATE SET description = EXCLUDED.description, sort_order = EXCLUDED.sort_order, is_active = true, subcategories = EXCLUDED.subcategories;
