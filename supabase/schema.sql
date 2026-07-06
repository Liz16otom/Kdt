create table if not exists public.departments (
  id text primary key,
  name text not null unique,
  description text not null default 'Sin descripcion',
  created_at timestamp with time zone not null default now()
);

create table if not exists public.products (
  id text primary key,
  name text not null,
  department text not null,
  stock integer not null default 0,
  min integer not null default 0,
  price numeric(12, 2) not null default 0,
  category text not null,
  created_at timestamp with time zone not null default now()
);

alter table public.departments enable row level security;
alter table public.products enable row level security;

create policy "Allow public read departments"
  on public.departments
  for select
  using (true);

create policy "Allow public insert departments"
  on public.departments
  for insert
  with check (true);

create policy "Allow public read products"
  on public.products
  for select
  using (true);

create policy "Allow public insert products"
  on public.products
  for insert
  with check (true);
