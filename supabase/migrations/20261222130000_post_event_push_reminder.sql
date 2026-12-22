-- ===========================================================
-- SpinShot 360 — Post-event push reminder (function only)
-- ===========================================================
-- Two days after an event's date, tell its host the videos are ready and
-- that free videos are kept for a limited time. Sends via the existing
-- send-push edge function, one call per event.
--
-- This migration only creates the function. It does NOT schedule it, so
-- nothing is sent until the schedule below is applied on purpose.
--
-- Dedupe: each event matches exactly one day (event_date + 2), so a daily
-- run cannot send the same event's reminder twice.
-- Gap: there is no notification-preference column yet. Hosts cannot opt
-- out inside the app; add one before scheduling if needed.

create or replace function public.send_post_event_reminders()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  r record;
  sent integer := 0;
  secret text;
begin
  select decrypted_secret into secret
  from vault.decrypted_secrets
  where name = 'internal_function_secret';

  if secret is null then
    raise exception 'internal_function_secret not found in Vault';
  end if;

  for r in
    select e.id, e.name, e.user_id
    from public.events e
    where e.event_date = current_date - 2
      and exists (select 1 from public.push_tokens pt where pt.user_id = e.user_id)
  loop
    perform net.http_post(
      url := 'https://nlpzdxxbifpjwpywwiof.supabase.co/functions/v1/send-push',
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'Authorization', 'Bearer ' || secret
      ),
      body := jsonb_build_object(
        'userIds', jsonb_build_array(r.user_id),
        'title', 'Seus vídeos estão prontos',
        'body', 'Os vídeos de "' || r.name || '" já podem ser compartilhados. Vídeos do plano grátis ficam guardados por 30 dias.',
        'data', jsonb_build_object('type', 'post_event', 'eventId', r.id)
      )
    );
    sent := sent + 1;
  end loop;

  return sent;
end;
$$;

revoke all on function public.send_post_event_reminders() from public, anon, authenticated;

-- To schedule (run after review, daily at 10:00 Brasília = 13:00 UTC):
-- select cron.schedule(
--   'post-event-push-reminder-daily',
--   '0 13 * * *',
--   $$ select public.send_post_event_reminders(); $$
-- );
