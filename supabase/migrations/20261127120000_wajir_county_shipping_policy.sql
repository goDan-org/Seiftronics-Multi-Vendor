-- Wajir County delivery coverage and percentage shipping policy.
alter table public.shipping_rates add column if not exists fee_percent numeric(5,2) not null default 0 check (fee_percent >= 0 and fee_percent <= 100);

insert into public.shipping_rates (county,town,delivery_method,fee,fee_percent,estimated_days,active,updated_at)
values
('Wajir','Wajir','standard',0,0,'Free delivery within Wajir Town',true,now()),
('Wajir','Wajir Town','standard',0,0,'Free delivery within Wajir Town',true,now()),
('Wajir','Habaswein','standard',0,20,'Delivery estimate confirmed after order',true,now()),
('Wajir','Griftu','standard',0,20,'Delivery estimate confirmed after order',true,now()),
('Wajir','Giriftu','standard',0,20,'Delivery estimate confirmed after order',true,now()),
('Wajir','Eldas','standard',0,20,'Delivery estimate confirmed after order',true,now()),
('Wajir','Tarbaj','standard',0,20,'Delivery estimate confirmed after order',true,now()),
('Wajir','Bute','standard',0,20,'Delivery estimate confirmed after order',true,now()),
('Wajir','Buna','standard',0,20,'Delivery estimate confirmed after order',true,now()),
('Wajir','Hadado','standard',0,20,'Delivery estimate confirmed after order',true,now()),
('Wajir','Diff','standard',0,20,'Delivery estimate confirmed after order',true,now()),
('Wajir','Dif','standard',0,20,'Delivery estimate confirmed after order',true,now()),
('Wajir','Wajir Bor','standard',0,20,'Delivery estimate confirmed after order',true,now())
on conflict (county,town,delivery_method) do update set fee=excluded.fee,fee_percent=excluded.fee_percent,estimated_days=excluded.estimated_days,active=true,updated_at=now();

create or replace function public.create_marketplace_order_with_shipping(
  p_user_id uuid, p_items jsonb, p_shipping_address jsonb, p_billing_address jsonb, p_customer_note text, p_shipping_rate_id uuid
)
returns table(order_id uuid,total numeric,currency text)
language plpgsql security definer set search_path=public
as $$
declare v_rate public.shipping_rates%rowtype; v_order_id uuid; v_subtotal numeric; v_total numeric; v_shipping_fee numeric; v_currency text;
begin
  select * into v_rate from public.shipping_rates
  where id=p_shipping_rate_id and active=true
    and lower(trim(county))=lower(trim(coalesce(p_shipping_address->>'county','')))
    and lower(trim(town))=lower(trim(coalesce(p_shipping_address->>'city','')))
  for share;
  if not found then raise exception 'Selected delivery rate is no longer valid. Recalculate shipping.'; end if;
  select order_id,total,currency into v_order_id,v_subtotal,v_currency from public.create_marketplace_order(p_user_id,p_items,p_shipping_address,p_billing_address,p_customer_note);
  v_shipping_fee := round(v_subtotal * v_rate.fee_percent / 100 + v_rate.fee, 2);
  update public.orders set shipping=v_shipping_fee,total=v_subtotal+v_shipping_fee,updated_at=now() where id=v_order_id;
  return query select v_order_id,v_subtotal+v_shipping_fee,v_currency;
end;
$$;
revoke all on function public.create_marketplace_order_with_shipping(uuid,jsonb,jsonb,jsonb,text,uuid) from public,anon,authenticated;
grant execute on function public.create_marketplace_order_with_shipping(uuid,jsonb,jsonb,jsonb,text,uuid) to service_role;
