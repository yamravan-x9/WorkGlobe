-- WORKGLOBE Safe Additive Migration: Complete Super Admin Control Center
-- Additive & idempotent. Safe to run on live database without dropping or resetting any data.

-- ============================================================================
-- 1. TAXONOMY ENHANCEMENTS (Subcategories & Country Cities)
-- ============================================================================
alter table public.categories
  add column if not exists subcategories text[] not null default '{}';

alter table public.countries
  add column if not exists cities text[] not null default '{}';

-- ============================================================================
-- 2. REPORTS & SUPPORT INBOX ENHANCEMENTS
-- ============================================================================
alter table public.reports
  add column if not exists action_taken text not null default '';

drop policy if exists "Users can create reports" on public.reports;
create policy "Users can create reports" on public.reports
  for insert with check (
    auth.uid() is not null
    and auth.uid() = reporter_id
    and status = 'open'
    and admin_notes = ''
    and action_taken = ''
    and exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.status = 'active'
    )
  );

alter table public.contact_messages
  add column if not exists status text not null default 'open';

do $$
begin
  if not exists (
    select 1
    from pg_constraint c
    join pg_class t on t.oid = c.conrelid
    join pg_namespace n on n.oid = t.relnamespace
    where n.nspname = 'public'
      and t.relname = 'contact_messages'
      and c.conname = 'contact_messages_status_check'
  ) then
    alter table public.contact_messages
      add constraint contact_messages_status_check
      check (status in ('open', 'in_progress', 'resolved'));
  end if;
end $$;

alter table public.contact_messages
  add column if not exists admin_reply text not null default '',
  add column if not exists replied_at timestamptz,
  add column if not exists replied_by uuid references public.profiles(id) on delete set null,
  add column if not exists updated_at timestamptz not null default now();

drop policy if exists "Anyone can submit contact message" on public.contact_messages;
create policy "Anyone can submit contact message" on public.contact_messages
  for insert with check (
    length(trim(name)) > 0
    and length(trim(email)) > 3
    and length(trim(subject)) > 0
    and length(trim(message)) >= 10
    and status = 'open'
    and admin_reply = ''
    and replied_at is null
    and replied_by is null
  );

drop policy if exists "Admin updates contact messages" on public.contact_messages;
create policy "Admin updates contact messages" on public.contact_messages
  for update
  using (public.is_admin())
  with check (public.is_admin());

-- ============================================================================
-- 3. WEBSITE PAGES & REVISION HISTORY
-- ============================================================================
create table if not exists public.site_pages (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  title text not null,
  page_type text not null default 'custom' check (page_type in ('about', 'contact', 'help', 'faq', 'privacy', 'terms', 'custom')),
  summary text not null default '',
  sections jsonb not null default '[]'::jsonb,
  status text not null default 'published' check (status in ('draft', 'published', 'unpublished')),
  seo_title text not null default '',
  seo_description text not null default '',
  updated_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.site_page_revisions (
  id uuid primary key default gen_random_uuid(),
  page_id uuid not null references public.site_pages(id) on delete cascade,
  version_number integer not null default 1,
  title text not null,
  summary text not null default '',
  sections jsonb not null default '[]'::jsonb,
  status text not null check (status in ('draft', 'published', 'unpublished')),
  change_note text not null default '',
  edited_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists idx_site_pages_slug on public.site_pages(slug);
create index if not exists idx_site_pages_status on public.site_pages(status);
create index if not exists idx_site_page_revisions_page on public.site_page_revisions(page_id, version_number desc);

alter table public.site_pages enable row level security;
alter table public.site_page_revisions enable row level security;

drop policy if exists "Public reads published site pages" on public.site_pages;
create policy "Public reads published site pages" on public.site_pages
  for select using (status = 'published' or public.is_admin());

drop policy if exists "Admin inserts site pages" on public.site_pages;
create policy "Admin inserts site pages" on public.site_pages
  for insert with check (public.is_admin());

drop policy if exists "Admin updates site pages" on public.site_pages;
create policy "Admin updates site pages" on public.site_pages
  for update
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "Admin deletes site pages" on public.site_pages;
create policy "Admin deletes site pages" on public.site_pages
  for delete using (public.is_admin());

drop policy if exists "Admin manages site page revisions" on public.site_page_revisions;
create policy "Admin manages site page revisions" on public.site_page_revisions
  for all using (public.is_admin()) with check (public.is_admin());

-- ============================================================================
-- 4. ADMIN AUDIT LOGS
-- ============================================================================
create table if not exists public.admin_audit_logs (
  id uuid primary key default gen_random_uuid(),
  admin_id uuid references public.profiles(id) on delete set null,
  admin_email text not null,
  action text not null,
  target_type text not null default 'system',
  target_id text,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_admin_audit_logs_created on public.admin_audit_logs(created_at desc);

alter table public.admin_audit_logs enable row level security;

drop policy if exists "Admin reads audit logs" on public.admin_audit_logs;
create policy "Admin reads audit logs" on public.admin_audit_logs
  for select using (public.is_admin());

drop policy if exists "Admin inserts audit logs" on public.admin_audit_logs;
create policy "Admin inserts audit logs" on public.admin_audit_logs
  for insert with check (
    public.is_admin()
    and (admin_id is null or admin_id = auth.uid())
  );

-- ============================================================================
-- 5. SEED DEFAULT PLATFORM SETTINGS KEYS & CORE WEBSITE PAGES (IDEMPOTENT)
-- ============================================================================
insert into public.platform_settings (key, value) values
  (
    'homepage',
    '{
      "hero_eyebrow": "Jobs Without Borders.",
      "hero_heading": "Global careers across verified international employers.",
      "hero_description": "Search borderless remote positions, visa-sponsored relocations, and regional leadership opportunities across verified employers in one structured marketplace.",
      "promo_banner_enabled": false,
      "promo_banner_text": "",
      "promo_banner_cta_label": "Explore Roles",
      "promo_banner_cta_url": "/jobs",
      "featured_job_ids": [],
      "featured_company_ids": [],
      "show_featured_jobs": true,
      "show_featured_companies": true,
      "show_stories_section": true,
      "show_categories_section": true,
      "show_editorial_section": true
    }'::jsonb
  ),
  (
    'ads',
    '{
      "adsense_enabled": false,
      "adsense_publisher_id": "",
      "auto_ads_enabled": false,
      "placements": {
        "homepage_mid": {"enabled": false, "slot_id": "", "format": "horizontal"},
        "jobs_sidebar": {"enabled": false, "slot_id": "", "format": "rectangle"},
        "jobs_feed": {"enabled": false, "slot_id": "", "format": "horizontal"},
        "job_details_sidebar": {"enabled": false, "slot_id": "", "format": "rectangle"},
        "companies_top": {"enabled": false, "slot_id": "", "format": "horizontal"},
        "categories_top": {"enabled": false, "slot_id": "", "format": "horizontal"}
      }
    }'::jsonb
  ),
  (
    'seo',
    '{
      "default_robots": "index, follow",
      "sitemap_enabled": true,
      "sitemap_include_jobs": true,
      "sitemap_include_companies": true,
      "sitemap_include_pages": true,
      "global_og_image": "",
      "pages": {}
    }'::jsonb
  ),
  (
    'site_config',
    '{
      "site_name": "WORKGLOBE",
      "tagline": "Jobs Without Borders.",
      "logo_url": "",
      "favicon_url": "",
      "support_email": "support@workglobe.io",
      "contact_phone": "",
      "contact_address": "International Operations — North America, Europe, Middle East & Asia-Pacific",
      "default_country": "United States",
      "default_language": "en",
      "maintenance_mode": false,
      "maintenance_message": "WORKGLOBE is undergoing scheduled maintenance. Please check back shortly.",
      "allow_job_posting": true,
      "footer_note": "International career marketplace connecting cross-border professionals with verified employers across global hiring hubs.",
      "footer_show_admin_link": true,
      "social_links": {"linkedin": "", "x": "", "github": "", "youtube": ""},
      "notifications": {
        "notify_on_new_report": true,
        "notify_on_new_job": true,
        "notify_on_support_ticket": true,
        "notify_on_success_story": true
      }
    }'::jsonb
  )
on conflict (key) do nothing;

insert into public.site_pages (slug, title, page_type, summary, sections, status, seo_title, seo_description) values
  (
    'about',
    'Built for Cross-Border Careers',
    'about',
    'WORKGLOBE is an international job marketplace designed to remove geographic opacity from hiring.',
    '[
      {"heading": "01. Borderless Reach", "body": "Indexed across 23 employment verticals—from software engineering and healthcare to logistics, manufacturing, hospitality, and internships."},
      {"heading": "02. Moderation & Integrity", "body": "Every employer listing routes through administrative review queues and community reporting channels to protect candidate trust."},
      {"heading": "03. Row-Level Data Security", "body": "Candidate resumes live in private encrypted storage buckets accessed strictly through server-verified signed URLs for active applications."}
    ]'::jsonb,
    'published',
    'About WORKGLOBE',
    'Learn how WORKGLOBE connects international talent and verified global employers across 23 industry categories.'
  ),
  (
    'privacy',
    'Privacy Policy',
    'privacy',
    'Effective Date: December 2026',
    '[
      {"heading": "01. Information Collected", "body": "WORKGLOBE collects account credentials, candidate profile details (skills, education, work history, resumes), employer company profiles, and job application records strictly for facilitating cross-border recruitment."},
      {"heading": "02. Resume Storage & Access Controls", "body": "Uploaded resumes and CVs are stored in private Supabase Storage buckets protected by Row Level Security. Resumes are never publicly indexed and are shared only via short-lived signed URLs with the specific employer of a role you applied to."},
      {"heading": "03. User Rights & Data Deletion", "body": "Candidates and employers may update profile records, withdraw active applications, delete saved job alerts, or request account removal at any time through account settings or by contacting support@workglobe.io."}
    ]'::jsonb,
    'published',
    'Privacy Policy',
    'WORKGLOBE Privacy Policy detailing candidate resume storage, PostgreSQL Row Level Security, and international data protection.'
  ),
  (
    'terms',
    'Terms of Service',
    'terms',
    'Effective Date: December 2026',
    '[
      {"heading": "01. Authentic Job Postings", "body": "Employers agree to publish genuine, non-discriminatory, and accurately compensated positions. WORKGLOBE administrators review listings and retain the authority to reject or remove fraudulent, misleading, or non-compliant vacancies."},
      {"heading": "02. Role Integrity & Account Security", "body": "Users must register accurately as either a Candidate or Employer. Attempting to bypass server-side role restrictions or scrape candidate personal data is strictly prohibited."},
      {"heading": "03. Reporting Violations", "body": "Any user may submit a complaint or report regarding a listing or organization through the built-in reporting tool for prompt administrative review."}
    ]'::jsonb,
    'published',
    'Terms of Service',
    'WORKGLOBE Terms of Service governing candidate applications, employer job listings, moderation, and acceptable platform use.'
  )
on conflict (slug) do nothing;

-- ============================================================================
-- 6. LEGACY ABOUT & PRIVACY SEED CORRECTIONS (EXACT MATCH ONLY)
--    Match only known original seed JSON; never overwrite edited/custom pages.
-- ============================================================================

update public.site_pages
set
  sections = jsonb_build_array(
    jsonb_build_object('heading', '01. Borderless Reach', 'body', 'Indexed across 23 employment verticals—from software engineering and healthcare to logistics, manufacturing, hospitality, and internships.'),
    jsonb_build_object('heading', '02. Moderation & Integrity', 'body', 'Every employer listing routes through administrative review queues and community reporting channels to protect candidate trust.'),
    jsonb_build_object('heading', '03. Row-Level Data Security', 'body', 'Candidate resumes are stored in a private storage bucket and accessed only through server-authorized, short-lived signed URLs for eligible applications.')
  ),
  updated_at = now()
where slug = 'about'
  and updated_by is null
  and sections = jsonb_build_array(
    jsonb_build_object('heading', '01. Borderless Reach', 'body', 'Indexed across 23 employment verticals—from software engineering and healthcare to logistics, manufacturing, hospitality, and internships.'),
    jsonb_build_object('heading', '02. Moderation & Integrity', 'body', 'Every employer listing routes through administrative review queues and community reporting channels to protect candidate trust.'),
    jsonb_build_object('heading', '03. Row-Level Data Security', 'body', 'Candidate resumes live in private encrypted storage buckets accessed strictly through server-verified signed URLs for active applications.')
  );

update public.site_pages
set
  sections = jsonb_build_array(
    jsonb_build_object('heading', '01. Information Collected', 'body', 'WORKGLOBE collects account credentials, candidate profile details (skills, education, work history, resumes), employer company profiles, and job application records strictly for facilitating cross-border recruitment.'),
    jsonb_build_object('heading', '02. Resume Storage & Access Controls', 'body', 'Uploaded resumes and CVs are stored in a private Supabase Storage bucket protected by Row Level Security. Resumes are never publicly indexed. Access is limited to the candidate, authorized administrators, and the specific employer for an eligible application through server-generated signed URLs that expire after five minutes.'),
    jsonb_build_object('heading', '03. User Rights & Data Deletion', 'body', 'Candidates and employers may update profile records, withdraw active applications, delete saved job alerts, and remove their stored master resume through account settings. To request account deletion, contact support@workglobe.io.')
  ),
  updated_at = now()
where slug = 'privacy'
  and updated_by is null
  and sections = jsonb_build_array(
    jsonb_build_object('heading', '01. Information Collected', 'body', 'WORKGLOBE collects account credentials, candidate profile details (skills, education, work history, resumes), employer company profiles, and job application records strictly for facilitating cross-border recruitment.'),
    jsonb_build_object('heading', '02. Resume Storage & Access Controls', 'body', 'Uploaded resumes and CVs are stored in private Supabase Storage buckets protected by Row Level Security. Resumes are never publicly indexed and are shared only via short-lived signed URLs with the specific employer of a role you applied to.'),
    jsonb_build_object('heading', '03. User Rights & Data Deletion', 'body', 'Candidates and employers may update profile records, withdraw active applications, delete saved job alerts, or request account removal at any time through account settings or by contacting support@workglobe.io.')
  );
