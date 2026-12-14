begin;

create table wellnest_private.profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  username text unique check (username ~ '^[a-z0-9_]{3,24}$'),
  bio text not null default '',
  instagram text not null default '',
  tiktok text not null default '',
  website text not null default '',
  is_public boolean not null default false,
  share_favorites boolean not null default false,
  share_quiz boolean not null default false,
  favorites text[] not null default '{}',
  quiz_goal text not null default '',
  quiz_matches text[] not null default '{}',
  check (not is_public or username is not null)
);
alter table wellnest_private.profiles enable row level security;

create function public.wellnest_get_profile_settings()
returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce((
    select jsonb_build_object('username', p.username, 'bio', p.bio, 'instagram', p.instagram,
      'tiktok', p.tiktok, 'website', p.website, 'is_public', p.is_public,
      'share_favorites', p.share_favorites, 'share_quiz', p.share_quiz)
    from wellnest_private.profiles p where p.user_id = (select auth.uid())
  ), '{}'::jsonb);
$$;

create function public.wellnest_username_available(p_username text)
returns boolean language sql stable security definer set search_path = '' as $$
  select (select auth.uid()) is not null and p_username ~ '^[a-z0-9_]{3,24}$'
    and not exists (select 1 from wellnest_private.profiles p
      where p.username = p_username and p.user_id <> (select auth.uid()));
$$;

create function public.wellnest_save_profile(p_settings jsonb)
returns void language plpgsql security definer set search_path = '' as $$
declare
  owner_id uuid := auth.uid();
  handle text := nullif(lower(trim(coalesce(p_settings->>'username', ''))), '');
  public_profile boolean := coalesce((p_settings->>'is_public')::boolean, false);
  share_favorites boolean := public_profile and coalesce((p_settings->>'share_favorites')::boolean, false);
  share_quiz boolean := public_profile and coalesce((p_settings->>'share_quiz')::boolean, false);
  first_name text := trim(coalesce(p_settings->>'first_name', ''));
  last_name text := trim(coalesce(p_settings->>'last_name', ''));
  bio text := trim(coalesce(p_settings->>'bio', ''));
  instagram text := trim(coalesce(p_settings->>'instagram', ''));
  tiktok text := trim(coalesce(p_settings->>'tiktok', ''));
  website text := trim(coalesce(p_settings->>'website', ''));
  goal text := left(coalesce(p_settings->>'quiz_goal', ''), 80);
begin
  if owner_id is null then raise exception 'Sign-in required' using errcode = '42501'; end if;
  if (handle is not null and handle !~ '^[a-z0-9_]{3,24}$') or (public_profile and handle is null)
    or length(first_name) > 80 or length(last_name) > 80 or length(bio) > 280
    or length(instagram) > 300 or length(tiktok) > 300 or length(website) > 300
    or (instagram <> '' and instagram !~* '^https://(www\.)?instagram\.com/[^[:space:]]+$')
    or (tiktok <> '' and tiktok !~* '^https://(www\.)?tiktok\.com/[^[:space:]]+$')
    or (website <> '' and website !~* '^https://[^[:space:]]+$') then
    raise exception 'Invalid profile settings' using errcode = '22023';
  end if;

  insert into wellnest_private.profiles as p
    (user_id, username, bio, instagram, tiktok, website, is_public, share_favorites, share_quiz, favorites, quiz_goal, quiz_matches)
  values (owner_id, handle, bio, instagram, tiktok, website, public_profile, share_favorites, share_quiz,
    case when share_favorites then array(select left(value, 100) from jsonb_array_elements_text(p_settings->'favorites') limit 50) else '{}'::text[] end,
    case when share_quiz then goal else '' end,
    case when share_quiz then array(select left(value, 100) from jsonb_array_elements_text(p_settings->'quiz_matches') limit 30) else '{}'::text[] end)
  on conflict (user_id) do update set username = excluded.username, bio = excluded.bio,
    instagram = excluded.instagram, tiktok = excluded.tiktok, website = excluded.website,
    is_public = excluded.is_public, share_favorites = excluded.share_favorites, share_quiz = excluded.share_quiz,
    favorites = excluded.favorites, quiz_goal = excluded.quiz_goal, quiz_matches = excluded.quiz_matches;

  update auth.users u set raw_user_meta_data = coalesce(u.raw_user_meta_data, '{}'::jsonb)
    || jsonb_build_object('wellnest_first_name', first_name, 'wellnest_last_name', last_name), updated_at = now()
  where u.id = owner_id;
end;
$$;

create function public.wellnest_public_profile(p_username text)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'username', p.username, 'bio', p.bio, 'instagram', p.instagram, 'tiktok', p.tiktok, 'website', p.website,
    'first_name', coalesce(u.raw_user_meta_data->>'wellnest_first_name', u.raw_user_meta_data->>'given_name', ''),
    'last_name', coalesce(u.raw_user_meta_data->>'wellnest_last_name', u.raw_user_meta_data->>'family_name', ''),
    'photo', coalesce(u.raw_user_meta_data->>'avatar_url', u.raw_user_meta_data->>'picture', ''),
    'avatar_path', (select o.name from storage.objects o
      where o.bucket_id = 'wellnest-avatars' and o.name = p.user_id::text || '/avatar.jpg'),
    'favorites', case when p.share_favorites then p.favorites else '{}'::text[] end,
    'quiz_goal', case when p.share_quiz then p.quiz_goal else '' end,
    'quiz_matches', case when p.share_quiz then p.quiz_matches else '{}'::text[] end
  )
  from wellnest_private.profiles p join auth.users u on u.id = p.user_id
  where p.is_public and p.username = lower(p_username);
$$;

create function public.wellnest_avatar_is_public(p_path text)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from wellnest_private.profiles p
    where p.is_public and p.user_id::text || '/avatar.jpg' = p_path);
$$;

revoke all on function public.wellnest_get_profile_settings(), public.wellnest_username_available(text),
  public.wellnest_save_profile(jsonb), public.wellnest_public_profile(text), public.wellnest_avatar_is_public(text) from public, anon;
grant execute on function public.wellnest_get_profile_settings(), public.wellnest_username_available(text),
  public.wellnest_save_profile(jsonb) to authenticated;
grant execute on function public.wellnest_public_profile(text), public.wellnest_avatar_is_public(text) to anon, authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('wellnest-avatars', 'wellnest-avatars', false, 524288, array['image/jpeg'])
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

create policy "Wellnest users read their avatar"
  on storage.objects for select to authenticated
  using (bucket_id = 'wellnest-avatars' and name = (select auth.uid())::text || '/avatar.jpg');

create policy "Wellnest users upload their avatar"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'wellnest-avatars' and name = (select auth.uid())::text || '/avatar.jpg');

create policy "Wellnest users replace their avatar"
  on storage.objects for update to authenticated
  using (bucket_id = 'wellnest-avatars' and name = (select auth.uid())::text || '/avatar.jpg')
  with check (bucket_id = 'wellnest-avatars' and name = (select auth.uid())::text || '/avatar.jpg');

create policy "Wellnest users remove their avatar"
  on storage.objects for delete to authenticated
  using (bucket_id = 'wellnest-avatars' and name = (select auth.uid())::text || '/avatar.jpg');

create policy "Wellnest visitors read opted-in avatars"
  on storage.objects for select to anon, authenticated
  using (bucket_id = 'wellnest-avatars' and (select public.wellnest_avatar_is_public(name)));

commit;
