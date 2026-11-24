-- Seller payout requests. Requests reserve available earnings until cancelled or paid.
create table if not exists public.marketplace_payout_requests (
  id uuid primary key default gen_random_uuid(),
  seller_id uuid not null references public.profiles(id) on delete restrict,
  amount numeric(12,2) not null check (amount > 0),
  currency text not null default 'KES',
  payout_method text not null,
  destination_summary text not null,
  status text not null default 'requested'
    check (status in ('requested','approved','processing','paid','rejected','cancelled')),
  seller_note text,
  admin_note text,
  payment_reference text,
  requested_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  processed_at timestamptz
);
create index if not exists marketplace_payout_requests_seller_status_idx
  on public.marketplace_payout_requests(seller_id,status,requested_at desc);
alter table public.marketplace_payout_requests enable row level security;
drop policy if exists "Sellers read own payout requests" on public.marketplace_payout_requests;
create policy "Sellers read own payout requests"
  on public.marketplace_payout_requests for select
  using (auth.uid() = seller_id);
-- No direct client writes. Status transitions are controlled by trusted functions/admin tooling.
revoke all on public.marketplace_payout_requests from anon, authenticated;
grant select on public.marketplace_payout_requests to authenticated;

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
set search_path = public
as $$
declare
  v_seller uuid := auth.uid();
  v_result public.marketplace_payout_requests%rowtype;
  v_available numeric;
  v_reserved numeric;
  v_currency text := upper(trim(coalesce(p_currency,'KES')));
begin
  if v_seller is null then raise exception 'Authentication required'; end if;
  if p_amount is null or p_amount <= 0 then raise exception 'Enter a payout amount greater than zero'; end if;
  if p_amount <> round(p_amount,2) then raise exception 'Amount must have at most two decimal places'; end if;
  if p_payout_method not in ('mobile_money','bank_transfer','other') then raise exception 'Unsupported payout method'; end if;
  if length(trim(coalesce(p_destination_summary,''))) < 4 then raise exception 'Provide payout destination details'; end if;
  if length(trim(coalesce(p_destination_summary,''))) > 200 then raise exception 'Destination details are too long'; end if;

  -- Serialize requests for a seller using their profile row as the lock.
  perform 1 from public.profiles where id = v_seller for update;
  if not found then raise exception 'Seller profile not found'; end if;
  if not exists (select 1 from public.profiles where id=v_seller and is_seller is true) then
    raise exception 'Approved seller account required';
  end if;

  select coalesce(sum(seller_net_amount),0) into v_available
    from public.marketplace_earnings_ledger
    where seller_id=v_seller and status='available' and currency=v_currency;
  select coalesce(sum(amount),0) into v_reserved
    from public.marketplace_payout_requests
    where seller_id=v_seller and currency=v_currency
      and status in ('requested','approved','processing','paid');
  if p_amount > v_available - v_reserved then
    raise exception 'Requested amount exceeds available balance after existing payout requests';
  end if;

  insert into public.marketplace_payout_requests
    (seller_id,amount,currency,payout_method,destination_summary,seller_note)
  values (v_seller,p_amount,v_currency,p_payout_method,trim(p_destination_summary),nullif(trim(p_seller_note),''))
  returning * into v_result;
  return v_result;
end;
$$;
revoke all on function public.request_seller_payout(numeric,text,text,text,text) from public, anon;
grant execute on function public.request_seller_payout(numeric,text,text,text,text) to authenticated;

create or replace function public.cancel_seller_payout_request(p_request_id uuid)
returns public.marketplace_payout_requests
language plpgsql
security definer
set search_path = public
as $$
declare
  v_seller uuid := auth.uid();
  v_result public.marketplace_payout_requests%rowtype;
begin
  if v_seller is null then raise exception 'Authentication required'; end if;
  select * into v_result from public.marketplace_payout_requests
    where id=p_request_id and seller_id=v_seller for update;
  if not found then raise exception 'Payout request not found'; end if;
  if v_result.status <> 'requested' then raise exception 'Only requested payouts can be cancelled'; end if;
  update public.marketplace_payout_requests set status='cancelled',updated_at=now()
    where id=p_request_id returning * into v_result;
  return v_result;
end;
$$;
revoke all on function public.cancel_seller_payout_request(uuid) from public, anon;
grant execute on function public.cancel_seller_payout_request(uuid) to authenticated;
