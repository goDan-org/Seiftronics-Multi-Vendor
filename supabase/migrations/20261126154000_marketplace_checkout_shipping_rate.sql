-- Server-authoritative shipping fee is resolved from an active configured rate.
create or replace function public.create_marketplace_order_with_shipping(
  p_user_id uuid, p_items jsonb, p_shipping_address jsonb, p_billing_address jsonb, p_customer_note text, p_shipping_rate_id uuid
)
returns table(order_id uuid,total numeric,currency text)
language plpgsql security definer set search_path=public
as $$
declare v_rate public.shipping_rates%rowtype; v_order_id uuid; v_total numeric; v_currency text;
begin
  select * into v_rate from public.shipping_rates
  where id=p_shipping_rate_id and active=true
    and lower(trim(county))=lower(trim(coalesce(p_shipping_address->>'county','')))
    and lower(trim(town))=lower(trim(coalesce(p_shipping_address->>'city','')))
  for share;
  if not found then raise exception 'Selected delivery rate is no longer valid. Recalculate shipping.'; end if;
  select order_id,total,currency into v_order_id,v_total,v_currency from public.create_marketplace_order(p_user_id,p_items,p_shipping_address,p_billing_address,p_customer_note);
  update public.orders set shipping=v_rate.fee,total=v_total+v_rate.fee,updated_at=now() where id=v_order_id;
  return query select v_order_id,v_total+v_rate.fee,v_currency;
end;
$$;
revoke all on function public.create_marketplace_order_with_shipping(uuid,jsonb,jsonb,jsonb,text,uuid) from public,anon,authenticated;
grant execute on function public.create_marketplace_order_with_shipping(uuid,jsonb,jsonb,jsonb,text,uuid) to service_role;
