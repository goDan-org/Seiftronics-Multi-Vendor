-- SeifTronics reseller operations and official-store profile foundation.
-- Reseller access is separate from ordinary marketplace seller access.
alter table public.products
  add column if not exists reseller_price numeric(12,2) check (reseller_price is null or reseller_price >= 0),
  add column if not exists reseller_min_quantity integer not null default 1 check (reseller_min_quantity >= 1),
  add column if not exists wholesale_enabled boolean not null default false;

create table if not exists public.reseller_accounts (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  business_name text not null,
  business_description text,
  contact_phone text,
  location text,
  status text not null default 'pending' check (status in ('pending','approved','suspended','rejected')),
  reviewed_by uuid references public.profiles(id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table if not exists public.reseller_customers (
  id uuid primary key default gen_random_uuid(),
  reseller_id uuid not null references public.profiles(id) on delete cascade,
  name text not null,
  phone text,
  email text,
  notes text,
  created_at timestamptz not null default now()
);
create table if not exists public.reseller_inventory (
  id uuid primary key default gen_random_uuid(),
  reseller_id uuid not null references public.profiles(id) on delete cascade,
  product_id uuid not null references public.products(id) on delete restrict,
  quantity integer not null default 0 check (quantity >= 0),
  cost_price numeric(12,2) not null default 0 check (cost_price >= 0),
  selling_price numeric(12,2) not null default 0 check (selling_price >= 0),
  updated_at timestamptz not null default now(),
  unique(reseller_id, product_id)
);
create table if not exists public.reseller_order_requests (
  id uuid primary key default gen_random_uuid(),
  reseller_id uuid not null references public.profiles(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending','approved','rejected','cancelled','fulfilled')),
  subtotal numeric(12,2) not null default 0 check (subtotal >= 0),
  reseller_note text,
  admin_note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table if not exists public.reseller_order_request_items (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.reseller_order_requests(id) on delete cascade,
  product_id uuid not null references public.products(id) on delete restrict,
  product_name text not null,
  unit_price numeric(12,2) not null check (unit_price >= 0),
  quantity integer not null check (quantity > 0),
  created_at timestamptz not null default now()
);

create table if not exists public.seiftronics_store_profile (
  id boolean primary key default true check (id = true),
  store_name text not null default 'SeifTronics',
  description text,
  logo_url text,
  cover_image_url text,
  phone text,
  whatsapp text,
  email text,
  location text default 'Wajir, Kenya',
  delivery_information text,
  return_policy text,
  opening_hours text,
  website_url text default 'https://seiftronics.co.ke',
  social_links jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  updated_by uuid references public.profiles(id) on delete set null
);
insert into public.seiftronics_store_profile (id) values (true) on conflict (id) do nothing;

alter table public.reseller_accounts enable row level security;
alter table public.reseller_customers enable row level security;
alter table public.reseller_inventory enable row level security;
alter table public.reseller_order_requests enable row level security;
alter table public.reseller_order_request_items enable row level security;
alter table public.seiftronics_store_profile enable row level security;

drop policy if exists reseller_accounts_read_self on public.reseller_accounts;
create policy reseller_accounts_read_self on public.reseller_accounts for select to authenticated using (user_id = auth.uid() or public.is_admin());
drop policy if exists reseller_accounts_submit_self on public.reseller_accounts;
create policy reseller_accounts_submit_self on public.reseller_accounts for insert to authenticated with check (user_id = auth.uid() and status = 'pending');
drop policy if exists reseller_accounts_admin_manage on public.reseller_accounts;
create policy reseller_accounts_admin_manage on public.reseller_accounts for all to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists reseller_customers_owner_all on public.reseller_customers;
create policy reseller_customers_owner_all on public.reseller_customers for all to authenticated using (reseller_id = auth.uid() and exists (select 1 from public.reseller_accounts a where a.user_id = auth.uid() and a.status = 'approved')) with check (reseller_id = auth.uid() and exists (select 1 from public.reseller_accounts a where a.user_id = auth.uid() and a.status = 'approved'));

drop policy if exists reseller_inventory_owner_all on public.reseller_inventory;
create policy reseller_inventory_owner_all on public.reseller_inventory for all to authenticated using (reseller_id = auth.uid() and exists (select 1 from public.reseller_accounts a where a.user_id = auth.uid() and a.status = 'approved')) with check (reseller_id = auth.uid() and exists (select 1 from public.reseller_accounts a where a.user_id = auth.uid() and a.status = 'approved'));
drop policy if exists reseller_inventory_admin_read on public.reseller_inventory;
create policy reseller_inventory_admin_read on public.reseller_inventory for select to authenticated using (public.is_admin());

drop policy if exists reseller_order_requests_self_read on public.reseller_order_requests;
create policy reseller_order_requests_self_read on public.reseller_order_requests for select to authenticated using (reseller_id = auth.uid() or public.is_admin());
drop policy if exists reseller_order_requests_self_insert on public.reseller_order_requests;
create policy reseller_order_requests_self_insert on public.reseller_order_requests for insert to authenticated with check (reseller_id = auth.uid() and exists (select 1 from public.reseller_accounts a where a.user_id = auth.uid() and a.status = 'approved'));
drop policy if exists reseller_order_requests_admin_update on public.reseller_order_requests;
create policy reseller_order_requests_admin_update on public.reseller_order_requests for update to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists reseller_request_items_access on public.reseller_order_request_items;
create policy reseller_request_items_access on public.reseller_order_request_items for all to authenticated using (exists (select 1 from public.reseller_order_requests r where r.id = request_id and (r.reseller_id = auth.uid() or public.is_admin()))) with check (exists (select 1 from public.reseller_order_requests r where r.id = request_id and (r.reseller_id = auth.uid() or public.is_admin())));

drop policy if exists seiftronics_profile_public_read on public.seiftronics_store_profile;
create policy seiftronics_profile_public_read on public.seiftronics_store_profile for select to anon, authenticated using (true);
drop policy if exists seiftronics_profile_admin_update on public.seiftronics_store_profile;
create policy seiftronics_profile_admin_update on public.seiftronics_store_profile for all to authenticated using (public.is_admin()) with check (public.is_admin());

grant select on public.seiftronics_store_profile to anon, authenticated;
grant all on public.reseller_accounts, public.reseller_customers, public.reseller_inventory, public.reseller_order_requests, public.reseller_order_request_items to authenticated;
