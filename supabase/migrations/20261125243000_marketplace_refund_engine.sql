-- Refund engine: reserve refund amounts and allocate across seller items safely.
create or replace function public.admin_create_refund_record(
  p_order_id uuid,
  p_amount numeric,
  p_reason text,
  p_reference text
)
returns public.marketplace_refunds
language plpgsql
security definer
set search_path=public
as $$
declare
  v_actor uuid := auth.uid();
  v_order public.orders%rowtype;
  v_payment public.payments%rowtype;
  v_refund public.marketplace_refunds%rowtype;
  v_total_gross numeric(12,2);
  v_remaining numeric(12,2);
  v_alloc numeric(12,2);
  v_commission numeric(12,2);
  v_item record;
begin
  if v_actor is null then raise exception 'Authentication required'; end if;
  if not public.has_admin_permission('finance.write') then raise exception 'Finance write permission required'; end if;
  if p_amount is null or p_amount <= 0 or p_amount <> round(p_amount,2) then raise exception 'Refund amount must be positive and have at most two decimals'; end if;
  if length(trim(coalesce(p_reason,''))) not between 3 and 1000 then raise exception 'Refund reason must be between 3 and 1000 characters'; end if;
  if p_reference !~ '^[A-Za-z0-9_-]{8,64}$' then raise exception 'Invalid refund reference'; end if;

  select * into v_order from public.orders where id=p_order_id for update;
  if not found or v_order.status not in ('paid','refunded') then raise exception 'Paid order required for refund'; end if;
  select * into v_payment from public.payments where order_id=p_order_id and provider='paystack' and status='success' for update;
  if not found then raise exception 'Successful Paystack payment not found'; end if;

  select coalesce(sum(amount),0) into v_total_gross from public.order_items where order_id=p_order_id;
  if v_total_gross <= 0 or p_amount > v_total_gross then raise exception 'Refund exceeds order item total'; end if;
  if p_amount + coalesce((select sum(r.amount) from public.marketplace_refunds r where r.order_id=p_order_id and r.status <> 'failed'),0) > v_total_gross then
    raise exception 'Refund amount exceeds remaining refundable balance';
  end if;

  insert into public.marketplace_refunds(order_id,payment_id,requested_by,amount,currency,reason,status,provider_reference)
  values(p_order_id,v_payment.id,v_actor,p_amount,v_order.currency,trim(p_reason),'pending',p_reference)
  returning * into v_refund;

  v_remaining := p_amount;
  for v_item in
    select oi.id as item_id,oi.seller_id,round(oi.unit_price*oi.quantity,2) as item_gross,
      l.id as ledger_id,l.commission_amount,l.seller_net_amount
    from public.order_items oi
    join public.marketplace_earnings_ledger l on l.order_item_id=oi.id
    where oi.order_id=p_order_id
    order by oi.id
  loop
    if v_remaining <= 0 then exit; end if;
    v_alloc := least(v_remaining,round(p_amount * v_item.item_gross / v_total_gross,2));
    if v_item.item_id = (select oi.id from public.order_items oi where oi.order_id=p_order_id order by oi.id desc limit 1) then
      v_alloc := v_remaining;
    end if;
    if v_alloc <= 0 then continue; end if;
    v_commission := least(v_item.commission_amount,round(v_item.commission_amount * v_alloc / v_item.item_gross,2));
    insert into public.marketplace_refund_allocations(refund_id,order_item_id,seller_id,refund_gross_amount,commission_reversal_amount,seller_net_reversal_amount)
    values(v_refund.id,v_item.item_id,v_item.seller_id,v_alloc,v_commission,v_alloc-v_commission);
    v_remaining := round(v_remaining-v_alloc,2);
  end loop;
  if v_remaining > 0 then raise exception 'Refund allocation failed'; end if;

  insert into public.marketplace_refund_audit(refund_id,actor_id,action,new_status,note,provider_reference)
  values(v_refund.id,v_actor,'refund_requested','pending',trim(p_reason),p_reference);
  return v_refund;
end;
$$;

create or replace function public.admin_update_refund_provider_status(
  p_reference text,
  p_status text,
  p_provider_refund_id text default null,
  p_provider_status text default null,
  p_provider_response jsonb default '{}'::jsonb
)
returns void
language plpgsql
security definer
set search_path=public
as $$
declare
  v_refund public.marketplace_refunds%rowtype;
  v_prev text;
  v_actor uuid := auth.uid();
  v_alloc record;
begin
  if v_actor is not null and not public.has_admin_permission('finance.write') then raise exception 'Finance write permission required'; end if;
  if p_status not in ('pending','processing','needs_attention','failed','processed') then raise exception 'Invalid refund status'; end if;
  select * into v_refund from public.marketplace_refunds where provider_reference=p_reference for update;
  if not found then return; end if;
  v_prev:=v_refund.status;
  -- Provider status can never downgrade a confirmed processed refund.
  if v_prev='processed' and p_status<>'processed' then return; end if;
  update public.marketplace_refunds set status=p_status,provider_refund_id=coalesce(p_provider_refund_id,provider_refund_id),
    provider_status=p_provider_status,provider_response=coalesce(p_provider_response,'{}'::jsonb),
    processed_at=case when p_status='processed' then coalesce(processed_at,now()) else processed_at end,
    updated_at=now() where id=v_refund.id;
  if p_status='processed' and v_prev<>'processed' then
    for v_alloc in
      select a.*,l.id as ledger_id,l.currency
      from public.marketplace_refund_allocations a
      join public.marketplace_earnings_ledger l on l.order_item_id=a.order_item_id
      where a.refund_id=v_refund.id
    loop
      insert into public.marketplace_earnings_reversals(refund_allocation_id,original_ledger_id,order_id,order_item_id,seller_id,currency,gross_reversed,commission_reversed,seller_net_reversed)
      values(v_alloc.id,v_alloc.ledger_id,v_refund.order_id,v_alloc.order_item_id,v_alloc.seller_id,v_alloc.currency,
        v_alloc.refund_gross_amount,v_alloc.commission_reversal_amount,v_alloc.seller_net_reversal_amount)
      on conflict(refund_allocation_id) do nothing;
    end loop;
  end if;
  insert into public.marketplace_refund_audit(refund_id,actor_id,action,previous_status,new_status,note,provider_reference)
  values(v_refund.id,v_actor,'provider_status_update',v_prev,p_status,p_provider_status,p_reference);
end;
$$;

revoke all on function public.admin_create_refund_record(uuid,numeric,text,text) from public,anon;
grant execute on function public.admin_create_refund_record(uuid,numeric,text,text) to authenticated,service_role;
revoke all on function public.admin_update_refund_provider_status(text,text,text,text,jsonb) from public,anon;
grant execute on function public.admin_update_refund_provider_status(text,text,text,text,jsonb) to authenticated,service_role;
