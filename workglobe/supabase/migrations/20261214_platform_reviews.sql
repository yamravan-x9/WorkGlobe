-- WORKGLOBE: authentic platform feedback and review moderation
create table if not exists public.platform_reviews (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  display_name text not null check (char_length(display_name) between 2 and 100),
  rating smallint not null check (rating between 1 and 5),
  title text not null check (char_length(title) between 5 and 100),
  feedback text not null check (char_length(feedback) between 20 and 600),
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_platform_reviews_public on public.platform_reviews(status, created_at desc);
create index if not exists idx_platform_reviews_user on public.platform_reviews(user_id, created_at desc);
-- Limit each account to one platform review to reduce duplicate/spam submissions.
create unique index if not exists idx_platform_reviews_one_per_user on public.platform_reviews(user_id);
alter table public.platform_reviews enable row level security;
drop policy if exists "Public can read approved platform reviews" on public.platform_reviews;
create policy "Public can read approved platform reviews" on public.platform_reviews
  for select using (status = 'approved');
drop policy if exists "Users can submit own platform review" on public.platform_reviews;
create policy "Users can submit own platform review" on public.platform_reviews
  for insert with check (
    auth.uid() = user_id and status = 'pending'
    and exists (select 1 from public.profiles p where p.id = auth.uid() and p.status = 'active')
  );
drop policy if exists "Users can read own platform reviews" on public.platform_reviews;
create policy "Users can read own platform reviews" on public.platform_reviews
  for select using (auth.uid() = user_id);
drop policy if exists "Admins can moderate platform reviews" on public.platform_reviews;
create policy "Admins can moderate platform reviews" on public.platform_reviews
  for all using (public.is_admin()) with check (public.is_admin());
