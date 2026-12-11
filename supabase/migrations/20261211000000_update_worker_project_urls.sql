-- Point pg_cron worker dispatchers to the new Supabase project URL.

create or replace function public.autoreply_dispatch_campaign_worker()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if exists(select 1 from public.autoreply_campaigns where status = 'running') then
    perform net.http_post(
      url := 'https://ukijwmwhplrieocqwtlt.supabase.co/functions/v1/instagram-campaign-worker',
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'x-campaign-cron', (select decrypted_secret from vault.decrypted_secrets where name = 'autoreply_campaign_worker_secret')
      ),
      body := '{}'::jsonb,
      timeout_milliseconds := 90000
    );
  end if;
end $$;
revoke all on function public.autoreply_dispatch_campaign_worker() from public, anon, authenticated;
grant execute on function public.autoreply_dispatch_campaign_worker() to service_role;

create or replace function public.autoreply_dispatch_memory_worker()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- Throttle transport only; job leases protect the actual work across invocations.
  update public.autoreply_memory_runtime
  set last_dispatch_at = now()
  where id = 1 and enabled and dispatch_enabled and last_dispatch_at < now() - interval '2 seconds';
  if not found then return; end if;
  perform public.autoreply_reconcile_memory_jobs();
  if exists(
    select 1 from public.autoreply_memory_jobs
    where (status = 'pending' and next_attempt_at <= now())
       or (status = 'processing' and locked_until < now())
  ) then
    perform net.http_post(
      url := 'https://ukijwmwhplrieocqwtlt.supabase.co/functions/v1/instagram-memory-worker',
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'x-memory-cron', (select decrypted_secret from vault.decrypted_secrets where name = 'autoreply_memory_worker_secret')
      ),
      body := '{}'::jsonb,
      timeout_milliseconds := 90000
    );
  end if;
end $$;
revoke all on function public.autoreply_dispatch_memory_worker() from public, anon, authenticated;
grant execute on function public.autoreply_dispatch_memory_worker() to service_role;

create or replace function public.autoreply_dispatch_dm_followup_worker()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if exists(select 1 from public.autoreply_dm_followups where status = 'pending' and due_at <= now()) then
    perform net.http_post(
      url := 'https://ukijwmwhplrieocqwtlt.supabase.co/functions/v1/instagram-dm-followup-worker',
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'x-campaign-cron', (select decrypted_secret from vault.decrypted_secrets where name = 'autoreply_campaign_worker_secret')
      ),
      body := '{}'::jsonb,
      timeout_milliseconds := 90000
    );
  end if;
end $$;
revoke all on function public.autoreply_dispatch_dm_followup_worker() from public, anon, authenticated;
grant execute on function public.autoreply_dispatch_dm_followup_worker() to service_role;

notify pgrst, 'reload schema';
