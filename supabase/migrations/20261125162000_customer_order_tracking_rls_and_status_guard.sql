-- Customers can see shipment tracking for orders they own.
create policy "Customers read fulfillment for own orders"
  on public.seller_fulfillments for select
  using (
    exists (
      select 1 from public.orders o
      where o.id = seller_fulfillments.order_id
        and o.user_id = auth.uid()
    )
  );

-- Prevent fulfillment regressions after a shipment has been dispatched or delivered.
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
  return v_result;
end;
$$;

revoke all on function public.update_seller_fulfillment(uuid,text,text,text) from public, anon;
grant execute on function public.update_seller_fulfillment(uuid,text,text,text) to authenticated, service_role;
