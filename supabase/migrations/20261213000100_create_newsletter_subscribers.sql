begin;

create table public.newsletter_subscribers (
  email text primary key check (
    char_length(email) between 3 and 254
    and email = lower(btrim(email))
    and email ~ '^[^[:space:]@]+@[^[:space:]@]+$'
  ),
  subscribed_at timestamptz not null default now()
);

alter table public.newsletter_subscribers enable row level security;
revoke all privileges on table public.newsletter_subscribers
  from public, anon, authenticated;

create function public.subscribe_to_newsletter(subscriber_email text)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.newsletter_subscribers (email)
  values (lower(btrim(subscriber_email)))
  on conflict (email) do nothing;
$$;

revoke all on function public.subscribe_to_newsletter(text)
  from public, anon, authenticated;
grant execute on function public.subscribe_to_newsletter(text) to anon;

commit;
