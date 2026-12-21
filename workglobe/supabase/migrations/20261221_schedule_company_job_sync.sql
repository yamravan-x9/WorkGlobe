create extension if not exists pg_cron with schema pg_catalog;
create extension if not exists pg_net with schema extensions;
alter table public.company_job_sources add column if not exists sync_claimed_at timestamptz;
create table if not exists private.workglobe_cron_secrets (
 secret_name text primary key, secret_hash text not null,
 enabled boolean not null default true, created_at timestamptz not null default now()
);
revoke all on private.workglobe_cron_secrets from public, anon, authenticated;
do $$
declare v_secret text;
begin
 if not exists(select 1 from private.workglobe_cron_secrets where secret_name='company_job_sync' and enabled) then
   v_secret := encode(gen_random_bytes(48),'hex');
   insert into private.workglobe_cron_secrets(secret_name,secret_hash,enabled)
   values('company_job_sync',encode(extensions.digest(convert_to(v_secret,'UTF8'),'sha256'),'hex'),true)
   on conflict(secret_name) do update set secret_hash=excluded.secret_hash,enabled=true;
   perform vault.create_secret(v_secret,'workglobe_company_job_sync','WorkGlobe hourly company job import trigger');
 end if;
end $$;
create or replace function public.workglobe_validate_cron_secret(p_secret text)
returns boolean language sql security definer set search_path=pg_catalog,private,extensions
as $$
 select p_secret is not null and exists(
   select 1 from private.workglobe_cron_secrets s where s.secret_name='company_job_sync' and s.enabled
   and s.secret_hash=encode(extensions.digest(convert_to(p_secret,'UTF8'),'sha256'),'hex')
 );
$$;
revoke all on function public.workglobe_validate_cron_secret(text) from public;
grant execute on function public.workglobe_validate_cron_secret(text) to service_role;
select cron.unschedule(jobid) from cron.job where jobname='workglobe-company-job-sync-hourly';
select cron.schedule('workglobe-company-job-sync-hourly','0 * * * *',$job$
 select net.http_post(
   url := 'https://bzwgtiairvvhivuaqjnv.supabase.co/functions/v1/company-job-sync',
   headers := jsonb_build_object('Content-Type','application/json','x-workglobe-cron-secret',
     (select decrypted_secret from vault.decrypted_secrets where name='workglobe_company_job_sync' limit 1)),
   body := '{}'::jsonb, timeout_milliseconds := 120000
 );
$job$);
