create table public.roasts (
  id uuid primary key default gen_random_uuid(),
  url text not null,
  site_title text,
  roast text not null,
  score integer not null check (score between 1 and 100),
  badge text not null,
  fixes jsonb,
  created_at timestamptz default now()
);

create index roasts_url_created_at_idx
  on public.roasts (url, created_at desc);

alter table public.roasts enable row level security;

revoke all on table public.roasts from public, anon, authenticated;
grant select on table public.roasts to anon, authenticated;
grant insert, select on table public.roasts to service_role;

create policy "roasts are publicly readable"
  on public.roasts
  for select
  to anon, authenticated
  using (true);

alter publication supabase_realtime add table public.roasts;
