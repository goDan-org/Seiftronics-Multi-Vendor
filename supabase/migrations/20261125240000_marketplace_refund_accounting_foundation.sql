-- Refund accounting groundwork: original earnings ledger rows remain immutable.
-- Refund allocations and reversals are recorded separately for traceability.
create table if not exists public.marketplace_refunds (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete restrict,
  payment_id uuid not null references public.payments(id) on delete restrict,
  requested_by uuid not null references public.profiles(id) on delete restrict,
  amount numeric(12,2) not null check (amount > 0),
  currency text not null,
  reason text not null check (length(trim(reason)) between 3 and 1000),
  status text not null default 'pending'
    check (status in ('pending','processing','needs_attention','failed','processed')),
  provider text not null default 'paystack' check (provider='paystack'),
  provider_refund_id text,
  provider_reference text not null unique,
  provider_status text,
  provider_response jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  processed_at timestamptz,
  unique(provider, provider_refund_id)
);
create index if not exists marketplace_refunds_order_status_idx
  on public.marketplace_refunds(order_id,status,created_at desc);
create index if not exists marketplace_refunds_payment_idx
  on public.marketplace_refunds(payment_id,created_at desc);

-- Item allocations preserve seller and commission math at the time of refund.
-- The amount is the customer refund allocation; commission/seller reversals
-- are populated only when the provider confirms the refund as processed.
create table if not exists public.marketplace_refund_allocations (
  id uuid primary key default gen_random_uuid(),
  refund_id uuid not null references public.marketplace_refunds(id) on delete restrict,
  order_item_id uuid not null references public.order_items(id) on delete restrict,
  seller_id uuid not null references public.profiles(id) on delete restrict,
  refund_gross_amount numeric(12,2) not null check (refund_gross_amount > 0),
  commission_reversal_amount numeric(12,2) not null default 0 check (commission_reversal_amount >= 0),
  seller_net_reversal_amount numeric(12,2) not null default 0 check (seller_net_reversal_amount >= 0),
  created_at timestamptz not null default now(),
  unique(refund_id,order_item_id)
);
create index if not exists marketplace_refund_allocations_item_idx
  on public.marketplace_refund_allocations(order_item_id,seller_id);

-- Immutable, explicit reversal entries. Never rewrite/delete the source earnings ledger.
create table if not exists public.marketplace_earnings_reversals (
  id uuid primary key default gen_random_uuid(),
  refund_allocation_id uuid not null unique references public.marketplace_refund_allocations(id) on delete restrict,
  original_ledger_id uuid not null references public.marketplace_earnings_ledger(id) on delete restrict,
  order_id uuid not null references public.orders(id) on delete restrict,
  order_item_id uuid not null references public.order_items(id) on delete restrict,
  seller_id uuid not null references public.profiles(id) on delete restrict,
  currency text not null,
  gross_reversed numeric(12,2) not null check (gross_reversed >= 0),
  commission_reversed numeric(12,2) not null check (commission_reversed >= 0),
  seller_net_reversed numeric(12,2) not null check (seller_net_reversed >= 0),
  created_at timestamptz not null default now()
);
create index if not exists marketplace_earnings_reversals_seller_currency_idx
  on public.marketplace_earnings_reversals(seller_id,currency,created_at desc);
create index if not exists marketplace_earnings_reversals_order_idx
  on public.marketplace_earnings_reversals(order_id);

create table if not exists public.marketplace_refund_audit (
  id uuid primary key default gen_random_uuid(),
  refund_id uuid not null references public.marketplace_refunds(id) on delete restrict,
  actor_id uuid references public.profiles(id) on delete restrict,
  action text not null,
  previous_status text,
  new_status text,
  note text,
  provider_reference text,
  created_at timestamptz not null default now()
);
create index if not exists marketplace_refund_audit_refund_created_idx
  on public.marketplace_refund_audit(refund_id,created_at desc);

alter table public.marketplace_refunds enable row level security;
alter table public.marketplace_refund_allocations enable row level security;
alter table public.marketplace_earnings_reversals enable row level security;
alter table public.marketplace_refund_audit enable row level security;

drop policy if exists "Finance admins read refunds" on public.marketplace_refunds;
create policy "Finance admins read refunds" on public.marketplace_refunds
  for select to authenticated using (public.has_admin_permission('finance.read'));
drop policy if exists "Customers read own refunds" on public.marketplace_refunds;
create policy "Customers read own refunds" on public.marketplace_refunds
  for select to authenticated using (
    exists (select 1 from public.orders o where o.id=order_id and o.user_id=auth.uid())
  );
drop policy if exists "Finance admins read refund allocations" on public.marketplace_refund_allocations;
create policy "Finance admins read refund allocations" on public.marketplace_refund_allocations
  for select to authenticated using (public.has_admin_permission('finance.read'));
drop policy if exists "Finance admins read earnings reversals" on public.marketplace_earnings_reversals;
create policy "Finance admins read earnings reversals" on public.marketplace_earnings_reversals
  for select to authenticated using (public.has_admin_permission('finance.read'));
drop policy if exists "Finance admins read refund audit" on public.marketplace_refund_audit;
create policy "Finance admins read refund audit" on public.marketplace_refund_audit
  for select to authenticated using (public.has_admin_permission('finance.read'));

-- No direct client writes to refunds, allocations, reversals, or audit.
revoke all on public.marketplace_refunds, public.marketplace_refund_allocations,
  public.marketplace_earnings_reversals, public.marketplace_refund_audit from anon, authenticated;
grant select on public.marketplace_refunds, public.marketplace_refund_allocations,
  public.marketplace_earnings_reversals, public.marketplace_refund_audit to authenticated;
