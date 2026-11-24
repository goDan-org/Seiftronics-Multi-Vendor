-- Read-only financial reconciliation report for finance users.
-- This surfaces inconsistencies; it intentionally does not repair ledger or payout rows.
create or replace function public.admin_financial_reconciliation()
returns table (
  seller_id uuid,
  currency text,
  ledger_gross numeric,
  ledger_commission numeric,
  ledger_seller_net numeric,
  pending_net numeric,
  available_net numeric,
  paid_payouts numeric,
  open_payout_reservations numeric,
  unreserved_available numeric,
  ledger_math_errors bigint,
  payout_balance_warning boolean
)
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if not public.has_admin_permission('finance.read') then raise exception 'Finance read permission required'; end if;

  return query
  with ledger as (
    select l.seller_id, l.currency,
      coalesce(sum(l.gross_amount),0)::numeric as gross,
      coalesce(sum(l.commission_amount),0)::numeric as commission,
      coalesce(sum(l.seller_net_amount),0)::numeric as seller_net,
      coalesce(sum(l.seller_net_amount) filter (where l.status='pending'),0)::numeric as pending_net,
      coalesce(sum(l.seller_net_amount) filter (where l.status='available'),0)::numeric as available_net,
      count(*) filter (where round(l.gross_amount - l.commission_amount,2) <> round(l.seller_net_amount,2))::bigint as math_errors
    from public.marketplace_earnings_ledger l
    group by l.seller_id,l.currency
  ), payouts as (
    select p.seller_id,p.currency,
      coalesce(sum(p.amount) filter (where p.status='paid'),0)::numeric as paid,
      coalesce(sum(p.amount) filter (where p.status in ('requested','approved','processing')),0)::numeric as reserved
    from public.marketplace_payout_requests p
    group by p.seller_id,p.currency
  )
  select l.seller_id,l.currency,l.gross,l.commission,l.seller_net,l.pending_net,l.available_net,
    coalesce(p.paid,0),coalesce(p.reserved,0),
    l.available_net-coalesce(p.reserved,0)-coalesce(p.paid,0),
    l.math_errors,
    (coalesce(p.paid,0)+coalesce(p.reserved,0) > l.available_net)
  from ledger l left join payouts p on p.seller_id=l.seller_id and p.currency=l.currency
  order by l.currency,l.seller_id;
end;
$$;
revoke all on function public.admin_financial_reconciliation() from public, anon;
grant execute on function public.admin_financial_reconciliation() to authenticated;
