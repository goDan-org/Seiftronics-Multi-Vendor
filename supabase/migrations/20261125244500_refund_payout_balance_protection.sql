-- Harden refund status transitions to trusted server callers only.
revoke all on function public.admin_update_refund_provider_status(text,text,text,text,jsonb) from public,anon,authenticated;
grant execute on function public.admin_update_refund_provider_status(text,text,text,text,jsonb) to service_role;

-- Refund reversals reduce the seller's available balance before payout requests.
create or replace function public.request_seller_payout(
  p_amount numeric,
  p_currency text default 'KES',
  p_payout_method text default 'mobile_money',
  p_destination_summary text default '',
  p_seller_note text default null
)
returns public.marketplace_payout_requests
language plpgsql
security definer
set search_path=public
as $$
declare
  v_seller uuid:=auth.uid();
  v_result public.marketplace_payout_requests%rowtype;
  v_available numeric;
  v_reversed numeric;
  v_reserved numeric;
  v_currency text:=upper(trim(coalesce(p_currency,'KES')));
begin
  if v_seller is null then raise exception 'Authentication required'; end if;
  if p_amount is null or p_amount<=0 then raise exception 'Enter a payout amount greater than zero'; end if;
  if p_amount<>round(p_amount,2) then raise exception 'Amount must have at most two decimal places'; end if;
  if p_payout_method not in ('mobile_money','bank_transfer','other') then raise exception 'Unsupported payout method'; end if;
  if length(trim(coalesce(p_destination_summary,'')))<4 then raise exception 'Provide payout destination details'; end if;
  if length(trim(coalesce(p_destination_summary,'')))>200 then raise exception 'Destination details are too long'; end if;
  perform 1 from public.profiles where id=v_seller for update;
  if not found then raise exception 'Seller profile not found'; end if;
  if not exists(select 1 from public.profiles where id=v_seller and is_seller is true) then raise exception 'Approved seller account required'; end if;

  select coalesce(sum(seller_net_amount),0) into v_available
  from public.marketplace_earnings_ledger
  where seller_id=v_seller and status='available' and currency=v_currency;
  select coalesce(sum(seller_net_reversed),0) into v_reversed
  from public.marketplace_earnings_reversals
  where seller_id=v_seller and currency=v_currency;
  select coalesce(sum(amount),0) into v_reserved
  from public.marketplace_payout_requests
  where seller_id=v_seller and currency=v_currency
    and status in ('requested','approved','processing','paid');
  if p_amount>v_available-v_reversed-v_reserved then
    raise exception 'Requested amount exceeds available balance after refund reversals and existing payout requests';
  end if;
  insert into public.marketplace_payout_requests(seller_id,amount,currency,payout_method,destination_summary,seller_note)
  values(v_seller,p_amount,v_currency,p_payout_method,trim(p_destination_summary),nullif(trim(p_seller_note),''))
  returning * into v_result;
  return v_result;
end;
$$;
revoke all on function public.request_seller_payout(numeric,text,text,text,text) from public,anon;
grant execute on function public.request_seller_payout(numeric,text,text,text,text) to authenticated;

-- Reconciliation displays available balances net of processed seller reversals.
create or replace function public.admin_financial_reconciliation()
returns table (
  seller_id uuid,currency text,ledger_gross numeric,ledger_commission numeric,ledger_seller_net numeric,
  pending_net numeric,available_net numeric,paid_payouts numeric,open_payout_reservations numeric,
  unreserved_available numeric,ledger_math_errors bigint,payout_balance_warning boolean
)
language plpgsql security definer set search_path=public
as $$
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if not public.has_admin_permission('finance.read') then raise exception 'Finance read permission required'; end if;
  return query
  with ledger as (
    select l.seller_id,l.currency,coalesce(sum(l.gross_amount),0)::numeric gross,
      coalesce(sum(l.commission_amount),0)::numeric commission,coalesce(sum(l.seller_net_amount),0)::numeric seller_net,
      coalesce(sum(l.seller_net_amount) filter(where l.status='pending'),0)::numeric pending_net,
      coalesce(sum(l.seller_net_amount) filter(where l.status='available'),0)::numeric available_net,
      count(*) filter(where round(l.gross_amount-l.commission_amount,2)<>round(l.seller_net_amount,2))::bigint math_errors
    from public.marketplace_earnings_ledger l group by l.seller_id,l.currency
  ), reversals as (
    select r.seller_id,r.currency,coalesce(sum(r.seller_net_reversed),0)::numeric net_reversed
    from public.marketplace_earnings_reversals r group by r.seller_id,r.currency
  ), payouts as (
    select p.seller_id,p.currency,coalesce(sum(p.amount) filter(where p.status='paid'),0)::numeric paid,
      coalesce(sum(p.amount) filter(where p.status in ('requested','approved','processing')),0)::numeric reserved
    from public.marketplace_payout_requests p group by p.seller_id,p.currency
  )
  select l.seller_id,l.currency,l.gross,l.commission,l.seller_net,l.pending_net,
    l.available_net-coalesce(r.net_reversed,0),coalesce(p.paid,0),coalesce(p.reserved,0),
    l.available_net-coalesce(r.net_reversed,0)-coalesce(p.reserved,0)-coalesce(p.paid,0),
    l.math_errors,
    (coalesce(p.paid,0)+coalesce(p.reserved,0)>l.available_net-coalesce(r.net_reversed,0))
  from ledger l left join reversals r on r.seller_id=l.seller_id and r.currency=l.currency
    left join payouts p on p.seller_id=l.seller_id and p.currency=l.currency
  order by l.currency,l.seller_id;
end;
$$;
revoke all on function public.admin_financial_reconciliation() from public,anon;
grant execute on function public.admin_financial_reconciliation() to authenticated;
