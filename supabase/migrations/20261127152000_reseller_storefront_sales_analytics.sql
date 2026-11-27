-- Reseller storefront customization, local sales and auditable stock movements.
alter table public.reseller_accounts add column if not exists store_slug text, add column if not exists store_enabled boolean not null default false, add column if not exists store_logo_url text, add column if not exists store_cover_url text, add column if not exists store_bio text, add column if not exists store_theme_color text not null default '#2563eb', add column if not exists store_whatsapp text, add column if not exists store_delivery_info text, add column if not exists store_social_links jsonb not null default '{}'::jsonb;
create unique index if not exists reseller_accounts_store_slug_unique on public.reseller_accounts(store_slug) where store_slug is not null;
alter table public.reseller_inventory add column if not exists store_visible boolean not null default false, add column if not exists store_product_description text;
drop policy if exists reseller_accounts_owner_profile_update on public.reseller_accounts;
create policy reseller_accounts_owner_profile_update on public.reseller_accounts for update to authenticated using(user_id=auth.uid() and status='approved') with check(user_id=auth.uid() and status='approved');
drop policy if exists reseller_accounts_public_store_read on public.reseller_accounts;
create policy reseller_accounts_public_store_read on public.reseller_accounts for select to anon,authenticated using(status='approved' and store_enabled=true and store_slug is not null);

create table if not exists public.reseller_sales(id uuid primary key default gen_random_uuid(), reseller_id uuid not null references public.profiles(id) on delete cascade, customer_id uuid references public.reseller_customers(id) on delete set null, customer_name text, customer_phone text, subtotal numeric(12,2) not null check(subtotal>=0), cost_total numeric(12,2) not null check(cost_total>=0), gross_profit numeric(12,2) not null, payment_method text not null default 'cash' check(payment_method in ('cash','mpesa','bank','credit','other')), note text, created_at timestamptz not null default now());
create table if not exists public.reseller_sale_items(id uuid primary key default gen_random_uuid(), sale_id uuid not null references public.reseller_sales(id) on delete cascade, product_id uuid not null references public.products(id) on delete restrict, product_name text not null, quantity integer not null check(quantity>0), unit_cost numeric(12,2) not null check(unit_cost>=0), unit_price numeric(12,2) not null check(unit_price>=0), line_total numeric(12,2) not null check(line_total>=0), line_profit numeric(12,2) not null, created_at timestamptz not null default now());
create table if not exists public.reseller_inventory_movements(id uuid primary key default gen_random_uuid(), reseller_id uuid not null references public.profiles(id) on delete cascade, product_id uuid not null references public.products(id) on delete restrict, inventory_id uuid references public.reseller_inventory(id) on delete set null, quantity_delta integer not null, movement_type text not null check(movement_type in ('stock_in','sale','adjustment')), note text, created_at timestamptz not null default now());
alter table public.reseller_sales enable row level security; alter table public.reseller_sale_items enable row level security; alter table public.reseller_inventory_movements enable row level security;
drop policy if exists reseller_sales_owner_read on public.reseller_sales;
create policy reseller_sales_owner_read on public.reseller_sales for select to authenticated using(reseller_id=auth.uid() or public.is_admin());
drop policy if exists reseller_sale_items_owner_read on public.reseller_sale_items;
create policy reseller_sale_items_owner_read on public.reseller_sale_items for select to authenticated using(exists(select 1 from public.reseller_sales s where s.id=sale_id and (s.reseller_id=auth.uid() or public.is_admin())));
drop policy if exists reseller_movements_owner_read on public.reseller_inventory_movements;
create policy reseller_movements_owner_read on public.reseller_inventory_movements for select to authenticated using(reseller_id=auth.uid() or public.is_admin());
grant select on public.reseller_sales,public.reseller_sale_items,public.reseller_inventory_movements to authenticated;
drop policy if exists reseller_inventory_public_store_items on public.reseller_inventory;
create policy reseller_inventory_public_store_items on public.reseller_inventory for select to anon,authenticated using(store_visible=true and quantity>0 and exists(select 1 from public.reseller_accounts a where a.user_id=reseller_id and a.status='approved' and a.store_enabled=true and a.store_slug is not null));

create or replace function public.capture_reseller_stock_movement() returns trigger language plpgsql security definer set search_path=public as $$
declare delta int; kind text;
begin
 if tg_op='INSERT' then delta=new.quantity; kind='stock_in';
 else delta=new.quantity-old.quantity; if delta>0 then kind='stock_in'; elsif delta<0 then kind='sale'; else return new; end if; end if;
 insert into public.reseller_inventory_movements(reseller_id,product_id,inventory_id,quantity_delta,movement_type,note) values(new.reseller_id,new.product_id,new.id,delta,kind,case when tg_op='INSERT' then 'Opening stock' when kind='sale' then 'Sale stock deduction' else 'Inventory adjustment' end);
 return new;
end $$;
drop trigger if exists reseller_inventory_stock_audit on public.reseller_inventory;
create trigger reseller_inventory_stock_audit after insert or update of quantity on public.reseller_inventory for each row execute function public.capture_reseller_stock_movement();

create or replace function public.record_reseller_sale(p_items jsonb,p_customer_id uuid default null,p_customer_name text default null,p_customer_phone text default null,p_payment_method text default 'cash',p_note text default null)
returns uuid language plpgsql security definer set search_path=public as $$
declare uid uuid:=auth.uid(); sale_id uuid:=gen_random_uuid(); line record; stockrow public.reseller_inventory%rowtype; prod public.products%rowtype; q integer; revenue numeric(12,2):=0; cost numeric(12,2):=0;
begin
 if uid is null or not exists(select 1 from public.reseller_accounts where user_id=uid and status='approved') then raise exception 'Approved reseller account required'; end if;
 if p_items is null or jsonb_typeof(p_items)<>'array' or jsonb_array_length(p_items)=0 then raise exception 'Select sale items'; end if;
 if p_customer_id is not null and not exists(select 1 from public.reseller_customers where id=p_customer_id and reseller_id=uid) then raise exception 'Customer does not belong to your account'; end if;
 if p_payment_method not in ('cash','mpesa','bank','credit','other') then raise exception 'Invalid payment method'; end if;
 if (select count(*) from jsonb_array_elements(p_items))<>(select count(distinct value->>'productId') from jsonb_array_elements(p_items)) then raise exception 'Each product can only appear once per sale'; end if;
 for line in select value from jsonb_array_elements(p_items) loop
  q:=(line.value->>'quantity')::integer; if q<1 or q>10000 then raise exception 'Invalid quantity'; end if;
  select * into stockrow from public.reseller_inventory where reseller_id=uid and product_id=(line.value->>'productId')::uuid for update;
  if not found then raise exception 'Product not found in your stock'; end if;
  if stockrow.quantity<q then raise exception 'Insufficient reseller stock'; end if;
  revenue:=revenue+stockrow.selling_price*q; cost:=cost+stockrow.cost_price*q;
 end loop;
 insert into public.reseller_sales(id,reseller_id,customer_id,customer_name,customer_phone,subtotal,cost_total,gross_profit,payment_method,note) values(sale_id,uid,p_customer_id,nullif(trim(p_customer_name),''),nullif(trim(p_customer_phone),''),revenue,cost,revenue-cost,p_payment_method,nullif(trim(p_note),''));
 for line in select value from jsonb_array_elements(p_items) loop
  q:=(line.value->>'quantity')::integer;
  select * into stockrow from public.reseller_inventory where reseller_id=uid and product_id=(line.value->>'productId')::uuid for update;
  select * into prod from public.products where id=stockrow.product_id;
  insert into public.reseller_sale_items(sale_id,product_id,product_name,quantity,unit_cost,unit_price,line_total,line_profit) values(sale_id,prod.id,prod.name,q,stockrow.cost_price,stockrow.selling_price,stockrow.selling_price*q,(stockrow.selling_price-stockrow.cost_price)*q);
  update public.reseller_inventory set quantity=quantity-q,updated_at=now() where id=stockrow.id;
 end loop;
 return sale_id;
end $$;
revoke all on function public.record_reseller_sale(jsonb,uuid,text,text,text,text) from public,anon;
grant execute on function public.record_reseller_sale(jsonb,uuid,text,text,text,text) to authenticated;

-- Public mini-store reads only the safe seller profile fields, never private account/KYC data.
grant select (user_id,status,store_enabled,business_name,store_slug,store_logo_url,store_cover_url,store_bio,store_theme_color,store_whatsapp,store_delivery_info,location,contact_phone) on public.reseller_accounts to anon;
revoke select on public.reseller_inventory from anon;
grant select (id,reseller_id,product_id,quantity,selling_price,store_visible,store_product_description,updated_at) on public.reseller_inventory to anon;

-- Public reseller logos and banners; each reseller can manage only their own folder.
insert into storage.buckets(id,name,public) values('reseller-store-assets','reseller-store-assets',true) on conflict(id) do update set public=true;
drop policy if exists reseller_store_assets_public_read on storage.objects;
create policy reseller_store_assets_public_read on storage.objects for select to anon,authenticated using(bucket_id='reseller-store-assets');
drop policy if exists reseller_store_assets_owner_insert on storage.objects;
create policy reseller_store_assets_owner_insert on storage.objects for insert to authenticated with check(bucket_id='reseller-store-assets' and (storage.foldername(name))[1]=auth.uid()::text);
drop policy if exists reseller_store_assets_owner_update on storage.objects;
create policy reseller_store_assets_owner_update on storage.objects for update to authenticated using(bucket_id='reseller-store-assets' and (storage.foldername(name))[1]=auth.uid()::text) with check(bucket_id='reseller-store-assets' and (storage.foldername(name))[1]=auth.uid()::text);
drop policy if exists reseller_store_assets_owner_delete on storage.objects;
create policy reseller_store_assets_owner_delete on storage.objects for delete to authenticated using(bucket_id='reseller-store-assets' and (storage.foldername(name))[1]=auth.uid()::text);

-- Atomic restocking: quantities add to existing stock instead of silently replacing it.
create or replace function public.reseller_restock_inventory(p_product_id uuid,p_quantity integer,p_cost_price numeric,p_selling_price numeric)
returns uuid language plpgsql security definer set search_path=public as $$
declare uid uuid:=auth.uid(); inventory_id uuid;
begin
 if uid is null or not exists(select 1 from public.reseller_accounts where user_id=uid and status='approved') then raise exception 'Approved reseller account required'; end if;
 if p_quantity<1 or p_quantity>100000 or p_cost_price<0 or p_selling_price<0 then raise exception 'Invalid restock values'; end if;
 if not exists(select 1 from public.products where id=p_product_id and status='active' and wholesale_enabled=true) then raise exception 'Product is not available for reseller purchasing'; end if;
 insert into public.reseller_inventory(reseller_id,product_id,quantity,cost_price,selling_price,updated_at)
 values(uid,p_product_id,p_quantity,p_cost_price,p_selling_price,now())
 on conflict(reseller_id,product_id) do update set quantity=public.reseller_inventory.quantity+excluded.quantity,cost_price=excluded.cost_price,selling_price=excluded.selling_price,updated_at=now()
 returning id into inventory_id;
 return inventory_id;
end $$;
revoke all on function public.reseller_restock_inventory(uuid,integer,numeric,numeric) from public,anon;
grant execute on function public.reseller_restock_inventory(uuid,integer,numeric,numeric) to authenticated;

-- Protect approval metadata from reseller self-editing and enforce wholesale-only stock entries.
create or replace function public.guard_reseller_account_changes() returns trigger language plpgsql security definer set search_path=public as $$
begin
 if not public.is_admin() then
  if new.user_id is distinct from old.user_id or new.status is distinct from old.status or new.reviewed_by is distinct from old.reviewed_by or new.reviewed_at is distinct from old.reviewed_at then
   raise exception 'Only marketplace administrators can change reseller approval status';
  end if;
 end if;
 if new.store_slug is not null and new.store_slug !~ '^[a-z0-9]+(-[a-z0-9]+)*$' then raise exception 'Store slug may contain only lowercase letters, numbers and hyphens'; end if;
 if new.store_theme_color !~ '^#[0-9A-Fa-f]{6}$' then raise exception 'Theme color must be a six-digit hex value'; end if;
 return new;
end $$;
drop trigger if exists reseller_account_guard on public.reseller_accounts;
create trigger reseller_account_guard before update on public.reseller_accounts for each row execute function public.guard_reseller_account_changes();

create or replace function public.guard_reseller_inventory() returns trigger language plpgsql security definer set search_path=public as $$
begin
 if not public.is_admin() then
  if new.reseller_id is distinct from auth.uid() or not exists(select 1 from public.reseller_accounts where user_id=auth.uid() and status='approved') then raise exception 'Approved reseller inventory access required'; end if;
 end if;
 if not exists(select 1 from public.products where id=new.product_id and status='active' and wholesale_enabled=true) then raise exception 'Inventory product must be active and wholesale-enabled'; end if;
 return new;
end $$;
drop trigger if exists reseller_inventory_guard on public.reseller_inventory;
create trigger reseller_inventory_guard before insert or update on public.reseller_inventory for each row execute function public.guard_reseller_inventory();
