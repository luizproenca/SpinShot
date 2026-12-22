-- ===========================================================
-- SpinShot 360 — Post-event reminder: preference and language
-- ===========================================================
-- Adds a per-device language (the app's own pt/en/es choice, saved at
-- registration) and a per-device opt-out flag, then rewrites the reminder
-- function to use them. Copy lives here because the push is sent by the
-- server, so it must mirror the strings in constants/translations.ts.
-- Still not scheduled: see the commented cron line in
-- 20261222130000_post_event_push_reminder.sql.

alter table public.push_tokens
  add column if not exists language text not null default 'pt',
  add column if not exists post_event_reminders boolean not null default true;

alter table public.push_tokens drop constraint if exists push_tokens_language_check;
alter table public.push_tokens add constraint push_tokens_language_check
  check (language in ('pt', 'en', 'es'));

create or replace function public.send_post_event_reminders()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  r record;
  lang text;
  ttl text;
  msg text;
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
      and exists (
        select 1 from public.push_tokens pt
        where pt.user_id = e.user_id and pt.post_event_reminders
      )
  loop
    -- Language of the host's most recently registered device.
    select pt.language into lang
    from public.push_tokens pt
    where pt.user_id = r.user_id
    order by pt.updated_at desc
    limit 1;

    if lang = 'en' then
      ttl := 'Your videos are ready';
      msg := format('The videos from "%s" are ready to share. Free-plan videos are kept for 30 days.', r.name);
    elsif lang = 'es' then
      ttl := 'Tus videos están listos';
      msg := format('Los videos de "%s" ya se pueden compartir. Los videos del plan gratuito se guardan 30 días.', r.name);
    else
      ttl := 'Seus vídeos estão prontos';
      msg := format('Os vídeos de "%s" já podem ser compartilhados. Vídeos do plano grátis ficam guardados por 30 dias.', r.name);
    end if;

    perform net.http_post(
      url := 'https://nlpzdxxbifpjwpywwiof.supabase.co/functions/v1/send-push',
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'Authorization', 'Bearer ' || secret
      ),
      body := jsonb_build_object(
        'userIds', jsonb_build_array(r.user_id),
        'title', ttl,
        'body', msg,
        'data', jsonb_build_object('type', 'post_event', 'eventId', r.id)
      )
    );
    sent := sent + 1;
  end loop;

  return sent;
end;
$$;

revoke all on function public.send_post_event_reminders() from public, anon, authenticated;
