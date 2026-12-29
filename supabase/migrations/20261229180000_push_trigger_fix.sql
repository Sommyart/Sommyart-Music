-- Finishes the push-notification setup: secret table, trigger, and a check the sender function uses.
-- The secret is created inside the database and never leaves it.

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;
create table if not exists private.push_config (key text primary key, value text not null);
revoke all on private.push_config from public, anon, authenticated;

insert into private.push_config (key, value)
values ('webhook_secret', replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''))
on conflict (key) do nothing;

-- The sender function asks this instead of reading a separate secret. Only the server key may call it.
create or replace function public.push_webhook_secret_ok(p_secret text)
returns boolean language sql security definer set search_path = private, public as $$
  select exists (select 1 from private.push_config where key = 'webhook_secret' and value = p_secret);
$$;
revoke all on function public.push_webhook_secret_ok(text) from public, anon, authenticated;
grant execute on function public.push_webhook_secret_ok(text) to service_role;

create or replace function private.notify_new_songs() returns trigger
language plpgsql security definer set search_path = public, private, extensions as $$
declare ids uuid[]; secret text;
begin
  begin
    select array_agg(id) into ids from new_rows;
    select value into secret from private.push_config where key = 'webhook_secret';
    if ids is not null and secret is not null then
      perform net.http_post(
        url := 'https://biksluembwawllqdalct.supabase.co/functions/v1/send-new-song-push',
        headers := jsonb_build_object('Content-Type', 'application/json', 'x-webhook-secret', secret),
        body := jsonb_build_object('song_ids', ids),
        timeout_milliseconds := 20000
      );
    end if;
  exception when others then
    null; -- never block publishing a song because of a notification problem
  end;
  return null;
end $$;

drop trigger if exists songs_push_notify on public.songs;
create trigger songs_push_notify after insert on public.songs
  referencing new table as new_rows
  for each statement execute function private.notify_new_songs();
