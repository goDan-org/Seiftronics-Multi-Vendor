-- Reseller storefront customization, local sales and auditable stock movements.
alter table public.reseller_accounts
  add column if not exists store_slug text,
  add column if not exists store_enabled boolean not null default false,
  add column if not exists store_logo_url text,
  add column if not exists store_cover_url text,
  add column if not exists store_bio text,
  add column if not exists store_theme_color text not null default '#2563eb',
  add column if not exists store_whatsapp text,
  add column if not exists store_delivery_info text,
  add column if not exists store_social_links jsonb not null default '{}'::jsonb;

create unique index if not exists reseller_accounts_store_slug_unique
  on public.reseller_accounts(store_slug) where store_slug is not null;

alter table public.reseller_inventory
  add column if not exists store_visible boolean not null default false,
  add column if not exists store_product_description text;

create table if not exists public.reseller_sales (
  id uuid primary key default gen_random_uuid(),
  reseller_id uuid not null references public.profiles(id) on delete cascade,
  customer_id uuid references public.reseller_customers(id) on delete set null,
  customer_name text,
  customer_phone text,
  subtotal numeric(12,2) not null check (subtotal >= 0),
  cost_total numeric(12,2) not null check (cost_total >= 0),
  gross_profit numeric(12,2) not null,
  payment_method text not null default 'cash' check (payment_method in ('cash','mpesa','bank','credit','other')),
  note text,
  created_at timestamptz not null default now()
);
create table if not exists public.reseller_sale_items (
  id uuid primary key default gen_random_uuid(),
  sale_id uuid not null references public.reseller_sales(id) on delete cascade,
  product_id uuid not null references public.products(id) on delete restrict,
  product_name text not null,
  quantity integer not null check (quantity > 0),
  unit_cost numeric(12,2) not null check (unit_cost >= 0),
  unit_price numeric(12,2) not null check (unit_price >= 0),
  line_total numeric(12,2) not null check (line_total >= 0),
  line_profit numeric(12,2) not null,
  created_at timestamptz not null default now()
);
create table if not exists public.reseller_inventory_movements (
  id uuid primary key default gen_random_uuid(),
  reseller_id uuid not null references public.profiles(id) on delete cascade,
  product_id uuid not null references public.products(id) on delete restrict,
  inventory_id uuid references public.reseller_inventory(id) on delete set null,
  quantity_delta integer not null,
  movement_type text not null check (movement_type in ('stock_in','sale','adjustment')),
  note text,
  created_at timestamptz not null default now()
);

alter table public.reseller_sales enable row level security;
alter table public.reseller_sale_items enable row level security;
alter table public.reseller_inventory_movements enable row level security;
drop policy if exists reseller_sales_owner_read on public.reseller_sales;
create policy reseller_sales_owner_read on public.reseller_sales for select to authenticated using (reseller_id=auth.uid() or public.is_admin());
drop policy if exists reseller_sale_items_owner_read on public.reseller_sale_items;
create policy reseller_sale_items_owner_read on public.reseller_sale_items for select to authenticated using (exists(select 1 from public.reseller_sales s where s.id=sale_id and (s.reseller_id=auth.uid() or public.is_admin())));
drop policy if exists reseller_inventory_movements_owner_read on public.reseller_inventory_movements;
create policy reseller_inventory_movements_owner_read on public.reseller_inventory_movements for select to authenticated using (reseller_id=auth.uid() or public.is_admin());
grant select on public.reseller_sales,public.reseller_sale_items,public.reseller_inventory_movements to authenticated;

drop policy if exists reseller_storefront_public_inventory on public.reseller_inventory;
create policy reseller_storefront_public_inventory on public.reseller_inventory for select to anon,authenticated using (
  store_visible=true and quantity>0 and exists (
    select 1 from public.reseller_accounts a
    where a.user_id=reseller_id and a.status='approved' and a.store_enabled=true and a.store_slug is not null
  )
);

create or replace function public.log_reseller_inventory_movement()
returns trigger language plpgsql security definer set search_path=public as $$
declare delta integer; kind text;
begin
  if tg_op='INSERT' then delta=new.quantity; kind='stock_in';
  else delta=new.quantity-old.quantity; if delta>0 then kind='stock_in'; elsif delta<0 then kind='sale'; else return new; end if; end if;
  insert into public.reseller_inventory_movements(reseller_id,product_id,inventory_id,quantity_delta,movement_type,note)
  values(new.reseller_id,new.product_id,new.id,delta,kind,case when tg_op='UPDATE' then 'Stock quantity changed' else 'Initial stock entry' end);
  return new;
end $$;
drop trigger if exists reseller_inventory_movement_audit on public.reseller_inventory;
create trigger reseller_inventory_movement_audit after insert or update of quantity on public.reseller_inventory
for each row execute function public.log_reseller_inventory_movement();

create or replace function public.record_reseller_sale(
  p_items jsonb,
  p_customer_id uuid default null,
  p_customer_name text default null,
  p_customer_phone text default null,
  p_payment_method text default 'cash',
  p_note text default null
) returns uuid
language plpgsql security definer set search_path=public as $$
declare
  v_reseller uuid:=auth.uid();
  v_sale uuid:=gen_random_uuid();
  v_item record;
  v_inventory public.reseller_inventory%rowtype;
  v_product public.products%rowtype;
  v_qty integer;
  v_subtotal numeric(12,2):=0;
  v_cost numeric(12,2):=0;
begin
  if v_reseller is null or not exists(select 1 from public.reseller_accounts where user_id=v_reseller and status='approved') then
    raise exception 'Approved reseller account required';
  end if;
  if p_items is null or jsonb_typeof(p_items)<>'array' or jsonb_array_length(p_items)=0 then raise exception 'Sale requires items'; end if;
  if p_customer_id is not null and not exists(select 1 from public.reseller_customers where id=p_customer_id and reseller_id=v_reseller) then raise exception 'Customer does not belong to your account'; end if;
  if p_payment_method not in ('cash','mpesa','bank','credit','other') then raise exception 'Invalid payment method'; end if;
  -- Validate all lines and lock inventory rows before writing.
  for v_item in select value from jsonb_array_elements(p_items) loop
    v_qty:=(v_item.value->>'quantity')::integer;
    if v_qty<1 or v_qty>10000 then raise exception 'Invalid quantity'; end if;
    select * into v_inventory from public.reseller_inventory where reseller_id=v_reseller and product_id=(v_item.value->>'productId')::uuid for update;
    if not found then raise exception 'Product is not in your stock'; end if;
    if v_inventory.quantity<v_qty then raise exception 'Insufficient stock for product'; end if;
    v_subtotal:=v_subtotal+v_inventory.selling_price*v_qty;
    v_cost:=v_cost+v_inventory.cost_price*v_qty;
  end loop;
  insert into public.reseller_sales(id,reseller_id,customer_id,customer_name,customer_phone,subtotal,cost_total,gross_profit,payment_method,note)
  values(v_sale,v_reseller,p_customer_id,nullif(trim(p_customer_name),''),nullif(trim(p_customer_phone),''),v_subtotal,v_cost,v_subtotal-v_cost,p_payment_method,nullif(trim(p_note),''));
  for v_item in select value from jsonb_array_elements(p_items) loop
    v_qty:=(v_item.value->>'quantity')::integer;
    select * into v_inventory from public.reseller_inventory where reseller_id=v_reseller and product_id=(v_item.value->>'productId')::uuid for update;
    select * into v_product from public.products where id=v_inventory.product_id;
    insert into public.reseller_sale_items(sale_id,product_id,product_name,quantity,unit_cost,unit_price,line_total,line_profit)
    values(v_sale,v_product.id,v_product.name,v_qty,v_inventory.cost_price,v_inventory.selling_price,v_inventory.selling_price*v_qty,(v_inventory.selling_price-v_inventory.cost_price)*v_qty);
    update public.reseller_inventory set quantity=quantity-v_qty,updated_at=now() where id=v_inventory.id;
  end loop;
  return v_sale;
end $$;
revoke all on function public.record_reseller_sale(jsonb,uuid,text,text,text,text) from public,anon;
grant execute on function public.record_reseller_sale(jsonb,uuid,text,text,text,text) to authenticated;
