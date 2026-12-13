begin;

alter table public.newsletter_subscribers
  add column first_name text,
  add column last_name text,
  add constraint newsletter_subscriber_names_valid check (
    (first_name is null and last_name is null)
    or (
      first_name is not null and last_name is not null
      and char_length(first_name) <= 80 and first_name ~ '[^[:space:]]'
      and char_length(last_name) <= 80 and last_name ~ '[^[:space:]]'
    )
  );

create function public.subscribe_to_newsletter(
  subscriber_email text,
  subscriber_first_name text,
  subscriber_last_name text
)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.newsletter_subscribers (email, first_name, last_name)
  values (lower(btrim(subscriber_email)), btrim(coalesce(subscriber_first_name, '')), btrim(coalesce(subscriber_last_name, '')))
  on conflict (email) do nothing;
$$;

revoke all on function public.subscribe_to_newsletter(text, text, text)
  from public, anon, authenticated;
grant execute on function public.subscribe_to_newsletter(text, text, text) to anon;
revoke execute on function public.subscribe_to_newsletter(text) from anon;

commit;
