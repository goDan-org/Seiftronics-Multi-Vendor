-- Read-only payment-to-ledger integrity checks for finance users.
-- Does not perform automatic ledger repair.
create or replace function public.admin_financial_integrity_issues()
returns table (
  issue_type text,
  order_id uuid,
  order_item_id uuid,
  seller_id uuid,
  currency text,
  expected_gross numeric,
  recorded_gross numeric,
  details text
)
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if not public.has_admin_permission('finance.read') then raise exception 'Finance read permission required'; end if;

  return query
  -- Paid orders whose items have not been recorded in the earnings ledger.
  select 'paid_order_item_missing_ledger'::text, oi.order_id, oi.id, oi.seller_id,
    o.currency, round(oi.unit_price * oi.quantity,2), null::numeric,
    'Order is marked paid but this item has no earnings-ledger row.'::text
  from public.orders o
  join public.order_items oi on oi.order_id=o.id
  left join public.marketplace_earnings_ledger l on l.order_item_id=oi.id
  where o.status='paid' and l.id is null
  union all
  -- Ledger items attached to orders that are not in paid state.
  select 'ledger_order_not_paid'::text, l.order_id, l.order_item_id, l.seller_id,
    l.currency, round(oi.unit_price * oi.quantity,2), l.gross_amount,
    'Ledger row exists but parent order is not marked paid.'::text
  from public.marketplace_earnings_ledger l
  join public.orders o on o.id=l.order_id
  join public.order_items oi on oi.id=l.order_item_id
  where o.status <> 'paid'
  union all
  -- Ledger records whose seller, order, or gross amount disagrees with the order item.
  select 'ledger_item_mismatch'::text, l.order_id, l.order_item_id, l.seller_id,
    l.currency, round(oi.unit_price * oi.quantity,2), l.gross_amount,
    'Seller or recorded gross amount does not match the source order item.'::text
  from public.marketplace_earnings_ledger l
  join public.order_items oi on oi.id=l.order_item_id
  join public.orders o on o.id=l.order_id
  where l.seller_id <> oi.seller_id
    or round(l.gross_amount,2) <> round(oi.unit_price * oi.quantity,2)
    or l.order_id <> oi.order_id;
end;
$$;
revoke all on function public.admin_financial_integrity_issues() from public, anon;
grant execute on function public.admin_financial_integrity_issues() to authenticated;
