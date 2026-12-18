-- Keep employer-only application notes outside the exposed applications table.
create table if not exists private.application_employer_notes (
  application_id uuid primary key references public.applications(id) on delete cascade,
  employer_id uuid not null references public.profiles(id) on delete cascade,
  notes text not null default '',
  updated_at timestamptz not null default now()
);
revoke all on private.application_employer_notes from public, anon, authenticated;

insert into private.application_employer_notes (application_id, employer_id, notes, updated_at)
select id, employer_id, employer_notes, coalesce(updated_at, now())
from public.applications
where coalesce(employer_notes, '') <> ''
on conflict (application_id) do update
set employer_id = excluded.employer_id, notes = excluded.notes, updated_at = excluded.updated_at;

create or replace function private.get_employer_application_notes()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare result jsonb;
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;
  select coalesce(jsonb_object_agg(application_id::text, notes), '{}'::jsonb)
  into result
  from private.application_employer_notes
  where employer_id = auth.uid() or private.is_admin();
  return result;
end;
$$;
revoke all on function private.get_employer_application_notes() from public;
grant execute on function private.get_employer_application_notes() to authenticated;

create or replace function public.get_employer_application_notes()
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$ select private.get_employer_application_notes(); $$;
revoke all on function public.get_employer_application_notes() from public, anon;
grant execute on function public.get_employer_application_notes() to authenticated;

create or replace function private.set_employer_application_note(p_application_id uuid, p_notes text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare target_employer uuid;
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;
  select employer_id into target_employer
  from public.applications where id = p_application_id;
  if target_employer is null then
    raise exception 'Application not found';
  end if;
  if target_employer <> auth.uid() and not private.is_admin() then
    raise exception 'Forbidden';
  end if;
  insert into private.application_employer_notes(application_id, employer_id, notes, updated_at)
  values (p_application_id, target_employer, left(coalesce(p_notes, ''), 2000), now())
  on conflict (application_id) do update
    set notes = excluded.notes, updated_at = now();
end;
$$;
revoke all on function private.set_employer_application_note(uuid,text) from public;
grant execute on function private.set_employer_application_note(uuid,text) to authenticated;

create or replace function public.set_employer_application_note(p_application_id uuid, p_notes text)
returns void
language sql
security invoker
set search_path = ''
as $$ select private.set_employer_application_note(p_application_id, p_notes); $$;
revoke all on function public.set_employer_application_note(uuid,text) from public, anon;
grant execute on function public.set_employer_application_note(uuid,text) to authenticated;

-- Prevent candidates/employers from reading or writing internal notes through direct table access.
revoke select (employer_notes), insert (employer_notes), update (employer_notes)
on public.applications from anon, authenticated;
