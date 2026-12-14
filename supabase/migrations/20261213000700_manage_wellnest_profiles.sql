begin;

create function public.list_wellnest_profiles(p_search text default '', p_offset integer default 0)
returns table (user_id uuid, email text, first_name text, last_name text, avatar_url text, is_admin boolean)
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_wellnest_admin() then
    raise exception 'Administrator access required' using errcode = '42501';
  end if;

  return query
    select u.id, u.email::text, profile.given_name, profile.family_name, profile.picture, a.user_id is not null
    from auth.users u
    cross join lateral (
      select
        coalesce(u.raw_user_meta_data->>'wellnest_first_name', u.raw_user_meta_data->>'given_name',
          split_part(coalesce(u.raw_user_meta_data->>'full_name', u.raw_user_meta_data->>'name', ''), ' ', 1)) as given_name,
        coalesce(u.raw_user_meta_data->>'wellnest_last_name', u.raw_user_meta_data->>'family_name',
          regexp_replace(coalesce(u.raw_user_meta_data->>'full_name', u.raw_user_meta_data->>'name', ''), '^[^ ]+ *', '')) as family_name,
        coalesce(u.raw_user_meta_data->>'wellnest_avatar_url', u.raw_user_meta_data->>'avatar_url', u.raw_user_meta_data->>'picture', '') as picture
    ) profile
    left join wellnest_private.administrators a on a.user_id = u.id
    where strpos(lower(concat_ws(' ', profile.given_name, profile.family_name, u.email)), lower(trim(coalesce(p_search, '')))) > 0
       or trim(coalesce(p_search, '')) = ''
    order by lower(u.email) nulls last, u.id
    limit 21 offset greatest(coalesce(p_offset, 0), 0);
end;
$$;

create function public.update_wellnest_profile(p_user_id uuid, p_first_name text, p_last_name text, p_avatar_url text, p_is_admin boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_wellnest_admin() then
    raise exception 'Administrator access required' using errcode = '42501';
  end if;

  if p_is_admin is null or p_first_name is null or p_last_name is null or p_avatar_url is null
      or char_length(p_first_name) > 80 or char_length(p_last_name) > 80
      or char_length(p_avatar_url) > 2048 or (p_avatar_url <> '' and p_avatar_url !~ '^https://[^[:space:]]+$') then
    raise exception 'Invalid profile details' using errcode = '22023';
  end if;

  lock table wellnest_private.administrators in share row exclusive mode;
  if not public.is_wellnest_admin() then
    raise exception 'Administrator access required' using errcode = '42501';
  end if;
  if p_user_id = auth.uid() and not p_is_admin then
    raise exception 'You cannot revoke your own administrator role' using errcode = '42501';
  end if;

  update auth.users
  set raw_user_meta_data = coalesce(raw_user_meta_data, '{}'::jsonb) || jsonb_build_object(
    'wellnest_first_name', trim(p_first_name),
    'wellnest_last_name', trim(p_last_name),
    'wellnest_avatar_url', p_avatar_url
  ), updated_at = now()
  where id = p_user_id;
  if not found then
    raise exception 'User no longer exists' using errcode = 'P0002';
  end if;

  if p_is_admin then
    insert into wellnest_private.administrators (user_id) values (p_user_id) on conflict do nothing;
  else
    delete from wellnest_private.administrators where user_id = p_user_id;
  end if;
end;
$$;

revoke all on function public.list_wellnest_profiles(text, integer) from public, anon;
revoke all on function public.update_wellnest_profile(uuid, text, text, text, boolean) from public, anon;
grant execute on function public.list_wellnest_profiles(text, integer) to authenticated;
grant execute on function public.update_wellnest_profile(uuid, text, text, text, boolean) to authenticated;

commit;
