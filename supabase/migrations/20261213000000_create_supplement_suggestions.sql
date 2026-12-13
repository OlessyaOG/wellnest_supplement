begin;

create table public.supplement_suggestions (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  supplement text not null check (
    char_length(supplement) <= 80 and supplement ~ '[^[:space:]]'
  ),
  details text not null default '' check (char_length(details) <= 500)
);

alter table public.supplement_suggestions enable row level security;

revoke all privileges on table public.supplement_suggestions
  from public, anon, authenticated;
grant insert (supplement, details) on table public.supplement_suggestions to anon;

create policy "Visitors can submit supplement suggestions"
  on public.supplement_suggestions
  for insert to anon
  with check (true);

commit;
