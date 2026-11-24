-- Seller-specific fulfillment so one seller cannot update another seller's shipment.
create table if not exists public.seller_fulfillments (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  seller_id uuid not null references public.profiles(id) on delete restrict,
  status text not null default 'pending' check (status in ('pending','processing','shipped','delivered')),
  shipping_carrier text,
  tracking_number text,
  updated_at timestamptz not null default now(),
  unique (order_id, seller_id)
);

create index if not exists seller_fulfillments_seller_updated_idx
  on public.seller_fulfillments(seller_id, updated_at desc);

alter table public.seller_fulfillments enable row level security;

create policy "Sellers read own fulfillment records"
  on public.seller_fulfillments for select
  using (auth.uid() = seller_id);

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

  select * into v_order from public.orders where id = p_order_id and status = 'paid';
  if not found then raise exception 'Paid order not found'; end if;
  if not exists (select 1 from public.order_items oi where oi.order_id = p_order_id and oi.seller_id = v_seller) then
    raise exception 'You do not have products in this order'; end if;

  insert into public.seller_fulfillments(order_id,seller_id,status,shipping_carrier,tracking_number)
  values (p_order_id,v_seller,p_status,nullif(trim(p_shipping_carrier),''),nullif(trim(p_tracking_number),''))
  on conflict (order_id,seller_id) do update
    set status = excluded.status,
        shipping_carrier = excluded.shipping_carrier,
        tracking_number = excluded.tracking_number,
        updated_at = now()
  returning * into v_result;
  return v_result;
end;
$$;

revoke all on function public.update_seller_fulfillment(uuid,text,text,text) from public, anon;
grant execute on function public.update_seller_fulfillment(uuid,text,text,text) to authenticated, service_role;
