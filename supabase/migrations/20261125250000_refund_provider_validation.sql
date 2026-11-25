-- Validate Paystack refund payload before creating seller-side accounting reversals.
-- Only provider-confirmed processed refunds with matching amount/currency may reverse earnings.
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
  v_amount_minor numeric;
  v_currency text;
begin
  if v_actor is not null and not public.has_admin_permission('finance.write') then raise exception 'Finance write permission required'; end if;
  if p_status not in ('pending','processing','needs_attention','failed','processed') then raise exception 'Invalid refund status'; end if;
  select * into v_refund from public.marketplace_refunds where provider_reference=p_reference for update;
  if not found then return; end if;
  v_prev:=v_refund.status;
  if v_prev='processed' and p_status<>'processed' then return; end if;

  if p_status='processed' then
    v_amount_minor:=nullif(p_provider_response->>'amount','')::numeric;
    v_currency:=upper(coalesce(p_provider_response->>'currency',''));
    if v_amount_minor is null or v_amount_minor<>round(v_refund.amount*100) then
      raise exception 'Refund provider amount does not match reserved refund amount';
    end if;
    if v_currency<>upper(v_refund.currency) then
      raise exception 'Refund provider currency does not match reserved refund currency';
    end if;
  end if;

  update public.marketplace_refunds set status=p_status,
    provider_refund_id=coalesce(p_provider_refund_id,provider_refund_id),
    provider_status=p_provider_status,
    provider_response=coalesce(p_provider_response,'{}'::jsonb),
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

revoke all on function public.admin_update_refund_provider_status(text,text,text,text,jsonb) from public,anon,authenticated;
grant execute on function public.admin_update_refund_provider_status(text,text,text,text,jsonb) to service_role;
