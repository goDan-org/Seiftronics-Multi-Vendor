-- Admin payout management. All transitions are permission-checked and audited.
create table if not exists public.marketplace_payout_audit (
 id uuid primary key default gen_random_uuid(),
 payout_request_id uuid not null references public.marketplace_payout_requests(id) on delete restrict,
 actor_id uuid not null references public.profiles(id) on delete restrict,
 action text not null,
 previous_status text,
 new_status text not null,
 note text,
 payment_reference text,
 created_at timestamptz not null default now()
);
alter table public.marketplace_payout_audit enable row level security;
drop policy if exists "Finance admins read payout audit" on public.marketplace_payout_audit;
create policy "Finance admins read payout audit" on public.marketplace_payout_audit for select using (public.has_admin_permission('finance.read'));
revoke all on public.marketplace_payout_audit from anon, authenticated;
grant select on public.marketplace_payout_audit to authenticated;

drop policy if exists "Finance admins read payout requests" on public.marketplace_payout_requests;
create policy "Finance admins read payout requests" on public.marketplace_payout_requests for select using (public.has_admin_permission('finance.read'));

create or replace function public.admin_update_payout_request(
 p_request_id uuid,
 p_action text,
 p_note text default null,
 p_payment_reference text default null
)
returns public.marketplace_payout_requests
language plpgsql
security definer
set search_path = public
as $$
declare
 v_actor uuid := auth.uid();
 v_row public.marketplace_payout_requests%rowtype;
 v_next text;
begin
 if v_actor is null then raise exception 'Authentication required'; end if;
 if not public.has_admin_permission('finance.write') then raise exception 'Finance permission required'; end if;
 select * into v_row from public.marketplace_payout_requests where id=p_request_id for update;
 if not found then raise exception 'Payout request not found'; end if;
 case p_action
  when 'approve' then
   if v_row.status <> 'requested' then raise exception 'Only requested payouts can be approved'; end if;
   v_next := 'approved';
  when 'reject' then
   if v_row.status <> 'requested' then raise exception 'Only requested payouts can be rejected'; end if;
   if coalesce(trim(p_note),'') = '' then raise exception 'A rejection note is required'; end if;
   v_next := 'rejected';
  when 'processing' then
   if v_row.status <> 'approved' then raise exception 'Only approved payouts can enter processing'; end if;
   v_next := 'processing';
  when 'paid' then
   if v_row.status <> 'processing' then raise exception 'Only processing payouts can be marked paid'; end if;
   if coalesce(trim(p_payment_reference),'') = '' then raise exception 'Payment reference required before marking paid'; end if;
   v_next := 'paid';
  when 'reopen' then
   if v_row.status not in ('rejected','cancelled') then raise exception 'Only rejected or cancelled requests can be reopened'; end if;
   v_next := 'requested';
  else raise exception 'Unsupported payout action';
 end case;
 update public.marketplace_payout_requests
 set status=v_next, admin_note=coalesce(nullif(trim(p_note),''),admin_note),
     payment_reference=coalesce(nullif(trim(p_payment_reference),''),payment_reference),
     updated_at=now(), processed_at=case when v_next='paid' then now() else processed_at end
 where id=p_request_id returning * into v_row;
 insert into public.marketplace_payout_audit(payout_request_id,actor_id,action,previous_status,new_status,note,payment_reference)
 values(p_request_id,v_actor,p_action,(select status from public.marketplace_payout_requests where id=p_request_id),v_next,nullif(trim(p_note),''),nullif(trim(p_payment_reference),''));
 return v_row;
end;
$$;
revoke all on function public.admin_update_payout_request(uuid,text,text,text) from public, anon;
grant execute on function public.admin_update_payout_request(uuid,text,text,text) to authenticated;
