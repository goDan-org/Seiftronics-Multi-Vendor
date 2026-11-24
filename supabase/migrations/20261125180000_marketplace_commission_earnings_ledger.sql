-- Marketplace commission ledger. A 10% platform rate is the initial policy and
-- can be changed by trusted administrators through the settings row.
create table if not exists public.marketplace_commission_settings (
  singleton boolean primary key default true check (singleton),
  commission_rate numeric(5,4) not null default 0.1000 check (commission_rate >= 0 and commission_rate <= 1),
  updated_at timestamptz not null default now()
);
insert into public.marketplace_commission_settings(singleton, commission_rate)
values (true, 0.1000)
on conflict (singleton) do nothing;

create table if not exists public.marketplace_earnings_ledger (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete restrict,
  order_item_id uuid not null unique references public.order_items(id) on delete restrict,
  seller_id uuid not null references public.profiles(id) on delete restrict,
  currency text not null default 'KES',
  gross_amount numeric(12,2) not null check (gross_amount >= 0),
  commission_rate numeric(5,4) not null check (commission_rate >= 0 and commission_rate <= 1),
  commission_amount numeric(12,2) not null check (commission_amount >= 0),
  seller_net_amount numeric(12,2) not null check (seller_net_amount >= 0),
  status text not null default 'pending' check (status in ('pending','available','paid')),
  created_at timestamptz not null default now(),
  available_at timestamptz,
  paid_at timestamptz
);
create index if not exists marketplace_earnings_seller_status_created_idx
  on public.marketplace_earnings_ledger(seller_id, status, created_at desc);
create index if not exists marketplace_earnings_order_idx
  on public.marketplace_earnings_ledger(order_id);

alter table public.marketplace_commission_settings enable row level security;
alter table public.marketplace_earnings_ledger enable row level security;
drop policy if exists "Sellers read own earnings ledger" on public.marketplace_earnings_ledger;
create policy "Sellers read own earnings ledger"
  on public.marketplace_earnings_ledger for select
  using (auth.uid() = seller_id);
-- No client-side writes: all ledger writes are performed by trusted SQL functions.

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
  v_rate numeric(5,4);
begin
  select * into v_payment
  from public.payments
  where provider_reference = p_provider_reference
  for update;
  if not found then raise exception 'Payment reference not found'; end if;

  select commission_rate into v_rate
  from public.marketplace_commission_settings
  where singleton = true;
  v_rate := coalesce(v_rate, 0.1000);

  -- Idempotent recovery: even if the payment was already marked successful,
  -- missing ledger rows can be safely backfilled by a repeated webhook.
  if v_payment.status = 'success' then
    select * into v_order from public.orders where id = v_payment.order_id;
    if not found then raise exception 'Order not found'; end if;
    insert into public.marketplace_earnings_ledger
      (order_id, order_item_id, seller_id, currency, gross_amount, commission_rate, commission_amount, seller_net_amount)
    select oi.order_id, oi.id, oi.seller_id, v_order.currency,
           round(oi.unit_price * oi.quantity, 2), v_rate,
           round(oi.unit_price * oi.quantity * v_rate, 2),
           round(oi.unit_price * oi.quantity, 2) - round(oi.unit_price * oi.quantity * v_rate, 2)
    from public.order_items oi
    where oi.order_id = v_order.id
    on conflict (order_item_id) do nothing;
    return;
  end if;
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
      delete from public.cart_items where user_id = v_user_id and product_id = v_line.product_id;
    else
      update public.cart_items
      set quantity = quantity - v_line.quantity, updated_at = now()
      where user_id = v_user_id and product_id = v_line.product_id;
    end if;
  end loop;

  update public.orders set status = 'paid', updated_at = now() where id = v_order.id;
  update public.payments set status = 'success', updated_at = now() where id = v_payment.id;

  insert into public.marketplace_earnings_ledger
    (order_id, order_item_id, seller_id, currency, gross_amount, commission_rate, commission_amount, seller_net_amount)
  select oi.order_id, oi.id, oi.seller_id, v_order.currency,
         round(oi.unit_price * oi.quantity, 2), v_rate,
         round(oi.unit_price * oi.quantity * v_rate, 2),
         round(oi.unit_price * oi.quantity, 2) - round(oi.unit_price * oi.quantity * v_rate, 2)
  from public.order_items oi
  where oi.order_id = v_order.id
  on conflict (order_item_id) do nothing;
end;
$$;

create or replace function public.update_seller_fulfillment(
  p_order_id uuid,
  p_status text,
  p_shipping_carrier text default null,
  p_tracking_number text default null
)
returns public.seller_fulfillments
language plpgsql
security definer
set search_path = public
as $$
declare
  v_seller uuid := auth.uid();
  v_order public.orders%rowtype;
  v_current public.seller_fulfillments%rowtype;
  v_result public.seller_fulfillments%rowtype;
begin
  if v_seller is null then raise exception 'Authentication required'; end if;
  if p_status not in ('processing','shipped','delivered') then raise exception 'Invalid fulfillment status'; end if;
  if p_status in ('shipped','delivered') and coalesce(trim(p_shipping_carrier),'') = '' then
    raise exception 'Carrier is required when shipping or marking delivered';
  end if;
  if p_status in ('shipped','delivered') and coalesce(trim(p_tracking_number),'') = '' then
    raise exception 'Tracking number is required when shipping or marking delivered';
  end if;

  select * into v_order from public.orders where id = p_order_id and status = 'paid' for update;
  if not found then raise exception 'Paid order not found'; end if;
  if not exists (select 1 from public.order_items oi where oi.order_id = p_order_id and oi.seller_id = v_seller) then
    raise exception 'You do not have products in this order';
  end if;

  select * into v_current from public.seller_fulfillments
  where order_id = p_order_id and seller_id = v_seller for update;
  if found then
    if v_current.status = 'delivered' and p_status <> 'delivered' then
      raise exception 'Delivered orders cannot be moved to an earlier status';
    end if;
    if v_current.status = 'shipped' and p_status = 'processing' then
      raise exception 'Shipped orders cannot return to processing';
    end if;
  end if;

  insert into public.seller_fulfillments(order_id,seller_id,status,shipping_carrier,tracking_number)
  values (p_order_id,v_seller,p_status,nullif(trim(p_shipping_carrier),''),nullif(trim(p_tracking_number),''))
  on conflict (order_id,seller_id) do update
    set status = excluded.status,
        shipping_carrier = excluded.shipping_carrier,
        tracking_number = excluded.tracking_number,
        updated_at = now()
  returning * into v_result;

  if p_status = 'delivered' then
    update public.marketplace_earnings_ledger
    set status = 'available', available_at = coalesce(available_at, now())
    where order_id = p_order_id and seller_id = v_seller and status = 'pending';
  end if;
  return v_result;
end;
$$;

revoke all on function public.complete_marketplace_payment(text) from public, anon, authenticated;
grant execute on function public.complete_marketplace_payment(text) to service_role;
revoke all on function public.update_seller_fulfillment(uuid,text,text,text) from public, anon;
grant execute on function public.update_seller_fulfillment(uuid,text,text,text) to authenticated, service_role;
