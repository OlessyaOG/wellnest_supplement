begin;

create schema wellnest_private;
revoke all on schema wellnest_private from public, anon, authenticated;

create table wellnest_private.administrators (
  user_id uuid primary key references auth.users(id) on delete cascade
);
alter table wellnest_private.administrators enable row level security;

create function public.is_wellnest_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from wellnest_private.administrators where user_id = (select auth.uid())
  );
$$;

revoke all on function public.is_wellnest_admin() from public, anon;
grant execute on function public.is_wellnest_admin() to authenticated;

grant select, insert, update, delete on public.newsletter_subscribers to authenticated;
grant insert, update, delete on public.supplements to authenticated;

create policy "Administrators can manage subscribers"
  on public.newsletter_subscribers for all to authenticated
  using ((select public.is_wellnest_admin()))
  with check ((select public.is_wellnest_admin()));

create policy "Administrators can manage supplements"
  on public.supplements for all to authenticated
  using ((select public.is_wellnest_admin()))
  with check ((select public.is_wellnest_admin()));

commit;
