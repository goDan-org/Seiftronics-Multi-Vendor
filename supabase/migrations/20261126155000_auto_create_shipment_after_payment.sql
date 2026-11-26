-- Create a shipment automatically when an order becomes paid.
create or replace function public.auto_create_marketplace_shipment()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_shipment_id uuid;
begin
  if new.status = 'paid' and old.status is distinct from 'paid' then
    insert into public.shipments(order_id, status, shipping_fee, created_at, updated_at)
    values (new.id, 'pending', coalesce(new.shipping, 0), now(), now())
    on conflict (order_id) do nothing
    returning id into v_shipment_id;

    if v_shipment_id is not null then
      insert into public.shipment_events(shipment_id, status, note, created_at)
      values (v_shipment_id, 'pending', 'Shipment automatically created after successful payment.', now());
    end if;
  end if;
  return new;
end;
$$;

revoke all on function public.auto_create_marketplace_shipment() from public, anon, authenticated;

drop trigger if exists orders_auto_create_shipment_after_paid on public.orders;
create trigger orders_auto_create_shipment_after_paid
after update of status on public.orders
for each row
when (new.status = 'paid' and old.status is distinct from 'paid')
execute function public.auto_create_marketplace_shipment();
