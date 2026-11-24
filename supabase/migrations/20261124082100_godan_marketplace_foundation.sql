create extension if not exists pgcrypto;

create type public.product_status as enum ('draft', 'active', 'archived');
create type public.order_status as enum ('pending', 'paid', 'cancelled', 'refunded');
create type public.payment_status as enum ('pending', 'success', 'failed', 'refunded');

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  phone text,
  avatar_url text,
  is_seller boolean not null default false,
  billing_address jsonb not null default '{}'::jsonb,
  shipping_address jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.categories (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  parent_id uuid references public.categories(id) on delete set null,
  created_at timestamptz not null default now()
);

create table public.products (
  id uuid primary key default gen_random_uuid(),
  seller_id uuid not null references public.profiles(id) on delete cascade,
  category_id uuid references public.categories(id) on delete set null,
  name text not null,
  slug text not null unique,
  description text,
  price numeric(12, 2) not null check (price >= 0),
  compare_at_price numeric(12, 2) check (compare_at_price >= 0),
  stock integer not null default 0 check (stock >= 0),
  status public.product_status not null default 'draft',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.product_images (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  storage_path text not null,
  alt_text text,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

create table public.product_reviews (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  author_name text not null,
  rating smallint not null check (rating between 1 and 5),
  content text not null,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  created_at timestamptz not null default now()
);

create table public.cart_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  product_id uuid not null references public.products(id) on delete cascade,
  quantity integer not null check (quantity > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, product_id)
);

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete restrict,
  status public.order_status not null default 'pending',
  subtotal numeric(12, 2) not null check (subtotal >= 0),
  shipping numeric(12, 2) not null default 0 check (shipping >= 0),
  total numeric(12, 2) not null check (total >= 0),
  currency text not null default 'KES',
  billing_address jsonb not null default '{}'::jsonb,
  shipping_address jsonb,
  customer_note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  product_id uuid not null references public.products(id) on delete restrict,
  seller_id uuid not null references public.profiles(id) on delete restrict,
  name text not null,
  unit_price numeric(12, 2) not null check (unit_price >= 0),
  quantity integer not null check (quantity > 0),
  created_at timestamptz not null default now()
);

create table public.payments (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null unique references public.orders(id) on delete cascade,
  provider text not null default 'paystack',
  provider_reference text unique,
  status public.payment_status not null default 'pending',
  amount numeric(12, 2) not null check (amount >= 0),
  currency text not null default 'KES',
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index products_seller_status_idx on public.products(seller_id, status);
create index products_category_status_idx on public.products(category_id, status);
create index order_items_order_idx on public.order_items(order_id);
create index order_items_seller_idx on public.order_items(seller_id);
create index product_reviews_product_status_idx on public.product_reviews(product_id, status);

create or replace function public.create_marketplace_order(
  p_user_id uuid,
  p_items jsonb,
  p_shipping_address jsonb default '{}'::jsonb,
  p_billing_address jsonb default '{}'::jsonb,
  p_customer_note text default null
)
returns table(order_id uuid, total numeric, currency text)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_order_id uuid := gen_random_uuid();
  v_line record;
  v_product public.products%rowtype;
  v_total numeric(12, 2) := 0;
begin
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'Cart must contain at least one product';
  end if;

  for v_line in
    select (item->>'productId')::uuid as product_id,
           sum((item->>'quantity')::integer)::integer as quantity
    from jsonb_array_elements(p_items) as entry(item)
    group by (item->>'productId')::uuid
    order by (item->>'productId')::uuid
  loop
    if v_line.quantity < 1 or v_line.quantity > 100 then
      raise exception 'Invalid product quantity';
    end if;

    select * into v_product
    from public.products
    where id = v_line.product_id and status = 'active'
    for update;

    if not found then
      raise exception 'A product in your cart is no longer available';
    end if;
    if v_product.stock < v_line.quantity then
      raise exception 'Insufficient stock for product %', v_product.name;
    end if;
    v_total := v_total + v_product.price * v_line.quantity;
  end loop;

  insert into public.orders(id, user_id, subtotal, shipping, total, currency, billing_address, shipping_address, customer_note)
  values (
    v_order_id,
    p_user_id,
    v_total,
    0,
    v_total,
    'KES',
    coalesce(p_billing_address, '{}'::jsonb),
    coalesce(p_shipping_address, '{}'::jsonb),
    p_customer_note
  );

  for v_line in
    select (item->>'productId')::uuid as product_id,
           sum((item->>'quantity')::integer)::integer as quantity
    from jsonb_array_elements(p_items) as entry(item)
    group by (item->>'productId')::uuid
    order by (item->>'productId')::uuid
  loop
    select * into v_product from public.products where id = v_line.product_id;
    update public.products set stock = stock - v_line.quantity, updated_at = now() where id = v_line.product_id;
    insert into public.order_items(order_id, product_id, seller_id, name, unit_price, quantity)
    values (v_order_id, v_product.id, v_product.seller_id, v_product.name, v_product.price, v_line.quantity);
  end loop;

  return query select v_order_id, v_total, 'KES'::text;
end;
$$;

create or replace function public.release_marketplace_order(p_order_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_order public.orders%rowtype;
  v_line record;
begin
  select * into v_order from public.orders where id = p_order_id and status = 'pending' for update;
  if not found then return; end if;

  for v_line in
    select product_id, sum(quantity)::integer as quantity
    from public.order_items
    where order_items.order_id = p_order_id
    group by product_id
  loop
    update public.products
    set stock = stock + v_line.quantity, updated_at = now()
    where id = v_line.product_id;
  end loop;

  update public.orders set status = 'cancelled', updated_at = now() where id = p_order_id;
end;
$$;

create or replace function public.complete_marketplace_payment(p_provider_reference text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_payment public.payments%rowtype;
  v_order public.orders%rowtype;
  v_user_id uuid;
  v_line record;
  v_cart_quantity integer;
begin
  select * into v_payment
  from public.payments
  where provider_reference = p_provider_reference
  for update;
  if not found then raise exception 'Payment reference not found'; end if;
  if v_payment.status = 'success' then return; end if;
  if v_payment.status <> 'pending' then return; end if;

  select * into v_order
  from public.orders
  where id = v_payment.order_id and status = 'pending'
  for update;
  if not found then raise exception 'Order is no longer pending'; end if;
  v_user_id := v_order.user_id;

  for v_line in
    select product_id, quantity
    from public.order_items
    where order_id = v_order.id
  loop
    select quantity into v_cart_quantity
    from public.cart_items
    where user_id = v_user_id and product_id = v_line.product_id
    for update;
    if not found then continue; end if;

    if v_cart_quantity <= v_line.quantity then
      delete from public.cart_items
      where user_id = v_user_id and product_id = v_line.product_id;
    else
      update public.cart_items
      set quantity = quantity - v_line.quantity, updated_at = now()
      where user_id = v_user_id and product_id = v_line.product_id;
    end if;
  end loop;

  update public.orders set status = 'paid', updated_at = now() where id = v_order.id;
  update public.payments set status = 'success', updated_at = now() where id = v_payment.id;
end;
$$;

revoke all on function public.create_marketplace_order(uuid, jsonb, jsonb, jsonb, text) from public, anon, authenticated;
revoke all on function public.release_marketplace_order(uuid) from public, anon, authenticated;
revoke all on function public.complete_marketplace_payment(text) from public, anon, authenticated;
grant execute on function public.create_marketplace_order(uuid, jsonb, jsonb, jsonb, text) to service_role;
grant execute on function public.release_marketplace_order(uuid) to service_role;
grant execute on function public.complete_marketplace_payment(text) to service_role;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.profiles(id, display_name)
  values (new.id, coalesce(new.raw_user_meta_data->>'display_name', new.email));
  return new;
end;
$$;
revoke all on function public.handle_new_user() from public, anon, authenticated;

insert into public.profiles(id, display_name)
select id, coalesce(raw_user_meta_data->>'display_name', email)
from auth.users
on conflict (id) do nothing;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

alter table public.profiles enable row level security;
alter table public.categories enable row level security;
alter table public.products enable row level security;
alter table public.product_images enable row level security;
alter table public.product_reviews enable row level security;
alter table public.cart_items enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.payments enable row level security;

create policy "Users view own profile" on public.profiles
for select using (auth.uid() = id);

create policy "Users update own profile" on public.profiles
for update using (auth.uid() = id) with check (auth.uid() = id);

create policy "Categories are publicly readable" on public.categories
for select using (true);

create policy "Active products are publicly readable" on public.products
for select using (status = 'active');

create policy "Sellers manage own products" on public.products
for all using (auth.uid() = seller_id)
with check (auth.uid() = seller_id);

create policy "Images for active products are public" on public.product_images
for select using (
  exists (
    select 1 from public.products p
    where p.id = product_id and p.status = 'active'
  )
);

create policy "Approved reviews are publicly readable" on public.product_reviews
for select using (status = 'approved');

create policy "Users submit reviews for active products" on public.product_reviews
for insert with check (
  auth.uid() = user_id
  and exists (
    select 1 from public.products p
    where p.id = product_id and p.status = 'active'
  )
);

create policy "Sellers manage own product images" on public.product_images
for all using (
  exists (
    select 1 from public.products p
    where p.id = product_id and p.seller_id = auth.uid()
  )
) with check (
  exists (
    select 1 from public.products p
    where p.id = product_id and p.seller_id = auth.uid()
  )
);

create policy "Users manage own cart" on public.cart_items
for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "Users view own orders" on public.orders
for select using (auth.uid() = user_id);

create policy "Users view own order items" on public.order_items
for select using (
  exists (
    select 1 from public.orders o
    where o.id = order_id and o.user_id = auth.uid()
  )
);

create policy "Users view own payments" on public.payments
for select using (
  exists (
    select 1 from public.orders o
    where o.id = order_id and o.user_id = auth.uid()
  )
);

insert into storage.buckets (id, name, public)
values ('product-images', 'product-images', true)
on conflict (id) do update set public = excluded.public;

create policy "Product image files are public" on storage.objects
for select using (bucket_id = 'product-images');

create policy "Sellers upload product image files" on storage.objects
for insert with check (
  bucket_id = 'product-images'
  and auth.uid()::text = (storage.foldername(name))[1]
);

create policy "Sellers update product image files" on storage.objects
for update using (
  bucket_id = 'product-images'
  and auth.uid()::text = (storage.foldername(name))[1]
);

create policy "Sellers delete product image files" on storage.objects
for delete using (
  bucket_id = 'product-images'
  and auth.uid()::text = (storage.foldername(name))[1]
);
