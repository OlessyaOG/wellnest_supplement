begin;

alter table wellnest_private.profiles
  add column stack jsonb not null default '{}'::jsonb,
  add column share_stack boolean not null default false;

create function public.wellnest_get_stack()
returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce((select jsonb_build_object('stack', p.stack, 'share_stack', p.share_stack)
    from wellnest_private.profiles p where p.user_id = (select auth.uid())),
    '{"stack":{},"share_stack":false}'::jsonb);
$$;

create function public.wellnest_save_stack(p_stack jsonb, p_share boolean)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  owner_id uuid := auth.uid();
  slot text;
  names jsonb;
  normalized jsonb := '{}'::jsonb;
begin
  if owner_id is null then raise exception 'Sign-in required' using errcode = '42501'; end if;
  if jsonb_typeof(p_stack) is distinct from 'object' or octet_length(p_stack::text) > 18000 then
    raise exception 'Invalid supplement stack' using errcode = '22023';
  end if;

  for slot, names in select key, value from jsonb_each(p_stack) loop
    if slot not in ('morning', 'day', 'evening') or jsonb_typeof(names) <> 'array' then
      raise exception 'Invalid time of day' using errcode = '22023';
    end if;
    if jsonb_array_length(names) > 25 or exists (
      select 1 from jsonb_array_elements(names) as item(value)
      where jsonb_typeof(item.value) <> 'string'
        or char_length(item.value #>> '{}') not between 1 and 120
    ) then
      raise exception 'Invalid supplements for this time of day' using errcode = '22023';
    end if;
    select coalesce(jsonb_agg(name order by first_seen), '[]'::jsonb) into names
      from (select item.name, min(item.position) first_seen
        from jsonb_array_elements_text(names) with ordinality as item(name, position)
        group by item.name) unique_names;
    if jsonb_array_length(names) > 0 then
      normalized := normalized || jsonb_build_object(slot, names);
    end if;
  end loop;

  insert into wellnest_private.profiles (user_id, stack, share_stack)
  values (owner_id, normalized, coalesce(p_share, false))
  on conflict (user_id) do update set stack = excluded.stack, share_stack = excluded.share_stack;
  return normalized;
end;
$$;

create function public.wellnest_public_stack(p_username text)
returns jsonb language sql stable security definer set search_path = '' as $$
  select p.stack from wellnest_private.profiles p
  where p.username = lower(p_username) and p.is_public and p.share_stack;
$$;

revoke all on function public.wellnest_get_stack(), public.wellnest_save_stack(jsonb, boolean),
  public.wellnest_public_stack(text) from public, anon;
grant execute on function public.wellnest_get_stack(), public.wellnest_save_stack(jsonb, boolean) to authenticated;
grant execute on function public.wellnest_public_stack(text) to anon, authenticated;

commit;
