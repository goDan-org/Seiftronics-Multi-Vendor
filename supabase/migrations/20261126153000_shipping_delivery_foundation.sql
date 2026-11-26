-- goDan Shipping & Delivery foundation
create table if not exists public.shipping_rates (
  id uuid primary key default gen_random_uuid(),
  county text not null,
  town text not null default '',
  delivery_method text not null check (delivery_method in ('standard','express','same_day','pickup','special')),
  fee numeric(12,2) not null default 0 check (fee >= 0),
  estimated_days text not null default '2-5 business days',
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (county, town, delivery_method)
);
create table if not exists public.shipments (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null unique references public.orders(id) on delete cascade,
  shipping_rate_id uuid references public.shipping_rates(id) on delete set null,
  status text not null default 'pending' check (status in ('pending','ready','dispatched','in_transit','out_for_delivery','delivered','failed','returned','cancelled')),
  courier text, tracking_number text,
  shipping_fee numeric(12,2) not null default 0 check (shipping_fee >= 0),
  estimated_delivery text, dispatched_at timestamptz, delivered_at timestamptz,
  delivery_notes text, failed_reason text,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table if not exists public.shipment_events (
  id uuid primary key default gen_random_uuid(),
  shipment_id uuid not null references public.shipments(id) on delete cascade,
  status text not null, note text,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists shipping_rates_active_location_idx on public.shipping_rates(active, county, town);
create index if not exists shipments_status_updated_idx on public.shipments(status, updated_at desc);
create index if not exists shipment_events_shipment_created_idx on public.shipment_events(shipment_id, created_at);
alter table public.shipping_rates enable row level security;
alter table public.shipments enable row level security;
alter table public.shipment_events enable row level security;
create policy "Public can view active shipping rates" on public.shipping_rates for select to anon, authenticated using (active = true);
create policy "Admins manage shipping rates" on public.shipping_rates for all to authenticated using (public.is_godan_admin()) with check (public.is_godan_admin());
create policy "Customers read own shipments" on public.shipments for select to authenticated using (exists (select 1 from public.orders o where o.id = shipments.order_id and o.user_id = auth.uid()));
create policy "Admins manage shipments" on public.shipments for all to authenticated using (public.is_godan_admin()) with check (public.is_godan_admin());
create policy "Customers read events for own shipments" on public.shipment_events for select to authenticated using (exists (select 1 from public.shipments s join public.orders o on o.id=s.order_id where s.id=shipment_events.shipment_id and o.user_id=auth.uid()));
create policy "Admins manage shipment events" on public.shipment_events for all to authenticated using (public.is_godan_admin()) with check (public.is_godan_admin());
