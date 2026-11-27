-- Normalize common address variants for Wajir County checkout.
insert into public.shipping_rates (county,town,delivery_method,fee,fee_percent,estimated_days,active,updated_at)
select 'Wajir County',town,delivery_method,fee,fee_percent,estimated_days,true,now()
from public.shipping_rates where county='Wajir' and delivery_method='standard'
on conflict (county,town,delivery_method) do update set fee=excluded.fee,fee_percent=excluded.fee_percent,estimated_days=excluded.estimated_days,active=true,updated_at=now();
