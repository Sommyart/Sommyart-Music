-- The email triggers need pg_net and their own shared secret (the push-config table did not exist).
create extension if not exists pg_net;
create extension if not exists pgcrypto with schema extensions;
create schema if not exists private;
create table if not exists private.email_config (key text primary key, value text not null);
insert into private.email_config (key, value)
  values ('webhook_secret', encode(extensions.gen_random_bytes(32), 'hex'))
  on conflict (key) do nothing;
create or replace function public.email_webhook_secret() returns text
language sql security definer set search_path = private as $$
  select value from private.email_config where key = 'webhook_secret'
$$;
revoke all on function public.email_webhook_secret() from public, anon, authenticated;
grant execute on function public.email_webhook_secret() to service_role;
-- notify_new_song_emails() and notify_welcome() were re-created to read private.email_config
-- (see the live database; same bodies as 20261203120000 with that one change).
