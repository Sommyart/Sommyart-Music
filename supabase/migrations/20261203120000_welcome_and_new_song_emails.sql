-- Welcome email for new accounts and "new song" emails for everyone with a real email address.
-- Nobody reads or writes these tables from the app; the send-user-emails function uses them.

create table if not exists public.email_unsubscribes (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.email_unsubscribes enable row level security;

create table if not exists public.welcome_emails_sent (
  user_id uuid primary key references auth.users(id) on delete cascade,
  sent_at timestamptz not null default now()
);
alter table public.welcome_emails_sent enable row level security;

create table if not exists public.email_sent_songs (
  song_id uuid primary key,
  sent_at timestamptz not null default now()
);
alter table public.email_sent_songs enable row level security;

-- Uses the same shared secret as the push notification sender.
create or replace function private.notify_new_song_emails() returns trigger
language plpgsql security definer set search_path = public, private, extensions as $$
declare ids uuid[]; secret text;
begin
  begin
    select array_agg(id) into ids from new_rows;
    select value into secret from private.push_config where key = 'webhook_secret';
    if ids is not null and secret is not null then
      perform net.http_post(
        url := 'https://biksluembwawllqdalct.supabase.co/functions/v1/send-user-emails',
        headers := jsonb_build_object('Content-Type', 'application/json', 'x-webhook-secret', secret),
        body := jsonb_build_object('action', 'new_songs', 'song_ids', ids),
        timeout_milliseconds := 20000
      );
    end if;
  exception when others then
    null; -- an email problem must never block publishing a song
  end;
  return null;
end $$;

drop trigger if exists songs_email_notify on public.songs;
create trigger songs_email_notify after insert on public.songs
  referencing new table as new_rows
  for each statement execute function private.notify_new_song_emails();

-- Welcome email: once, when an account with a real, confirmed email appears
-- (email sign-up after the code is entered, or Google sign-in).
create or replace function private.notify_welcome() returns trigger
language plpgsql security definer set search_path = public, private, extensions as $$
declare secret text;
begin
  begin
    if new.email is not null
       and new.email not ilike '%@sommyart.app'
       and new.email_confirmed_at is not null
       and (tg_op = 'INSERT' or old.email_confirmed_at is null) then
      select value into secret from private.push_config where key = 'webhook_secret';
      if secret is not null then
        perform net.http_post(
          url := 'https://biksluembwawllqdalct.supabase.co/functions/v1/send-user-emails',
          headers := jsonb_build_object('Content-Type', 'application/json', 'x-webhook-secret', secret),
          body := jsonb_build_object('action', 'welcome', 'user_id', new.id),
          timeout_milliseconds := 20000
        );
      end if;
    end if;
  exception when others then
    null; -- never block sign-up
  end;
  return new;
end $$;

drop trigger if exists users_welcome_email on auth.users;
create trigger users_welcome_email after insert or update of email_confirmed_at on auth.users
  for each row execute function private.notify_welcome();
