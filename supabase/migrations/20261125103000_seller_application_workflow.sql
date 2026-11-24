-- Seller application and review workflow.
create table if not exists public.seller_applications (
  id uuid primary key default gen_random_uuid(),
  applicant_id uuid not null references public.profiles(id) on delete cascade,
  business_name text not null check (length(trim(business_name)) between 2 and 120),
  contact_phone text not null check (length(trim(contact_phone)) between 7 and 30),
  business_description text,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  review_note text,
  reviewed_by uuid references public.profiles(id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists seller_applications_status_created_idx
  on public.seller_applications(status, created_at desc);
create index if not exists seller_applications_applicant_idx
  on public.seller_applications(applicant_id, created_at desc);

alter table public.seller_applications enable row level security;

drop policy if exists "Applicants view own seller applications" on public.seller_applications;
create policy "Applicants view own seller applications"
on public.seller_applications for select to authenticated
using (applicant_id = auth.uid());

drop policy if exists "Applicants submit seller applications" on public.seller_applications;
create policy "Applicants submit seller applications"
on public.seller_applications for insert to authenticated
with check (applicant_id = auth.uid() and status = 'pending' and reviewed_by is null and reviewed_at is null);

drop policy if exists "Admins read seller applications" on public.seller_applications;
create policy "Admins read seller applications"
on public.seller_applications for select to authenticated
using (public.has_admin_permission('sellers.read'));

drop policy if exists "Admins review seller applications" on public.seller_applications;
create policy "Admins review seller applications"
on public.seller_applications for update to authenticated
using (public.has_admin_permission('sellers.write'))
with check (public.has_admin_permission('sellers.write'));

create or replace function public.review_seller_application(
  p_application_id uuid,
  p_decision text,
  p_review_note text default null
)
returns public.seller_applications
language plpgsql
security definer
set search_path = public
as $$
declare
  v_application public.seller_applications%rowtype;
begin
  if not public.has_admin_permission('sellers.write') then
    raise exception 'Insufficient permission to review seller applications';
  end if;

  if p_decision not in ('approved', 'rejected') then
    raise exception 'Decision must be approved or rejected';
  end if;

  select * into v_application
  from public.seller_applications
  where id = p_application_id
  for update;

  if not found then
    raise exception 'Seller application not found';
  end if;

  if v_application.status <> 'pending' then
    raise exception 'Only pending applications can be reviewed';
  end if;

  if v_application.applicant_id = auth.uid() then
    raise exception 'You cannot review your own seller application';
  end if;

  update public.seller_applications
  set status = p_decision,
      review_note = nullif(trim(p_review_note), ''),
      reviewed_by = auth.uid(),
      reviewed_at = now(),
      updated_at = now()
  where id = p_application_id
  returning * into v_application;

  if p_decision = 'approved' then
    update public.profiles
    set is_seller = true, updated_at = now()
    where id = v_application.applicant_id;
  end if;

  return v_application;
end;
$$;

revoke all on function public.review_seller_application(uuid, text, text) from public, anon;
grant execute on function public.review_seller_application(uuid, text, text) to authenticated;

-- Applicant's existing read policy allows viewing status after submission.
-- No direct applicant update/delete policy is intentionally provided.
