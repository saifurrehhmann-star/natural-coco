-- Private single-row JSON store used by the server only.
create table if not exists public.natura_app_store (
  id text primary key check (id = 'main'),
  payload jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.natura_app_store enable row level security;
revoke all on table public.natura_app_store from anon, authenticated;
grant all on table public.natura_app_store to service_role;

-- Public read access for product/banner images; uploads require the server key.
insert into storage.buckets (id, name, public, file_size_limit)
values ('natura-uploads', 'natura-uploads', true, 12582912)
on conflict (id) do update set public = true, file_size_limit = 12582912;
